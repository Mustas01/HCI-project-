import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Canvas } from "@react-three/fiber";

import type { GeographicCoordinate } from "@lku/campus-data";
import { getProof3DCenter, Proof3DScene } from "./Proof3DScene";
import type { ProofCameraPreset } from "./proofCameraPresets";
import { colors, typography } from "../theme/tokens";
import type { MapManifest } from "../types/api";

export type Proof3DMapProps = {
  manifest: MapManifest;
  preset?: ProofCameraPreset;
  twoD?: boolean;
  routeCoordinates?: readonly GeographicCoordinate[];
  routeEdgeIds?: readonly string[];
  routeProgressM?: number;
  userCoordinate?: GeographicCoordinate;
  positionUncertaintyM?: number;
  selectedFeatureId?: string;
  highContrast?: boolean;
  dark?: boolean;
  lite?: boolean;
  showGateMarkers?: boolean;
};

type ProjectedLabel = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
};

export function Proof3DMap({
  manifest,
  preset = "home",
  twoD = false,
  routeCoordinates = [],
  routeEdgeIds = [],
  routeProgressM = 0,
  userCoordinate,
  positionUncertaintyM = 6,
  selectedFeatureId,
  highContrast = false,
  dark = false,
  lite = false,
  showGateMarkers = false,
}: Proof3DMapProps) {
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const target = getProof3DCenter(manifest, routeCoordinates);
  return (
    <View style={styles.container} pointerEvents="box-none">
      <Canvas
        camera={{
          fov: 48,
          far: 1200,
          near: 0.1,
          position: [target[0], target[1] + 181, target[2] + 258],
        }}
        dpr={[1, 2]}
        frameloop={preset === "navigation" ? "always" : "demand"}
        gl={{ preserveDrawingBuffer: true }}
        style={StyleSheet.absoluteFill}
      >
        <Proof3DScene
          manifest={manifest}
          preset={preset}
          twoD={twoD}
          routeCoordinates={routeCoordinates}
          routeEdgeIds={routeEdgeIds}
          routeProgressM={routeProgressM}
          userCoordinate={userCoordinate}
          positionUncertaintyM={positionUncertaintyM}
          selectedFeatureId={selectedFeatureId}
          highContrast={highContrast}
          dark={dark}
          lite={lite}
          showGateMarkers={showGateMarkers}
          onLabelsChange={setLabels}
        />
      </Canvas>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.labelsOverlay]}
      >
        {labels.map((label) => (
          <Text
            key={label.id}
            numberOfLines={2}
            style={[
              styles.label,
              {
                left: label.x,
                top: label.y,
                width: label.width,
                color: dark ? colors.dark.ink : colors.light.ink,
                backgroundColor: dark ? colors.dark.surface : colors.light.surface,
              },
            ]}
          >
            {label.name}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.light.appBackground,
    overflow: "hidden",
  },
  label: {
    position: "absolute",
    textAlign: "center",
    zIndex: 2,
    transform: [{ translateX: -50 }, { translateY: -12 }],
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: typography.sizes.xs,
    fontWeight: "600",
    overflow: "hidden",
  },
  labelsOverlay: {
    zIndex: 1,
    elevation: 1,
  },
});
