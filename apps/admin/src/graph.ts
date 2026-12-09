import type { CampusFeature } from "./adminApi";

export type GraphNode = {
  id: string;
  x: number;
  y: number;
  verificationStatus: string;
};

export type GraphEdge = {
  id: string;
  from: string;
  to: string;
  directed: boolean;
  verificationStatus: string;
};

export type GraphAnalysis = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  componentCount: number;
  disconnectedNodeIds: string[];
};

function propertyString(feature: CampusFeature, key: string): string | null {
  const value = feature.properties[key];
  return typeof value === "string" && value.length ? value : null;
}

function propertyNumber(feature: CampusFeature, key: string): number | null {
  const value = feature.properties[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function analyzeGraph(
  nodeFeatures: CampusFeature[],
  edgeFeatures: CampusFeature[],
): GraphAnalysis {
  const nodes = nodeFeatures.flatMap((feature) => {
    const id = propertyString(feature, "node_id");
    const x = propertyNumber(feature, "local_x");
    const y = propertyNumber(feature, "local_y");
    if (id === null || x === null || y === null) {
      return [];
    }
    return [
      {
        id,
        x,
        y,
        verificationStatus:
          propertyString(feature, "verification_status") ?? "unverified",
      },
    ];
  });
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = edgeFeatures.flatMap((feature) => {
    const id = propertyString(feature, "edge_id");
    const from = propertyString(feature, "from_node");
    const to = propertyString(feature, "to_node");
    if (id === null || from === null || to === null) {
      return [];
    }
    return [
      {
        id,
        from,
        to,
        directed:
          (propertyString(feature, "directed") ?? "").toLowerCase() === "yes",
        verificationStatus:
          propertyString(feature, "verification_status") ?? "unverified",
      },
    ];
  });
  const adjacency = new Map(nodes.map((node) => [node.id, new Set<string>()]));
  for (const edge of edges) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
      continue;
    }
    adjacency.get(edge.from)?.add(edge.to);
    if (!edge.directed) {
      adjacency.get(edge.to)?.add(edge.from);
    }
  }
  const reverseAdjacency = new Map(
    nodes.map((node) => [node.id, new Set<string>()]),
  );
  for (const [from, neighbors] of adjacency) {
    for (const to of neighbors) {
      reverseAdjacency.get(to)?.add(from);
    }
  }
  const visited = new Set<string>();
  const finishOrder: string[] = [];
  for (const node of nodes) {
    if (visited.has(node.id)) {
      continue;
    }
    const stack: Array<{ id: string; exiting: boolean }> = [
      { id: node.id, exiting: false },
    ];
    while (stack.length) {
      const current = stack.pop();
      if (!current) {
        continue;
      }
      if (current.exiting) {
        finishOrder.push(current.id);
        continue;
      }
      if (visited.has(current.id)) {
        continue;
      }
      visited.add(current.id);
      stack.push({ id: current.id, exiting: true });
      for (const neighbor of adjacency.get(current.id) ?? []) {
        if (!visited.has(neighbor)) {
          stack.push({ id: neighbor, exiting: false });
        }
      }
    }
  }
  const components: string[][] = [];
  visited.clear();
  for (const id of finishOrder.reverse()) {
    if (visited.has(id)) {
      continue;
    }
    const component: string[] = [];
    const pending = [id];
    visited.add(id);
    while (pending.length) {
      const current = pending.pop();
      if (current === undefined) {
        continue;
      }
      component.push(current);
      for (const neighbor of reverseAdjacency.get(current) ?? []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          pending.push(neighbor);
        }
      }
    }
    components.push(component);
  }
  const largestComponent = new Set(
    components.reduce<string[]>(
      (largest, component) =>
        component.length > largest.length ? component : largest,
      [],
    ),
  );
  return {
    nodes,
    edges,
    componentCount: components.length,
    disconnectedNodeIds: nodes
      .map((node) => node.id)
      .filter((id) => !largestComponent.has(id)),
  };
}
