import * as SQLite from "expo-sqlite";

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
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ payload_json: string }>(
    "SELECT payload_json FROM cached_records WHERE key = ?",
    key,
  );
  return row ? (JSON.parse(row.payload_json) as T) : null;
}

export async function saveAppState(key: string, value: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO app_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function readAppState(key: string): Promise<string | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_state WHERE key = ?",
    key,
  );
  return row?.value ?? null;
}
