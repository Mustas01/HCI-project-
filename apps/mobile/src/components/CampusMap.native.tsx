import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
  ViewAnnotation,
  type StyleSpecification,
} from "@maplibre/maplibre-react-native";

import type { CampusFeature, MapManifest } from "../types/api";
import { AppText } from "./AppText";
import { CampusMap as CampusMapFallback } from "./CampusMapFallback";
import { useAccessibility } from "../app/providers/AccessibilityProvider";
import {
  campusMapCenter,
  toCampusMapCollection,
} from "./CampusMapGeoJSON";

type Point = readonly [longitude: number, latitude: number];
type CampusMapProps = {
  manifest: MapManifest;
  routeEdgeIds?: readonly string[];
  position?: { x: number; y: number } | null;
  selectedFeatureId?: string;
  routeCoordinates?: readonly Point[];
  pitch?: number;
  bearing?: number;
  zoom?: number;
};

const localStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "local-background",
      type: "background",
      paint: { "background-color": "#EEF2EC" },
    },
  ],
};

function featureId(feature: CampusFeature): string | null {
  for (const key of ["building_id", "feature_id", "node_id", "edge_id"]) {
    const value = feature.properties[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return null;
}

export function CampusMap({
  manifest,
  routeEdgeIds = [],
  position,
  selectedFeatureId,
  routeCoordinates = [],
  pitch = 55,
  bearing = 30,
  zoom = 18.5,
}: CampusMapProps) {
  const { palette, preferences } = useAccessibility();
  const [mapError, setMapError] = useState<string | null>(null);
  const center = campusMapCenter([
    ...manifest.campus_boundary,
    ...manifest.facilities,
    ...manifest.buildings,
  ]);
  const routeIdSet = useMemo(() => new Set(routeEdgeIds), [routeEdgeIds]);
  const routeFeatures = useMemo(() => {
    if (routeCoordinates.length > 1) {
      return [
        {
          type: "Feature" as const,
          id: "planned-route",
          geometry: {
            type: "LineString" as const,
            coordinates: routeCoordinates,
          },
          properties: { edge_id: "planned-route" },
        },
      ];
    }
    return manifest.network_edges.filter((feature) => {
      const id = featureId(feature);
      return id !== null && routeIdSet.has(id);
    });
  }, [manifest.network_edges, routeCoordinates, routeIdSet]);
  const boundary = useMemo(
    () => toCampusMapCollection(manifest.campus_boundary, "boundary"),
    [manifest.campus_boundary],
  );
  const facilities = useMemo(
    () => toCampusMapCollection(manifest.facilities, "facility"),
    [manifest.facilities],
  );
  const buildings = useMemo(
    () =>
      toCampusMapCollection(
        manifest.buildings,
        "building",
        selectedFeatureId,
      ),
    [manifest.buildings, selectedFeatureId],
  );
  const network = useMemo(
    () => toCampusMapCollection(manifest.network_edges, "network"),
    [manifest.network_edges],
  );
  const nodes = useMemo(
    () =>
      toCampusMapCollection(
        [...manifest.entrances, ...manifest.network_nodes],
        "node",
      ),
    [manifest.entrances, manifest.network_nodes],
  );
  const route = useMemo(
    () => toCampusMapCollection(routeFeatures, "route"),
    [routeFeatures],
  );
  const routeColor = preferences.highContrast ? "#FFFF00" : "#1677FF";

  if (mapError) {
    return (
      <View>
        <AppText accessibilityLiveRegion="polite">
          {mapError} Showing the local 2D map instead.
        </AppText>
        <CampusMapFallback
          manifest={manifest}
          routeEdgeIds={routeEdgeIds}
          position={position}
          selectedFeatureId={selectedFeatureId}
          routeCoordinates={routeCoordinates}
        />
      </View>
    );
  }

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Estimated campus map. ${manifest.buildings.length} buildings and ${manifest.network_edges.length} hand-drawn network sections. Map data is not field-verified.${
        position ? " Position evidence is not displayed as a surveyed location." : ""
      }`}
      style={[
        styles.frame,
        { borderColor: palette.border, backgroundColor: palette.surface },
      ]}
    >
      <View style={styles.mapSurface}>
        <MapLibreMap
          style={StyleSheet.absoluteFill}
          mapStyle={localStyle}
          compass
          logo={false}
          attribution={false}
          androidView="texture"
          onDidFailLoadingMap={() => {
            setMapError("MapLibre could not load the bundled local map style.");
          }}
        >
          <Camera
            initialViewState={{
              center,
              zoom,
              pitch,
              bearing,
            }}
          />
          <GeoJSONSource id="campus-boundary" data={boundary}>
            <Layer
              id="boundary-fill"
              type="fill"
              style={{
                fillColor: "#D9ECD2",
                fillOpacity: 0.6,
                fillOutlineColor: "#087A52",
              }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="campus-facilities" data={facilities}>
            <Layer
              id="facility-fill"
              type="fill"
              style={{
                fillColor: "#E6E8EB",
                fillOpacity: 0.9,
                fillOutlineColor: "#52635A",
              }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="campus-buildings" data={buildings}>
            <Layer
              id="building-extrusions"
              type="fill-extrusion"
              style={{
                fillExtrusionColor: [
                  "case",
                  ["==", ["get", "selected"], true],
                  preferences.highContrast ? "#FFFF00" : "#9ABCF7",
                  "#D0D5DD",
                ],
                fillExtrusionHeight: [
                  "to-number",
                  ["get", "height_m"],
                  3,
                ],
                fillExtrusionBase: 0,
                fillExtrusionOpacity: 0.95,
              }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="campus-network" data={network}>
            <Layer
              id="network-lines"
              type="line"
              style={{
                lineColor: "#087A52",
                lineWidth: 2,
                lineOpacity: 0.8,
                lineDasharray: [1, 0],
                lineCap: "round",
                lineJoin: "round",
              }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="campus-nodes" data={nodes}>
            <Layer
              id="node-points"
              type="circle"
              style={{
                circleColor: "#F5A623",
                circleRadius: 4,
                circleStrokeColor: "#FFFFFF",
                circleStrokeWidth: 1.5,
              }}
            />
          </GeoJSONSource>
          {buildings.features.map((feature, index) => {
            const label = feature.properties?.display_name;
            const geometry = feature?.geometry;
            if (
              typeof label !== "string" ||
              !geometry ||
              (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")
            ) {
              return null;
            }
            const coordinates =
              geometry.type === "Polygon"
                ? geometry.coordinates[0]
                : geometry.coordinates[0]?.[0];
            if (!coordinates?.length) {
              return null;
            }
            const centerLongitude =
              coordinates.reduce((sum, point) => sum + point[0], 0) /
              coordinates.length;
            const centerLatitude =
              coordinates.reduce((sum, point) => sum + point[1], 0) /
              coordinates.length;
            return (
              <ViewAnnotation
                key={String(feature.id ?? index)}
                lngLat={[centerLongitude, centerLatitude]}
                anchor="center"
              >
                <View
                  pointerEvents="none"
                  style={[
                    styles.label,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    style={{ color: palette.text, fontWeight: "700" }}
                  >
                    {label}
                  </AppText>
                </View>
              </ViewAnnotation>
            );
          })}
          <GeoJSONSource id="planned-route" data={route}>
            <Layer
              id="planned-route-line"
              type="line"
              style={{
                lineColor: routeColor,
                lineWidth: 5,
                lineOpacity: 1,
                lineCap: "round",
                lineJoin: "round",
              }}
            />
          </GeoJSONSource>
        </MapLibreMap>
      </View>
      <View style={styles.legend}>
        <AppText variant="caption">
          Map data is estimated and not field-verified. No external map tiles are used.
        </AppText>
        <AppText variant="caption">
          3D heights are illustrative only; dashed/covered paths are not indoor directions.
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
  label: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
});
