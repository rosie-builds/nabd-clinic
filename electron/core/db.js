'use strict';
/*
 * SQLite via Node's built-in node:sqlite (Electron 38 ships Node 22).
 * No native modules => no electron-rebuild, same driver in tests and in the app.
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

function listMigrations(migrationsDir) {
  return fs.readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => {
      const version = Number(String(name).split('_')[0]);
      if (!Number.isInteger(version) || version <= 0) {
        throw new Error(`migration file must start with a number: ${name}`);
      }
      return { version, name, file: path.join(migrationsDir, name) };
    })
    .sort((a, b) => a.version - b.version);
}

function runMigrations(db, migrationsDir, log = () => {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => Number(r.version)));
  const done = [];
  for (const migration of listMigrations(migrationsDir)) {
    if (applied.has(migration.version)) continue;
    const sql = fs.readFileSync(migration.file, 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(migration.version, migration.name);
      db.exec('COMMIT');
      done.push(migration.name);
      log(`migration applied: ${migration.name}`);
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(`migration ${migration.name} failed: ${error.message}`);
    }
  }
  return done;
}

function openDatabase({ file, migrationsDir, log }) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('PRAGMA temp_store = MEMORY');
  const applied = runMigrations(db, migrationsDir, log);
  return { db, applied };
}

/** Small helper for multi-statement writes that must be all-or-nothing. */
function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch (rollbackError) { /* already rolled back */ }
    throw error;
  }
}

function tableCount(db, table) {
  return Number(db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c);
}

module.exports = { openDatabase, runMigrations, listMigrations, transaction, tableCount };
