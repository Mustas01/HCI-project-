import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useCampus } from "../../app/providers/CampusProvider";
import { useAccessibility } from "../../app/providers/AccessibilityProvider";
import type { RootStackParamList } from "../../app/navigation/RootStackParamList";
import { Proof3DMap } from "../../components/Proof3DMap";
import { colors, radii, shadow, spacing, typography } from "../../theme/tokens";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { snapshot, loading, error, refresh } = useCampus();
  const { preferences } = useAccessibility();
  const insets = useSafeAreaInsets();
  const dark = preferences.darkMode;
  const [twoD, setTwoD] = useState(false);
  const palette = preferences.highContrast
    ? colors.highContrast
    : dark
      ? colors.dark
      : colors.light;

  if (!snapshot) {
    return (
      <View style={[styles.loading, { backgroundColor: palette.appBackground }]}>
        {loading ? (
          <ActivityIndicator accessibilityLabel="Loading bundled campus data" />
        ) : (
          <>
            <Text style={{ color: palette.ink, fontSize: typography.sizes.md }}>
              {error ?? "The bundled campus map could not be loaded."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading campus data"
              onPress={() => void refresh()}
              style={[styles.retryButton, { backgroundColor: palette.brandBlue }]}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Proof3DMap
        manifest={snapshot.manifest}
        preset="home"
        twoD={twoD}
        highContrast={preferences.highContrast}
        dark={dark}
        lite={false}
      />
      <View
        pointerEvents="box-none"
        style={[
          styles.topControls,
          { paddingTop: Math.max(insets.top, spacing[3]) + spacing[2] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search campus locations"
          onPress={() => navigation.navigate("Search")}
          style={[
            styles.searchPill,
            {
              backgroundColor: palette.surface,
              borderColor: palette.line,
            },
          ]}
        >
          <Text style={[styles.searchGlyph, { color: palette.secondary }]} accessibilityElementsHidden>
            ⌕
          </Text>
          <Text style={[styles.searchText, { color: palette.secondary }]}>
            Search a location…
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open accessibility and map settings"
          onPress={() => navigation.navigate("Settings")}
          style={[
            styles.roundButton,
            { backgroundColor: palette.surface, borderColor: palette.line },
          ]}
        >
          <Text style={[styles.layerGlyph, { color: palette.brandBlue }]}>☷</Text>
        </Pressable>
      </View>
      <View
        style={[
          styles.bottomArea,
          {
            paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[2],
          },
        ]}
      >
        <View
          style={[
            styles.destinationCard,
            { backgroundColor: palette.surface, borderColor: palette.line },
          ]}
        >
          <View style={styles.cardCopy}>
            <Text style={[styles.cardTitle, { color: palette.ink }]}>
              Where do you want to go?
            </Text>
            <Text style={[styles.cardSubtitle, { color: palette.secondary }]}>
              e.g. Library, Lab 3, Studio 5
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a campus destination"
            onPress={() => navigation.navigate("Search")}
            style={[styles.goButton, { backgroundColor: palette.brandBlue }]}
          >
            <Text style={styles.goGlyph}>→</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={twoD ? "Switch to three-dimensional map" : "Switch to two-dimensional map"}
          onPress={() => setTwoD((value) => !value)}
          style={[
            styles.mapButton,
            { backgroundColor: palette.surface, borderColor: palette.line },
          ]}
        >
          <Text style={[styles.mapButtonGlyph, { color: palette.brandBlue }]}>
            {twoD ? "3D" : "2D"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden", backgroundColor: colors.light.appBackground },
  loading: {
    flex: 1,
    gap: spacing[4],
    alignItems: "center",
    justifyContent: "center",
    padding: spacing[6],
  },
  retryButton: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    borderRadius: radii.pill,
  },
  retryText: {
    color: colors.light.surface,
    fontSize: typography.sizes.md,
    fontWeight: "700",
  },
  topControls: {
    position: "absolute",
    top: 0,
    left: spacing[4],
    right: spacing[4],
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    zIndex: 2,
  },
  searchPill: {
    flex: 1,
    minHeight: 54,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing[4],
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    ...shadow,
  },
  searchGlyph: { fontSize: 24, lineHeight: 28 },
  searchText: { flex: 1, fontSize: typography.sizes.md },
  roundButton: {
    width: 52,
    height: 52,
    borderWidth: 1,
    borderRadius: radii.circle,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  layerGlyph: { fontSize: 24, fontWeight: "700" },
  bottomArea: {
    position: "absolute",
    bottom: 0,
    left: spacing[3],
    right: spacing[3],
    alignItems: "flex-end",
    zIndex: 2,
  },
  destinationCard: {
    alignSelf: "stretch",
    minHeight: 100,
    padding: spacing[4],
    borderWidth: 1,
    borderRadius: radii.sheet,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    ...shadow,
  },
  cardCopy: { flex: 1, gap: spacing[1] },
  cardTitle: { fontSize: typography.sizes.lg, fontWeight: "700" },
  cardSubtitle: { fontSize: typography.sizes.sm },
  goButton: {
    width: 48,
    height: 48,
    borderRadius: radii.circle,
    alignItems: "center",
    justifyContent: "center",
  },
  goGlyph: { color: colors.light.surface, fontSize: 28, fontWeight: "700" },
  mapButton: {
    marginBottom: spacing[2],
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.circle,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  mapButtonGlyph: { fontSize: 24, fontWeight: "700" },
});
