import {
  Image,
  ImageBackground,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Circle, Polygon, Polyline } from "react-native-svg";

import type { CampusFeature, MapManifest } from "../types/api";
import { AppText } from "./AppText";
import { useAccessibility } from "../app/providers/AccessibilityProvider";

const sourceImage = require("../../assets/campus-layout.jpg") as number;
const grayscaleImage =
  require("../../assets/campus-layout-grayscale.jpg") as number;
const sepiaImage = require("../../assets/campus-layout-sepia.jpg") as number;
const imageSize = Image.resolveAssetSource(sourceImage);
const localMetresPerPixel = 0.1379;
const mapWidth = imageSize?.width ?? 1152;
const mapHeight = imageSize?.height ?? 864;

function properties(feature: CampusFeature) {
  return feature.properties;
}

function pairs(value: unknown): Array<readonly [number, number]> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item): Array<readonly [number, number]> => {
    if (
      Array.isArray(item) &&
      typeof item[0] === "number" &&
      typeof item[1] === "number"
    ) {
      return [[item[0], item[1]]];
    }
    return [];
  });
}

function toImageCoordinate([x, y]: readonly [number, number]) {
  return [x / localMetresPerPixel, mapHeight - y / localMetresPerPixel] as const;
}

function pointString(coordinates: unknown): string {
  return pairs(coordinates)
    .map((coordinate) => toImageCoordinate(coordinate).join(","))
    .join(" ");
}

function outerBuildingRings(feature: CampusFeature): string[] {
  const geometry = feature.geometry;
  if (!geometry) {
    return [];
  }
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)
        ? geometry.coordinates
        : [];
  return polygons.flatMap((polygon) => {
    if (!Array.isArray(polygon) || !polygon[0]) {
      return [];
    }
    const ring = pointString(polygon[0]);
    return ring ? [ring] : [];
  });
}

export function CampusMap({
  manifest,
  routeEdgeIds = [],
  position,
}: {
  manifest: MapManifest;
  routeEdgeIds?: readonly string[];
  position?: { x: number; y: number } | null;
}) {
  const { palette, preferences } = useAccessibility();
  const routeEdges = new Set(routeEdgeIds);
  const mapImage =
    preferences.colorFilter === "grayscale"
      ? grayscaleImage
      : preferences.colorFilter === "sepia"
        ? sepiaImage
        : sourceImage;
  const graphColor =
    preferences.highContrast
      ? "#FFFFFF"
      : preferences.colorFilter === "grayscale"
        ? "#333333"
        : preferences.colorFilter === "sepia"
          ? "#75502B"
          : "#16718A";
  const routeColor =
    preferences.highContrast
      ? "#FFFF00"
      : preferences.colorFilter === "grayscale"
        ? "#000000"
        : preferences.colorFilter === "sepia"
          ? "#8A3C1D"
          : "#D04A25";
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Campus map in local drawing metres. ${manifest.network_nodes.length} mapped network waypoints. GPS is unavailable until campus is georeferenced.`}
      style={[
        styles.frame,
        { borderColor: palette.border, backgroundColor: palette.surface },
      ]}
    >
      <ImageBackground
        source={mapImage}
        resizeMode="stretch"
        imageStyle={styles.backgroundImage}
        style={styles.mapSurface}
      >
        <Svg
          accessibilityElementsHidden
          importantForAccessibility="no"
          pointerEvents="none"
          viewBox={`0 0 ${mapWidth} ${mapHeight}`}
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          {manifest.buildings.flatMap((building) =>
            outerBuildingRings(building).map((points, index) => (
              <Polygon
                key={`${String(properties(building).building_id)}-${index}`}
                points={points}
                fill="rgba(40,52,60,0.12)"
                stroke={palette.text}
                strokeOpacity={0.45}
                strokeWidth={2}
              />
            )),
          )}
          {manifest.network_edges.map((edge) => {
            const edgeId = properties(edge).edge_id;
            const points = pointString(edge.geometry?.coordinates);
            if (typeof edgeId !== "string" || !points) {
              return null;
            }
            return (
              <Polyline
                key={edgeId}
                points={points}
                fill="none"
                stroke={routeEdges.has(edgeId) ? routeColor : graphColor}
                strokeWidth={routeEdges.has(edgeId) ? 7 : 4}
                strokeDasharray={
                  properties(edge).verification_status === "approved"
                    ? undefined
                    : "7 5"
                }
                strokeLinecap="round"
              />
            );
          })}
          {manifest.network_nodes.map((node) => {
            const point = properties(node);
            const x = point.local_x;
            const y = point.local_y;
            const id = point.node_id;
            if (
              typeof id !== "string" ||
              typeof x !== "number" ||
              typeof y !== "number"
            ) {
              return null;
            }
            const [cx, cy] = toImageCoordinate([x, y]);
            return (
              <Circle
                key={id}
                cx={cx}
                cy={cy}
                r={8}
                fill={palette.surface}
                stroke={palette.primary}
                strokeWidth={4}
              />
            );
          })}
          {position ? (
            <Circle
              cx={position.x / localMetresPerPixel}
              cy={mapHeight - position.y / localMetresPerPixel}
              r={12}
              fill={palette.warning}
              stroke={palette.text}
              strokeWidth={4}
            />
          ) : null}
        </Svg>
      </ImageBackground>
      <View style={styles.legend}>
        <AppText variant="caption">Dashed line: unverified path</AppText>
        <AppText variant="caption">Solid line: planned route</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: 16,
  },
  mapSurface: {
    width: "100%",
    aspectRatio: mapWidth / mapHeight,
  },
  backgroundImage: {
    opacity: 0.8,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    padding: 10,
  },
});
