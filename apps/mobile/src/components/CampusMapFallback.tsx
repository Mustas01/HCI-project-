import { StyleSheet, View } from "react-native";
import Svg, { Circle, Polygon, Polyline } from "react-native-svg";

import type { CampusFeature, MapManifest } from "../types/api";
import { AppText } from "./AppText";
import { useAccessibility } from "../app/providers/AccessibilityProvider";

type Point = readonly [longitude: number, latitude: number];
type MapPoint = readonly [x: number, y: number];
const metersPerDegreeLatitude = 110_574;

function pairs(value: unknown): Point[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item): Point[] => {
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

function allPoints(features: CampusFeature[]): Point[] {
  return features.flatMap((feature) => pairsDeep(feature.geometry?.coordinates));
}

function pairsDeep(value: unknown): Point[] {
  if (!Array.isArray(value)) {
    return [];
  }
  if (
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  ) {
    return [[value[0], value[1]]];
  }
  return value.flatMap(pairsDeep);
}

function projected([longitude, latitude]: Point, referenceLatitude: number): MapPoint {
  return [
    longitude *
      metersPerDegreeLatitude *
      Math.cos((referenceLatitude * Math.PI) / 180),
    -latitude * metersPerDegreeLatitude,
  ];
}

function geometryPolygons(feature: CampusFeature): Point[][][] {
  const geometry = feature.geometry;
  if (!geometry) {
    return [];
  }
  if (geometry.type === "Polygon") {
    return [geometry.coordinates as Point[][]];
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates as Point[][][];
  }
  return [];
}

function geometryLines(feature: CampusFeature): Point[][] {
  const geometry = feature.geometry;
  return geometry?.type === "LineString"
    ? [geometry.coordinates as Point[]]
    : [];
}

function featureId(feature: CampusFeature): string {
  const properties = feature.properties;
  for (const key of ["building_id", "feature_id", "node_id", "edge_id"]) {
    const value = properties[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return "feature";
}

export function CampusMap({
  manifest,
  routeEdgeIds = [],
  position,
  selectedFeatureId,
  routeCoordinates = [],
  pitch: _pitch,
  bearing: _bearing,
  zoom: _zoom,
}: {
  manifest: MapManifest;
  routeEdgeIds?: readonly string[];
  position?: { x: number; y: number } | null;
  selectedFeatureId?: string;
  routeCoordinates?: readonly Point[];
  pitch?: number;
  bearing?: number;
  zoom?: number;
}) {
  const { palette, preferences } = useAccessibility();
  const routeEdges = new Set(routeEdgeIds);
  const features = [
    ...manifest.campus_boundary,
    ...manifest.facilities,
    ...manifest.entrances,
    ...manifest.buildings,
    ...manifest.network_edges,
    ...manifest.network_nodes,
  ];
  const points = allPoints(features);
  const referenceLatitude =
    points.reduce((total, point) => total + point[1], 0) /
    Math.max(points.length, 1);
  const projectedPoints = points.map((point) =>
    projected(point, referenceLatitude),
  );
  const minX = Math.min(...projectedPoints.map(([x]) => x));
  const maxX = Math.max(...projectedPoints.map(([x]) => x));
  const minY = Math.min(...projectedPoints.map(([, y]) => y));
  const maxY = Math.max(...projectedPoints.map(([, y]) => y));
  const padding = 8;
  const viewBoxX = minX - padding;
  const viewBoxY = minY - padding;
  const viewBoxWidth = Math.max(maxX - minX + padding * 2, 1);
  const viewBoxHeight = Math.max(maxY - minY + padding * 2, 1);
  const coordinateString = (point: Point) =>
    projected(point, referenceLatitude).join(",");
  const routeColor = preferences.highContrast ? "#FFFF00" : "#1677FF";
  const edgeFeatures = manifest.network_edges;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`CampusWay estimated map in EPSG:4326. ${manifest.buildings.length} hand-digitised buildings, ${manifest.facilities.length} site facilities, and ${manifest.network_nodes.length} mapped doors and gates. ${
        position
          ? "A step-derived estimate is available but is not drawn as a surveyed position."
          : ""
      }`}
      style={[
        styles.frame,
        { borderColor: palette.border, backgroundColor: palette.surface },
      ]}
    >
      <View style={[styles.mapSurface, { backgroundColor: "#E8F5EF" }]}>
        <Svg
          accessibilityElementsHidden
          importantForAccessibility="no"
          pointerEvents="none"
          viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={StyleSheet.absoluteFill}
        >
          {manifest.campus_boundary.flatMap((feature) =>
            geometryPolygons(feature).map((polygon, index) => (
              <Polygon
                key={`${featureId(feature)}-boundary-${index}`}
                points={pairs(polygon[0]).map(coordinateString).join(" ")}
                fill="#F5F8F6"
                stroke="#087A52"
                strokeWidth={2}
              />
            )),
          )}
          {manifest.facilities.flatMap((feature) =>
            geometryPolygons(feature).map((polygon, index) => (
              <Polygon
                key={`${featureId(feature)}-site-${index}`}
                points={pairs(polygon[0]).map(coordinateString).join(" ")}
                fill={feature.properties.type === "parking" ? "#F5E9CE" : "#D6E8DB"}
                stroke={palette.primary}
                strokeWidth={1.5}
              />
            )),
          )}
          {manifest.buildings.flatMap((feature) =>
            geometryPolygons(feature).map((polygon, index) => (
              <Polygon
                key={`${featureId(feature)}-building-${index}`}
                points={pairs(polygon[0]).map(coordinateString).join(" ")}
                fill={
                  featureId(feature) === selectedFeatureId
                    ? "#B7DEC9"
                    : "#DCE6E0"
                }
                stroke={
                  featureId(feature) === selectedFeatureId
                    ? palette.primary
                    : "#52635A"
                }
                strokeWidth={featureId(feature) === selectedFeatureId ? 2.5 : 1.4}
              />
            )),
          )}
          {edgeFeatures.map((edge) => {
            const edgeId = edge.properties.edge_id;
            const line = geometryLines(edge);
            if (typeof edgeId !== "string" || !line[0]) {
              return null;
            }
            return (
              <Polyline
                key={edgeId}
                points={line[0].map(coordinateString).join(" ")}
                fill="none"
                stroke={routeEdges.has(edgeId) ? routeColor : "#087A52"}
                strokeWidth={routeEdges.has(edgeId) ? 3.2 : 1.4}
                strokeDasharray={
                  edge.properties.under_roof_building
                    ? "5 3"
                    : "none"
                }
                strokeLinecap="round"
              />
            );
          })}
          {routeCoordinates.length > 1 ? (
            <Polyline
              points={routeCoordinates.map(coordinateString).join(" ")}
              fill="none"
              stroke={preferences.highContrast ? "#FFFF00" : "#1677FF"}
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {manifest.network_nodes.map((node) => {
            const coordinates = pairs(node.geometry?.coordinates)[0];
            const nodeId = node.properties.node_id;
            if (!coordinates || typeof nodeId !== "string") {
              return null;
            }
            const [cx, cy] = projected(coordinates, referenceLatitude);
            const isEntrance = node.properties.node_type === "entrance";
            return (
              <Circle
                key={nodeId}
                cx={cx}
                cy={cy}
                r={isEntrance ? 2.2 : 1.25}
                fill={isEntrance ? "#F5A623" : palette.primary}
                stroke="#FFFFFF"
                strokeWidth={0.7}
              />
            );
          })}
        </Svg>
      </View>
      <View style={styles.legend}>
        <AppText variant="caption">Buildings and site features: hand-digitised, estimated</AppText>
        <AppText variant="caption">
          Green/blue lines: hand-drawn walking network · not field-verified
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: 14,
  },
  mapSurface: {
    width: "100%",
    aspectRatio: 1.18,
  },
  legend: {
    gap: 5,
    padding: 10,
  },
});
