import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  databasePromise ??= SQLite.openDatabaseAsync("limkokwing-campus.db");
  const database = await databasePromise;
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cached_records (
      key TEXT PRIMARY KEY NOT NULL,
      payload_json TEXT NOT NULL,
      map_version TEXT,
      cached_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pending_events (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      session_id TEXT,
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at INTEGER NOT NULL,
      last_error TEXT
    );
  `);
  return database;
}

export async function getOrCreateValue(
  key: string,
  create: () => string,
): Promise<string> {
  if (Platform.OS === "web") {
    const existing = globalThis.localStorage?.getItem(`app_state:${key}`);
    if (existing !== null) {
      return existing;
    }
    const value = create();
    globalThis.localStorage?.setItem(`app_state:${key}`, value);
    return value;
  }
  const database = await getDatabase();
  const existing = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_state WHERE key = ?",
    key,
  );
  if (existing) {
    return existing.value;
  }
  const value = create();
  await database.runAsync(
    "INSERT OR IGNORE INTO app_state (key, value) VALUES (?, ?)",
    key,
    value,
  );
  const saved = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_state WHERE key = ?",
    key,
  );
  if (!saved) {
    throw new Error(`Could not persist app state value "${key}".`);
  }
  return saved.value;
}

export async function saveCachedRecord(
  key: string,
  payload: unknown,
  mapVersion: string | null,
): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(
      `cached_record:${key}`,
      JSON.stringify(payload),
    );
    return;
  }
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO cached_records (key, payload_json, map_version, cached_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       payload_json = excluded.payload_json,
       map_version = excluded.map_version,
       cached_at = excluded.cached_at`,
    key,
    JSON.stringify(payload),
    mapVersion,
    Date.now(),
  );
}

export async function readCachedRecord<T>(key: string): Promise<T | null> {
  if (Platform.OS === "web") {
    const value = globalThis.localStorage?.getItem(`cached_record:${key}`);
    return value ? (JSON.parse(value) as T) : null;
  }
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ payload_json: string }>(
    "SELECT payload_json FROM cached_records WHERE key = ?",
    key,
  );
  return row ? (JSON.parse(row.payload_json) as T) : null;
}

export async function saveAppState(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(`app_state:${key}`, value);
    return;
  }
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO app_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function readAppState(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return globalThis.localStorage?.getItem(`app_state:${key}`) ?? null;
  }
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_state WHERE key = ?",
    key,
  );
  return row?.value ?? null;
}
