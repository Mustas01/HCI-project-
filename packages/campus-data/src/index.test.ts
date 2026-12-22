import { describe, expect, it } from "vitest";

import {
  campusAliases,
  campusFeatures,
  campusLocations,
  demoCheckpoints,
  demoNetwork,
  findDemoRoute,
  getCampusLocation,
  searchCampusLocations,
} from "./index";

describe("real campus data package", () => {
  it("keeps all mapped geometry in WGS84 with imagery provenance", () => {
    expect(campusFeatures).toHaveLength(15);
    for (const feature of campusFeatures) {
      expect(feature.properties.geometry_source).toBe("google_my_maps");
      expect(feature.properties.verification_status).toBe(
        "estimated_from_imagery",
      );
    }
  });

  it("keeps ambiguous legacy structures unlinked", () => {
    for (const legacyId of ["BLD-C-N", "BLD-C-S", "BLD-E-NE", "BLD-E-W"]) {
      expect(campusAliases.find((alias) => alias.legacy_id === legacyId)).toMatchObject({
        real_data_id: null,
        match_status: "needs_review",
      });
    }
    expect(campusAliases.find((alias) => alias.legacy_id === "BLD-D")).toMatchObject({
      real_data_id: "BLK-D",
      match_status: "provisional",
    });
  });

  it("searches mapped destinations and keeps text-only rooms unmapped", () => {
    expect(searchCampusLocations("block d").map((location) => location.id)).toContain(
      "BLK-D",
    );
    expect(getCampusLocation("R001")).toMatchObject({
      mapped: false,
      nodeId: null,
    });
    expect(getCampusLocation("LEG-001")).toMatchObject({
      mapped: false,
      nodeId: null,
    });
  });

  it("builds a connected demo-only graph and routes every node pair", () => {
    expect(demoNetwork.nodes).toHaveLength(13);
    expect(demoCheckpoints).toHaveLength(demoNetwork.nodes.length);
    expect(
      demoCheckpoints.every(
        (checkpoint) =>
          checkpoint.verification_status === "proposed" &&
          checkpoint.installation_status === "not_installed" &&
          checkpoint.demo_only,
      ),
    ).toBe(true);
    expect(
      demoNetwork.edges.every(
        (edge) =>
          edge.connection_status === "proposed" &&
          edge.verification_status === "unverified" &&
          edge.length_m > 0,
      ),
    ).toBe(true);

    for (const origin of demoNetwork.nodes) {
      for (const destination of demoNetwork.nodes) {
        const route = findDemoRoute(origin.node_id, destination.node_id);
        expect(route.nodeIds[0]).toBe(origin.node_id);
        expect(route.nodeIds.at(-1)).toBe(destination.node_id);
        expect(route.distanceM).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("rejects unregistered route endpoints", () => {
    expect(() => findDemoRoute("unknown", "NODE-BLK-A")).toThrow(
      "selected start or destination",
    );
  });
});
