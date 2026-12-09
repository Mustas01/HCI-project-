import { useEffect, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import {
  loadNavigationSession,
  type SavedNavigationSession,
} from "../../services/navigation/NavigationController";
import { createDistanceBreakdown } from "@lku/locating-engine";

type Props = NativeStackScreenProps<RootStackParamList, "Summary">;

export function SessionSummaryScreen({ navigation, route }: Props) {
  const { pendingEvents, online } = useCampus();
  const [session, setSession] = useState<SavedNavigationSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadNavigationSession(route.params.sessionId)
      .then((saved) => {
        if (active) {
          setSession(saved);
          if (!saved) {
            setError("Session summary is not available in the offline cache.");
          }
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Session summary could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [route.params.sessionId]);

  if (!session) {
    return (
      <Screen title="Session summary">
        <AppText>{error ?? "Loading session summary…"}</AppText>
      </Screen>
    );
  }
  const distance = createDistanceBreakdown({
    plannedDistanceM: session.plannedRoute.distanceM,
    totalSteps: session.stepCounterSnapshot.totalSteps,
    strideLengthM: session.strideLengthM,
    gpsDistanceM: null,
    osDistanceM: null,
  });
  return (
    <Screen title="Session summary">
      <AppText>Destination waypoint: {session.destinationNodeId}</AppText>
      <AppText>Arrival method: {session.arrivalMethod ?? "not confirmed"}</AppText>
      <AppText>Step count: {session.stepCounterSnapshot.totalSteps}</AppText>
      <AppText>
        Planned distance: {distance.plannedDistanceM?.toFixed(1) ?? "unavailable"} m
      </AppText>
      <AppText>
        Step-derived distance (estimate only):{" "}
        {distance.stepDerivedDistanceM?.toFixed(1) ?? "unavailable"} m
      </AppText>
      <AppText>GPS distance: unavailable until campus is georeferenced</AppText>
      <AppText>
        OS distance: {distance.osDistanceM === null ? "unavailable" : `${distance.osDistanceM} m`}
      </AppText>
      {session.usedUnverifiedData ? (
        <AppText accessibilityRole="alert">
          Unverified map data was used. This session does not document a
          field-verified route.
        </AppText>
      ) : null}
      <AppText>
        Synchronization: {pendingEvents > 0 || !online ? "pending" : "synced"}
      </AppText>
      {error ? <AppText>{error}</AppText> : null}
      <AppButton label="Return to campus home" onPress={() => navigation.popToTop()} />
    </Screen>
  );
}
