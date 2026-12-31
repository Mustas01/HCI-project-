import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { PrimaryButton, SecondaryButton, BottomSheet } from "../../components/ui/UiComponents";
import { campusMapPresets } from "../../components/mapPresets";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import {
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";
import type { RouteResult } from "@lku/campus-data";
import { readAppState } from "../../services/offline/database";
import { NavigationController } from "../../services/navigation/NavigationController";

type Props = NativeStackScreenProps<RootStackParamList, "RoutePreview">;

export function RoutePreviewScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { palette } = useAccessibility();
  const { originScanEventId } = useNavigationDraft();
  const [plannedRoute, setPlannedRoute] = useState<RouteResult | null>(null);
  const [stepFree, setStepFree] = useState(route.params.stepFree ?? false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [stepTrackingEnabled, setStepTrackingEnabled] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    const destination = getNavigationDestination(route.params.destinationNodeId);
    if (!destination) {
      setRouteError("The selected destination is not present in bundled data.");
      setPlannedRoute(null);
      return;
    }
    const gateCoordinates: Record<string, readonly [number, number]> = {
      "ENT-1": [-13.238238, 8.45095],
      "ENT-2": [-13.23875, 8.451252],
      "ENT-3": [-13.2396419, 8.4518331],
    };
    const start =
      gateCoordinates[route.params.originCheckpointCode] ?? gateCoordinates["ENT-1"];
    const nextRoute = routeToNavigationDestination(start, destination, stepFree);
    setPlannedRoute(nextRoute);
    setRouteError(
      nextRoute
        ? null
        : "No estimated route was found for this destination and route mode.",
    );
  }, [
    route.params.originCheckpointCode,
    route.params.destinationNodeId,
    stepFree,
  ]);

  useEffect(() => {
    let active = true;
    void readAppState("navigation_steps_enabled").then((value) => {
      if (active) {
        setStepTrackingEnabled(value === "true");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function startNavigation() {
    if (!snapshot || !plannedRoute) {
      return;
    }
    setStarting(true);
    setStartError(null);
    try {
      const controller = await NavigationController.start({
        campusId: snapshot.campus.id,
        manifest: snapshot.manifest,
        checkpointCode: route.params.originCheckpointCode,
        originScanEventId: route.params.originScanEventId ?? originScanEventId ?? undefined,
        destinationNodeId: route.params.destinationNodeId,
        stepTrackingEnabled,
      });
      navigation.replace("Navigation", { sessionId: controller.state.id });
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : "Navigation session could not be started.",
      );
    } finally {
      setStarting(false);
    }
  }

  if (!snapshot) {
    return (
      <Screen title="Route unavailable">
        <AppText>Campus graph data is not loaded.</AppText>
      </Screen>
    );
  }

  return (
    <Screen title="Route preview">
      {snapshot.manifest.contains_unverified_data ? (
        <View style={[styles.warning, { backgroundColor: palette.warning }]}>
          <AppText
            style={{ color: palette.warningText, fontWeight: "800" }}
          >
            Unverified map data
          </AppText>
          <AppText
            variant="caption"
            style={{ color: palette.warningText }}
          >
            This development route uses draft graph features. It has not been
            physically checked and must not be used as safety guidance.
          </AppText>
        </View>
      ) : null}
      <BottomSheet>
        <AppText style={{ fontWeight: "800" }}>
          {route.params.destinationName ?? "Campus destination"}
        </AppText>
        <AppText variant="caption">
          Start: {route.params.originCheckpointCode} · Estimated route
        </AppText>
      </BottomSheet>
      {routeError ? (
        <AppText accessibilityLiveRegion="assertive">{routeError}</AppText>
      ) : null}
      {plannedRoute ? (
        <>
          <CampusMap
            manifest={snapshot.manifest}
            routeEdgeIds={plannedRoute.edgeIds}
            routeCoordinates={plannedRoute.coordinates}
            pitch={campusMapPresets.routePreview.pitch}
            bearing={campusMapPresets.routePreview.bearing}
            zoom={campusMapPresets.routePreview.zoom}
          />
          <BottomSheet>
            <AppText variant="title">
              {plannedRoute.distanceM.toFixed(0)} m · {Math.max(1, Math.round(plannedRoute.distanceM / 78))} min
            </AppText>
            <SecondaryButton
              label={stepFree ? "Step-free route" : "Fastest route"}
              onPress={() => setStepFree((current) => !current)}
            />
          </BottomSheet>
          <PrimaryButton
            label={
              starting
                ? "Starting navigation…"
                : stepTrackingEnabled
                  ? "Start navigation (step tracking opted in)"
                  : "Start navigation without step tracking"
            }
            disabled={starting || !plannedRoute}
            onPress={() => void startNavigation()}
          />
        </>
      ) : null}
      {starting ? <ActivityIndicator accessibilityLabel="Starting route" /> : null}
      {startError ? (
        <AppText accessibilityLiveRegion="assertive">{startError}</AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  warning: {
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
});
