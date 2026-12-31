import { useColorScheme } from "react-native";
import { Proof3DMap } from "./Proof3DMap";
import type { GeographicCoordinate } from "@lku/campus-data";
import type { MapManifest } from "../types/api";
import { useAccessibility } from "../app/providers/AccessibilityProvider";
import type { ProofCameraPreset } from "./proofCameraPresets";

export function CampusMap3D({
  manifest,
  routeEdgeIds = [],
  selectedFeatureId,
  routeCoordinates = [],
  position,
}: {
  manifest: MapManifest;
  routeEdgeIds?: readonly string[];
  position?: {
    routeProgressM: number;
    uncertaintyRadiusM: number;
  } | null;
  selectedFeatureId?: string;
  routeCoordinates?: readonly GeographicCoordinate[];
}) {
  const { preferences } = useAccessibility();
  const dark = useColorScheme() === "dark";
  const preset: ProofCameraPreset =
    position || routeCoordinates.length || routeEdgeIds.length
      ? "navigation"
      : "home";
  return (
    <Proof3DMap
      manifest={manifest}
      preset={preset}
      routeCoordinates={routeCoordinates}
      routeEdgeIds={routeEdgeIds}
      routeProgressM={position?.routeProgressM ?? 0}
      positionUncertaintyM={position?.uncertaintyRadiusM ?? 6}
      selectedFeatureId={selectedFeatureId}
      highContrast={preferences.highContrast}
      dark={dark}
    />
  );
}
