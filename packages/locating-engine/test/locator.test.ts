import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CampusLocator,
  StepCounter,
  createDistanceBreakdown,
  localToWgs84,
  type BuildingObstacle,
  type CheckpointFeature,
  type EdgeFeature,
  type LocatorConfig,
  type NodeFeature,
} from "../src/index.js";

type FeatureCollection<Properties, Geometry> = {
  features: Array<{ properties: Properties; geometry: Geometry }>;
};

type NodeProperties = NodeFeature;
type EdgeProperties = Omit<EdgeFeature, "coordinates">;
type CheckpointProperties = {
  qr_payload: string;
  linked_node_id: string;
  verification_status: CheckpointFeature["verification_status"];
  installation_status: CheckpointFeature["installation_status"];
};
type BuildingProperties = { building_id: string };
type PointGeometry = { type: "Point"; coordinates: readonly [number, number] };
type LineStringGeometry = {
  type: "LineString";
  coordinates: readonly (readonly [number, number])[];
};
type PolygonGeometry = {
  type: "Polygon";
  coordinates: readonly (readonly (readonly [number, number])[])[];
};

function readGeoJson<Properties, Geometry>(path: string) {
  return JSON.parse(
    readFileSync(new URL(path, import.meta.url), "utf8"),
  ) as FeatureCollection<Properties, Geometry>;
}

const nodes = readGeoJson<NodeProperties, PointGeometry>(
  "../../../gis/network/network_nodes.geojson",
).features.map(({ properties }) => properties);
const edges = readGeoJson<EdgeProperties, LineStringGeometry>(
  "../../../gis/network/network_edges.geojson",
).features.map(({ properties, geometry }) => ({
  ...properties,
  coordinates: geometry.coordinates,
}));
const checkpoints = readGeoJson<CheckpointProperties, PointGeometry>(
  "../../../gis/geojson/qr_checkpoints.geojson",
).features.map(({ properties }) => ({
  code: properties.qr_payload,
  node_id: properties.linked_node_id,
  verification_status: properties.verification_status,
  installation_status: properties.installation_status,
}));
const buildings: BuildingObstacle[] = readGeoJson<
  BuildingProperties,
  PolygonGeometry
>("../../../gis/geojson/buildings.geojson").features.map(
  ({ properties, geometry }) => ({
    building_id: properties.building_id,
    rings: geometry.coordinates,
  }),
);

const config: LocatorConfig = {
  strideLengthM: 1,
  verifiedAnchorUncertaintyM: 1,
  pendingAnchorUncertaintyM: 2,
  devAnchorUncertaintyM: 5,
  anchorConfidence: 0.95,
  confidenceDecayPerMeter: 0.002,
  uncertaintyGrowthPerMeter: 0.1,
  maxGpsSnapDistanceM: 8,
  headingToleranceDeg: 20,
  allowUnverifiedData: true,
};

describe("campus locator with the supplied local-metre graph", () => {
  it("routes and simulates movement on the source graph without crossing mapped buildings", () => {
    const locator = new CampusLocator(nodes, edges, checkpoints, buildings, config);
    const anchor = locator.scanCheckpoint("LKU-CP-0004", "dev_unverified");
    const route = locator.setDestination("N01");

    expect(anchor.source).toBe("qr_unverified");
    expect(route.nodeIds[0]).toBe("N05");
    expect(route.nodeIds.at(-1)).toBe("N01");
    expect(route.edgeIds).toHaveLength(4);
    expect(route.distanceM).toBeGreaterThan(0);

    const result = locator.moveSteps(Math.ceil(route.distanceM));
    expect(result.position.currentNodeId).toBe("N01");
    expect(result.position.source).toBe("dead_reckoning");
    expect(result.position.routeRemainingM).toBe(0);
    expect(result.position.serverVerified).toBe(false);
  });

  it("grows uncertainty with movement and resets drift on another QR anchor", () => {
    const locator = new CampusLocator(nodes, edges, checkpoints, [], config);
    locator.scanCheckpoint("LKU-CP-0004", "dev_unverified");
    const initial = locator.currentPosition()!;
    const moved = locator.moveSteps(4).position;

    expect(moved.distanceSinceAnchorM).toBe(4);
    expect(moved.uncertaintyRadiusM).toBeGreaterThan(initial.uncertaintyRadiusM);

    const reanchored = locator.scanCheckpoint("LKU-CP-0003", "dev_unverified");
    expect(reanchored.anchorNodeId).toBe("N04");
    expect(reanchored.distanceSinceAnchorM).toBe(0);
    expect(reanchored.uncertaintyRadiusM).toBe(config.devAnchorUncertaintyM);
  });

  it("reroutes after a heading-supported wrong turn", () => {
    const locator = new CampusLocator(nodes, edges, checkpoints, [], config);
    locator.confirmAtNode("N02");
    locator.setDestination("N01");

    const result = locator.moveSteps(1, 180);

    expect(result.rerouted).toBe(true);
    expect(result.route?.nodeIds.slice(0, 2)).toEqual(["N02", "N03"]);
  });

  it("restores active edge progress and uncertainty from a persisted snapshot", () => {
    const locator = new CampusLocator(nodes, edges, checkpoints, [], config);
    locator.scanCheckpoint("LKU-CP-0004", "dev_unverified");
    locator.setDestination("N01");
    locator.moveSteps(4);
    const snapshot = locator.snapshot();

    const restored = new CampusLocator(nodes, edges, checkpoints, [], config);
    restored.restore(snapshot);
    expect(restored.currentPosition()).toEqual(locator.currentPosition());
    expect(restored.moveSteps(2).position).toEqual(locator.moveSteps(2).position);
  });

  it("does not enable GPS conversion before four surveyed control points", () => {
    expect(localToWgs84([1, 2], undefined)).toBeNull();
    expect(
      localToWgs84([1, 2], {
        enabled: true,
        surveyedControlPointCount: 3,
        model: "similarity",
        a: 1,
        b: 0,
        tx: 0,
        ty: 0,
        projectedCrs: "EPSG:32628",
        projection: {
          wgs84ToProjected: () => ({ eastingM: 0, northingM: 0 }),
          projectedToWgs84: () => ({ latitude: 0, longitude: 0 }),
        },
      }),
    ).toBeNull();
  });

  it("snaps enabled GPS to a graph edge and permits continued dead reckoning", () => {
    const locator = new CampusLocator(nodes, edges, checkpoints, [], {
      ...config,
      georeferencing: {
        enabled: true,
        surveyedControlPointCount: 4,
        model: "similarity",
        a: 1,
        b: 0,
        tx: 0,
        ty: 0,
        projectedCrs: "EPSG:32628",
        projection: {
          wgs84ToProjected: ({ latitude, longitude }) => ({
            eastingM: longitude,
            northingM: latitude,
          }),
          projectedToWgs84: ({ eastingM, northingM }) => ({
            latitude: northingM,
            longitude: eastingM,
          }),
        },
      },
    });
    locator.scanCheckpoint("LKU-CP-0004", "dev_unverified");
    locator.setDestination("N01");

    const gps = locator.applyGpsEstimate(
      { latitude: 74, longitude: 89 },
      2,
    );
    expect(gps?.source).toBe("gps_estimated");
    expect(gps?.edgeId).not.toBeNull();

    const moved = locator.moveSteps(2).position;
    expect(moved.source).toBe("dead_reckoning");
    expect(moved.distanceSinceAnchorM).toBeGreaterThan(0);
  });

  it("rejects a route edge that crosses a building polygon", () => {
    const blockedEdge: EdgeFeature = {
      edge_id: "E-TEST",
      from_node: "N01",
      to_node: "N02",
      route_type: "pedestrian",
      length_m_approx: 10,
      directed: "no",
      access_restriction: "none_known",
      step_free: "unknown",
      verification_status: "unverified",
      coordinates: [
        [88, 95],
        [89, 83],
      ],
    };
    const obstacle: BuildingObstacle = {
      building_id: "BLD-TEST",
      rings: [
        [
          [88.2, 90],
          [88.8, 90],
          [88.8, 88],
          [88.2, 88],
          [88.2, 90],
        ],
      ],
    };
    const locator = new CampusLocator(
      nodes,
      [blockedEdge],
      [],
      [obstacle],
      config,
    );
    locator.confirmAtNode("N01");
    expect(() => locator.setDestination("N02")).toThrow("No route is available");
  });
});

describe("step counter", () => {
  const counterConfig = { maxPlausibleStepDelta: 100 };

  function cumulative(eventId: string, recordedAtMs: number, steps: number) {
    return {
      eventId,
      source: "android_step_counter" as const,
      recordedAtMs,
      cumulativeSteps: steps,
    };
  }

  it("handles baseline, increments, duplicates, out-of-order values, resets and large jumps", () => {
    const counter = new StepCounter(counterConfig);
    expect(counter.process(cumulative("baseline", 1, 100)).reason).toBe("baseline");
    expect(counter.process(cumulative("next", 2, 106))).toMatchObject({
      delta: 6,
      totalSteps: 6,
      accepted: true,
    });
    expect(counter.process(cumulative("next", 3, 110)).reason).toBe("duplicate");
    expect(counter.process(cumulative("old", 1, 108)).reason).toBe("out_of_order");
    expect(counter.process(cumulative("reset", 4, 2)).reason).toBe("counter_reset");
    expect(counter.process(cumulative("jump", 5, 1000)).reason).toBe(
      "implausible_delta",
    );
    expect(counter.snapshot().totalSteps).toBe(6);
  });

  it("persists idempotency state across restart and re-baselines on resume", () => {
    const counter = new StepCounter(counterConfig);
    counter.process(cumulative("baseline", 1, 10));
    counter.process(cumulative("steps", 2, 15));
    counter.pause();
    const restarted = new StepCounter(counterConfig, counter.snapshot());

    expect(restarted.process(cumulative("steps", 3, 20)).reason).toBe("duplicate");
    restarted.resume();
    expect(restarted.process(cumulative("resume", 4, 500)).reason).toBe("baseline");
    expect(restarted.process(cumulative("later", 5, 502)).delta).toBe(2);
    expect(restarted.snapshot().totalSteps).toBe(7);
  });
});

it("keeps planned, step, GPS and OS distances distinct", () => {
  expect(
    createDistanceBreakdown({
      plannedDistanceM: 100,
      totalSteps: 92,
      strideLengthM: 1,
      gpsDistanceM: null,
      osDistanceM: 95,
    }),
  ).toEqual({
    plannedDistanceM: 100,
    stepDerivedDistanceM: 92,
    gpsDistanceM: null,
    osDistanceM: 95,
  });
});
