import {
  CampusLocator,
  type BuildingObstacle,
  type CheckpointFeature,
  type EdgeFeature,
  type LocatorConfig,
  type NodeFeature,
} from "@lku/locating-engine";

import { campusApi } from "../api/CampusApi";
import {
  readCachedRecord,
  saveCachedRecord,
} from "../offline/database";
import type {
  CampusFeature,
  CampusSummary,
  LocationResult,
  MapManifest,
} from "../../types/api";

export type CampusSnapshot = {
  campus: CampusSummary;
  manifest: MapManifest;
  locations: LocationResult[];
  offline: boolean;
  stale: boolean;
  error: string | null;
};

const locatorConfig: LocatorConfig = {
  strideLengthM: 0.72,
  verifiedAnchorUncertaintyM: 1,
  pendingAnchorUncertaintyM: 3,
  devAnchorUncertaintyM: 5,
  anchorConfidence: 0.95,
  confidenceDecayPerMeter: 0.002,
  uncertaintyGrowthPerMeter: 0.12,
  maxGpsSnapDistanceM: 8,
  headingToleranceDeg: 35,
  allowUnverifiedData: true,
};

function properties(feature: CampusFeature): Record<string, unknown> {
  return feature.properties;
}

function stringProperty(
  feature: CampusFeature,
  key: string,
): string | null {
  const value = feature.properties[key];
  return typeof value === "string" && value.length ? value : null;
}

function numberProperty(feature: CampusFeature, key: string): number | null {
  const value = feature.properties[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function coordinatePairs(value: unknown): Array<readonly [number, number]> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((pair): Array<readonly [number, number]> => {
    if (
      Array.isArray(pair) &&
      pair.length >= 2 &&
      typeof pair[0] === "number" &&
      typeof pair[1] === "number"
    ) {
      return [[pair[0], pair[1]]];
    }
    return [];
  });
}

function nodeFeatures(manifest: MapManifest): NodeFeature[] {
  return manifest.network_nodes.flatMap((feature) => {
    const nodeId = stringProperty(feature, "node_id");
    const localX = numberProperty(feature, "local_x");
    const localY = numberProperty(feature, "local_y");
    if (!nodeId || localX === null || localY === null) {
      return [];
    }
    return [
      {
        node_id: nodeId,
        local_x: localX,
        local_y: localY,
        verification_status:
          stringProperty(feature, "verification_status") ?? "unverified",
      },
    ];
  });
}

function edgeFeatures(manifest: MapManifest): EdgeFeature[] {
  return manifest.network_edges.flatMap((feature) => {
    const edgeId = stringProperty(feature, "edge_id");
    const fromNode = stringProperty(feature, "from_node");
    const toNode = stringProperty(feature, "to_node");
    const length = numberProperty(feature, "length_m_approx");
    const coordinates = coordinatePairs(feature.geometry?.coordinates);
    if (!edgeId || !fromNode || !toNode || length === null || coordinates.length < 2) {
      return [];
    }
    return [
      {
        edge_id: edgeId,
        from_node: fromNode,
        to_node: toNode,
        route_type: stringProperty(feature, "route_type") ?? "pedestrian",
        length_m_approx: length,
        directed: stringProperty(feature, "directed") ?? "no",
        access_restriction:
          stringProperty(feature, "access_restriction") ?? "none_known",
        step_free: stringProperty(feature, "step_free") ?? "unknown",
        verification_status:
          stringProperty(feature, "verification_status") ?? "unverified",
        confidence: stringProperty(feature, "confidence"),
        coordinates,
      },
    ];
  });
}

function checkpointFeatures(manifest: MapManifest): CheckpointFeature[] {
  return manifest.checkpoints.flatMap((feature) => {
    const code = stringProperty(feature, "qr_payload");
    const nodeId = stringProperty(feature, "linked_node_id");
    const verificationStatus = stringProperty(feature, "verification_status");
    const installationStatus = stringProperty(feature, "installation_status");
    if (
      !code ||
      !nodeId ||
      !verificationStatus ||
      !installationStatus ||
      !["verified", "proposed", "unverified"].includes(verificationStatus) ||
      !["installed", "not_installed"].includes(installationStatus)
    ) {
      return [];
    }
    return [
      {
        code,
        node_id: nodeId,
        verification_status: verificationStatus as CheckpointFeature["verification_status"],
        installation_status:
          installationStatus as CheckpointFeature["installation_status"],
      },
    ];
  });
}

function buildingObstacles(manifest: MapManifest): BuildingObstacle[] {
  return manifest.buildings.flatMap((feature) => {
    const buildingId = stringProperty(feature, "building_id");
    const geometry = feature.geometry;
    if (!buildingId || !geometry) {
      return [];
    }
    const polygonCoordinates =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)
          ? geometry.coordinates
          : [];
    const rings = polygonCoordinates.flatMap((polygon) =>
      Array.isArray(polygon)
        ? polygon.map((ring) => coordinatePairs(ring))
        : [],
    );
    return [{ building_id: buildingId, rings }];
  });
}

export function createCampusLocator(manifest: MapManifest): CampusLocator {
  return new CampusLocator(
    nodeFeatures(manifest),
    edgeFeatures(manifest),
    checkpointFeatures(manifest),
    buildingObstacles(manifest),
    {
      ...locatorConfig,
      allowUnverifiedData: manifest.dev_unverified_data_enabled,
    },
  );
}

export async function loadCampusSnapshot(): Promise<CampusSnapshot> {
  try {
    const campuses = await campusApi.listCampuses();
    const campus = campuses[0];
    if (!campus) {
      throw new Error("The campus API returned no campuses.");
    }
    const [manifest, locations] = await Promise.all([
      campusApi.getMapManifest(campus.id),
      campusApi.searchLocations(campus.id, ""),
    ]);
    await Promise.all([
      saveCachedRecord("campus", campus, manifest.map_version),
      saveCachedRecord(`manifest:${campus.id}`, manifest, manifest.map_version),
      saveCachedRecord(
        `manifest:${campus.id}:${manifest.map_version}`,
        manifest,
        manifest.map_version,
      ),
      saveCachedRecord(`locations:${campus.id}`, locations, manifest.map_version),
    ]);
    return {
      campus,
      manifest,
      locations,
      offline: false,
      stale: manifest.map_status !== "published",
      error: null,
    };
  } catch (error) {
    const campus = await readCachedRecord<CampusSummary>("campus");
    const manifest = campus
      ? await readCachedRecord<MapManifest>(`manifest:${campus.id}`)
      : null;
    if (!campus || !manifest) {
      throw error;
    }
    const locations =
      (await readCachedRecord<LocationResult[]>(`locations:${campus.id}`)) ?? [];
    return {
      campus,
      manifest,
      locations,
      offline: true,
      stale: manifest.map_status !== "published",
      error: error instanceof Error ? error.message : "Campus API is unavailable.",
    };
  }
}

export async function searchCachedLocations(
  campusId: string,
  query: string,
): Promise<LocationResult[]> {
  const locations =
    (await readCachedRecord<LocationResult[]>(`locations:${campusId}`)) ?? [];
  const normalized = query.trim().toLocaleLowerCase();
  return locations.filter((location) =>
    `${location.name} ${location.category}`.toLocaleLowerCase().includes(normalized),
  );
}

export async function searchCampusLocations(
  campusId: string,
  query: string,
  online: boolean,
): Promise<LocationResult[]> {
  if (!online) {
    return searchCachedLocations(campusId, query);
  }
  try {
    const results = await campusApi.searchLocations(campusId, query);
    if (!query.trim()) {
      await saveCachedRecord(
        `locations:${campusId}`,
        results,
        (await readCachedRecord<MapManifest>(`manifest:${campusId}`))
          ?.map_version ?? null,
      );
    }
    return results;
  } catch (error) {
    const cached = await searchCachedLocations(campusId, query);
    if (cached.length) {
      return cached;
    }
    throw error;
  }
}

export function getWaypointNodes(manifest: MapManifest): Array<{
  id: string;
  label: string;
  verificationStatus: string;
}> {
  return manifest.network_nodes.flatMap((feature) => {
    const nodeId = properties(feature).node_id;
    if (typeof nodeId !== "string") {
      return [];
    }
    return [
      {
        id: nodeId,
        label: `Mapped network waypoint ${nodeId}`,
        verificationStatus:
          stringProperty(feature, "verification_status") ?? "unverified",
      },
    ];
  });
}
