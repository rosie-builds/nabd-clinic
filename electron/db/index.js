'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { migrations } = require('./schema');

let db = null;
let dbFile = null;

function applyMigrations(database) {
  const current = database.pragma('user_version', { simple: true }) || 0;
  for (const migration of migrations) {
    if (migration.version <= current) continue;
    const run = database.transaction(() => {
      database.exec(migration.sql);
      database.pragma(`user_version = ${migration.version}`);
    });
    run();
  }
}

function openDatabase(file) {
  if (db) return db;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  dbFile = file;
  db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('temp_store = MEMORY');
  db.pragma('cache_size = -16000');
  applyMigrations(db);
  return db;
}

function getDb() {
  if (!db) throw new Error('Database is not open');
  return db;
}

function getDbFile() {
  return dbFile;
}

function closeDatabase() {
  if (db) {
    try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch (_) {}
    db.close();
    db = null;
  }
}

function transaction(fn) {
  return getDb().transaction(fn)();
}

function nowLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

module.exports = { openDatabase, getDb, getDbFile, closeDatabase, transaction, nowLocal, applyMigrations };
