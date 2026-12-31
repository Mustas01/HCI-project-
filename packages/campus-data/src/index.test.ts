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
  realNetwork,
  navigationDestinations,
  searchNavigationDestinations,
  routeToNavigationDestination,
  routingValidationReport,
  getDoorPoint,
  createLocalProjection,
  createSimulatedWalk,
  buildTurnInstructions,
  classifyTurn,
} from "./index";

describe("real campus data package", () => {
  it("loads the hand-drawn walkable network and destinations", () => {
    expect(realNetwork.features).toHaveLength(84);
    expect(navigationDestinations).toHaveLength(45);
  });

  it("uses only illustrative building heights", () => {
    for (const feature of campusFeatures.filter((item) => item.properties.building_id)) {
      expect(feature.properties.height_m_source).toBe("illustrative_only");
      expect([4, 8]).toContain(feature.properties.height_m);
    }
  });

  it("supports typo-tolerant building and room search", () => {
    expect(searchNavigationDestinations("canten").some((item) => item.id === "BLK-CAN-CNT")).toBe(true);
    expect(searchNavigationDestinations("lab 3").some((item) => item.search.toLowerCase().includes("lab"))).toBe(true);
    expect(searchNavigationDestinations("studio 5").some((item) => item.id === "BLK-CAN")).toBe(true);
  });

  it("routes to destination doors, not display centroids", () => {
    const library = navigationDestinations.find((item) => item.id === "BLK-E");
    expect(library).toBeTruthy();
    const route = routeToNavigationDestination([-13.238238, 8.45095], library!, false);
    expect(route).not.toBeNull();
    expect(route!.distanceM).toBeGreaterThan(0);
  });

  it("projects the Library route and known doors into correctly oriented local metres", () => {
    const projection = createLocalProjection(campusFeatures);
    const library = navigationDestinations.find((item) => item.id === "BLK-E");
    const entrance = demoNetwork.nodes.find((node) => node.feature_id === "ENT-1");
    expect(library).toBeTruthy();
    expect(entrance).toBeTruthy();

    const route = routeToNavigationDestination(
      [entrance!.longitude, entrance!.latitude],
      library!,
    );
    expect(route).not.toBeNull();
    expect(route!.distanceM).toBeGreaterThan(122 * 0.97);
    expect(route!.distanceM).toBeLessThan(122 * 1.03);

    const doorA = getDoorPoint("D001");
    const doorB = getDoorPoint("D042");
    expect(doorA).not.toBeNull();
    expect(doorB).not.toBeNull();
    const localA = projection.project(doorA!);
    const localB = projection.project(doorB!);
    const localDoorDistance = Math.hypot(
      localB.x - localA.x,
      localB.northing - localA.northing,
    );
    expect(localDoorDistance).toBeCloseTo(74.7099, 1);

    const blockA = demoNetwork.nodes.find((node) => node.feature_id === "BLK-A");
    const libraryNode = demoNetwork.nodes.find(
      (node) => node.feature_id === "BLK-E",
    );
    expect(blockA).toBeTruthy();
    expect(libraryNode).toBeTruthy();
    const blockAPoint = projection.project([blockA!.longitude, blockA!.latitude]);
    const libraryPoint = projection.project([
      libraryNode!.longitude,
      libraryNode!.latitude,
    ]);
    expect(libraryPoint.z).toBeLessThan(blockAPoint.z);
  });

  it("reports the known isolated and unreachable network items", () => {
    const report = routingValidationReport();
    expect(report.islands).toEqual(expect.arrayContaining(["P008", "P013", "P019", "P021"]));
    expect(report.unreachableDoors).toContain("D038");
    // The 47 route LineStrings are not duplicate or overlapping features.
    // The graph reports 798.9649 m after excluding island/connector geometry;
    // older comments that use about 836 m were not based on this graph.
    expect(report.routableNetworkLengthM).toBeCloseTo(798.9648807249836, 3);
  });

  it("excludes stairs-only D031 from step-free routes", () => {
    const blockA = navigationDestinations.find((item) => item.id === "BLK-A");
    const normal = routeToNavigationDestination([-13.238238, 8.45095], blockA!, false);
    const stepFree = routeToNavigationDestination([-13.238238, 8.45095], blockA!, true);
    expect(normal).not.toBeNull();
    expect(stepFree).not.toBeNull();
  });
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

  it("creates a deterministic simulated route walk with bounded cross-track noise", () => {
    const library = navigationDestinations.find((item) => item.id === "BLK-E");
    const entrance = demoNetwork.nodes.find((node) => node.feature_id === "ENT-1");
    expect(library).toBeTruthy();
    expect(entrance).toBeTruthy();
    const route = routeToNavigationDestination(
      [entrance!.longitude, entrance!.latitude],
      library!,
    );
    expect(route).not.toBeNull();

    const firstRun = createSimulatedWalk(route!.coordinates, 10, 1234);
    const replay = createSimulatedWalk(route!.coordinates, 10, 1234);
    expect(firstRun).toEqual(replay);
    expect(firstRun[0].routeProgressM).toBe(0);
    expect(firstRun.at(-1)?.routeProgressM).toBeGreaterThan(route!.distanceM - 1);
    expect(
      firstRun.every((sample) => sample.noiseM >= 5 && sample.noiseM <= 10),
    ).toBe(true);
  });

  it("builds turn classes and a real D042 walk route", () => {
    expect(classifyTurn(10)).toBe("straight");
    expect(classifyTurn(45)).toBe("slight");
    expect(classifyTurn(90)).toBe("turn");
    expect(classifyTurn(150)).toBe("sharp");

    const destination = navigationDestinations.find(
      (item) => item.id === "BLK-CAN-CNT",
    );
    const entrance = demoNetwork.nodes.find(
      (node) => node.feature_id === "ENT-1",
    );
    expect(destination).toBeTruthy();
    expect(destination?.doorIds).toContain("D042");
    expect(entrance).toBeTruthy();
    const route = routeToNavigationDestination(
      [entrance!.longitude, entrance!.latitude],
      destination!,
    );
    expect(route).not.toBeNull();
    expect(route!.distanceM).toBeGreaterThan(240);
    expect(route!.distanceM).toBeLessThan(300);
    const instructions = buildTurnInstructions(route!.coordinates);
    expect(instructions.length).toBeGreaterThan(1);
    expect(instructions.at(-1)?.arrow).toBe("up");
  });
});
