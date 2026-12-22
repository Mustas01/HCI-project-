import {
  CampusLocator,
  type CheckpointFeature,
  type EdgeFeature,
  type LocatorConfig,
  type NodeFeature,
} from "@lku/locating-engine";
import {
  campusFeatures,
  campusLocations,
  demoCheckpoints,
  demoNetwork,
  type CampusFeature as SharedFeature,
} from "@lku/campus-data";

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

function toApiFeature(feature: SharedFeature): CampusFeature {
  return {
    type: feature.type,
    properties: feature.properties,
    geometry: feature.geometry,
  };
}

function createManifest(): MapManifest {
  const buildings = campusFeatures
    .filter((feature) => typeof feature.properties.building_id === "string")
    .map(toApiFeature);
  const siteFeatures = campusFeatures
    .filter(
      (feature) =>
        typeof feature.properties.feature_id === "string" &&
        feature.properties.type !== "entrance",
    )
    .map(toApiFeature);
  const entrances = campusFeatures
    .filter((feature) => feature.properties.type === "entrance")
    .map(toApiFeature);
  const networkNodes: CampusFeature[] = demoNetwork.nodes.map((node) => ({
    type: "Feature",
    properties: {
      node_id: node.node_id,
      feature_id: node.feature_id,
      label: node.label,
      node_type: node.node_type,
      anchor_type: node.anchor_type,
      local_x: node.easting_m,
      local_y: node.northing_m,
      verification_status: "unverified",
      geometry_source: "derived_from_real_feature_geometry",
    },
    geometry: {
      type: "Point",
      coordinates: [node.longitude, node.latitude],
    },
  }));
  const networkEdges: CampusFeature[] = demoNetwork.edges.map((edge) => ({
    type: "Feature",
    properties: {
      edge_id: edge.edge_id,
      from_node: edge.from_node,
      to_node: edge.to_node,
      length_m_approx: edge.length_m,
      route_type: "demo_connector",
      directed: "no",
      access_restriction: "none_known",
      step_free: "unknown",
      connection_status: edge.connection_status,
      verification_status: edge.verification_status,
      geometry_source: "derived_demo_connector",
      metric_coordinates: edge.metric_coordinates,
    },
    geometry: {
      type: "LineString",
      coordinates: edge.coordinates,
    },
  }));
  const checkpoints: CampusFeature[] = demoCheckpoints.map((checkpoint) => {
    const node = demoNetwork.nodes.find(
      (item) => item.node_id === checkpoint.node_id,
    );
    if (!node) {
      throw new Error(
        `Demo checkpoint ${checkpoint.code} has no real-data anchor node.`,
      );
    }
    return {
      type: "Feature",
      properties: {
        qr_payload: checkpoint.code,
        linked_node_id: checkpoint.node_id,
        verification_status: checkpoint.verification_status,
        installation_status: checkpoint.installation_status,
        demo_only: true,
        geometry_source: "derived_from_real_feature_geometry",
      },
      geometry: {
        type: "Point",
        coordinates: [node.longitude, node.latitude],
      },
    };
  });
  const legendItems: CampusFeature[] = campusLocations
    .filter((location) => location.category === "Legend entry")
    .map((location) => ({
      type: "Feature",
      properties: {
        legend_item_id: location.id,
        label_as_read: location.name,
        notes: location.description,
        verification_status: "unverified",
        geometry_source: null,
      },
      geometry: null,
    }));

  return {
    campus_id: "limkokwing-regent-road",
    campus_code: "LKU-SL",
    map_version_id: "real-imagery-estimated-v1",
    map_version: "real-data-draft-v1",
    map_status: "draft",
    coordinate_space: "EPSG:4326",
    srid: 4326,
    georeferenced: true,
    gps_available: false,
    gps_status: "Unavailable until field verification is completed.",
    dev_unverified_data_enabled: true,
    contains_unverified_data: true,
    banner: "Imagery-estimated map data · demo routing only",
    buildings,
    facilities: siteFeatures.filter((feature) => {
      const type = feature.properties.type;
      return type === "toilet" || type === "parking";
    }),
    entrances,
    legend_items: legendItems,
    checkpoints,
    network_nodes: networkNodes,
    network_edges: networkEdges,
    campus_boundary: siteFeatures.filter(
      (feature) => feature.properties.type === "boundary",
    ),
  };
}

const localManifest = createManifest();

export function getDemoCheckpoint(code: string): CampusFeature | null {
  return (
    localManifest.checkpoints.find(
      (feature) => feature.properties.qr_payload === code,
    ) ?? null
  );
}

export function getDemoNode(nodeId: string) {
  return demoNetwork.nodes.find((node) => node.node_id === nodeId) ?? null;
}

export function getDefaultDemoOriginNodeId(): string {
  const entrance = demoNetwork.nodes.find(
    (node) => node.node_type === "entrance",
  );
  const firstNode = demoNetwork.nodes[0];
  if (!entrance && !firstNode) {
    throw new Error("The bundled demo network contains no route anchors.");
  }
  return (entrance ?? firstNode!).node_id;
}

function nodeFeatures(manifest: MapManifest): NodeFeature[] {
  return manifest.network_nodes.flatMap((feature) => {
    const { node_id, local_x, local_y, verification_status } =
      feature.properties;
    if (
      typeof node_id !== "string" ||
      typeof local_x !== "number" ||
      typeof local_y !== "number"
    ) {
      return [];
    }
    return [
      {
        node_id,
        local_x,
        local_y,
        verification_status:
          typeof verification_status === "string"
            ? verification_status
            : "unverified",
      },
    ];
  });
}

function edgeFeatures(manifest: MapManifest): EdgeFeature[] {
  return manifest.network_edges.flatMap((feature) => {
    const {
      edge_id,
      from_node,
      to_node,
      length_m_approx,
      metric_coordinates,
      route_type,
      directed,
      access_restriction,
      step_free,
      verification_status,
      confidence,
    } = feature.properties;
    if (
      typeof edge_id !== "string" ||
      typeof from_node !== "string" ||
      typeof to_node !== "string" ||
      typeof length_m_approx !== "number" ||
      !Array.isArray(metric_coordinates)
    ) {
      return [];
    }
    const coordinates = metric_coordinates.flatMap(
      (point): Array<readonly [number, number]> => {
        if (
          Array.isArray(point) &&
          typeof point[0] === "number" &&
          typeof point[1] === "number"
        ) {
          return [[point[0], point[1]]];
        }
        return [];
      },
    );
    if (coordinates.length < 2) {
      return [];
    }
    return [
      {
        edge_id,
        from_node,
        to_node,
        route_type: typeof route_type === "string" ? route_type : "demo_connector",
        length_m_approx,
        directed: typeof directed === "string" ? directed : "no",
        access_restriction:
          typeof access_restriction === "string"
            ? access_restriction
            : "none_known",
        step_free: typeof step_free === "string" ? step_free : "unknown",
        verification_status:
          typeof verification_status === "string"
            ? verification_status
            : "unverified",
        confidence: typeof confidence === "string" ? confidence : null,
        coordinates,
      },
    ];
  });
}

function checkpointFeatures(manifest: MapManifest): CheckpointFeature[] {
  return manifest.checkpoints.flatMap((feature) => {
    const {
      qr_payload,
      linked_node_id,
      verification_status,
      installation_status,
    } = feature.properties;
    if (
      typeof qr_payload !== "string" ||
      typeof linked_node_id !== "string" ||
      (verification_status !== "verified" &&
        verification_status !== "proposed" &&
        verification_status !== "unverified") ||
      (installation_status !== "installed" &&
        installation_status !== "not_installed")
    ) {
      return [];
    }
    return [
      {
        code: qr_payload,
        node_id: linked_node_id,
        verification_status,
        installation_status,
      },
    ];
  });
}

export function createCampusLocator(manifest: MapManifest): CampusLocator {
  return new CampusLocator(
    nodeFeatures(manifest),
    edgeFeatures(manifest),
    checkpointFeatures(manifest),
    [],
    {
      ...locatorConfig,
      allowUnverifiedData: manifest.dev_unverified_data_enabled,
    },
  );
}

function locationResult(
  location: (typeof campusLocations)[number],
): LocationResult {
  return {
    id: location.id,
    name: location.name,
    category: location.category,
    source_layer: location.feature ? "real_data" : "drawing_reference",
    mapped: location.mapped,
    routable: Boolean(location.nodeId),
    route_status: location.nodeId ? "demo_only" : "not_mapped_yet",
    geometry_source:
      typeof location.feature?.properties.geometry_source === "string"
        ? location.feature.properties.geometry_source
        : null,
    verification_status: location.mapped
      ? "estimated_from_imagery"
      : "not_mapped",
    confidence: null,
    used_unverified_data: location.mapped,
  };
}

export async function loadCampusSnapshot(): Promise<CampusSnapshot> {
  const locations = campusLocations.map(locationResult);
  return {
    campus: {
      id: localManifest.campus_id,
      code: localManifest.campus_code,
      name: "CampusWay · Limkokwing University Sierra Leone",
      status: "draft",
      coordinate_space: "EPSG:4326",
    },
    manifest: localManifest,
    locations,
    offline: false,
    stale: false,
    error: null,
  };
}

export async function searchCachedLocations(
  _campusId: string,
  query: string,
): Promise<LocationResult[]> {
  const normalized = query.trim().toLocaleLowerCase();
  return campusLocations
    .filter((location) =>
      `${location.name} ${location.category} ${location.description}`
        .toLocaleLowerCase()
        .includes(normalized),
    )
    .map(locationResult);
}

export async function searchCampusLocations(
  campusId: string,
  query: string,
  _online: boolean,
): Promise<LocationResult[]> {
  return searchCachedLocations(campusId, query);
}

export function getWaypointNodes(manifest: MapManifest): Array<{
  id: string;
  label: string;
  verificationStatus: string;
}> {
  return manifest.network_nodes.flatMap((feature) => {
    const { node_id, label, verification_status } = feature.properties;
    if (typeof node_id !== "string") {
      return [];
    }
    return [
      {
        id: node_id,
        label: typeof label === "string" ? label : node_id,
        verificationStatus:
          typeof verification_status === "string"
            ? verification_status
            : "unverified",
      },
    ];
  });
}
