import * as SQLite from 'expo-sqlite';

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Ordered schema migrations. Index `i` upgrades the schema from version `i` to `i + 1`.
 * Never edit a shipped migration; append a new one instead.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE memories (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT    NOT NULL,
    description  TEXT    NOT NULL DEFAULT '',
    city         TEXT    NOT NULL DEFAULT '',
    country      TEXT    NOT NULL DEFAULT '',
    latitude     REAL,
    longitude    REAL,
    weather      TEXT,
    day          TEXT    NOT NULL,
    is_favorite  INTEGER NOT NULL DEFAULT 0,
    is_plan      INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL
  );
  CREATE INDEX idx_memories_day ON memories(day);

  CREATE TABLE memory_photos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    memory_id  INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
    file_name  TEXT    NOT NULL,
    position   INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_photos_memory ON memory_photos(memory_id);

  CREATE TABLE places (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    memory_id   INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,
    is_visited  INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_places_memory ON places(memory_id);

  CREATE TABLE settings (
    key    TEXT PRIMARY KEY NOT NULL,
    value  TEXT NOT NULL
  );
  `,
  // v2: ISO 3166-1 alpha-2 code, so "Türkiye" and "Turkey" count as one country.
  `ALTER TABLE memories ADD COLUMN country_code TEXT NOT NULL DEFAULT '';`,
  // v3: packing list of a trip plan.
  `
  CREATE TABLE checklist_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    memory_id  INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
    name       TEXT    NOT NULL,
    is_done    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_checklist_memory ON checklist_items(memory_id);
  `,
  // v4: trip expenses; amounts are stored in hundredths to avoid rounding drift.
  `
  CREATE TABLE expenses (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    memory_id  INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
    amount     INTEGER NOT NULL,
    currency   TEXT    NOT NULL,
    category   TEXT    NOT NULL,
    note       TEXT    NOT NULL DEFAULT ''
  );
  CREATE INDEX idx_expenses_memory ON expenses(memory_id);
  `,
];

/** Opens the database once; concurrent callers share the same pending open. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!opening) {
    opening = (async () => {
      const handle = await SQLite.openDatabaseAsync('travelog.db');
      await handle.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrate(handle);
      return handle;
    })();
    opening.catch(() => {
      opening = null; // allow a retry after a failed open
    });
  }
  return opening;
}

async function migrate(handle: SQLite.SQLiteDatabase): Promise<void> {
  const row = await handle.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await handle.withTransactionAsync(async () => {
      await handle.execAsync(sql);
      await handle.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
