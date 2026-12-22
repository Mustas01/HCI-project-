import {
  aliases,
  buildingsGeoJson,
  checkpoints,
  entrancesGeoJson,
  legendItems,
  network,
  rooms,
  siteFeaturesGeoJson,
} from "../generated-data";

export type Position2D = readonly [longitude: number, latitude: number];
export type Geometry = {
  type: "Point" | "Polygon" | "MultiPolygon" | "LineString";
  coordinates: unknown;
};
export type CampusFeature = {
  type: "Feature";
  id: string;
  properties: Record<string, unknown>;
  geometry: Geometry;
};
export type CampusAlias = {
  legacy_id: string;
  real_data_id: string | null;
  match_status: "provisional" | "needs_review";
  candidate_real_data_ids?: string[];
  reason: string;
};
export type CampusNode = {
  node_id: string;
  feature_id: string;
  label: string;
  node_type: "building_anchor" | "facility_anchor" | "entrance";
  anchor_type: "geometry_centroid" | "source_point";
  longitude: number;
  latitude: number;
  easting_m: number;
  northing_m: number;
};
export type DemoEdge = {
  edge_id: string;
  from_node: string;
  to_node: string;
  length_m: number;
  connection_status: "proposed";
  verification_status: "unverified";
  metric_coordinates: readonly (readonly [number, number])[];
  coordinates: readonly Position2D[];
};
export type DemoCheckpoint = {
  code: string;
  node_id: string;
  verification_status: "proposed";
  installation_status: "not_installed";
  demo_only: true;
};
export type CampusLocation = {
  id: string;
  name: string;
  description: string;
  category: string;
  mapped: boolean;
  feature: CampusFeature | null;
  nodeId: string | null;
};
export type DemoRoute = {
  nodeIds: string[];
  edgeIds: string[];
  distanceM: number;
};

const buildings = (buildingsGeoJson as { features: CampusFeature[] }).features;
const siteFeatures = (siteFeaturesGeoJson as { features: CampusFeature[] }).features;
const entrances = (entrancesGeoJson as { features: CampusFeature[] }).features;
const legendItemsData = legendItems as Array<{
  id: string;
  name: string;
  description: string;
}>;
const roomRows = rooms as Array<{
  room_id: string;
  building_id: string;
  room_name: string;
  floor: string;
}>;
export const campusAliases = aliases as CampusAlias[];
export const demoNetwork = network as {
  nodes: CampusNode[];
  edges: DemoEdge[];
};
export const demoCheckpoints = checkpoints as DemoCheckpoint[];

function value(feature: CampusFeature, key: string): string {
  const result = feature.properties[key];
  return typeof result === "string" ? result : "";
}

function locationNodeId(featureId: string): string | null {
  return demoNetwork.nodes.find((node) => node.feature_id === featureId)?.node_id ?? null;
}

export const campusFeatures = [...buildings, ...siteFeatures, ...entrances];

export const campusLocations: CampusLocation[] = [
  ...buildings.map((feature) => {
    const id = value(feature, "building_id");
    const name = value(feature, "name");
    return {
      id,
      name,
      description: value(feature, "contents"),
      category: "Building",
      mapped: true,
      feature,
      nodeId: locationNodeId(id),
    };
  }),
  ...siteFeatures
    .filter((feature) => value(feature, "type") !== "boundary")
    .map((feature) => {
      const id = value(feature, "feature_id");
      return {
        id,
        name: value(feature, "name"),
        description: "",
        category: value(feature, "type") === "toilet" ? "Facility" : "Site feature",
        mapped: true,
        feature,
        nodeId: locationNodeId(id),
      };
    }),
  ...entrances.map((feature) => {
    const id = value(feature, "feature_id");
    return {
      id,
      name: value(feature, "name"),
      description: "",
      category: "Entrance",
      mapped: true,
      feature,
      nodeId: locationNodeId(id),
    };
  }),
  ...legendItemsData.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    category: "Legend entry",
    mapped: false,
    feature: null,
    nodeId: null,
  })),
  ...roomRows.map((room) => ({
    id: room.room_id,
    name: room.room_name,
    description: `${room.building_id} · ${room.floor}`,
    category: "Room",
    mapped: false,
    feature: null,
    nodeId: null,
  })),
];

export function searchCampusLocations(query: string): CampusLocation[] {
  const normalized = query.trim().toLocaleLowerCase();
  return campusLocations.filter((location) =>
    `${location.name} ${location.description} ${location.category}`
      .toLocaleLowerCase()
      .includes(normalized),
  );
}

export function getCampusLocation(id: string): CampusLocation | null {
  return campusLocations.find((location) => location.id === id) ?? null;
}

export function findDemoRoute(originNodeId: string, destinationNodeId: string): DemoRoute {
  const adjacency = new Map<string, Array<{ edge: DemoEdge; next: string }>>();
  for (const node of demoNetwork.nodes) {
    adjacency.set(node.node_id, []);
  }
  for (const edge of demoNetwork.edges) {
    adjacency.get(edge.from_node)?.push({ edge, next: edge.to_node });
    adjacency.get(edge.to_node)?.push({ edge, next: edge.from_node });
  }
  if (!adjacency.has(originNodeId) || !adjacency.has(destinationNodeId)) {
    throw new Error("The selected start or destination is not in the demo network.");
  }

  const distances = new Map<string, number>([[originNodeId, 0]]);
  const previous = new Map<string, { nodeId: string; edgeId: string }>();
  const unvisited = new Set(adjacency.keys());
  while (unvisited.size > 0) {
    let current: string | null = null;
    for (const nodeId of unvisited) {
      if (
        current === null ||
        (distances.get(nodeId) ?? Number.POSITIVE_INFINITY) <
          (distances.get(current) ?? Number.POSITIVE_INFINITY)
      ) {
        current = nodeId;
      }
    }
    if (current === null || !Number.isFinite(distances.get(current))) {
      break;
    }
    if (current === destinationNodeId) {
      break;
    }
    unvisited.delete(current);
    for (const { edge, next } of adjacency.get(current) ?? []) {
      if (!unvisited.has(next)) {
        continue;
      }
      const candidate = distances.get(current)! + edge.length_m;
      if (candidate < (distances.get(next) ?? Number.POSITIVE_INFINITY)) {
        distances.set(next, candidate);
        previous.set(next, { nodeId: current, edgeId: edge.edge_id });
      }
    }
  }
  const distanceM = distances.get(destinationNodeId);
  if (distanceM === undefined || !Number.isFinite(distanceM)) {
    throw new Error("No demonstration route connects those map anchors.");
  }

  const nodeIds = [destinationNodeId];
  const edgeIds: string[] = [];
  let cursor = destinationNodeId;
  while (cursor !== originNodeId) {
    const step = previous.get(cursor);
    if (!step) {
      throw new Error("The demonstration route could not be reconstructed.");
    }
    edgeIds.push(step.edgeId);
    cursor = step.nodeId;
    nodeIds.push(cursor);
  }
  return {
    nodeIds: nodeIds.reverse(),
    edgeIds: edgeIds.reverse(),
    distanceM,
  };
}
