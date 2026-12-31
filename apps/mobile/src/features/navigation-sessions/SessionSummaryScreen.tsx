import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  demoNetwork,
  demoCheckpoints,
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";

import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { Proof3DMap } from "../../components/Proof3DMap";
import { colors, radii, shadow, spacing, typography } from "../../theme/tokens";
import {
  loadNavigationSession,
  type SavedNavigationSession,
} from "../../services/navigation/NavigationController";

type Props = NativeStackScreenProps<RootStackParamList, "Summary">;

export function SessionSummaryScreen({ navigation, route }: Props) {
  const { snapshot, pendingEvents, online } = useCampus();
  const { preferences } = useAccessibility();
  const insets = useSafeAreaInsets();
  const dark = preferences.darkMode;
  const [session, setSession] = useState<SavedNavigationSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadNavigationSession(route.params.sessionId)
      .then((saved) => {
        if (active) {
          setSession(saved);
          if (!saved) setError("Arrival details are unavailable in the offline cache.");
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Arrival details could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [route.params.sessionId]);

  const destination = session
    ? getNavigationDestination(session.destinationNodeId)
    : null;
  const originNodeId = session
    ? demoCheckpoints.find((checkpoint) => checkpoint.code === session.checkpointCode)?.node_id
      ?? session.checkpointCode
    : null;
  const origin = originNodeId
    ? demoNetwork.nodes.find(
        (node) => node.node_id === originNodeId || node.feature_id === originNodeId,
      )
    : null;
  const plannedRoute = useMemo(
    () =>
      destination && origin
        ? routeToNavigationDestination(
            [origin.longitude, origin.latitude],
            destination,
          )
        : null,
    [destination, origin],
  );
  const palette = preferences.highContrast
    ? colors.highContrast
    : dark
      ? colors.dark
      : colors.light;

  return (
    <View style={[styles.root, { backgroundColor: colors.light.arrivalStart }]}>
      {snapshot && plannedRoute ? (
        <Proof3DMap
          manifest={snapshot.manifest}
          preset="navigation"
          routeCoordinates={plannedRoute.coordinates}
          routeProgressM={plannedRoute.distanceM}
          positionUncertaintyM={3}
          selectedFeatureId={destination?.buildingId}
          highContrast={preferences.highContrast}
          dark={dark}
        />
      ) : null}
      <View style={styles.tint} pointerEvents="none" />
      <View
        pointerEvents="box-none"
        style={[styles.topRow, { paddingTop: Math.max(insets.top, spacing[3]) + spacing[1] }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to campus home"
          onPress={() => navigation.popToTop()}
          style={[styles.doneButton, { backgroundColor: palette.surface }]}
        >
          <Text style={[styles.doneText, { color: palette.brandBlue }]}>Done</Text>
        </Pressable>
      </View>
      <View style={styles.content}>
        {session ? (
          <>
            <View style={styles.checkCircle}>
              <Text style={styles.check}>✓</Text>
            </View>
            <Text style={styles.title}>You&apos;ve arrived!</Text>
            <Text style={styles.destination}>
              {destination?.name ?? session.destinationNodeId}
            </Text>
            {destination?.buildingId ? (
              <Text style={styles.building}>{destination.buildingId}</Text>
            ) : null}
            <Text style={styles.note}>
              Indoor directions are not available yet.
            </Text>
            <Text style={styles.note}>
              Arrival method: {session.arrivalMethod?.replaceAll("_", " ") ?? "not confirmed"}
            </Text>
            {session.usedUnverifiedData ? (
              <Text style={styles.note}>
                The route was an estimate and was not field-verified.
              </Text>
            ) : null}
          </>
        ) : (
          <View style={styles.loading}>
            {!error ? <ActivityIndicator color={colors.light.surface} /> : null}
            <Text style={styles.note}>{error ?? "Loading arrival details…"}</Text>
          </View>
        )}
      </View>
      <View
        style={[
          styles.bottomArea,
          { paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[2] },
        ]}
      >
        {pendingEvents > 0 || !online ? (
          <Text style={styles.syncText}>Some session data is waiting to sync.</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to campus home"
          onPress={() => navigation.popToTop()}
          style={[styles.homeButton, { backgroundColor: palette.surface }]}
        >
          <Text style={[styles.homeButtonText, { color: palette.brandBlue }]}>
            Return to Home
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  tint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.light.arrivalStart,
    opacity: 0.9,
  },
  topRow: {
    position: "absolute",
    top: 0,
    right: spacing[4],
    zIndex: 3,
    alignItems: "flex-end",
  },
  doneButton: {
    minWidth: 64,
    minHeight: 44,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
    ...shadow,
  },
  doneText: { fontSize: typography.sizes.md, fontWeight: "700" },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  },
  checkCircle: {
    width: 92,
    height: 92,
    borderRadius: radii.circle,
    borderWidth: 5,
    borderColor: colors.light.success,
    backgroundColor: colors.light.success,
    alignItems: "center",
    justifyContent: "center",
  },
  check: { color: colors.light.surface, fontSize: 56, lineHeight: 64, fontWeight: "700" },
  title: { color: colors.light.surface, fontSize: typography.sizes.xxl, fontWeight: "800" },
  destination: { color: colors.light.surface, fontSize: typography.sizes.xl, fontWeight: "700" },
  building: { color: colors.light.surface, fontSize: typography.sizes.md },
  note: { color: colors.light.surface, fontSize: typography.sizes.sm, textAlign: "center" },
  loading: { alignItems: "center", gap: spacing[3] },
  bottomArea: {
    position: "absolute",
    left: spacing[4],
    right: spacing[4],
    bottom: 0,
    zIndex: 3,
    gap: spacing[2],
  },
  syncText: { color: colors.light.surface, textAlign: "center" },
  homeButton: {
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  homeButtonText: { fontSize: typography.sizes.md, fontWeight: "700" },
});
