import { useEffect, useState } from "react";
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
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";
import type { RouteResult } from "@lku/campus-data";
import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { Proof3DMap } from "../../components/Proof3DMap";
import { colors, radii, shadow, spacing, typography } from "../../theme/tokens";

type Props = NativeStackScreenProps<RootStackParamList, "RoutePreview">;

export function RoutePreviewScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { palette, preferences } = useAccessibility();
  const insets = useSafeAreaInsets();
  const dark = preferences.darkMode;
  const [plannedRoute, setPlannedRoute] = useState<RouteResult | null>(null);
  const [stepFree, setStepFree] = useState(route.params.stepFree ?? false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [twoD, setTwoD] = useState(false);

  useEffect(() => {
    const destination = getNavigationDestination(route.params.destinationNodeId);
    const origin = demoNetwork.nodes.find(
      (node) => node.feature_id === route.params.originCheckpointCode,
    );
    if (!destination) {
      setRouteError("The selected destination is not present in bundled data.");
      setPlannedRoute(null);
      return;
    }
    if (!origin) {
      setRouteError(
        `The selected start point ${route.params.originCheckpointCode} is not in bundled campus data.`,
      );
      setPlannedRoute(null);
      return;
    }
    const nextRoute = routeToNavigationDestination(
      [origin.longitude, origin.latitude],
      destination,
      stepFree,
    );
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

  function startNavigation() {
    if (!plannedRoute) return;
    const origin = demoNetwork.nodes.find(
      (node) => node.feature_id === route.params.originCheckpointCode,
    );
    if (!origin) {
      setStartError(
        `Start point ${route.params.originCheckpointCode} is missing from bundled data.`,
      );
      return;
    }
    setStarting(true);
    setStartError(null);
    navigation.replace("DemoNavigation", {
      originNodeId: origin.node_id,
      destinationNodeId: route.params.destinationNodeId,
      destinationName: route.params.destinationName ?? "Campus destination",
      stepFree,
    });
  }

  if (!snapshot) {
    return (
      <View style={[styles.root, styles.centered]}>
        <Text style={{ color: palette.text }}>Campus graph data is not loaded.</Text>
      </View>
    );
  }

  const destination = getNavigationDestination(route.params.destinationNodeId);
  const buildingId = destination?.buildingId;
  const mapPalette = preferences.highContrast
    ? colors.highContrast
    : dark
      ? colors.dark
      : colors.light;

  return (
    <View style={styles.root}>
      {plannedRoute ? (
        <Proof3DMap
          manifest={snapshot.manifest}
          preset="routePreview"
          twoD={twoD}
          routeCoordinates={plannedRoute.coordinates}
          selectedFeatureId={buildingId}
          highContrast={preferences.highContrast}
          dark={dark}
        />
      ) : null}
      <View
        pointerEvents="box-none"
        style={[styles.topRow, { paddingTop: Math.max(insets.top, spacing[3]) + spacing[1] }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={[styles.roundButton, { backgroundColor: mapPalette.surface }]}
        >
          <Text style={[styles.backGlyph, { color: mapPalette.ink }]}>‹</Text>
        </Pressable>
        <View style={[styles.statusPill, { backgroundColor: mapPalette.warningSurface }]}>
          <Text style={[styles.statusText, { color: mapPalette.warningText }]}>
            ESTIMATED
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={twoD ? "Switch to three-dimensional map" : "Switch to two-dimensional map"}
          onPress={() => setTwoD((value) => !value)}
          style={[styles.roundButton, { backgroundColor: mapPalette.surface }]}
        >
          <Text style={[styles.layerText, { color: mapPalette.brandBlue }]}>
            {twoD ? "3D" : "2D"}
          </Text>
        </Pressable>
      </View>
      {routeError ? (
        <View
          accessibilityLiveRegion="assertive"
          style={[styles.errorBanner, { backgroundColor: mapPalette.surface }]}
        >
          <Text style={{ color: mapPalette.danger }}>{routeError}</Text>
        </View>
      ) : null}
      <View
        style={[
          styles.bottomSheet,
          {
            backgroundColor: mapPalette.surface,
            borderColor: mapPalette.line,
            paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[2],
          },
        ]}
      >
        <View style={styles.grabber} />
        <Text style={[styles.destination, { color: mapPalette.ink }]}>
          {route.params.destinationName ?? "Campus destination"}
        </Text>
        <Text style={[styles.routeMetric, { color: mapPalette.ink }]}>
          {plannedRoute
            ? `${plannedRoute.estimatedMinutes} min · ${plannedRoute.distanceM.toFixed(0)} m`
            : "Route unavailable"}
        </Text>
        <Text style={[styles.disclaimer, { color: mapPalette.secondary }]}>
          Demonstration route, not a verified walking path
        </Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Step-free route"
          accessibilityState={{ checked: stepFree }}
          onPress={() => setStepFree((value) => !value)}
          style={[styles.stepFree, { borderColor: mapPalette.line }]}
        >
          <Text style={[styles.stepFreeLabel, { color: mapPalette.ink }]}>
            Step-free route
          </Text>
          <Text style={[styles.stepFreeValue, { color: mapPalette.brandBlue }]}>
            {stepFree ? "On" : "Off"}
          </Text>
        </Pressable>
        {startError ? (
          <Text accessibilityLiveRegion="assertive" style={{ color: mapPalette.danger }}>
            {startError}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start estimated navigation"
          disabled={starting || !plannedRoute}
          onPress={() => void startNavigation()}
          style={[
            styles.startButton,
            { backgroundColor: mapPalette.brandBlue, opacity: plannedRoute ? 1 : 0.6 },
          ]}
        >
          {starting ? (
            <ActivityIndicator color={mapPalette.surface} />
          ) : (
            <Text style={[styles.startText, { color: mapPalette.surface }]}>
              Start
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden", backgroundColor: colors.light.appBackground },
  centered: { alignItems: "center", justifyContent: "center", padding: spacing[6] },
  topRow: {
    position: "absolute",
    top: 0,
    left: spacing[4],
    right: spacing[4],
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  roundButton: {
    width: 48,
    height: 48,
    borderRadius: radii.circle,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  backGlyph: { fontSize: 34, lineHeight: 38 },
  statusPill: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
  },
  statusText: { fontSize: typography.sizes.xs, fontWeight: "800" },
  layerText: { fontSize: typography.sizes.sm, fontWeight: "800" },
  errorBanner: {
    position: "absolute",
    top: 92,
    left: spacing[4],
    right: spacing[4],
    zIndex: 2,
    borderRadius: radii.card,
    padding: spacing[3],
  },
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing[2],
    ...shadow,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.light.line,
    marginBottom: spacing[1],
  },
  destination: { fontSize: typography.sizes.lg, fontWeight: "700" },
  routeMetric: { fontSize: typography.sizes.xl, fontWeight: "800" },
  disclaimer: { fontSize: typography.sizes.sm, fontWeight: "600" },
  stepFree: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.card,
    paddingHorizontal: spacing[3],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepFreeLabel: { fontSize: typography.sizes.md, fontWeight: "600" },
  stepFreeValue: { fontSize: typography.sizes.md, fontWeight: "800" },
  startButton: {
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  startText: { fontSize: typography.sizes.md, fontWeight: "700" },
});
