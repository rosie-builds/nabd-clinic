'use strict';
/* Key/value settings stored in the DB so they travel with a restore. */
const DEFAULTS = {
  language: 'ar',
  theme: 'light',
  pageSize: 25,
  autoBackupMinutes: 30,
  autoBackupKeep: 10,
  notifyLicenseDays: 14,
  lastUpdateCheck: '',
};

function createSettings(db) {
  const get = (key, fallback) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    if (!row) return fallback !== undefined ? fallback : DEFAULTS[key];
    try { return JSON.parse(row.value); } catch (error) { return row.value; }
  };
  const set = (key, value) => {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, JSON.stringify(value));
    return value;
  };
  const all = () => {
    const out = { ...DEFAULTS };
    for (const row of db.prepare('SELECT key, value FROM settings').all()) {
      try { out[row.key] = JSON.parse(row.value); } catch (error) { out[row.key] = row.value; }
    }
    return out;
  };
  return { get, set, all, DEFAULTS };
}

module.exports = { createSettings, DEFAULTS };
