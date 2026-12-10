import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { createCampusLocator } from "../../services/campus/CampusDataService";
import { readAppState } from "../../services/offline/database";
import { NavigationController } from "../../services/navigation/NavigationController";
import type { Route } from "@lku/locating-engine";

type Props = NativeStackScreenProps<RootStackParamList, "RoutePreview">;

export function RoutePreviewScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { palette } = useAccessibility();
  const { originEvidence, originScanEventId } = useNavigationDraft();
  const [plannedRoute, setPlannedRoute] = useState<Route | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [stepTrackingEnabled, setStepTrackingEnabled] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    try {
      const locator = createCampusLocator(snapshot.manifest);
      locator.scanCheckpoint(route.params.originCheckpointCode, "pending");
      setPlannedRoute(locator.setDestination(route.params.destinationNodeId));
      setRouteError(null);
    } catch (error) {
      setRouteError(
        error instanceof Error ? error.message : "A route is unavailable.",
      );
    }
  }, [
    snapshot,
    route.params.originCheckpointCode,
    route.params.destinationNodeId,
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
      <AppText>
        Origin checkpoint: {route.params.originCheckpointCode} (
        {originEvidence ?? "pending"})
      </AppText>
      <AppText>
        Destination: mapped network waypoint {route.params.destinationNodeId}
      </AppText>
      {routeError ? (
        <AppText accessibilityLiveRegion="assertive">{routeError}</AppText>
      ) : null}
      {plannedRoute ? (
        <>
          <CampusMap
            manifest={snapshot.manifest}
            routeEdgeIds={plannedRoute.edgeIds}
          />
          <AppText>
            Planned graph distance: {plannedRoute.distanceM.toFixed(1)} m
          </AppText>
          <AppText>
            Waypoints: {plannedRoute.nodeIds.join(" → ")}
          </AppText>
          <AppText variant="caption">
            Step-free status is unknown for the source edges. This route does
            not claim accessibility or step-free access.
          </AppText>
          <AppButton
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
