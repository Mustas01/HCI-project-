import * as Crypto from "expo-crypto";

import {
  StepCounter,
  type StepCounterSnapshot,
  type StepReading,
} from "@lku/locating-engine";

import { campusApi } from "../../services/api/CampusApi";
import {
  enqueueEvent,
  synchronizePendingEvents,
} from "../../services/offline/EventQueue";
import {
  getOrCreateValue,
  readAppState,
  readCachedRecord,
  saveAppState,
  saveCachedRecord,
} from "../../services/offline/database";
import { stepSensorService } from "../../services/sensors/StepSensorService";
import type { StepEventPayload } from "../../types/api";

export type SavedActivitySession = {
  id: string;
  campusId: string;
  status: "active" | "completed";
  steps: StepCounterSnapshot;
  startedAt: string;
};

const counterConfig = { maxPlausibleStepDelta: 300 };

export class ActivityController {
  private readonly counter: StepCounter;
  private session: SavedActivitySession;
  private queuedStepsSinceSync = 0;

  private constructor(session: SavedActivitySession) {
    this.session = session;
    this.counter = new StepCounter(counterConfig, session.steps);
    this.counter.resume();
  }

  static async start(campusId: string): Promise<ActivityController> {
    const savedConsentId = await readAppState("pending_activity_consent_id");
    const consentId =
      savedConsentId ||
      (
        await campusApi.recordConsent(
          campusId,
          "on_campus_activity",
          true,
        )
      ).id;
    await saveAppState("pending_activity_consent_id", consentId);
    const clientSessionId = await getOrCreateValue(
      "pending_activity_client_session_id",
      () => Crypto.randomUUID(),
    );
    const permission = await stepSensorService.requestPermission();
    if (!permission.available || !permission.granted) {
      await campusApi.recordConsent(campusId, "on_campus_activity", false);
      await saveAppState("pending_activity_consent_id", "");
      await saveAppState("pending_activity_client_session_id", "");
      throw new Error(
        "Activity mode needs an available step sensor and permission. No activity session was started.",
      );
    }
    const created = await campusApi.startActivitySession(
      campusId,
      consentId,
      clientSessionId,
    );
    const session: SavedActivitySession = {
      id: created.id,
      campusId,
      status: "active",
      steps: new StepCounter(counterConfig).snapshot(),
      startedAt: new Date().toISOString(),
    };
    const controller = new ActivityController(session);
    await controller.persist();
    await saveAppState("pending_activity_consent_id", "");
    await saveAppState("pending_activity_client_session_id", "");
    return controller;
  }

  static async restore(sessionId: string): Promise<ActivityController | null> {
    const session = await readCachedRecord<SavedActivitySession>(
      `activity:${sessionId}`,
    );
    return session ? new ActivityController(session) : null;
  }

  get state(): SavedActivitySession {
    return this.session;
  }

  get totalSteps(): number {
    return this.counter.snapshot().totalSteps;
  }

  async recordStep(reading: StepReading): Promise<void> {
    const result = this.counter.process(reading);
    this.session.steps = this.counter.snapshot();
    if (result.accepted && result.delta > 0) {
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
        metadata: { activity_mode: true },
      };
      await enqueueEvent({
        type: "activity_step",
        sessionId: this.session.id,
        payload,
      });
      this.queuedStepsSinceSync += 1;
      if (this.queuedStepsSinceSync >= 10) {
        await synchronizePendingEvents(this.session.campusId);
        this.queuedStepsSinceSync = 0;
      }
    }
    await this.persist();
  }

  async finish(): Promise<void> {
    this.counter.pause();
    this.session.steps = this.counter.snapshot();
    this.session.status = "completed";
    await enqueueEvent({
      type: "activity_complete",
      sessionId: this.session.id,
      payload: {},
    });
    await synchronizePendingEvents(this.session.campusId);
    await this.persist();
    await saveAppState("active_activity_session", "");
  }

  async persist(): Promise<void> {
    this.session.steps = this.counter.snapshot();
    await saveCachedRecord(`activity:${this.session.id}`, this.session, null);
    await saveAppState("active_activity_session", this.session.id);
  }
}

export async function activeActivitySessionId(): Promise<string | null> {
  const sessionId = await readAppState("active_activity_session");
  return sessionId || null;
}
