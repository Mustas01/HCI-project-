import { AppState, StyleSheet, View } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { NavigationController } from "../../services/navigation/NavigationController";
import { stepSensorService } from "../../services/sensors/StepSensorService";

type Props = NativeStackScreenProps<RootStackParamList, "Navigation">;

export function NavigationScreen({ navigation, route }: Props) {
  const { snapshot, refreshPendingEvents } = useCampus();
  const { palette } = useAccessibility();
  const [controller, setController] = useState<NavigationController | null>(
    null,
  );
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const startSensorRef = useRef<() => void>(() => {});
  const pausedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!snapshot) {
        return;
      }
      let active = true;
      void NavigationController.restore(
        snapshot.manifest,
        route.params.sessionId,
      )
        .then((restored) => {
          if (!active) {
            return;
          }
          if (!restored) {
            setError("Saved navigation data is unavailable on this device.");
            return;
          }
          setController(restored);
          pausedRef.current = restored.state.locatorSnapshot.paused;
          setPaused(pausedRef.current);
          setError(null);
          if (restored.state.status === "completed") {
            navigation.replace("Summary", {
              sessionId: restored.state.id,
            });
          }
        })
        .catch((restoreError: unknown) => {
          if (active) {
            setError(
              restoreError instanceof Error
                ? restoreError.message
                : "Saved navigation could not be restored.",
            );
          }
        });
      return () => {
        active = false;
      };
    }, [snapshot, route.params.sessionId, navigation]),
  );

  useEffect(() => {
    if (!controller || !controller.state.stepTrackingEnabled) {
      return;
    }
    let active = true;
    let pausedForBackground = false;
    const unsubscribe = () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
    const startSensor = async () => {
      if (!active || AppState.currentState !== "active" || pausedRef.current) {
        return;
      }
      try {
        await controller.resume();
        pausedRef.current = false;
        setPaused(false);
        unsubscribeRef.current = await stepSensorService.subscribe(
          async (reading) => {
            try {
              await controller.recordStep(reading);
              await refreshPendingEvents();
              setRevision((value) => value + 1);
            } catch (sensorError) {
              setError(
                sensorError instanceof Error
                  ? sensorError.message
                  : "Step reading could not be processed.",
              );
            }
          },
        );
        setError(null);
      } catch (sensorError) {
        setError(
          sensorError instanceof Error
            ? sensorError.message
            : "Step tracking is unavailable. Navigation remains active.",
        );
      }
    };
    startSensorRef.current = () => {
      void startSensor();
    };
    const appStateListener = AppState.addEventListener("change", (state) => {
      if (state !== "active" && !pausedForBackground && !pausedRef.current) {
        pausedForBackground = true;
        unsubscribe();
        pausedRef.current = true;
        setPaused(true);
        void controller.pause().catch((pauseError: unknown) => {
          setError(
            pauseError instanceof Error
              ? pauseError.message
              : "Navigation state could not be saved.",
          );
        });
      } else if (state === "active" && pausedForBackground) {
        pausedForBackground = false;
        pausedRef.current = false;
        void startSensor();
      }
    });
    void startSensor();
    return () => {
      active = false;
      appStateListener.remove();
      unsubscribe();
      startSensorRef.current = () => {};
    };
  }, [controller, refreshPendingEvents]);

  const position = controller?.position;
  const state = controller?.state;
  const routeEdges = state?.plannedRoute.edgeIds ?? [];

  async function togglePause() {
    if (!controller) {
      return;
    }
    try {
      if (paused) {
        await controller.resume();
        pausedRef.current = false;
        setPaused(false);
        startSensorRef.current();
      } else {
        unsubscribeRef.current?.();
        unsubscribeRef.current = null;
        await controller.pause();
        pausedRef.current = true;
        setPaused(true);
      }
      setRevision((value) => value + 1);
    } catch (pauseError) {
      setError(
        pauseError instanceof Error
          ? pauseError.message
          : "Navigation state could not be saved.",
      );
    }
  }

  async function confirmArrival() {
    if (!controller) {
      return;
    }
    try {
      await controller.confirmArrival();
      navigation.replace("Summary", { sessionId: controller.state.id });
    } catch (arrivalError) {
      setError(
        arrivalError instanceof Error
          ? arrivalError.message
          : "Arrival could not be recorded.",
      );
    }
  }

  if (!snapshot || !controller || !state) {
    return (
      <Screen title="Restoring navigation">
        <AppText>{error ?? "Loading saved local session state…"}</AppText>
      </Screen>
    );
  }

  return (
    <Screen title="Active navigation">
      {state.usedUnverifiedData ? (
        <View style={[styles.banner, { backgroundColor: palette.warning }]}>
          <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
            Unverified map data
          </AppText>
          <AppText style={{ color: palette.warningText }} variant="caption">
            Draft paths are not field-verified. Follow campus staff instructions.
          </AppText>
        </View>
      ) : null}
      <CampusMap
        manifest={controller.mapManifest}
        routeEdgeIds={routeEdges}
        position={position}
      />
      <AppText>
        Planned distance: {state.plannedRoute.distanceM.toFixed(1)} m
      </AppText>
      <AppText>
        Graph route: {state.plannedRoute.nodeIds.join(" -> ")}
      </AppText>
      {position ? (
        <View style={[styles.positionCard, { borderColor: palette.border }]}>
          <View
            accessibilityLiveRegion="polite"
            accessibilityValue={{ text: `Position update ${revision}` }}
          />
          <AppText accessibilityLiveRegion="polite">
            Position estimate: {position.source.replaceAll("_", " ")}
          </AppText>
          <AppText>
            Uncertainty radius: {position.uncertaintyRadiusM.toFixed(1)} m
          </AppText>
          <AppText>
            Estimated route distance: {position.routeProgressM.toFixed(1)} m
          </AppText>
          <AppText variant="caption">
            Step estimates are not proof that this route was walked. Re-scan a
            checkpoint to re-anchor and reduce drift.
          </AppText>
        </View>
      ) : null}
      {state.stepTrackingEnabled ? (
        <AppText>
          Step count (separate measure): {controller.stepCount} · approximate
          step-derived distance:{" "}
          {(controller.stepCount * state.strideLengthM).toFixed(1)} m
        </AppText>
      ) : (
        <AppText>Step tracking is off; routing remains available.</AppText>
      )}
      <AppText>
        GPS: unavailable until campus is georeferenced.
      </AppText>
      <AppText>
        Sync: {state.syncStatus === "pending" ? "pending offline events" : "up to date"}
      </AppText>
      {error ? <AppText accessibilityLiveRegion="assertive">{error}</AppText> : null}
      <View style={styles.actions}>
        <AppButton
          label="Scan checkpoint to re-anchor"
          tone="secondary"
          onPress={() =>
            navigation.navigate("QRScanner", { sessionId: state.id })
          }
        />
        <AppButton
          label={paused ? "Resume navigation" : "Pause navigation"}
          tone="secondary"
          onPress={() => void togglePause()}
        />
        <AppButton
          label="Confirm arrival at this mapped waypoint"
          onPress={() => void confirmArrival()}
        />
      </View>
      <AppText variant="caption">
        Confirm arrival only when you have reached the displayed network
        waypoint. This records a user-confirmed arrival; it is not a QR or GPS
        verification.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 5 },
  positionCard: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 5 },
  actions: { gap: 8 },
});
