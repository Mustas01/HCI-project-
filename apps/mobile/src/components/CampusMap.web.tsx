import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import type { CSSProperties } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMapInstance, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import type { CampusFeature, MapManifest } from "../types/api";
import { AppText } from "./AppText";
import { useAccessibility } from "../app/providers/AccessibilityProvider";
import { campusMapCenter, toCampusMapCollection } from "./CampusMapGeoJSON";

type Point = readonly [longitude: number, latitude: number];

const localStyle: StyleSpecification = {
  version: 8,
  name: "campus",
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#EBEFE9" },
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

maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

export function CampusMap({
  manifest,
  routeEdgeIds = [],
  position,
  selectedFeatureId,
  routeCoordinates = [],
  pitch = 55,
  bearing = 30,
  zoom = 18.5,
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMapInstance | null>(null);
  const center = useMemo(
    () =>
      campusMapCenter([
        ...manifest.campus_boundary,
        ...manifest.facilities,
        ...manifest.buildings,
      ]),
    [manifest.campus_boundary, manifest.facilities, manifest.buildings],
  );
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
  const collections = useMemo(
    () => ({
      boundary: toCampusMapCollection(manifest.campus_boundary, "boundary"),
      facilities: toCampusMapCollection(manifest.facilities, "facility"),
      buildings: toCampusMapCollection(manifest.buildings, "building", selectedFeatureId),
      network: toCampusMapCollection(manifest.network_edges, "network"),
      nodes: toCampusMapCollection([...manifest.entrances, ...manifest.network_nodes], "node"),
      route: toCampusMapCollection(routeFeatures, "route"),
    }),
    [manifest, routeFeatures, selectedFeatureId],
  );
  const routeColor = preferences.highContrast ? "#FFFF00" : "#1677FF";

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new maplibregl.Map({
      container,
      style: localStyle,
      center,
      zoom,
      pitch,
      bearing,
      attributionControl: false,
      maxPitch: 85,
    });
    mapRef.current = map;

    map.once("load", () => {
      const addSource = (id: string, data: GeoJSON.FeatureCollection) => {
        map.addSource(id, { type: "geojson", data });
        const source = map.getSource(id);
        if (!(source instanceof maplibregl.GeoJSONSource)) {
          throw new Error(`Map source "${id}" did not initialize.`);
        }
        return source;
      };
      addSource("campus-boundary", collections.boundary);
      addSource("campus-facilities", collections.facilities);
      addSource("campus-buildings", collections.buildings);
      addSource("campus-network", collections.network);
      addSource("campus-nodes", collections.nodes);
      addSource("planned-route", collections.route);
      map.addLayer({ id: "boundary-fill", type: "fill", source: "campus-boundary", paint: { "fill-color": "#D9ECD2", "fill-opacity": 0.6, "fill-outline-color": "#087A52" } });
      map.addLayer({ id: "facility-fill", type: "fill", source: "campus-facilities", paint: { "fill-color": "#E6E8EB", "fill-opacity": 0.9, "fill-outline-color": "#52635A" } });
      map.addLayer({
        id: "building-extrusions",
        type: "fill-extrusion",
        source: "campus-buildings",
        paint: {
          "fill-extrusion-color": ["case", ["==", ["get", "selected"], true], preferences.highContrast ? "#FFFF00" : "#9ABCF7", "#D0D5DD"],
          "fill-extrusion-height": ["to-number", ["get", "height_m"], 3],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.95,
        },
      });
      map.addLayer({ id: "network-lines", type: "line", source: "campus-network", paint: { "line-color": "#087A52", "line-width": 2, "line-opacity": 0.8 }, layout: { "line-cap": "round", "line-join": "round" } });
      map.addLayer({ id: "node-points", type: "circle", source: "campus-nodes", paint: { "circle-color": "#F5A623", "circle-radius": 4, "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 1.5 } });
      map.addLayer({ id: "planned-route-line", type: "line", source: "planned-route", paint: { "line-color": routeColor, "line-width": 5 }, layout: { "line-cap": "round", "line-join": "round" } });
    });
    return () => {
      map.remove();
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [center, pitch, bearing, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const sourceData: Record<string, GeoJSON.FeatureCollection> = {
      "campus-boundary": collections.boundary,
      "campus-facilities": collections.facilities,
      "campus-buildings": collections.buildings,
      "campus-network": collections.network,
      "campus-nodes": collections.nodes,
      "planned-route": collections.route,
    };
    for (const [id, data] of Object.entries(sourceData)) {
      const source = map.getSource(id);
      if (source instanceof maplibregl.GeoJSONSource) source.setData(data);
    }
  }, [collections, routeColor]);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Estimated 3D campus map. ${manifest.buildings.length} buildings and ${manifest.network_edges.length} hand-drawn network sections. 3D heights are illustrative.`}
      style={[styles.frame, { borderColor: palette.border, backgroundColor: palette.surface }]}
    >
      <div ref={containerRef} style={styles.mapSurface as CSSProperties} />
      {position ? <View style={styles.positionNotice}><AppText variant="caption">Position evidence is separate and not displayed as surveyed.</AppText></View> : null}
      <View style={styles.legend}>
        <AppText variant="caption">Map data is estimated and not field-verified. 3D heights are illustrative only.</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", overflow: "hidden", borderWidth: 1, borderRadius: 14 },
  mapSurface: { width: "100%", height: "52vh", minHeight: 360, maxHeight: 520 },
  legend: { gap: 5, padding: 10 },
  positionNotice: { paddingHorizontal: 10, paddingTop: 8 },
});
