import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Speech from "expo-speech";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  createSimulatedWalk,
  buildTurnInstructions,
  demoNetwork,
  getNavigationDestination,
  routeToNavigationDestination,
} from "@lku/campus-data";

import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import { useCampus } from "../../app/providers/CampusProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { Proof3DMap } from "../../components/Proof3DMap";
import { colors, radii, shadow, spacing, typography } from "../../theme/tokens";

type Props = NativeStackScreenProps<RootStackParamList, "DemoNavigation">;

export function DemoNavigationScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { preferences } = useAccessibility();
  const insets = useSafeAreaInsets();
  const dark = preferences.darkMode;
  const destination = getNavigationDestination(route.params.destinationNodeId);
  const origin = demoNetwork.nodes.find(
    (node) => node.node_id === route.params.originNodeId,
  );
  const [voiceEnabled, setVoiceEnabled] = useState(preferences.voiceAssistance);
  const [twoD, setTwoD] = useState(false);
  const [walkSampleIndex, setWalkSampleIndex] = useState(-1);
  const [recenterVersion, setRecenterVersion] = useState(0);
  const [reroutedRoute, setReroutedRoute] = useState<ReturnType<typeof routeToNavigationDestination>>(null);
  const [rerouteStatus, setRerouteStatus] = useState<string | null>(null);
  const simulationEnabled =
    __DEV__ &&
    (Platform.OS !== "web" ||
      (typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("sim") === "1"));

  const baseRoute = useMemo(
    () =>
      destination && origin
        ? routeToNavigationDestination(
            [origin.longitude, origin.latitude],
            destination,
            route.params.stepFree ?? false,
          )
        : null,
    [destination, origin, route.params.stepFree],
  );
  const plannedRoute = reroutedRoute ?? baseRoute;
  const simulatedWalk = useMemo(
    () =>
      plannedRoute
        ? createSimulatedWalk(plannedRoute.coordinates, 10, 0x5eed1234)
        : [],
    [plannedRoute],
  );
  const currentSample = walkSampleIndex >= 0
    ? simulatedWalk[Math.min(walkSampleIndex, simulatedWalk.length - 1)]
    : undefined;
  const arrived = Boolean(
    currentSample && walkSampleIndex >= simulatedWalk.length - 1,
  );
  const instructions = useMemo(
    () => plannedRoute ? buildTurnInstructions(plannedRoute.coordinates) : [],
    [plannedRoute],
  );
  const routeProgressM = currentSample?.routeProgressM ?? 0;
  const nextInstruction = instructions.find(
    (instruction) => instruction.distanceM - routeProgressM > 8,
  );
  const palette = preferences.highContrast
    ? colors.highContrast
    : dark
      ? colors.dark
      : colors.light;
  const guidance = nextInstruction?.text
    ?? (plannedRoute
    ? arrived
      ? `You have arrived at ${route.params.destinationName}.`
      : `Follow the highlighted route to ${route.params.destinationName}.`
    : "This demonstration route is unavailable.");

  const announce = useCallback(() => {
    if (!voiceEnabled) return;
    void Speech.stop();
    Speech.speak(
      `${guidance} ${plannedRoute?.distanceM.toFixed(0) ?? ""} metres. Indoor directions are not available yet.`,
      { rate: preferences.speechRate, language: "en" },
    );
  }, [guidance, plannedRoute?.distanceM, preferences.speechRate, voiceEnabled]);

  useEffect(() => {
    announce();
    return () => {
      void Speech.stop();
    };
  }, [announce]);

  function pushOffRoute() {
    if (!destination) return;
    setRerouteStatus("Off route — recalculating");
    const point = currentSample?.coordinate
      ?? (origin ? [origin.longitude, origin.latitude] : null);
    if (!point) return;
    const latitudeScale = 111_320;
    const longitudeScale =
      latitudeScale * Math.cos((point[1] * Math.PI) / 180);
    const pushed: [number, number] = [
      point[0] + 25 / longitudeScale,
      point[1],
    ];
    setTimeout(() => {
      const replacement = routeToNavigationDestination(
        pushed,
        destination,
        route.params.stepFree ?? false,
      );
      setReroutedRoute(replacement);
      setRerouteStatus(replacement ? "Route recalculated" : "Reroute unavailable");
    }, 800);
  }

  if (!snapshot || !destination || !origin) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: palette.appBackground }]}>
        <Text style={{ color: palette.ink }}>
          Destination or start point is missing from bundled campus data.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {plannedRoute ? (
        <Proof3DMap
          key={recenterVersion}
          manifest={snapshot.manifest}
          preset="navigation"
          twoD={twoD}
          routeCoordinates={plannedRoute.coordinates}
          routeProgressM={currentSample?.routeProgressM ?? 0}
          userCoordinate={currentSample?.coordinate}
          positionUncertaintyM={currentSample?.noiseM ?? 6}
          selectedFeatureId={destination.buildingId}
          highContrast={preferences.highContrast}
          dark={dark}
        />
      ) : null}
      {!arrived ? (
        <>
          <View
            pointerEvents="box-none"
            style={[
              styles.topRow,
              { paddingTop: Math.max(insets.top, spacing[3]) + spacing[1] },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="End demonstration navigation"
              onPress={() => navigation.navigate("Home")}
              style={[styles.roundButton, { backgroundColor: palette.surface }]}
            >
              <Text style={[styles.closeGlyph, { color: palette.ink }]}>×</Text>
            </Pressable>
            <View style={[styles.estimatedTag, { backgroundColor: palette.warningSurface }]}>
              <Text style={[styles.estimatedText, { color: palette.warningText }]}>
                ESTIMATED
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Recenter map"
              onPress={() => {
                setRecenterVersion((value) => value + 1);
                setReroutedRoute(null);
                setRerouteStatus(null);
              }}
              style={[styles.recenterPill, { backgroundColor: palette.surface }]}
            >
              <Text style={[styles.recenterText, { color: palette.brandBlue }]}>
                Recenter
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                twoD ? "Switch to three-dimensional map" : "Switch to two-dimensional map"
              }
              onPress={() => setTwoD((value) => !value)}
              style={[styles.roundButton, { backgroundColor: palette.surface }]}
            >
              <Text style={[styles.layerText, { color: palette.brandBlue }]}>
                {twoD ? "3D" : "2D"}
              </Text>
            </Pressable>
          </View>
          <View style={[styles.instructionCard, { backgroundColor: palette.ink }]}>
            {nextInstruction ? (
              <Text style={[styles.instructionArrow, { color: palette.surface }]}>
                {nextInstruction.arrow === "left"
                  ? "↰"
                  : nextInstruction.arrow === "right"
                    ? "↱"
                    : nextInstruction.arrow === "u"
                      ? "↶"
                      : "↑"}
              </Text>
            ) : null}
            <Text style={[styles.instructionTitle, { color: palette.surface }]}>
              {guidance}
            </Text>
            {plannedRoute ? (
              <Text style={[styles.instructionDistance, { color: palette.surface }]}>
                {Math.max(
                  0,
                  plannedRoute.distanceM - (currentSample?.routeProgressM ?? 0),
                ).toFixed(0)} m remaining
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.bottomSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.line,
                paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[2],
              },
            ]}
          >
            <View style={styles.grabber} />
            <View style={styles.destinationRow}>
              <View style={styles.metricGroup}>
                <Text style={[styles.eta, { color: palette.ink }]}>
                  {plannedRoute
                    ? `${Math.max(
                        0,
                        Math.ceil(
                          (plannedRoute.distanceM -
                            (currentSample?.routeProgressM ?? 0)) /
                            78,
                        ),
                      )} min`
                    : "Route unavailable"}
                </Text>
                <Text style={[styles.distance, { color: palette.secondary }]}>
                  {plannedRoute
                    ? `${Math.max(
                        0,
                        plannedRoute.distanceM -
                          (currentSample?.routeProgressM ?? 0),
                      ).toFixed(0)} m · `
                    : ""}
                  {route.params.destinationName}
                </Text>
              </View>
              <Text
                style={[
                  styles.demoPill,
                  { color: palette.warningText, backgroundColor: palette.warningSurface },
                ]}
              >
                DEMO
              </Text>
            </View>
            <Text style={[styles.disclaimer, { color: palette.secondary }]}>
              Demonstration route, not a verified walking path
            </Text>
            {rerouteStatus ? (
              <Text style={[styles.disclaimer, { color: palette.warningText }]}>
                {rerouteStatus}
              </Text>
            ) : null}
            {simulationEnabled ? (
              <View style={styles.simulateActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Advance simulated walk"
                  disabled={!simulatedWalk.length}
                  onPress={() =>
                    setWalkSampleIndex((index) =>
                      Math.min(index + 1, simulatedWalk.length - 1),
                    )
                  }
                  style={[styles.simulateButton, { backgroundColor: palette.brandBlue }]}
                >
                  <Text style={[styles.simulateText, { color: palette.surface }]}>
                    {currentSample ? "Advance simulated walk" : "Start simulated walk"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Push 25 metres off route"
                  onPress={pushOffRoute}
                  style={[styles.offRouteButton, { borderColor: palette.danger }]}
                >
                  <Text style={[styles.offRouteText, { color: palette.danger }]}>
                    Push off route
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Voice guidance"
                accessibilityState={{ checked: voiceEnabled }}
                onPress={() => setVoiceEnabled((value) => !value)}
                style={[styles.actionButton, { borderColor: palette.line }]}
              >
                <Text style={[styles.actionText, { color: palette.ink }]}>
                  Voice {voiceEnabled ? "on" : "off"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Repeat voice guidance"
                onPress={announce}
                style={[styles.actionButton, { borderColor: palette.line }]}
              >
                <Text style={[styles.actionText, { color: palette.ink }]}>Repeat</Text>
              </Pressable>
            </View>
          </View>
        </>
      ) : (
        <>
          <View pointerEvents="none" style={styles.arrivalTint} />
          <View style={styles.arrivalContent}>
            <View style={styles.arrivalCheck}>
              <Text style={styles.arrivalCheckGlyph}>✓</Text>
            </View>
            <Text style={styles.arrivalTitle}>You&apos;ve arrived!</Text>
            <Text style={styles.arrivalDestination}>{route.params.destinationName}</Text>
            <Text style={styles.arrivalCaption}>
              Indoor directions are not available yet.
            </Text>
          </View>
          <View
            style={[
              styles.arrivalBottom,
              { paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[2] },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Return to campus home"
              onPress={() => navigation.popToTop()}
              style={[styles.arrivalDone, { backgroundColor: palette.surface }]}
            >
              <Text style={[styles.arrivalDoneText, { color: palette.brandBlue }]}>
                Done
              </Text>
            </Pressable>
          </View>
        </>
      )}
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
  closeGlyph: { fontSize: 28, lineHeight: 32 },
  estimatedTag: { borderRadius: radii.pill, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  estimatedText: { fontSize: typography.sizes.xs, fontWeight: "800" },
  layerText: { fontSize: typography.sizes.sm, fontWeight: "800" },
  recenterPill: {
    minHeight: 48,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[3],
    ...shadow,
  },
  recenterText: { fontSize: typography.sizes.sm, fontWeight: "800" },
  instructionCard: {
    position: "absolute",
    top: 84,
    left: spacing[4],
    right: spacing[4],
    zIndex: 2,
    borderRadius: radii.card,
    padding: spacing[4],
    gap: spacing[2],
    ...shadow,
  },
  instructionTitle: { fontSize: typography.sizes.xl, lineHeight: 30, fontWeight: "800" },
  instructionArrow: { fontSize: typography.sizes.xxl, lineHeight: 34, fontWeight: "800" },
  instructionDistance: { fontSize: typography.sizes.lg, fontWeight: "600" },
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    borderColor: colors.light.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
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
  destinationRow: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  metricGroup: { flex: 1, gap: spacing[1] },
  eta: { fontSize: typography.sizes.xl, fontWeight: "800" },
  distance: { fontSize: typography.sizes.sm },
  demoPill: {
    overflow: "hidden",
    borderRadius: radii.pill,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    fontSize: typography.sizes.xs,
    fontWeight: "800",
  },
  disclaimer: { fontSize: typography.sizes.xs },
  simulateButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  simulateText: { fontSize: typography.sizes.md, fontWeight: "700" },
  simulateActions: { flexDirection: "row", gap: spacing[2] },
  offRouteButton: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  offRouteText: { fontSize: typography.sizes.sm, fontWeight: "800" },
  actions: { flexDirection: "row", gap: spacing[2] },
  actionButton: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { fontSize: typography.sizes.md, fontWeight: "700" },
  arrivalTint: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    elevation: 10,
    backgroundColor: colors.light.arrivalStart,
    opacity: 0.88,
  },
  arrivalContent: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    elevation: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  },
  arrivalCheck: {
    width: 92,
    height: 92,
    borderRadius: radii.circle,
    borderWidth: 5,
    borderColor: colors.light.success,
    backgroundColor: colors.light.success,
    alignItems: "center",
    justifyContent: "center",
  },
  arrivalCheckGlyph: { color: colors.light.surface, fontSize: 56, lineHeight: 64, fontWeight: "700" },
  arrivalTitle: { color: colors.light.surface, fontSize: typography.sizes.xxl, fontWeight: "800" },
  arrivalDestination: { color: colors.light.surface, fontSize: typography.sizes.xl, fontWeight: "700" },
  arrivalCaption: { color: colors.light.surface, fontSize: typography.sizes.sm, textAlign: "center" },
  arrivalBottom: {
    position: "absolute",
    zIndex: 30,
    elevation: 30,
    left: spacing[4],
    right: spacing[4],
    bottom: 0,
  },
  arrivalDone: {
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  arrivalDoneText: { fontSize: typography.sizes.md, fontWeight: "700" },
});
