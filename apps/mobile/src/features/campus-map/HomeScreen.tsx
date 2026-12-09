import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AppButton } from "../../components/AppButton";
import { AppText } from "../../components/AppText";
import { CampusMap } from "../../components/CampusMap";
import { Screen } from "../../components/Screen";
import { useCampus } from "../../app/providers/CampusProvider";
import { useNavigationDraft } from "../../app/providers/NavigationDraftProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import {
  activeNavigationSessionId,
} from "../../services/navigation/NavigationController";
import { getWaypointNodes } from "../../services/campus/CampusDataService";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const {
    snapshot,
    loading,
    error,
    online,
    pendingEvents,
    refresh,
    refreshPendingEvents,
  } = useCampus();
  const { originCheckpointCode, originEvidence, originScanEventId } =
    useNavigationDraft();
  const { palette } = useAccessibility();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [localStateError, setLocalStateError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([activeNavigationSessionId(), refreshPendingEvents()])
        .then(([sessionId]) => {
          if (active) {
            setActiveSessionId(sessionId);
            setLocalStateError(null);
          }
        })
        .catch((stateError: unknown) => {
          if (active) {
            setLocalStateError(
              stateError instanceof Error
                ? stateError.message
                : "Saved local state could not be refreshed.",
            );
          }
        });
      return () => {
        active = false;
      };
    }, [refreshPendingEvents]),
  );

  if (loading && !snapshot) {
    return (
      <Screen title="Loading campus">
        <ActivityIndicator accessibilityLabel="Loading campus map" />
      </Screen>
    );
  }
  if (!snapshot) {
    return (
      <Screen title="Campus data unavailable">
        <AppText>{error ?? "No cached campus data is available yet."}</AppText>
        <AppButton label="Try again" onPress={() => void refresh()} />
      </Screen>
    );
  }

  return (
    <Screen title={snapshot.campus.name}>
      {snapshot.manifest.contains_unverified_data ? (
        <View
          accessibilityRole="alert"
          style={[styles.banner, { backgroundColor: palette.warning }]}
        >
          <AppText style={{ color: palette.warningText, fontWeight: "800" }}>
            Unverified map data
          </AppText>
          <AppText style={{ color: palette.warningText }} variant="caption">
            Draft map · {snapshot.manifest.map_version} · GPS {snapshot.manifest.gps_status}
          </AppText>
        </View>
      ) : null}
      <AppText accessibilityLiveRegion="polite">
        {online ? "Online" : "Offline"}
        {pendingEvents > 0 ? ` · ${pendingEvents} events pending sync` : ""}
      </AppText>
      <CampusMap manifest={snapshot.manifest} />
      {snapshot.offline ? (
        <AppText>
          Showing cached map version {snapshot.manifest.map_version}. It may be
          stale until refreshed online.
        </AppText>
      ) : null}
      {snapshot.error ? (
        <AppText accessibilityLiveRegion="polite">
          Refresh issue: {snapshot.error}
        </AppText>
      ) : null}
      {localStateError ? (
        <AppText accessibilityLiveRegion="assertive">
          Local state issue: {localStateError}
        </AppText>
      ) : null}
      {activeSessionId ? (
        <AppButton
          label="Resume saved navigation"
          tone="secondary"
          onPress={() =>
            navigation.navigate("Navigation", { sessionId: activeSessionId })
          }
        />
      ) : null}
      <View style={styles.actions}>
        <AppButton
          label="Search campus locations"
          onPress={() => navigation.navigate("Search")}
        />
        <AppButton
          label="Scan a QR checkpoint"
          tone="secondary"
          onPress={() => navigation.navigate("QRScanner")}
        />
      </View>
      <AppText variant="title">Mapped network waypoints</AppText>
      <AppText variant="caption">
        These are graph nodes, not named buildings or entrances. Routes use
        unverified source paths and must not be treated as field-confirmed.
      </AppText>
      {getWaypointNodes(snapshot.manifest).map((waypoint) => (
        <View
          key={waypoint.id}
          style={[styles.waypoint, { borderColor: palette.border }]}
        >
          <View style={styles.waypointText}>
            <AppText>{waypoint.label}</AppText>
            <AppText variant="caption">
              Verification: {waypoint.verificationStatus}
            </AppText>
          </View>
          <AppButton
            label="Route"
            disabled={!originCheckpointCode}
            onPress={() => {
              if (!originCheckpointCode) {
                return;
              }
              navigation.navigate("RoutePreview", {
                originCheckpointCode,
                destinationNodeId: waypoint.id,
                ...(originScanEventId ? { originScanEventId } : {}),
              });
            }}
          />
        </View>
      ))}
      {!originCheckpointCode ? (
        <AppText>
          Scan a mapped checkpoint before previewing a route. It will be shown
          as pending until validated by the server.
        </AppText>
      ) : (
        <AppText>
          Route origin: {originCheckpointCode}
          {originEvidence ? ` · ${originEvidence}` : ""}
        </AppText>
      )}
      <View style={styles.actions}>
        <AppButton
          label="Activity mode"
          tone="quiet"
          onPress={() => navigation.navigate("Activity")}
        />
        <AppButton
          label="History"
          tone="quiet"
          onPress={() => navigation.navigate("History")}
        />
        <AppButton
          label="Settings & consent"
          tone="quiet"
          onPress={() => navigation.navigate("Settings")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, padding: 12, gap: 4 },
  actions: { gap: 8 },
  waypoint: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  waypointText: { gap: 2 },
});
