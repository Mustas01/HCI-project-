import * as Crypto from "expo-crypto";

import {
  CampusLocator,
  StepCounter,
  type LocatorSnapshot,
  type PositionEstimate,
  type Route,
  type StepCounterSnapshot,
  type StepReading,
} from "@lku/locating-engine";

import { campusApi } from "../api/CampusApi";
import {
  createCampusLocator,
} from "../campus/CampusDataService";
import {
  attachPendingCheckpointScan,
  enqueueEvent,
  isEventQueued,
  pendingEventCount,
  synchronizePendingEvents,
} from "../offline/EventQueue";
import {
  getOrCreateValue,
  readAppState,
  readCachedRecord,
  saveCachedRecord,
  saveAppState,
} from "../offline/database";
import type {
  CheckpointScanPayload,
  MapManifest,
  NavigationCreatePayload,
  RoutePreferences,
  StepEventPayload,
} from "../../types/api";

export type SavedNavigationSession = {
  id: string;
  campusId: string;
  mapVersion: string;
  checkpointCode: string;
  originScanEventId?: string;
  destinationNodeId: string;
  plannedRoute: Route;
  locatorSnapshot: LocatorSnapshot;
  stepCounterSnapshot: StepCounterSnapshot;
  strideLengthM: number;
  status: "active" | "completed";
  syncStatus: "pending" | "synced";
  stepTrackingEnabled: boolean;
  usedUnverifiedData: boolean;
  startedAt: string;
  arrivalMethod: "user_confirmed" | "qr_verified" | null;
};

const strideLengthM = 0.72;
const stepCounterConfig = { maxPlausibleStepDelta: 300 };

function getCheckpointFeature(manifest: MapManifest, code: string) {
  return manifest.checkpoints.find(
    (feature) => feature.properties.qr_payload === code,
  );
}

export class NavigationController {
  private readonly locator: CampusLocator;
  private readonly stepCounter: StepCounter;
  private session: SavedNavigationSession;
  private queuedStepsSinceSync = 0;

  private constructor(
    private readonly manifest: MapManifest,
    session: SavedNavigationSession,
  ) {
    this.session = session;
    this.locator = createCampusLocator(manifest);
    this.locator.restore(session.locatorSnapshot);
    this.stepCounter = new StepCounter(
      stepCounterConfig,
      session.stepCounterSnapshot,
    );
    this.stepCounter.resume();
  }

  static async start(input: {
    campusId: string;
    manifest: MapManifest;
    checkpointCode: string;
    originScanEventId?: string;
    destinationNodeId: string;
    stepTrackingEnabled: boolean;
    preferences?: RoutePreferences;
  }): Promise<NavigationController> {
    const checkpoint = getCheckpointFeature(input.manifest, input.checkpointCode);
    if (!checkpoint || typeof checkpoint.properties.linked_node_id !== "string") {
      throw new Error(
        "This QR code is not in the cached campus checkpoint registry.",
      );
    }
    const clientSessionId = Crypto.randomUUID();
    const locator = createCampusLocator(input.manifest);
    locator.scanCheckpoint(input.checkpointCode, "pending");
    const route = locator.setDestination(input.destinationNodeId);
    const payload: NavigationCreatePayload = {
      client_session_id: clientSessionId,
      campus_id: input.campusId,
      origin_checkpoint_code: input.checkpointCode,
      destination_node_id: input.destinationNodeId,
      step_tracking_enabled: input.stepTrackingEnabled,
      location_tracking_enabled: false,
      preferences: input.preferences ?? {
        avoid_stairs: false,
        step_free_only: false,
      },
    };
    const session: SavedNavigationSession = {
      id: clientSessionId,
      campusId: input.campusId,
      mapVersion: input.manifest.map_version,
      checkpointCode: input.checkpointCode,
      destinationNodeId: input.destinationNodeId,
      plannedRoute: route,
      locatorSnapshot: locator.snapshot(),
      stepCounterSnapshot: new StepCounter(stepCounterConfig).snapshot(),
      strideLengthM,
      status: "active",
      syncStatus: "pending",
      stepTrackingEnabled: input.stepTrackingEnabled,
      usedUnverifiedData: input.manifest.contains_unverified_data,
      startedAt: new Date().toISOString(),
      arrivalMethod: null,
    };
    const controller = new NavigationController(input.manifest, session);
    await controller.persist();

    await enqueueEvent(
      {
        type: "navigation_create",
        sessionId: session.id,
        payload,
      },
      session.id,
    );
    const deviceKey = await getOrCreateValue("device_key", () =>
      Crypto.randomUUID(),
    );
    if (input.originScanEventId) {
      await attachPendingCheckpointScan(input.originScanEventId, session.id);
    }
    if (!input.originScanEventId) {
      const scanPayload: CheckpointScanPayload = {
        code: input.checkpointCode,
        event_id: Crypto.randomUUID(),
        device_key: deviceKey,
        navigation_session_id: session.id,
        scanned_at: new Date().toISOString(),
      };
      await enqueueEvent({
        type: "checkpoint_scan",
        sessionId: session.id,
        payload: scanPayload,
      });
    }
    const pending = await controller.synchronize();
    if (pending === 0) {
      const serverCheckpoint = await campusApi.resolveCheckpoint(
        input.checkpointCode,
      );
      if (serverCheckpoint.server_verified) {
        controller.locator.scanCheckpoint(
          input.checkpointCode,
          "server_verified",
        );
      } else if (serverCheckpoint.dev_mode) {
        controller.locator.scanCheckpoint(
          input.checkpointCode,
          "dev_unverified",
        );
      }
      controller.session.locatorSnapshot = controller.locator.snapshot();
      await controller.persist();
    }
    return controller;
  }

  static async restore(
    manifest: MapManifest,
    sessionId: string,
  ): Promise<NavigationController | null> {
    const session = await readCachedRecord<SavedNavigationSession>(
      `navigation:${sessionId}`,
    );
    if (!session) {
      return null;
    }
    const storedManifest = await readCachedRecord<MapManifest>(
      `manifest:${session.campusId}:${session.mapVersion}`,
    );
    if (!storedManifest && manifest.map_version !== session.mapVersion) {
      throw new Error(
        `Navigation uses map ${session.mapVersion}, which is no longer cached.`,
      );
    }
    return new NavigationController(storedManifest ?? manifest, session);
  }

  get state(): SavedNavigationSession {
    return this.session;
  }

  get mapManifest(): MapManifest {
    return this.manifest;
  }

  get position(): PositionEstimate | null {
    return this.locator.currentPosition();
  }

  get stepCount(): number {
    return this.stepCounter.snapshot().totalSteps;
  }

  async recordStep(reading: StepReading): Promise<PositionEstimate | null> {
    const result = this.stepCounter.process(reading);
    this.session.stepCounterSnapshot = this.stepCounter.snapshot();
    if (result.accepted && result.delta > 0) {
      this.locator.moveSteps(result.delta);
      const deviceKey = await getOrCreateValue("device_key", () =>
        Crypto.randomUUID(),
      );
      const payload: StepEventPayload = {
        event_id: reading.eventId,
        device_key: deviceKey,
        cumulative_steps: reading.cumulativeSteps ?? null,
        step_delta: result.delta,
        source: reading.source,
        recorded_at: new Date(reading.recordedAtMs).toISOString(),
        metadata: { source: "native_step_counter" },
      };
      await enqueueEvent({
        type: "navigation_step",
        sessionId: this.session.id,
        payload,
      });
      this.queuedStepsSinceSync += 1;
      this.session.syncStatus = "pending";
      this.session.locatorSnapshot = this.locator.snapshot();
      if (this.queuedStepsSinceSync >= 10) {
        await this.synchronize();
        this.queuedStepsSinceSync = 0;
      }
    }
    await this.persist();
    return this.locator.currentPosition();
  }

  async reanchorAtCheckpoint(code: string): Promise<PositionEstimate> {
    if (!getCheckpointFeature(this.manifest, code)) {
      throw new Error("Scanned QR code is not in the cached campus registry.");
    }
    const deviceKey = await getOrCreateValue("device_key", () =>
      Crypto.randomUUID(),
    );
    const payload: CheckpointScanPayload = {
      code,
      event_id: Crypto.randomUUID(),
      device_key: deviceKey,
      navigation_session_id: this.session.id,
      scanned_at: new Date().toISOString(),
    };
    await enqueueEvent({
      type: "checkpoint_scan",
      sessionId: this.session.id,
      payload,
    }, payload.event_id);
    await this.synchronize();
    let evidence: "pending" | "server_verified" | "dev_unverified" = "pending";
    if (!(await isEventQueued(payload.event_id))) {
      const checkpoint = await campusApi.resolveCheckpoint(code);
      if (checkpoint.server_verified) {
        evidence = "server_verified";
      } else if (checkpoint.dev_mode) {
        evidence = "dev_unverified";
      }
    }
    const position = this.locator.scanCheckpoint(code, evidence);
    let completedByQr = false;
    if (
      evidence === "server_verified" &&
      position.anchorNodeId === this.session.destinationNodeId
    ) {
      this.session.status = "completed";
      this.session.arrivalMethod = "qr_verified";
      completedByQr = true;
      await enqueueEvent({
        type: "navigation_complete",
        sessionId: this.session.id,
        payload: {
          method: "qr_verified",
          confidence: position.confidence,
          metadata: { evidence_source: position.source },
        },
      });
    }
    this.session.locatorSnapshot = this.locator.snapshot();
    await this.persist();
    if (completedByQr) {
      await this.synchronize();
      await saveAppState("active_navigation_session", "");
    }
    return position;
  }

  async confirmArrival(): Promise<void> {
    const position = this.locator.confirmAtNode(this.session.destinationNodeId);
    this.session.locatorSnapshot = this.locator.snapshot();
    this.session.status = "completed";
    this.session.arrivalMethod = "user_confirmed";
    await enqueueEvent({
      type: "navigation_complete",
      sessionId: this.session.id,
      payload: {
        method: "user_confirmed",
        confidence: position.confidence,
        metadata: { evidence_source: position.source },
      },
    });
    await this.synchronize();
    await this.persist();
    await saveAppState("active_navigation_session", "");
  }

  async pause(): Promise<void> {
    this.stepCounter.pause();
    this.locator.pause();
    this.session.stepCounterSnapshot = this.stepCounter.snapshot();
    this.session.locatorSnapshot = this.locator.snapshot();
    await this.persist();
  }

  async resume(): Promise<void> {
    this.stepCounter.resume();
    this.locator.resume();
    await this.persist();
  }

  async synchronize(): Promise<number> {
    const result = await synchronizePendingEvents(this.session.campusId);
    this.session.syncStatus = result.pending > 0 ? "pending" : "synced";
    await this.persist();
    return result.pending;
  }

  async persist(): Promise<void> {
    this.session.locatorSnapshot = this.locator.snapshot();
    this.session.stepCounterSnapshot = this.stepCounter.snapshot();
    await saveCachedRecord(
      `navigation:${this.session.id}`,
      this.session,
      this.manifest.map_version,
    );
    await saveAppState("active_navigation_session", this.session.id);
  }
}

export async function activeNavigationSessionId(): Promise<string | null> {
  const sessionId = await readAppState("active_navigation_session");
  return sessionId || null;
}

export async function loadNavigationSession(
  sessionId: string,
): Promise<SavedNavigationSession | null> {
  return readCachedRecord<SavedNavigationSession>(`navigation:${sessionId}`);
}

export async function queuedEventCount(): Promise<number> {
  return pendingEventCount();
}
