import { useEffect } from "react";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  demoNetwork,
  navigationDestinations,
  routeToNavigationDestination,
} from "@lku/campus-data";
import { useCampus } from "../../app/providers/CampusProvider";
import { Proof3DMap } from "../../components/Proof3DMap";
import { proof3DLayerList } from "../../components/Proof3DScene";
import {
  proofCameraPresets,
  type ProofCameraPreset,
} from "../../components/proofCameraPresets";
import { colors } from "../../theme/tokens";

export function Proof3DScreen() {
  const { snapshot, loading, error } = useCampus();
  const [twoD, setTwoD] = useState(false);
  const preset: ProofCameraPreset = useMemo(() => {
    if (Platform.OS !== "web") return "home";
    const requested = new URLSearchParams(window.location.search).get("preset");
    return requested === "routePreview" || requested === "navigation"
      ? requested
      : "home";
  }, []);
  const routeCoordinates = useMemo(() => {
    if (preset === "home") return [];
    const entrance = demoNetwork.nodes.find((node) => node.feature_id === "ENT-1");
    const destination = navigationDestinations.find(
      (item) => item.id === "BLK-E",
    );
    if (!entrance || !destination) {
      throw new Error("The supplied ENT-1 or Library destination is missing.");
    }
    const route = routeToNavigationDestination(
      [entrance.longitude, entrance.latitude],
      destination,
    );
    if (!route) {
      throw new Error("The supplied network has no route from ENT-1 to the Library.");
    }
    return route.coordinates;
  }, [preset]);

  useEffect(() => {
    console.info("Gate 2 map layers", proof3DLayerList);
  }, []);

  if (!snapshot) {
    return (
      <View style={styles.loading}>
        {loading ? <ActivityIndicator accessibilityLabel="Loading campus data" /> : null}
        {!loading ? (
          <Text style={styles.error}>
            {error ?? "Campus data is unavailable for the 3D proof."}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Proof3DMap
        manifest={snapshot.manifest}
        preset={preset}
        twoD={twoD}
        routeCoordinates={routeCoordinates}
      />
      <View pointerEvents="none" style={styles.badge}>
        <Text style={styles.badgeText}>
          {preset === "home" ? "Home" : preset === "routePreview" ? "Route preview" : "Navigation"}
          {" · "}
          {twoD ? 0 : proofCameraPresets[preset].pitch}° ·{" "}
          {preset === "home" ? "supplied building heights" : "estimated route"}
        </Text>
      </View>
      {preset !== "home" ? (
        <View pointerEvents="none" style={styles.estimateBadge}>
          <Text style={styles.estimateText}>
            Demonstration route · not a verified walking path
          </Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={twoD ? "Switch to 3D view" : "Switch to 2D view"}
        onPress={() => setTwoD((current) => !current)}
        style={styles.layerButton}
      >
        <Text style={styles.layerButtonText}>{twoD ? "3D" : "2D"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.light.appBackground,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.light.appBackground,
  },
  error: {
    color: colors.light.danger,
    fontSize: 16,
  },
  badge: {
    position: "absolute",
    top: 16,
    left: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.light.surface,
  },
  badgeText: {
    color: colors.light.ink,
    fontSize: 14,
    fontWeight: "600",
  },
  estimateBadge: {
    position: "absolute",
    top: 60,
    left: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.light.warningSurface,
  },
  estimateText: {
    color: colors.light.warningText,
    fontSize: 12,
    fontWeight: "700",
  },
  layerButton: {
    position: "absolute",
    zIndex: 10,
    top: 16,
    right: 16,
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: colors.light.surface,
  },
  layerButtonText: {
    color: colors.light.brandBlue,
    fontWeight: "700",
    fontSize: 16,
  },
});
