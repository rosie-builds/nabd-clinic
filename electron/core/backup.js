'use strict';
/*
 * Backups are consistent SQLite snapshots (VACUUM INTO) plus a readable JSON
 * dump. Restore swaps the database file and keeps a safety copy of the old one.
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { ENTITIES } = require('./entities');

function stamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function snapshotDatabase(db, targetFile) {
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  if (fs.existsSync(targetFile)) fs.unlinkSync(targetFile);
  db.prepare('VACUUM INTO ?').run(targetFile);
  return targetFile;
}

function dumpJson(db) {
  const out = { exportedAt: new Date().toISOString(), tables: {} };
  for (const key of Object.keys(ENTITIES)) {
    out.tables[key] = db.prepare(`SELECT * FROM ${ENTITIES[key].table}`).all();
  }
  out.tables.settings = db.prepare('SELECT * FROM settings').all();
  return out;
}

function createBackup({ db, targetDir, prefix = 'backup', json = true }) {
  fs.mkdirSync(targetDir, { recursive: true });
  const name = `${prefix}-${stamp()}`;
  const dbFile = path.join(targetDir, `${name}.sqlite`);
  snapshotDatabase(db, dbFile);
  let jsonFile = null;
  if (json) {
    jsonFile = path.join(targetDir, `${name}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(dumpJson(db), null, 2));
  }
  const size = fs.statSync(dbFile).size;
  return { name, dbFile, jsonFile, size, createdAt: new Date().toISOString() };
}

/** Keep only the newest N automatic backups. */
function pruneBackups(dir, keep = 10, prefix = 'auto') {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith('.sqlite'))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  const removed = [];
  for (const item of files.slice(keep)) {
    try { fs.unlinkSync(path.join(dir, item.f)); removed.push(item.f); } catch (error) { /* ignore */ }
  }
  return removed;
}

/** Validate a snapshot before letting it replace live data. */
function inspectBackup(file) {
  if (!fs.existsSync(file)) return { ok: false, error: 'missing_file' };
  let db;
  try {
    db = new DatabaseSync(file);
    const integrity = db.prepare('PRAGMA integrity_check').get();
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
    const counts = {};
    for (const key of Object.keys(ENTITIES)) {
      if (tables.includes(ENTITIES[key].table)) {
        counts[key] = Number(db.prepare(`SELECT COUNT(*) AS c FROM ${ENTITIES[key].table}`).get().c);
      }
    }
    return { ok: String(Object.values(integrity)[0]) === 'ok', tables, counts, size: fs.statSync(file).size };
  } catch (error) {
    return { ok: false, error: error.message };
  } finally {
    if (db) { try { db.close(); } catch (error) { /* ignore */ } }
  }
}

/**
 * Restore: the caller closes the live DB, we keep the old file as *.before-restore,
 * then copy the snapshot into place. The app restarts afterwards.
 */
function restoreBackup({ backupFile, liveFile }) {
  const info = inspectBackup(backupFile);
  if (!info.ok) return { ok: false, error: info.error || 'corrupt_backup', info };
  const safety = `${liveFile}.before-restore-${stamp()}`;
  if (fs.existsSync(liveFile)) fs.copyFileSync(liveFile, safety);
  for (const suffix of ['-wal', '-shm']) {
    const side = liveFile + suffix;
    if (fs.existsSync(side)) fs.unlinkSync(side);
  }
  fs.copyFileSync(backupFile, liveFile);
  return { ok: true, safetyCopy: safety, info };
}

module.exports = { createBackup, pruneBackups, inspectBackup, restoreBackup, dumpJson, snapshotDatabase, stamp };
