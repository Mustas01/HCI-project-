import type { CampusFeature } from "../types/api";

type Position = GeoJSON.Position;

function isPosition(value: unknown): value is Position {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.every((coordinate) => typeof coordinate === "number")
  );
}

function positionList(value: unknown): Position[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const positions: Position[] = [];
  for (const item of value) {
    if (!isPosition(item)) {
      return null;
    }
    positions.push(item);
  }
  return positions;
}

function positionGroups(value: unknown): Position[][] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const result: Position[][] = [];
  for (const item of value) {
    const positions = positionList(item);
    if (!positions) {
      return null;
    }
    result.push(positions);
  }
  return result;
}

function parseGeometry(feature: CampusFeature): GeoJSON.Geometry | null {
  const geometry = feature.geometry;
  if (!geometry) {
    return null;
  }
  switch (geometry.type) {
    case "Point":
      return isPosition(geometry.coordinates)
        ? { type: "Point", coordinates: geometry.coordinates }
        : null;
    case "MultiPoint": {
      const coordinates = positionList(geometry.coordinates);
      return coordinates ? { type: "MultiPoint", coordinates } : null;
    }
    case "LineString": {
      const coordinates = positionList(geometry.coordinates);
      return coordinates ? { type: "LineString", coordinates } : null;
    }
    case "MultiLineString": {
      const coordinates = positionGroups(geometry.coordinates);
      return coordinates ? { type: "MultiLineString", coordinates } : null;
    }
    case "Polygon": {
      const coordinates = positionGroups(geometry.coordinates);
      return coordinates ? { type: "Polygon", coordinates } : null;
    }
    case "MultiPolygon": {
      if (!Array.isArray(geometry.coordinates)) {
        return null;
      }
      const polygons = geometry.coordinates.map((polygon) =>
        positionGroups(polygon),
      );
      if (polygons.some((polygon) => polygon === null)) {
        return null;
      }
      return {
        type: "MultiPolygon",
        coordinates: polygons.filter(
          (polygon): polygon is Position[][] => polygon !== null,
        ),
      };
    }
    default:
      return null;
  }
}

export type CampusMapRole =
  | "boundary"
  | "facility"
  | "entrance"
  | "building"
  | "network"
  | "node"
  | "route";

function featureId(feature: CampusFeature, index: number): string {
  for (const key of ["building_id", "feature_id", "node_id", "edge_id"]) {
    const value = feature.properties[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return `map-feature-${index}`;
}

export function toCampusMapCollection(
  features: readonly CampusFeature[],
  role: CampusMapRole,
  selectedFeatureId?: string,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: features.flatMap((feature, index) => {
      const geometry = parseGeometry(feature);
      if (!geometry) {
        return [];
      }
      const id = featureId(feature, index);
      const sourceName = feature.properties.name;
      return [
        {
          type: "Feature" as const,
          id,
          geometry,
          properties: {
            ...feature.properties,
            feature_id: id,
            feature_role: role,
            display_name: typeof sourceName === "string" ? sourceName : id,
            selected: id === selectedFeatureId,
          },
        },
      ];
    }),
  };
}

export function campusMapCenter(
  manifestFeatures: readonly CampusFeature[],
): [longitude: number, latitude: number] {
  const coordinates: Position[] = [];
  const visit = (value: unknown) => {
    if (isPosition(value)) {
      coordinates.push(value);
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    }
  };
  manifestFeatures.forEach((feature) => visit(feature.geometry?.coordinates));
  if (coordinates.length === 0) {
    return [-13.238, 8.451];
  }
  const longitudes = coordinates.map((coordinate) => coordinate[0]);
  const latitudes = coordinates.map((coordinate) => coordinate[1]);
  return [
    (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
    (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
  ];
}
