import { describe, expect, it } from "vitest";

import { analyzeGraph } from "./graph";
import type { CampusFeature } from "./adminApi";

function node(id: string, x: number): CampusFeature {
  return {
    type: "network_nodes",
    properties: {
      node_id: id,
      local_x: x,
      local_y: 1,
      verification_status: "unverified",
    },
    geometry: null,
  };
}

function edge(from: string, to: string): CampusFeature {
  return {
    type: "network_edges",
    properties: {
      edge_id: `${from}-${to}`,
      from_node: from,
      to_node: to,
      directed: "no",
      verification_status: "unverified",
    },
    geometry: null,
  };
}

describe("analyzeGraph", () => {
  it("finds isolated and disconnected nodes while retaining mapped geometry", () => {
    const result = analyzeGraph(
      [node("N01", 0), node("N02", 1), node("N03", 2), node("N04", 3)],
      [edge("N01", "N02"), edge("N02", "N03")],
    );

    expect(result.componentCount).toBe(2);
    expect(result.disconnectedNodeIds).toEqual(["N04"]);
    expect(result.edges).toHaveLength(2);
  });

  it("flags one-way nodes that cannot return through the directed graph", () => {
    const forwardOnly = edge("N01", "N02");
    forwardOnly.properties.directed = "yes";

    const result = analyzeGraph([node("N01", 0), node("N02", 1)], [forwardOnly]);

    expect(result.componentCount).toBe(2);
    expect(result.disconnectedNodeIds).toEqual(["N02"]);
  });
});
