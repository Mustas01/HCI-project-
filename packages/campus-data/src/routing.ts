export type LonLat = readonly [longitude: number, latitude: number];

export type GeoFeature = {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: "LineString" | "Point";
    coordinates: unknown;
  };
};

export type GeoFeatureCollection = {
  type: "FeatureCollection";
  features: GeoFeature[];
};

export type RoutingNode = {
  id: string;
  point: LonLat;
};

export type RoutingEdge = {
  id: string;
  from: string;
  to: string;
  costM: number;
  lengthM: number;
  type: string;
  accessible: boolean;
  stairs: boolean;
  underRoof: boolean;
  coordinates: LonLat[];
};

export type RoutingGraph = {
  nodes: Map<string, RoutingNode>;
  adjacency: Map<string, Array<{ edge: RoutingEdge; next: string }>>;
  edges: RoutingEdge[];
};

export type RouteResult = {
  nodeIds: string[];
  edgeIds: string[];
  coordinates: LonLat[];
  distanceM: number;
  estimatedMinutes: number;
};

const EARTH_RADIUS_M = 6371000;

function haversine(a: LonLat, b: LonLat): number {
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const deltaLat = lat2 - lat1;
  const deltaLon = ((b[0] - a[0]) * Math.PI) / 180;
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function pointArray(value: unknown): LonLat[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((point) =>
    Array.isArray(point) &&
    typeof point[0] === "number" &&
    typeof point[1] === "number"
      ? [[point[0], point[1]] as const]
      : [],
  );
}

function mergeKey(points: LonLat[], point: LonLat): number {
  for (let index = 0; index < points.length; index += 1) {
    if (haversine(points[index], point) <= 0.5) return index;
  }
  return -1;
}

function edgeLength(points: LonLat[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += haversine(points[index - 1], points[index]);
  }
  return total;
}

export function buildRoutingGraph(
  network: GeoFeatureCollection,
  stepFree = false,
): RoutingGraph {
  const points: LonLat[] = [];
  const nodes = new Map<string, RoutingNode>();
  const adjacency = new Map<string, Array<{ edge: RoutingEdge; next: string }>>();
  const edges: RoutingEdge[] = [];

  const getNode = (point: LonLat): RoutingNode => {
    const existing = mergeKey(points, point);
    if (existing >= 0) return nodes.get(`N${existing}`)!;
    const index = points.length;
    const id = `N${index}`;
    points.push(point);
    const node = { id, point };
    nodes.set(id, node);
    adjacency.set(id, []);
    return node;
  };

  const duplicateEdges = new Set<string>();
  for (const feature of network.features) {
    if (feature.geometry.type !== "LineString") continue;
    const properties = feature.properties;
    if (properties.island === true) continue;
    const coordinates = pointArray(feature.geometry.coordinates);
    if (coordinates.length < 2) continue;
    if (edgeLength(coordinates) < 3) continue;
    const lineType =
      typeof properties.type === "string" ? properties.type : "footpath";
    const accessible =
      typeof properties.accessible === "boolean" ? properties.accessible : true;
    if (stepFree && !accessible) continue;
    const propertyLength =
      typeof properties.length_m === "number" ? properties.length_m : edgeLength(coordinates);
    const totalLength = edgeLength(coordinates);

    for (let index = 1; index < coordinates.length; index += 1) {
      const segment = [coordinates[index - 1], coordinates[index]] as LonLat[];
      const segmentLength = haversine(segment[0], segment[1]);
      if (segmentLength < 0.05) continue;
      const first = getNode(segment[0]);
      const second = getNode(segment[1]);
      if (first.id === second.id) continue;
      const key = [first.id, second.id].sort().join("|");
      if (duplicateEdges.has(key)) continue;
      duplicateEdges.add(key);
      const proportion = totalLength > 0 ? segmentLength / totalLength : 0;
      const lengthM = propertyLength * proportion;
      const stairs = lineType === "stairs";
      const edge: RoutingEdge = {
        id: `${typeof properties.id === "string" ? properties.id : "edge"}:${index}`,
        from: first.id,
        to: second.id,
        costM: stairs ? lengthM * 2.5 : lengthM,
        lengthM,
        type: lineType,
        accessible,
        stairs,
        underRoof:
          typeof properties.under_roof_building === "string",
        coordinates: segment,
      };
      edges.push(edge);
      adjacency.get(first.id)?.push({ edge, next: second.id });
      adjacency.get(second.id)?.push({ edge, next: first.id });
    }
  }

  return { nodes, adjacency, edges };
}

function projectPoint(
  point: LonLat,
  edge: RoutingEdge,
): { point: LonLat; distanceM: number; fraction: number } {
  const [a, b] = edge.coordinates;
  const latRef = ((a[1] + b[1]) / 2) * (Math.PI / 180);
  const metersPerDegreeLon = 111320 * Math.cos(latRef);
  const metersPerDegreeLat = 110574;
  const ax = a[0] * metersPerDegreeLon;
  const ay = a[1] * metersPerDegreeLat;
  const bx = b[0] * metersPerDegreeLon;
  const by = b[1] * metersPerDegreeLat;
  const px = point[0] * metersPerDegreeLon;
  const py = point[1] * metersPerDegreeLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const fraction =
    lengthSquared > 0
      ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared))
      : 0;
  const projected: LonLat = [
    (ax + fraction * dx) / metersPerDegreeLon,
    (ay + fraction * dy) / metersPerDegreeLat,
  ];
  return { point: projected, distanceM: haversine(point, projected), fraction };
}

export function snapPointToGraph(
  graph: RoutingGraph,
  point: LonLat,
  maxDistanceM = 25,
): { nodeId: string; distanceM: number } | null {
  let nearest:
    | { edge: RoutingEdge; point: LonLat; distanceM: number; fraction: number }
    | undefined;
  for (const edge of graph.edges) {
    const projected = projectPoint(point, edge);
    if (!nearest || projected.distanceM < nearest.distanceM) {
      nearest = { edge, ...projected };
    }
  }
  if (!nearest || nearest.distanceM > maxDistanceM) return null;

  if (nearest.fraction < 0.02) return { nodeId: nearest.edge.from, distanceM: nearest.distanceM };
  if (nearest.fraction > 0.98) return { nodeId: nearest.edge.to, distanceM: nearest.distanceM };

  const nodeId = `SNAP:${nearest.point[0].toFixed(8)},${nearest.point[1].toFixed(8)}`;
  graph.nodes.set(nodeId, { id: nodeId, point: nearest.point });
  graph.adjacency.set(nodeId, []);
  const totalDistance = haversine(
    nearest.edge.coordinates[0],
    nearest.edge.coordinates[1],
  );
  const beforeLength = totalDistance * nearest.fraction;
  const afterLength = totalDistance - beforeLength;
  const first: RoutingEdge = {
    ...nearest.edge,
    id: `${nearest.edge.id}:snap-a`,
    to: nodeId,
    costM: nearest.edge.costM * nearest.fraction,
    lengthM: beforeLength,
    coordinates: [nearest.edge.coordinates[0], nearest.point],
  };
  const second: RoutingEdge = {
    ...nearest.edge,
    id: `${nearest.edge.id}:snap-b`,
    from: nodeId,
    costM: nearest.edge.costM * (1 - nearest.fraction),
    lengthM: afterLength,
    coordinates: [nearest.point, nearest.edge.coordinates[1]],
  };

  graph.edges = graph.edges.filter((edge) => edge.id !== nearest?.edge.id);
  for (const entry of graph.adjacency.values()) {
    for (let index = entry.length - 1; index >= 0; index -= 1) {
      if (entry[index].edge.id === nearest?.edge.id) entry.splice(index, 1);
    }
  }
  graph.edges.push(first, second);
  graph.adjacency.get(nearest.edge.from)?.push({ edge: first, next: nodeId });
  graph.adjacency.get(nodeId)?.push({ edge: first, next: nearest.edge.from });
  graph.adjacency.get(nodeId)?.push({ edge: second, next: nearest.edge.to });
  graph.adjacency.get(nearest.edge.to)?.push({ edge: second, next: nodeId });
  return { nodeId, distanceM: nearest.distanceM };
}

export function dijkstra(
  graph: RoutingGraph,
  originNodeId: string,
  destinationNodeId: string,
): RouteResult | null {
  if (!graph.nodes.has(originNodeId) || !graph.nodes.has(destinationNodeId)) return null;
  const distances = new Map<string, number>([[originNodeId, 0]]);
  const previous = new Map<string, { nodeId: string; edgeId: string }>();
  const unvisited = new Set(graph.nodes.keys());
  while (unvisited.size > 0) {
    let current: string | null = null;
    for (const nodeId of unvisited) {
      if (
        current === null ||
        (distances.get(nodeId) ?? Infinity) < (distances.get(current) ?? Infinity)
      ) {
        current = nodeId;
      }
    }
    if (current === null || !Number.isFinite(distances.get(current))) break;
    if (current === destinationNodeId) break;
    unvisited.delete(current);
    for (const { edge, next } of graph.adjacency.get(current) ?? []) {
      if (!unvisited.has(next)) continue;
      const candidate = distances.get(current)! + edge.costM;
      if (candidate < (distances.get(next) ?? Infinity)) {
        distances.set(next, candidate);
        previous.set(next, { nodeId: current, edgeId: edge.id });
      }
    }
  }
  const routeCostM = distances.get(destinationNodeId);
  if (routeCostM === undefined) return null;

  const nodeIds = [destinationNodeId];
  const edgeIds: string[] = [];
  let cursor = destinationNodeId;
  while (cursor !== originNodeId) {
    const step = previous.get(cursor);
    if (!step) return null;
    edgeIds.push(step.edgeId);
    cursor = step.nodeId;
    nodeIds.push(cursor);
  }
  nodeIds.reverse();
  edgeIds.reverse();
  const edgeDistanceM = edgeIds.reduce((total, edgeId) => {
    const edge = graph.edges.find((item) => item.id === edgeId);
    return total + (edge?.lengthM ?? 0);
  }, 0);
  const coordinates: LonLat[] = [];
  for (const edgeId of edgeIds) {
    const edge = graph.edges.find((item) => item.id === edgeId);
    if (!edge) continue;
    const edgePoints = edge.coordinates;
    if (coordinates.length === 0) coordinates.push(...edgePoints);
    else {
      if (haversine(coordinates.at(-1)!, edgePoints[0]) < 0.01)
        coordinates.push(...edgePoints.slice(1));
      else coordinates.push(...edgePoints.toReversed());
    }
  }
  return {
    nodeIds,
    edgeIds,
    coordinates,
    distanceM: edgeDistanceM,
    estimatedMinutes: Math.round(edgeDistanceM / 1.3 / 60),
  };
}
