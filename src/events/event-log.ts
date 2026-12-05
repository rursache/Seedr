import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from '../config/paths.js';
import { createLogger } from '../shared/logger.js';
import { clampEventData } from './event-sanitizer.js';

const logger = createLogger('event-log');

const MAX_ROWS = 5_000;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const PRUNE_EVERY = 200;
const DEFAULT_LIMIT = 200;

export interface LoggedEvent {
  id: number;
  type: string;
  data: unknown;
  time: number;
}

export class EventLog {
  private db: DatabaseSync;
  private insertsSincePrune = 0;

  constructor(dataDir: string = DATA_DIR) {
    this.db = openOnDisk(dataDir, join(dataDir, 'events.db')) ?? prepareSchema(new DatabaseSync(':memory:'));
    this.prune();
  }

  record(type: string, data: unknown): LoggedEvent {
    const time = Date.now();
    const serialised = JSON.stringify(clampEventData(data) ?? {});

    const result = this.db
      .prepare('INSERT INTO events(type, data, time) VALUES (?, ?, ?)')
      .run(type, serialised, time);

    if (++this.insertsSincePrune >= PRUNE_EVERY) this.prune();

    return { id: Number(result.lastInsertRowid), type, data: JSON.parse(serialised), time };
  }

  list(limit: number = DEFAULT_LIMIT): LoggedEvent[] {
    const rows = this.db
      .prepare('SELECT id, type, data, time FROM events ORDER BY id DESC LIMIT ?')
      .all(Math.max(1, Math.min(limit, MAX_ROWS))) as Array<{
      id: number;
      type: string;
      data: string;
      time: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      time: r.time,
      data: safeParse(r.data),
    }));
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number };
    return row.n;
  }

  clear(): void {
    this.db.exec('DELETE FROM events');
  }

  remove(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }

  private prune(): void {
    this.insertsSincePrune = 0;
    try {
      this.db.prepare('DELETE FROM events WHERE time < ?').run(Date.now() - MAX_AGE_MS);
      this.db
        .prepare(
          `DELETE FROM events WHERE id <= (
             SELECT id FROM events ORDER BY id DESC LIMIT 1 OFFSET ?
           )`
        )
        .run(MAX_ROWS);
    } catch (err) {
      logger.error({ err }, 'Failed to prune the event log');
    }
  }

  destroy(): void {
    try {
      this.db.close();
    } catch {}
  }
}

function openOnDisk(dataDir: string, path: string): DatabaseSync | null {
  let db: DatabaseSync | null = null;
  try {
    mkdirSync(dataDir, { recursive: true });
    db = new DatabaseSync(path);
    useWriteAheadLog(db, path);
    return prepareSchema(db);
  } catch (err) {
    try {
      db?.close();
    } catch {}
    logger.error(
      { err, path },
      'Could not open the event log database, so events are kept in memory until Seedr restarts. Make sure the data folder exists and is writable by the user Seedr runs as (PUID/PGID in Docker)'
    );
    return null;
  }
}

function useWriteAheadLog(db: DatabaseSync, path: string): void {
  try {
    db.exec('PRAGMA journal_mode = WAL');
  } catch (err) {
    logger.warn({ err, path }, 'The data folder does not support write ahead logging, using the default journal');
  }
  db.exec('PRAGMA synchronous = NORMAL');
}

function prepareSchema(db: DatabaseSync): DatabaseSync {
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT    NOT NULL,
      data TEXT    NOT NULL,
      time INTEGER NOT NULL
    )
  `);
  db.exec('CREATE INDEX IF NOT EXISTS events_time ON events(time)');
  return db;
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
