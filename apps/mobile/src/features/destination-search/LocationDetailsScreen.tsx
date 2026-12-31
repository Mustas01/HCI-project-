import { useMemo } from "react";
import {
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

import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { Proof3DMap } from "../../components/Proof3DMap";
import { colors, radii, shadow, spacing, typography } from "../../theme/tokens";

type Props = NativeStackScreenProps<RootStackParamList, "LocationDetails">;

export function LocationDetailsScreen({ navigation, route }: Props) {
  const { snapshot } = useCampus();
  const { preferences } = useAccessibility();
  const insets = useSafeAreaInsets();
  const dark = preferences.darkMode;
  const destination = getNavigationDestination(route.params.locationId);
  const origin = demoNetwork.nodes.find((node) => node.feature_id === "ENT-1");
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

  if (!snapshot || !destination) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: palette.appBackground }]}>
        <Text style={{ color: palette.ink }}>
          This destination is not present in bundled campus data.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {plannedRoute ? (
        <Proof3DMap
          manifest={snapshot.manifest}
          preset="routePreview"
          routeCoordinates={plannedRoute.coordinates}
          selectedFeatureId={destination.buildingId}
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
          accessibilityLabel="Back to campus search"
          onPress={() => navigation.goBack()}
          style={[styles.roundButton, { backgroundColor: palette.surface }]}
        >
          <Text style={[styles.backGlyph, { color: palette.ink }]}>‹</Text>
        </Pressable>
        <Text style={[styles.header, { color: palette.ink, backgroundColor: palette.surface }]}>
          Destination details
        </Text>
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
        <Text style={[styles.name, { color: palette.ink }]}>{destination.name}</Text>
        <Text style={[styles.secondary, { color: palette.secondary }]}>
          {destination.kind === "room" ? "Room" : "Building"} · {destination.buildingId}
          {destination.floor ? ` · ${destination.floor}` : ""}
        </Text>
        <Text style={[styles.disclaimer, { color: palette.warningText, backgroundColor: palette.warningSurface }]}>
          Demonstration route, not a verified walking path
        </Text>
        <Text style={[styles.secondary, { color: palette.secondary }]}>
          {destination.doorIds.length
            ? "Destination doors are estimated from the supplied network."
            : "No mapped destination door; indoor directions are unavailable."}
        </Text>
        {plannedRoute ? (
          <Text style={[styles.metric, { color: palette.ink }]}>
            {plannedRoute.estimatedMinutes} min · {plannedRoute.distanceM.toFixed(0)} m
          </Text>
        ) : (
          <Text style={[styles.secondary, { color: palette.secondary }]}>
            No estimated route is available for this location.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Show route options to ${destination.name}`}
          disabled={!plannedRoute}
          onPress={() =>
            navigation.navigate("RoutePreview", {
              originCheckpointCode: "ENT-1",
              destinationNodeId: destination.id,
              destinationName: destination.name,
            })
          }
          style={[
            styles.actionButton,
            { backgroundColor: palette.brandBlue, opacity: plannedRoute ? 1 : 0.6 },
          ]}
        >
          <Text style={[styles.actionText, { color: palette.surface }]}>
            Route options
          </Text>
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
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.circle,
    ...shadow,
  },
  backGlyph: { fontSize: 34, lineHeight: 38 },
  header: {
    maxWidth: "74%",
    borderRadius: radii.pill,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    fontSize: typography.sizes.md,
    fontWeight: "700",
    overflow: "hidden",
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
  name: { fontSize: typography.sizes.xl, fontWeight: "800" },
  secondary: { fontSize: typography.sizes.sm },
  disclaimer: {
    alignSelf: "flex-start",
    borderRadius: radii.chip,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    fontSize: typography.sizes.xs,
    fontWeight: "800",
    overflow: "hidden",
  },
  metric: { fontSize: typography.sizes.lg, fontWeight: "800" },
  actionButton: {
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { fontSize: typography.sizes.md, fontWeight: "700" },
});
