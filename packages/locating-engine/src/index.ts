export type Coordinate = readonly [x: number, y: number];

export type NodeFeature = {
  node_id: string;
  local_x: number;
  local_y: number;
  verification_status: string;
};

export type EdgeFeature = {
  edge_id: string;
  from_node: string;
  to_node: string;
  route_type: string;
  length_m_approx: number;
  directed: string;
  access_restriction: string;
  step_free: string;
  verification_status: string;
  confidence?: string | null;
  coordinates: readonly Coordinate[];
};

export type BuildingObstacle = {
  building_id: string;
  rings: readonly (readonly Coordinate[])[];
};

export type CheckpointFeature = {
  code: string;
  node_id: string;
  verification_status: "verified" | "proposed" | "unverified";
  installation_status: "installed" | "not_installed";
};

export type CheckpointEvidenceStatus =
  | "server_verified"
  | "pending"
  | "dev_unverified"
  | "rejected";

export type PositionSource =
  | "qr_verified"
  | "qr_pending"
  | "qr_unverified"
  | "dead_reckoning"
  | "gps_estimated"
  | "user_confirmed";

export type PositionEstimate = {
  x: number;
  y: number;
  source: PositionSource;
  confidence: number;
  uncertaintyRadiusM: number;
  distanceSinceAnchorM: number;
  anchorNodeId: string;
  currentNodeId: string | null;
  edgeId: string | null;
  routeProgressM: number;
  routeRemainingM: number | null;
  evidenceStatus: CheckpointEvidenceStatus | "none";
  serverVerified: boolean;
};

export type LocatorConfig = {
  strideLengthM: number;
  verifiedAnchorUncertaintyM: number;
  pendingAnchorUncertaintyM: number;
  devAnchorUncertaintyM: number;
  anchorConfidence: number;
  confidenceDecayPerMeter: number;
  uncertaintyGrowthPerMeter: number;
  maxGpsSnapDistanceM: number;
  headingToleranceDeg: number;
  allowUnverifiedData: boolean;
  georeferencing?: GeoreferencingConfig;
};

export type ProjectedCoordinate = { eastingM: number; northingM: number };
export type Wgs84Coordinate = { latitude: number; longitude: number };

export type GeoreferencingConfig = {
  enabled: boolean;
  surveyedControlPointCount: number;
  model: "similarity";
  a: number;
  b: number;
  tx: number;
  ty: number;
  projectedCrs: "EPSG:32628";
  projection: {
    wgs84ToProjected(
      coordinate: Wgs84Coordinate,
    ): ProjectedCoordinate;
    projectedToWgs84(
      coordinate: ProjectedCoordinate,
    ): Wgs84Coordinate;
  };
};

export type StepReading = {
  eventId: string;
  source:
    | "android_step_counter"
    | "android_step_detector"
    | "ios_pedometer"
    | "accelerometer_fallback";
  recordedAtMs: number;
  cumulativeSteps?: number;
  stepDelta?: number;
};

export type StepResult = {
  eventId: string;
  delta: number;
  totalSteps: number;
  accepted: boolean;
  reason:
    | "accepted"
    | "baseline"
    | "duplicate"
    | "out_of_order"
    | "paused"
    | "counter_reset"
    | "implausible_delta"
    | "invalid_reading";
};

export type StepCounterSnapshot = {
  totalSteps: number;
  lastCumulativeSteps: number | null;
  lastRecordedAtMs: number | null;
  paused: boolean;
  rebaselineOnNextReading: boolean;
  processedEventIds: readonly string[];
};

export type StepCounterConfig = {
  maxPlausibleStepDelta: number;
};

export type DistanceBreakdown = {
  plannedDistanceM: number | null;
  stepDerivedDistanceM: number | null;
  gpsDistanceM: number | null;
  osDistanceM: number | null;
};

type GraphNode = {
  id: string;
  point: Coordinate;
  verificationStatus: string;
};

type GraphEdge = {
  feature: EdgeFeature;
  fromNodeId: string;
  toNodeId: string;
  directed: boolean;
};

type Traversal = {
  edge: GraphEdge;
  fromNodeId: string;
  toNodeId: string;
  startAtFromNode: boolean;
};

export type Route = {
  nodeIds: string[];
  edgeIds: string[];
  distanceM: number;
};

export type LocatorSnapshot = {
  anchorNodeId: string | null;
  currentNodeId: string | null;
  currentEdge: {
    edgeId: string;
    fromNodeId: string;
    toNodeId: string;
    startAtFromNode: boolean;
    progressM: number;
  } | null;
  destinationNodeId: string | null;
  plannedRoute: Route | null;
  estimate: PositionEstimate | null;
  paused: boolean;
};

type NearestEdge = {
  traversal: Traversal;
  point: Coordinate;
  progressM: number;
  distanceM: number;
};

const blockedRestrictions = new Set([
  "blocked",
  "closed",
  "restricted",
  "prohibited",
]);

export function isGeoreferencingAvailable(
  config: GeoreferencingConfig | undefined,
): config is GeoreferencingConfig {
  return Boolean(
    config?.enabled &&
      config.surveyedControlPointCount >= 4 &&
      config.projectedCrs === "EPSG:32628",
  );
}

export function localToWgs84(
  coordinate: Coordinate,
  config: GeoreferencingConfig | undefined,
): Wgs84Coordinate | null {
  if (!isGeoreferencingAvailable(config)) {
    return null;
  }
  const [x, y] = coordinate;
  const projected = {
    eastingM: config.a * x - config.b * y + config.tx,
    northingM: config.b * x + config.a * y + config.ty,
  };
  return config.projection.projectedToWgs84(projected);
}

export function wgs84ToLocal(
  coordinate: Wgs84Coordinate,
  config: GeoreferencingConfig | undefined,
): Coordinate | null {
  if (!isGeoreferencingAvailable(config)) {
    return null;
  }
  const projected = config.projection.wgs84ToProjected(coordinate);
  const denominator = config.a * config.a + config.b * config.b;
  if (denominator === 0) {
    throw new Error("Georeferencing similarity transform is singular.");
  }
  const deltaEasting = projected.eastingM - config.tx;
  const deltaNorthing = projected.northingM - config.ty;
  return [
    (config.a * deltaEasting + config.b * deltaNorthing) / denominator,
    (-config.b * deltaEasting + config.a * deltaNorthing) / denominator,
  ];
}

export class StepCounter {
  private totalSteps = 0;
  private lastCumulativeSteps: number | null = null;
  private lastRecordedAtMs: number | null = null;
  private paused = false;
  private rebaselineOnNextReading = false;
  private readonly processedEventIds = new Set<string>();

  constructor(
    private readonly config: StepCounterConfig,
    snapshot?: StepCounterSnapshot,
  ) {
    if (!Number.isFinite(config.maxPlausibleStepDelta) || config.maxPlausibleStepDelta < 1) {
      throw new Error("maxPlausibleStepDelta must be a positive number.");
    }
    if (snapshot) {
      this.totalSteps = snapshot.totalSteps;
      this.lastCumulativeSteps = snapshot.lastCumulativeSteps;
      this.lastRecordedAtMs = snapshot.lastRecordedAtMs;
      this.paused = snapshot.paused;
      this.rebaselineOnNextReading = snapshot.rebaselineOnNextReading;
      for (const eventId of snapshot.processedEventIds) {
        this.processedEventIds.add(eventId);
      }
    }
  }

  process(reading: StepReading): StepResult {
    if (this.processedEventIds.has(reading.eventId)) {
      return this.result(reading.eventId, 0, false, "duplicate");
    }
    this.processedEventIds.add(reading.eventId);

    if (
      !reading.eventId ||
      !Number.isFinite(reading.recordedAtMs) ||
      !this.hasValidMeasurement(reading)
    ) {
      return this.result(reading.eventId, 0, false, "invalid_reading");
    }
    if (
      this.lastRecordedAtMs !== null &&
      reading.recordedAtMs < this.lastRecordedAtMs
    ) {
      return this.result(reading.eventId, 0, false, "out_of_order");
    }
    if (this.paused) {
      this.lastRecordedAtMs = reading.recordedAtMs;
      return this.result(reading.eventId, 0, false, "paused");
    }

    const cumulative = this.isCumulativeSource(reading.source);
    if (cumulative) {
      const current = reading.cumulativeSteps!;
      if (this.rebaselineOnNextReading || this.lastCumulativeSteps === null) {
        this.lastCumulativeSteps = current;
        this.rebaselineOnNextReading = false;
        this.lastRecordedAtMs = reading.recordedAtMs;
        return this.result(reading.eventId, 0, false, "baseline");
      }
      if (current < this.lastCumulativeSteps) {
        this.lastCumulativeSteps = current;
        this.lastRecordedAtMs = reading.recordedAtMs;
        return this.result(reading.eventId, 0, false, "counter_reset");
      }
      const delta = current - this.lastCumulativeSteps;
      this.lastCumulativeSteps = current;
      this.lastRecordedAtMs = reading.recordedAtMs;
      if (delta > this.config.maxPlausibleStepDelta) {
        return this.result(reading.eventId, 0, false, "implausible_delta");
      }
      this.totalSteps += delta;
      return this.result(reading.eventId, delta, true, "accepted");
    }

    const delta = reading.stepDelta!;
    this.lastRecordedAtMs = reading.recordedAtMs;
    if (delta > this.config.maxPlausibleStepDelta) {
      return this.result(reading.eventId, 0, false, "implausible_delta");
    }
    this.totalSteps += delta;
    return this.result(reading.eventId, delta, true, "accepted");
  }

  pause(): void {
    this.paused = true;
    this.rebaselineOnNextReading = true;
  }

  resume(): void {
    this.paused = false;
    this.rebaselineOnNextReading = true;
  }

  snapshot(): StepCounterSnapshot {
    return {
      totalSteps: this.totalSteps,
      lastCumulativeSteps: this.lastCumulativeSteps,
      lastRecordedAtMs: this.lastRecordedAtMs,
      paused: this.paused,
      rebaselineOnNextReading: this.rebaselineOnNextReading,
      processedEventIds: [...this.processedEventIds],
    };
  }

  private hasValidMeasurement(reading: StepReading): boolean {
    if (this.isCumulativeSource(reading.source)) {
      return (
        Number.isSafeInteger(reading.cumulativeSteps) &&
        reading.cumulativeSteps! >= 0
      );
    }
    return Number.isSafeInteger(reading.stepDelta) && reading.stepDelta! >= 0;
  }

  private isCumulativeSource(source: StepReading["source"]): boolean {
    return source === "android_step_counter" || source === "ios_pedometer";
  }

  private result(
    eventId: string,
    delta: number,
    accepted: boolean,
    reason: StepResult["reason"],
  ): StepResult {
    return {
      eventId,
      delta,
      totalSteps: this.totalSteps,
      accepted,
      reason,
    };
  }
}

export class CampusLocator {
  private readonly nodes = new Map<string, GraphNode>();
  private readonly edges = new Map<string, GraphEdge>();
  private readonly adjacency = new Map<string, Traversal[]>();
  private readonly checkpoints = new Map<string, CheckpointFeature>();
  private anchorNodeId: string | null = null;
  private currentNodeId: string | null = null;
  private currentEdge: {
    traversal: Traversal;
    progressM: number;
  } | null = null;
  private destinationNodeId: string | null = null;
  private plannedRoute: Route | null = null;
  private estimate: PositionEstimate | null = null;
  private paused = false;
  private rerouted = false;

  constructor(
    nodes: readonly NodeFeature[],
    edges: readonly EdgeFeature[],
    checkpoints: readonly CheckpointFeature[],
    buildings: readonly BuildingObstacle[],
    private readonly config: LocatorConfig,
  ) {
    this.validateConfig(config);
    for (const node of nodes) {
      if (
        !Number.isFinite(node.local_x) ||
        !Number.isFinite(node.local_y) ||
        this.nodes.has(node.node_id)
      ) {
        throw new Error(`Invalid or duplicate network node ${node.node_id}.`);
      }
      this.nodes.set(node.node_id, {
        id: node.node_id,
        point: [node.local_x, node.local_y],
        verificationStatus: node.verification_status,
      });
      this.adjacency.set(node.node_id, []);
    }
    for (const feature of edges) {
      this.addEdge(feature, buildings);
    }
    for (const checkpoint of checkpoints) {
      if (!this.nodes.has(checkpoint.node_id)) {
        throw new Error(
          `Checkpoint ${checkpoint.code} references unknown node ${checkpoint.node_id}.`,
        );
      }
      this.checkpoints.set(checkpoint.code, checkpoint);
    }
  }

  setDestination(destinationNodeId: string): Route {
    if (!this.nodes.has(destinationNodeId)) {
      throw new Error(`Unknown destination node ${destinationNodeId}.`);
    }
    if (!this.currentNodeId) {
      throw new Error("Scan or confirm a mapped network node before routing.");
    }
    const route = this.findRoute(this.currentNodeId, destinationNodeId);
    if (!route) {
      throw new Error(`No route is available to node ${destinationNodeId}.`);
    }
    this.destinationNodeId = destinationNodeId;
    this.plannedRoute = route;
    if (this.estimate) {
      this.estimate = {
        ...this.estimate,
        routeProgressM: 0,
        routeRemainingM: route.distanceM,
      };
    }
    return route;
  }

  scanCheckpoint(
    code: string,
    evidenceStatus: CheckpointEvidenceStatus,
  ): PositionEstimate {
    const checkpoint = this.checkpoints.get(code);
    if (!checkpoint) {
      throw new Error(`Unknown checkpoint ${code}.`);
    }
    if (evidenceStatus === "rejected") {
      throw new Error(`Checkpoint ${code} was rejected by the server.`);
    }
    if (
      evidenceStatus === "server_verified" &&
      (checkpoint.verification_status !== "verified" ||
        checkpoint.installation_status !== "installed")
    ) {
      throw new Error("Only verified, installed checkpoints can be server-verified.");
    }
    if (
      evidenceStatus === "dev_unverified" &&
      (!this.config.allowUnverifiedData ||
        !["proposed", "unverified"].includes(checkpoint.verification_status))
    ) {
      throw new Error("Unverified checkpoint use is disabled.");
    }
    const source: PositionSource =
      evidenceStatus === "server_verified"
        ? "qr_verified"
        : evidenceStatus === "pending"
          ? "qr_pending"
          : "qr_unverified";
    const uncertaintyRadiusM =
      evidenceStatus === "server_verified"
        ? this.config.verifiedAnchorUncertaintyM
        : evidenceStatus === "pending"
          ? this.config.pendingAnchorUncertaintyM
          : this.config.devAnchorUncertaintyM;
    const confidence =
      evidenceStatus === "server_verified"
        ? this.config.anchorConfidence
        : Math.min(this.config.anchorConfidence, 0.5);
    this.anchorAtNode(checkpoint.node_id, {
      source,
      confidence,
      uncertaintyRadiusM,
      evidenceStatus,
      serverVerified: evidenceStatus === "server_verified",
    });
    return this.estimate!;
  }

  confirmAtNode(nodeId: string): PositionEstimate {
    if (!this.nodes.has(nodeId)) {
      throw new Error(`Unknown network node ${nodeId}.`);
    }
    this.anchorAtNode(nodeId, {
      source: "user_confirmed",
      confidence: Math.min(this.config.anchorConfidence, 0.6),
      uncertaintyRadiusM: this.config.pendingAnchorUncertaintyM,
      evidenceStatus: "none",
      serverVerified: false,
    });
    return this.estimate!;
  }

  moveSteps(stepDelta: number, headingDeg?: number): {
    position: PositionEstimate;
    rerouted: boolean;
    route: Route | null;
  } {
    if (!Number.isSafeInteger(stepDelta) || stepDelta < 0) {
      throw new Error("stepDelta must be a non-negative integer.");
    }
    if (
      !this.estimate ||
      !this.anchorNodeId ||
      (!this.currentNodeId && !this.currentEdge)
    ) {
      throw new Error("Position requires a QR, GPS, or user-confirmed anchor.");
    }
    if (this.paused || stepDelta === 0) {
      return { position: this.estimate, rerouted: false, route: this.plannedRoute };
    }
    if (
      headingDeg !== undefined &&
      (!Number.isFinite(headingDeg) || headingDeg < 0 || headingDeg >= 360)
    ) {
      throw new Error("headingDeg must be in the range [0, 360).");
    }
    const movementM = stepDelta * this.config.strideLengthM;
    this.rerouted = false;
    let remainingM = movementM;
    let routeProgressM = this.estimate.routeProgressM;
    while (remainingM > 1e-8) {
      if (!this.currentEdge) {
        if (!this.currentNodeId) {
          break;
        }
        const selected = this.selectTraversal(this.currentNodeId, headingDeg);
        if (!selected) {
          break;
        }
        this.currentEdge = { traversal: selected.traversal, progressM: 0 };
        if (selected.wrongTurn) {
          this.rerouted = true;
        }
      }
      const edgeRemainingM =
        this.currentEdge.traversal.edge.feature.length_m_approx -
        this.currentEdge.progressM;
      const stepOnEdgeM = Math.min(remainingM, edgeRemainingM);
      this.currentEdge.progressM += stepOnEdgeM;
      remainingM -= stepOnEdgeM;
      routeProgressM += stepOnEdgeM;
      const coordinate = this.coordinateOnCurrentEdge();
      const arrivedAtNode =
        this.currentEdge.progressM >=
        this.currentEdge.traversal.edge.feature.length_m_approx - 1e-8;
      if (arrivedAtNode) {
        this.currentNodeId = this.currentEdge.traversal.toNodeId;
        this.currentEdge = null;
        if (
          this.destinationNodeId &&
          this.currentNodeId !== this.destinationNodeId &&
          this.rerouted
        ) {
          const reroute = this.findRoute(
            this.currentNodeId,
            this.destinationNodeId,
          );
          this.plannedRoute = reroute;
        }
      }
      this.updateEstimate(coordinate, stepOnEdgeM, routeProgressM);
    }
    if (remainingM > 0) {
      this.updateEstimate(this.estimatePosition(), remainingM, routeProgressM);
    }
    return {
      position: this.estimate!,
      rerouted: this.rerouted,
      route: this.plannedRoute,
    };
  }

  applyGpsEstimate(
    coordinate: Wgs84Coordinate,
    accuracyM: number,
  ): PositionEstimate | null {
    const georeferencing = this.config.georeferencing;
    if (
      !isGeoreferencingAvailable(georeferencing) ||
      !Number.isFinite(accuracyM) ||
      accuracyM < 0
    ) {
      return null;
    }
    const localPoint = wgs84ToLocal(coordinate, georeferencing);
    if (!localPoint) {
      return null;
    }
    const nearest = this.nearestValidEdge(localPoint);
    if (!nearest || nearest.distanceM > this.config.maxGpsSnapDistanceM) {
      return null;
    }
    if (!this.anchorNodeId) {
      this.anchorNodeId = nearest.traversal.fromNodeId;
    }
    this.currentNodeId =
      nearest.progressM === 0 ? nearest.traversal.fromNodeId : null;
    this.currentEdge = {
      traversal: nearest.traversal,
      progressM: nearest.progressM,
    };
    const routeRemainingM = this.destinationNodeId
      ? this.routeDistanceFromNearest(nearest, this.destinationNodeId)
      : null;
    const uncertaintyRadiusM = Math.max(accuracyM, nearest.distanceM);
    this.estimate = {
      x: nearest.point[0],
      y: nearest.point[1],
      source: "gps_estimated",
      confidence: Math.max(0, this.config.anchorConfidence - uncertaintyRadiusM),
      uncertaintyRadiusM,
      distanceSinceAnchorM: uncertaintyRadiusM,
      anchorNodeId: this.anchorNodeId,
      currentNodeId: this.currentNodeId,
      edgeId: nearest.traversal.edge.feature.edge_id,
      routeProgressM: 0,
      routeRemainingM,
      evidenceStatus: "none",
      serverVerified: false,
    };
    return this.estimate;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  currentPosition(): PositionEstimate | null {
    return this.estimate;
  }

  currentRoute(): Route | null {
    return this.plannedRoute;
  }

  snapshot(): LocatorSnapshot {
    return {
      anchorNodeId: this.anchorNodeId,
      currentNodeId: this.currentNodeId,
      currentEdge: this.currentEdge
        ? {
            edgeId: this.currentEdge.traversal.edge.feature.edge_id,
            fromNodeId: this.currentEdge.traversal.fromNodeId,
            toNodeId: this.currentEdge.traversal.toNodeId,
            startAtFromNode: this.currentEdge.traversal.startAtFromNode,
            progressM: this.currentEdge.progressM,
          }
        : null,
      destinationNodeId: this.destinationNodeId,
      plannedRoute: this.plannedRoute,
      estimate: this.estimate,
      paused: this.paused,
    };
  }

  restore(snapshot: LocatorSnapshot): void {
    if (
      (snapshot.anchorNodeId !== null && !this.nodes.has(snapshot.anchorNodeId)) ||
      (snapshot.currentNodeId !== null && !this.nodes.has(snapshot.currentNodeId)) ||
      (snapshot.destinationNodeId !== null &&
        !this.nodes.has(snapshot.destinationNodeId))
    ) {
      throw new Error("Locator snapshot references an unknown network node.");
    }
    let restoredEdge: CampusLocator["currentEdge"] = null;
    if (snapshot.currentEdge) {
      const edge = this.edges.get(snapshot.currentEdge.edgeId);
      const traversal = edge
        ? (this.adjacency.get(snapshot.currentEdge.fromNodeId) ?? []).find(
            (candidate) =>
              candidate.edge.feature.edge_id === snapshot.currentEdge!.edgeId &&
              candidate.toNodeId === snapshot.currentEdge!.toNodeId &&
              candidate.startAtFromNode ===
                snapshot.currentEdge!.startAtFromNode,
          )
        : undefined;
      if (
        !edge ||
        !traversal ||
        !Number.isFinite(snapshot.currentEdge.progressM) ||
        snapshot.currentEdge.progressM < 0 ||
        snapshot.currentEdge.progressM > edge.feature.length_m_approx
      ) {
        throw new Error("Locator snapshot contains an invalid active graph edge.");
      }
      restoredEdge = {
        traversal,
        progressM: snapshot.currentEdge.progressM,
      };
    }
    if (snapshot.plannedRoute) {
      const hasUnknownRouteFeature = snapshot.plannedRoute.edgeIds.some(
        (edgeId) => !this.edges.has(edgeId),
      );
      if (hasUnknownRouteFeature) {
        throw new Error("Locator snapshot route references an unavailable edge.");
      }
    }
    this.anchorNodeId = snapshot.anchorNodeId;
    this.currentNodeId = snapshot.currentNodeId;
    this.currentEdge = restoredEdge;
    this.destinationNodeId = snapshot.destinationNodeId;
    this.plannedRoute = snapshot.plannedRoute;
    this.estimate = snapshot.estimate;
    this.paused = snapshot.paused;
  }

  private addEdge(
    feature: EdgeFeature,
    buildings: readonly BuildingObstacle[],
  ): void {
    if (
      !this.nodes.has(feature.from_node) ||
      !this.nodes.has(feature.to_node) ||
      feature.from_node === feature.to_node
    ) {
      throw new Error(`Edge ${feature.edge_id} has invalid endpoint nodes.`);
    }
    if (
      this.edges.has(feature.edge_id) ||
      feature.coordinates.length < 2 ||
      !Number.isFinite(feature.length_m_approx) ||
      feature.length_m_approx <= 0 ||
      feature.coordinates.some(
        ([x, y]) => !Number.isFinite(x) || !Number.isFinite(y),
      )
    ) {
      throw new Error(`Edge ${feature.edge_id} has invalid geometry or length.`);
    }
    if (this.edgeIsBlocked(feature) || this.edgeCrossesBuilding(feature, buildings)) {
      return;
    }
    const direction = feature.directed.toLowerCase();
    const graphEdge: GraphEdge = {
      feature,
      fromNodeId: feature.from_node,
      toNodeId: feature.to_node,
      directed: direction.startsWith("yes"),
    };
    this.edges.set(feature.edge_id, graphEdge);
    this.adjacency.get(feature.from_node)!.push({
      edge: graphEdge,
      fromNodeId: feature.from_node,
      toNodeId: feature.to_node,
      startAtFromNode: true,
    });
    if (!graphEdge.directed) {
      this.adjacency.get(feature.to_node)!.push({
        edge: graphEdge,
        fromNodeId: feature.to_node,
        toNodeId: graphEdge.fromNodeId,
        startAtFromNode: false,
      });
    }
  }

  private edgeIsBlocked(feature: EdgeFeature): boolean {
    const status = feature.verification_status;
    if (
      status !== "approved" &&
      (!this.config.allowUnverifiedData ||
        !["unverified", "proposed"].includes(status))
    ) {
      return true;
    }
    return blockedRestrictions.has(feature.access_restriction.toLowerCase());
  }

  private edgeCrossesBuilding(
    edge: EdgeFeature,
    buildings: readonly BuildingObstacle[],
  ): boolean {
    return buildings.some((building) =>
      building.rings.some((ring) => polylineIntersectsRing(edge.coordinates, ring)),
    );
  }

  private validateConfig(config: LocatorConfig): void {
    const positiveValues = [
      config.strideLengthM,
      config.verifiedAnchorUncertaintyM,
      config.pendingAnchorUncertaintyM,
      config.devAnchorUncertaintyM,
      config.uncertaintyGrowthPerMeter,
      config.maxGpsSnapDistanceM,
    ];
    if (positiveValues.some((value) => !Number.isFinite(value) || value < 0)) {
      throw new Error("Locator configuration distances must be finite and non-negative.");
    }
    if (
      !Number.isFinite(config.anchorConfidence) ||
      config.anchorConfidence < 0 ||
      config.anchorConfidence > 1 ||
      !Number.isFinite(config.confidenceDecayPerMeter) ||
      config.confidenceDecayPerMeter < 0 ||
      !Number.isFinite(config.headingToleranceDeg) ||
      config.headingToleranceDeg < 0 ||
      config.headingToleranceDeg > 180
    ) {
      throw new Error("Locator configuration contains an invalid confidence or heading value.");
    }
  }

  private anchorAtNode(
    nodeId: string,
    evidence: {
      source: PositionSource;
      confidence: number;
      uncertaintyRadiusM: number;
      evidenceStatus: PositionEstimate["evidenceStatus"];
      serverVerified: boolean;
    },
  ): void {
    const node = this.nodes.get(nodeId);
    if (!node) {
      throw new Error(`Unknown anchor node ${nodeId}.`);
    }
    this.anchorNodeId = nodeId;
    this.currentNodeId = nodeId;
    this.currentEdge = null;
    this.plannedRoute = this.destinationNodeId
      ? this.findRoute(nodeId, this.destinationNodeId)
      : null;
    this.estimate = {
      x: node.point[0],
      y: node.point[1],
      source: evidence.source,
      confidence: evidence.confidence,
      uncertaintyRadiusM: evidence.uncertaintyRadiusM,
      distanceSinceAnchorM: 0,
      anchorNodeId: nodeId,
      currentNodeId: nodeId,
      edgeId: null,
      routeProgressM: 0,
      routeRemainingM: this.plannedRoute?.distanceM ?? null,
      evidenceStatus: evidence.evidenceStatus,
      serverVerified: evidence.serverVerified,
    };
  }

  private selectTraversal(
    currentNodeId: string,
    headingDeg?: number,
  ): { traversal: Traversal; wrongTurn: boolean } | null {
    const candidates = (this.adjacency.get(currentNodeId) ?? []).filter(
      (traversal) => this.traversalAllowed(traversal),
    );
    if (!candidates.length) {
      return null;
    }
    const expectedEdgeId = this.expectedNextEdgeId(currentNodeId);
    let selected: Traversal | undefined;
    if (headingDeg !== undefined) {
      const ranked = candidates
        .map((traversal) => ({
          traversal,
          difference: angularDifference(
            bearingFromNode(traversal, this.nodes),
            headingDeg,
          ),
        }))
        .sort((left, right) => left.difference - right.difference);
      const best = ranked[0];
      if (!best || best.difference > this.config.headingToleranceDeg) {
        return null;
      }
      selected = best.traversal;
    } else if (expectedEdgeId) {
      selected = candidates.find(
        (traversal) => traversal.edge.feature.edge_id === expectedEdgeId,
      );
    }
    if (!selected) {
      const route = this.destinationNodeId
        ? this.findRoute(currentNodeId, this.destinationNodeId)
        : null;
      const firstEdgeId = route?.edgeIds[0];
      selected = candidates.find(
        (traversal) => traversal.edge.feature.edge_id === firstEdgeId,
      );
    }
    if (!selected) {
      return null;
    }
    const wrongTurn =
      expectedEdgeId !== null &&
      selected.edge.feature.edge_id !== expectedEdgeId;
    if (wrongTurn && this.destinationNodeId) {
      const onward = this.findRoute(selected.toNodeId, this.destinationNodeId);
      this.plannedRoute = onward
        ? {
            nodeIds: [currentNodeId, selected.toNodeId, ...onward.nodeIds.slice(1)],
            edgeIds: [selected.edge.feature.edge_id, ...onward.edgeIds],
            distanceM: selected.edge.feature.length_m_approx + onward.distanceM,
          }
        : null;
    }
    return { traversal: selected, wrongTurn };
  }

  private expectedNextEdgeId(nodeId: string): string | null {
    if (!this.plannedRoute) {
      return null;
    }
    const index = this.plannedRoute.nodeIds.indexOf(nodeId);
    if (index < 0 || index >= this.plannedRoute.edgeIds.length) {
      return null;
    }
    return this.plannedRoute.edgeIds[index] ?? null;
  }

  private traversalAllowed(traversal: Traversal): boolean {
    const feature = traversal.edge.feature;
    return (
      !blockedRestrictions.has(feature.access_restriction.toLowerCase()) &&
      feature.verification_status !== "retired" &&
      (feature.verification_status === "approved" ||
        (this.config.allowUnverifiedData &&
          ["unverified", "proposed"].includes(feature.verification_status)))
    );
  }

  private findRoute(origin: string, destination: string): Route | null {
    if (origin === destination) {
      return { nodeIds: [origin], edgeIds: [], distanceM: 0 };
    }
    const costs = new Map<string, number>([[origin, 0]]);
    const previous = new Map<string, Traversal>();
    const queue: Array<{ nodeId: string; cost: number }> = [
      { nodeId: origin, cost: 0 },
    ];
    while (queue.length) {
      queue.sort((left, right) => left.cost - right.cost);
      const current = queue.shift()!;
      if (current.cost !== costs.get(current.nodeId)) {
        continue;
      }
      if (current.nodeId === destination) {
        break;
      }
      for (const traversal of this.adjacency.get(current.nodeId) ?? []) {
        if (!this.traversalAllowed(traversal)) {
          continue;
        }
        const candidate =
          current.cost + traversal.edge.feature.length_m_approx;
        if (candidate >= (costs.get(traversal.toNodeId) ?? Number.POSITIVE_INFINITY)) {
          continue;
        }
        costs.set(traversal.toNodeId, candidate);
        previous.set(traversal.toNodeId, traversal);
        queue.push({ nodeId: traversal.toNodeId, cost: candidate });
      }
    }
    if (!previous.has(destination)) {
      return null;
    }
    const reversed: Traversal[] = [];
    let cursor = destination;
    while (cursor !== origin) {
      const traversal = previous.get(cursor);
      if (!traversal) {
        return null;
      }
      reversed.push(traversal);
      cursor = traversal.fromNodeId;
    }
    const traversals = reversed.reverse();
    return {
      nodeIds: [origin, ...traversals.map((traversal) => traversal.toNodeId)],
      edgeIds: traversals.map((traversal) => traversal.edge.feature.edge_id),
      distanceM: costs.get(destination)!,
    };
  }

  private coordinateOnCurrentEdge(): Coordinate {
    if (!this.currentEdge) {
      return this.estimatePosition();
    }
    const coordinates = this.currentEdge.traversal.startAtFromNode
      ? this.currentEdge.traversal.edge.feature.coordinates
      : [...this.currentEdge.traversal.edge.feature.coordinates].reverse();
    const fraction =
      this.currentEdge.progressM /
      this.currentEdge.traversal.edge.feature.length_m_approx;
    return interpolatePolyline(coordinates, fraction);
  }

  private updateEstimate(
    coordinate: Coordinate,
    distanceMovedM: number,
    routeProgressM: number,
  ): void {
    if (!this.estimate || !this.anchorNodeId) {
      return;
    }
    const distanceSinceAnchorM =
      this.estimate.distanceSinceAnchorM + distanceMovedM;
    const uncertaintyRadiusM =
      this.estimate.uncertaintyRadiusM +
      distanceMovedM * this.config.uncertaintyGrowthPerMeter;
    this.estimate = {
      ...this.estimate,
      x: coordinate[0],
      y: coordinate[1],
      source: "dead_reckoning",
      confidence: Math.max(
        0,
        this.estimate.confidence -
          distanceMovedM * this.config.confidenceDecayPerMeter,
      ),
      uncertaintyRadiusM,
      distanceSinceAnchorM,
      currentNodeId: this.currentEdge ? null : this.currentNodeId,
      edgeId: this.currentEdge?.traversal.edge.feature.edge_id ?? null,
      routeProgressM,
      routeRemainingM: this.remainingRouteDistance(),
      evidenceStatus: "none",
      serverVerified: false,
    };
  }

  private estimatePosition(): Coordinate {
    if (this.currentEdge) {
      return this.coordinateOnCurrentEdge();
    }
    if (this.currentNodeId) {
      return this.nodes.get(this.currentNodeId)!.point;
    }
    return [this.estimate?.x ?? 0, this.estimate?.y ?? 0];
  }

  private remainingRouteDistance(): number | null {
    if (!this.destinationNodeId) {
      return null;
    }
    if (this.currentEdge) {
      const edgeRemaining =
        this.currentEdge.traversal.edge.feature.length_m_approx -
        this.currentEdge.progressM;
      const onward = this.findRoute(
        this.currentEdge.traversal.toNodeId,
        this.destinationNodeId,
      );
      return onward ? edgeRemaining + onward.distanceM : null;
    }
    return this.currentNodeId
      ? this.findRoute(this.currentNodeId, this.destinationNodeId)?.distanceM ?? null
      : null;
  }

  private nearestValidEdge(point: Coordinate): NearestEdge | null {
    let nearest: NearestEdge | null = null;
    for (const edge of this.edges.values()) {
      const forward: Traversal = {
        edge,
        fromNodeId: edge.fromNodeId,
        toNodeId: edge.toNodeId,
        startAtFromNode: true,
      };
      const candidates = edge.directed
        ? [forward]
        : [
            forward,
            {
              edge,
              fromNodeId: edge.toNodeId,
              toNodeId: edge.fromNodeId,
              startAtFromNode: false,
            },
          ];
      for (const traversal of candidates) {
        const coordinates = traversal.startAtFromNode
          ? edge.feature.coordinates
          : [...edge.feature.coordinates].reverse();
        const result = projectPointToPolyline(
          point,
          coordinates,
          edge.feature.length_m_approx,
        );
        const candidate: NearestEdge = {
          traversal,
          point: result.point,
          progressM: result.progressM,
          distanceM: result.distanceM,
        };
        const isCloser =
          !nearest || candidate.distanceM < nearest.distanceM - 1e-8;
        const tiedButBetterRoute =
          nearest !== null &&
          Math.abs(candidate.distanceM - nearest.distanceM) <= 1e-8 &&
          this.destinationNodeId !== null &&
          (this.routeDistanceFromNearest(candidate, this.destinationNodeId) ??
            Number.POSITIVE_INFINITY) <
            (this.routeDistanceFromNearest(nearest, this.destinationNodeId) ??
              Number.POSITIVE_INFINITY);
        if (isCloser || tiedButBetterRoute) {
          nearest = candidate;
        }
      }
    }
    return nearest;
  }

  private routeDistanceFromNearest(
    nearest: NearestEdge,
    destinationNodeId: string,
  ): number | null {
    const remainingOnEdge =
      nearest.traversal.edge.feature.length_m_approx - nearest.progressM;
    const onward = this.findRoute(nearest.traversal.toNodeId, destinationNodeId);
    return onward ? remainingOnEdge + onward.distanceM : null;
  }
}

export function createDistanceBreakdown(input: {
  plannedDistanceM: number | null;
  totalSteps: number | null;
  strideLengthM: number;
  gpsDistanceM: number | null;
  osDistanceM: number | null;
}): DistanceBreakdown {
  if (!Number.isFinite(input.strideLengthM) || input.strideLengthM < 0) {
    throw new Error("strideLengthM must be a non-negative finite number.");
  }
  return {
    plannedDistanceM: input.plannedDistanceM,
    stepDerivedDistanceM:
      input.totalSteps === null ? null : input.totalSteps * input.strideLengthM,
    gpsDistanceM: input.gpsDistanceM,
    osDistanceM: input.osDistanceM,
  };
}

function interpolatePolyline(
  coordinates: readonly Coordinate[],
  fraction: number,
): Coordinate {
  const lengths = coordinates.slice(1).map((point, index) =>
    distance(coordinates[index]!, point),
  );
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  if (totalLength === 0) {
    return coordinates[0]!;
  }
  const targetLength = Math.max(0, Math.min(1, fraction)) * totalLength;
  let traversed = 0;
  for (let index = 0; index < lengths.length; index += 1) {
    const segmentLength = lengths[index]!;
    if (traversed + segmentLength >= targetLength) {
      const start = coordinates[index]!;
      const end = coordinates[index + 1]!;
      const ratio = segmentLength === 0 ? 0 : (targetLength - traversed) / segmentLength;
      return [
        start[0] + (end[0] - start[0]) * ratio,
        start[1] + (end[1] - start[1]) * ratio,
      ];
    }
    traversed += segmentLength;
  }
  return coordinates[coordinates.length - 1]!;
}

function projectPointToPolyline(
  point: Coordinate,
  coordinates: readonly Coordinate[],
  edgeLengthM: number,
): { point: Coordinate; progressM: number; distanceM: number } {
  let best = {
    point: coordinates[0]!,
    progressM: 0,
    distanceM: Number.POSITIVE_INFINITY,
  };
  let traversedGeometryM = 0;
  const totalGeometryM = coordinates
    .slice(1)
    .reduce((sum, coordinate, index) => sum + distance(coordinates[index]!, coordinate), 0);
  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const start = coordinates[index]!;
    const end = coordinates[index + 1]!;
    const segmentLength = distance(start, end);
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const lengthSquared = dx * dx + dy * dy;
    const ratio =
      lengthSquared === 0
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) /
                lengthSquared,
            ),
          );
    const projected: Coordinate = [start[0] + ratio * dx, start[1] + ratio * dy];
    const gap = distance(point, projected);
    if (gap < best.distanceM) {
      best = {
        point: projected,
        progressM:
          totalGeometryM === 0
            ? 0
            : ((traversedGeometryM + ratio * segmentLength) / totalGeometryM) *
              edgeLengthM,
        distanceM: gap,
      };
    }
    traversedGeometryM += segmentLength;
  }
  return best;
}

function bearingFromNode(
  traversal: Traversal,
  nodes: Map<string, GraphNode>,
): number {
  const coordinates = traversal.startAtFromNode
    ? traversal.edge.feature.coordinates
    : [...traversal.edge.feature.coordinates].reverse();
  const start = nodes.get(traversal.fromNodeId)!.point;
  const next = coordinates.find(
    (coordinate) => distance(start, coordinate) > Number.EPSILON,
  );
  if (!next) {
    return 0;
  }
  const bearing =
    (Math.atan2(next[0] - start[0], next[1] - start[1]) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

function angularDifference(left: number, right: number): number {
  const difference = Math.abs(left - right) % 360;
  return Math.min(difference, 360 - difference);
}

function distance(left: Coordinate, right: Coordinate): number {
  return Math.hypot(right[0] - left[0], right[1] - left[1]);
}

function polylineIntersectsRing(
  line: readonly Coordinate[],
  ring: readonly Coordinate[],
): boolean {
  for (const point of line) {
    if (pointInRing(point, ring)) {
      return true;
    }
  }
  for (let lineIndex = 0; lineIndex < line.length - 1; lineIndex += 1) {
    const start = line[lineIndex]!;
    const end = line[lineIndex + 1]!;
    for (let ringIndex = 0; ringIndex < ring.length - 1; ringIndex += 1) {
      if (
        segmentsIntersect(
          start,
          end,
          ring[ringIndex]!,
          ring[ringIndex + 1]!,
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function pointInRing(point: Coordinate, ring: readonly Coordinate[]): boolean {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const a = ring[index]!;
    const b = ring[previous]!;
    const crosses =
      a[1] > point[1] !== b[1] > point[1] &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0];
    if (crosses) {
      inside = !inside;
    }
  }
  return inside;
}

function segmentsIntersect(
  a: Coordinate,
  b: Coordinate,
  c: Coordinate,
  d: Coordinate,
): boolean {
  const orientation = (p: Coordinate, q: Coordinate, r: Coordinate) =>
    (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  const onSegment = (start: Coordinate, point: Coordinate, end: Coordinate) =>
    point[0] >= Math.min(start[0], end[0]) - 1e-10 &&
    point[0] <= Math.max(start[0], end[0]) + 1e-10 &&
    point[1] >= Math.min(start[1], end[1]) - 1e-10 &&
    point[1] <= Math.max(start[1], end[1]) + 1e-10;
  if ((o1 < 0) !== (o2 < 0) && (o3 < 0) !== (o4 < 0)) {
    return true;
  }
  return (
    (Math.abs(o1) < 1e-10 && onSegment(a, c, b)) ||
    (Math.abs(o2) < 1e-10 && onSegment(a, d, b)) ||
    (Math.abs(o3) < 1e-10 && onSegment(c, a, d)) ||
    (Math.abs(o4) < 1e-10 && onSegment(c, b, d))
  );
}
