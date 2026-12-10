import * as Crypto from "expo-crypto";

import { ApiError, campusApi } from "../api/CampusApi";
import { getDatabase } from "./database";
import type { PendingEvent } from "../../types/api";

type EventRow = {
  id: string;
  type: PendingEvent["type"];
  session_id: string | null;
  payload_json: string;
  created_at: number;
  attempts: number;
  next_attempt_at: number;
  last_error: string | null;
};

export async function enqueueEvent(
  event: Omit<
    PendingEvent,
    "id" | "createdAt" | "attempts" | "nextAttemptAt" | "lastError"
  >,
  id = Crypto.randomUUID(),
): Promise<void> {
  const database = await getDatabase();
  const createdAt = Date.now();
  await database.runAsync(
    `INSERT OR IGNORE INTO pending_events
       (id, type, session_id, payload_json, created_at, attempts, next_attempt_at, last_error)
     VALUES (?, ?, ?, ?, ?, 0, ?, NULL)`,
    id,
    event.type,
    event.sessionId,
    JSON.stringify(event.payload),
    createdAt,
    createdAt,
  );
}

export async function pendingEventCount(): Promise<number> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM pending_events",
  );
  return result?.count ?? 0;
}

export async function isEventQueued(id: string): Promise<boolean> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ id: string }>(
    "SELECT id FROM pending_events WHERE id = ?",
    id,
  );
  return Boolean(row);
}

export async function attachPendingCheckpointScan(
  eventId: string,
  sessionId: string,
): Promise<boolean> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{
    payload_json: string;
    type: string;
  }>("SELECT payload_json, type FROM pending_events WHERE id = ?", eventId);
  if (!row) {
    return false;
  }
  if (row.type !== "checkpoint_scan") {
    throw new Error("Pending event is not a checkpoint scan.");
  }
  const payload = JSON.parse(row.payload_json) as {
    navigation_session_id: string | null;
  };
  payload.navigation_session_id = sessionId;
  const timestamp = Date.now() + 1;
  await database.runAsync(
    `UPDATE pending_events
     SET session_id = ?, payload_json = ?, created_at = ?,
         next_attempt_at = ?, attempts = 0, last_error = NULL
     WHERE id = ?`,
    sessionId,
    JSON.stringify(payload),
    timestamp,
    timestamp,
    eventId,
  );
  return true;
}

function decodeRow(row: EventRow): PendingEvent {
  return {
    id: row.id,
    type: row.type,
    sessionId: row.session_id,
    payload: JSON.parse(row.payload_json) as PendingEvent["payload"],
    createdAt: row.created_at,
    attempts: row.attempts,
    nextAttemptAt: row.next_attempt_at,
    lastError: row.last_error,
  } as PendingEvent;
}

async function deliver(event: PendingEvent, campusId: string): Promise<void> {
  switch (event.type) {
    case "navigation_create": {
      const created = await campusApi.createNavigationSession(
        campusId,
        event.payload,
      );
      if (created.id !== event.sessionId) {
        throw new Error("Server returned a different navigation session ID.");
      }
      return;
    }
    case "checkpoint_scan":
      await campusApi.scanCheckpoint(campusId, event.payload);
      return;
    case "navigation_step":
      await campusApi.submitStepEvent(
        campusId,
        event.sessionId,
        event.payload,
      );
      return;
    case "navigation_complete":
      try {
        await campusApi.completeNavigation(
          campusId,
          event.sessionId,
          event.payload,
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          const session = await campusApi.getNavigationSession(
            campusId,
            event.sessionId,
          );
          if (session.status === "completed") {
            return;
          }
        }
        throw error;
      }
      return;
    case "activity_step":
      await campusApi.submitActivityStepEvent(
        campusId,
        event.sessionId,
        event.payload,
      );
      return;
    case "activity_complete":
      await campusApi.finishActivitySession(campusId, event.sessionId);
      return;
  }
}

export async function synchronizePendingEvents(
  campusId: string,
): Promise<{ synced: number; pending: number; errors: string[] }> {
  const database = await getDatabase();
  const rows = await database.getAllAsync<EventRow>(
    `SELECT * FROM pending_events
     WHERE next_attempt_at <= ?
     ORDER BY created_at ASC`,
    Date.now(),
  );
  const errors: string[] = [];
  let synced = 0;
  for (const row of rows) {
    const event = decodeRow(row);
    try {
      await deliver(event, campusId);
      await database.runAsync("DELETE FROM pending_events WHERE id = ?", event.id);
      synced += 1;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown event synchronization error.";
      const attempts = event.attempts + 1;
      const cappedBackoffMs = Math.min(30_000 * 2 ** (attempts - 1), 6 * 60 * 60_000);
      const delay = Math.round(cappedBackoffMs * (0.5 + Math.random()));
      await database.runAsync(
        `UPDATE pending_events
         SET attempts = ?, next_attempt_at = ?, last_error = ?
         WHERE id = ?`,
        attempts,
        Date.now() + delay,
        message,
        event.id,
      );
      errors.push(`${event.type}: ${message}`);
    }
  }
  return { synced, pending: await pendingEventCount(), errors };
}
