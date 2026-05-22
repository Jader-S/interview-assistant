import Database from 'better-sqlite3';
import * as fs from 'fs';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'interview.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    // ensure data dir
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
  }
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      resume_text TEXT NOT NULL DEFAULT '',
      target_position TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      prep_profile_id TEXT,
      prep_output_id TEXT,
      interview_mode TEXT,
      interview_plan_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT UNIQUE NOT NULL,
      evaluation TEXT NOT NULL DEFAULT '',
      resume_advice TEXT NOT NULL DEFAULT '',
      skill_summary TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS prep_profiles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      target_position TEXT NOT NULL DEFAULT '',
      target_company TEXT NOT NULL DEFAULT '',
      interview_stage TEXT NOT NULL DEFAULT '',
      preparation_days INTEGER NOT NULL DEFAULT 7,
      resume_text TEXT NOT NULL DEFAULT '',
      history_highlights TEXT NOT NULL DEFAULT '',
      learning_route TEXT NOT NULL DEFAULT '',
      jd_text TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      schema_version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'draft',
      content_json TEXT NOT NULL DEFAULT '{}',
      raw_text TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS prep_outputs (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      schema_version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      content_json TEXT NOT NULL DEFAULT '{}',
      raw_text TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (profile_id) REFERENCES prep_profiles(id)
    );
  `);

  safeAddColumn(db, 'sessions', 'prep_profile_id', 'TEXT');
  safeAddColumn(db, 'sessions', 'prep_output_id', 'TEXT');
  safeAddColumn(db, 'sessions', 'interview_mode', 'TEXT');
  safeAddColumn(db, 'sessions', 'interview_plan_json', 'TEXT');
}

function safeAddColumn(db: Database.Database, table: string, column: string, definition: string) {
  try {
    db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (!message.toLowerCase().includes('duplicate column')) {
      throw e;
    }
  }
}
