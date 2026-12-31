import {
  aliases,
  buildingsGeoJson,
  checkpoints,
  entrancesGeoJson,
  legendItems,
  network,
  networkGeoJson,
  destinationsGeoJson,
  rooms,
  siteFeaturesGeoJson,
} from "../generated-data";
import {
  buildRoutingGraph,
  dijkstra,
  snapPointToGraph,
  type GeoFeatureCollection,
  type LonLat,
  type RouteResult,
} from "./routing";

export * from "./routing";
export * from "./localProjection";
export * from "./simulatedWalk";
export * from "./navigationInstructions";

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

export type NavigationDestination = {
  id: string;
  kind: "building" | "room";
  name: string;
  buildingId: string;
  roomCode: string | null;
  floor: string | null;
  doorIds: string[];
  search: string;
  displayPoint: LonLat;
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
export const realNetwork = networkGeoJson as unknown as GeoFeatureCollection;
export const destinations = destinationsGeoJson as unknown as {
  features: Array<{
    properties: Record<string, unknown>;
    geometry: { type: "Point"; coordinates: LonLat };
  }>;
};

export const navigationDestinations: NavigationDestination[] =
  destinations.features.map((feature) => {
    const p = feature.properties;
    return {
      id: String(p.id),
      kind: p.kind === "room" ? "room" : "building",
      name: String(p.name),
      buildingId: String(p.building_id),
      roomCode: typeof p.room_code === "string" ? p.room_code : null,
      floor:
        typeof p.floor === "string" && p.floor !== "unspecified"
          ? p.floor
          : null,
      doorIds: Array.isArray(p.door_ids)
        ? p.door_ids.filter((id): id is string => typeof id === "string")
        : [],
      search: typeof p.search === "string" ? p.search : String(p.name),
      displayPoint: feature.geometry.coordinates,
    };
  });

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

function levenshtein(a: string, b: string): number {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? previous[j - 1]
          : Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + 1);
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[b.length];
}

export function searchNavigationDestinations(query: string): NavigationDestination[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return navigationDestinations;
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return navigationDestinations
    .map((destination) => {
      const haystack = `${destination.name} ${destination.buildingId} ${destination.roomCode ?? ""} ${destination.search}`.toLocaleLowerCase();
      const compactHaystack = haystack.replace(/[^a-z0-9]/g, "");
      const exact = haystack.includes(normalized) || compactHaystack.includes(compact);
      const wordScore = haystack
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
        .reduce((score, word) => {
          const target = word.length >= compact.length
            ? word.slice(0, compact.length)
            : word;
          return Math.min(score, levenshtein(compact, target));
        }, 99);
      return { destination, score: exact ? 0 : wordScore };
    })
    .filter(({ score }) => score <= 2)
    .sort((a, b) => a.score - b.score)
    .map(({ destination }) => destination);
}

export function getNavigationDestination(id: string): NavigationDestination | null {
  return navigationDestinations.find((destination) => destination.id === id) ?? null;
}

function doorFeature(id: string) {
  return realNetwork.features.find(
    (feature) =>
      feature.geometry.type === "Point" &&
      feature.properties.kind === "door" &&
      feature.properties.id === id,
  );
}

export function getDoorPoint(id: string): LonLat | null {
  const door = doorFeature(id);
  if (!door || !Array.isArray(door.geometry.coordinates)) return null;
  const [longitude, latitude] = door.geometry.coordinates;
  return typeof longitude === "number" && typeof latitude === "number"
    ? [longitude, latitude]
    : null;
}

export function routeToNavigationDestination(
  start: LonLat,
  destination: NavigationDestination,
  stepFree = false,
): RouteResult | null {
  const graph = buildRoutingGraph(realNetwork, stepFree);
  const snapped = snapPointToGraph(graph, start);
  if (!snapped) return null;

  let cheapest: RouteResult | null = null;
  for (const doorId of destination.doorIds) {
    const doorFeature = realNetwork.features.find(
      (feature) =>
        feature.properties.kind === "door" &&
        feature.properties.id === doorId,
    );
    if (doorFeature?.properties.network === "not connected") continue;
    if (stepFree && doorId === "D031") continue;
    const doorPoint = getDoorPoint(doorId);
    if (!doorPoint) continue;
    const doorSnap = snapPointToGraph(graph, doorPoint);
    if (!doorSnap) continue;
    const route = dijkstra(graph, snapped.nodeId, doorSnap.nodeId);
    if (route && (!cheapest || route.distanceM < cheapest.distanceM)) {
      cheapest = route;
    }
  }
  return cheapest;
}

function reachableNodeIds(
  graph: ReturnType<typeof buildRoutingGraph>,
  startNodeId: string,
): Set<string> {
  const reachable = new Set([startNodeId]);
  const pending = [startNodeId];
  while (pending.length) {
    const nodeId = pending.pop()!;
    for (const { next } of graph.adjacency.get(nodeId) ?? []) {
      if (reachable.has(next)) continue;
      reachable.add(next);
      pending.push(next);
    }
  }
  return reachable;
}

export function routingValidationReport(): {
  islands: string[];
  unreachableDoors: string[];
  doorsFarFromNetwork: string[];
  destinationsWithoutRoute: string[];
  routableNetworkLengthM: number;
} {
  const islandIds = realNetwork.features
    .filter(
      (feature) =>
        feature.properties.island === true &&
        typeof feature.properties.id === "string",
    )
    .map((feature) => String(feature.properties.id));
  const graph = buildRoutingGraph(realNetwork, false);
  const doors = realNetwork.features.filter(
    (feature) =>
      feature.geometry.type === "Point" && feature.properties.kind === "door",
  );
  const unreachableDoors: string[] = [];
  const doorsFarFromNetwork: string[] = [];
  for (const door of doors) {
    if (door.properties.network === "not connected") {
      unreachableDoors.push(String(door.properties.id));
    }
    const point = door.geometry.coordinates as unknown;
    if (!Array.isArray(point) || typeof point[0] !== "number" || typeof point[1] !== "number") continue;
    const snap = snapPointToGraph(graph, [point[0], point[1]], 7);
    if (!snap) doorsFarFromNetwork.push(String(door.properties.id));
  }

  const doorSnaps = new Map<string, string>();
  for (const door of doors) {
    const point = door.geometry.coordinates as unknown;
    if (!Array.isArray(point) || typeof point[0] !== "number" || typeof point[1] !== "number") continue;
    const snap = snapPointToGraph(graph, [point[0], point[1]]);
    if (snap) doorSnaps.set(String(door.properties.id), snap.nodeId);
  }
  const gateSnaps = realNetwork.features
    .filter((feature) => feature.properties.kind === "gate")
    .flatMap((gate) => {
      const point = gate.geometry.coordinates as unknown;
      if (!Array.isArray(point) || typeof point[0] !== "number" || typeof point[1] !== "number") return [];
      const snap = snapPointToGraph(graph, [point[0], point[1]]);
      return snap ? [snap.nodeId] : [];
    });

  for (const gateNodeId of gateSnaps) {
    const reachable = reachableNodeIds(graph, gateNodeId);
    for (const door of doors) {
      const doorNodeId = doorSnaps.get(String(door.properties.id));
      if (doorNodeId && !reachable.has(doorNodeId)) {
        unreachableDoors.push(String(door.properties.id));
      }
    }
  }

  const reachableDoorIds = new Set(
    realNetwork.features
      .filter((feature) => feature.properties.kind === "door")
      .map((feature) => String(feature.properties.id))
      .filter((id) => !unreachableDoors.includes(id)),
  );
  const destinationsWithoutRoute = navigationDestinations
    .filter((destination) =>
      !destination.doorIds.some((doorId) => reachableDoorIds.has(doorId)),
    )
    .map((destination) => destination.id);

  const routableNetworkLengthM = graph.edges.reduce(
    (total, edge) => total + edge.lengthM,
    0,
  );
  return {
    islands: islandIds,
    unreachableDoors: [...new Set(unreachableDoors)].sort(),
    doorsFarFromNetwork: [...new Set(doorsFarFromNetwork)].sort(),
    destinationsWithoutRoute,
    routableNetworkLengthM,
  };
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
