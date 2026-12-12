'use strict';
/* Runs under ELECTRON_RUN_AS_NODE so the better-sqlite3 build matches Electron. */
const path = require('path');
const fs = require('fs');
const { openDatabase, getDb } = require('../electron/db');
const { seedDemo, isEmpty } = require('../electron/db/seed');

const dataDir = process.env.CLINIC_DATA_DIR || path.join(__dirname, '..', '.data');
fs.mkdirSync(dataDir, { recursive: true });
const db = openDatabase(path.join(dataDir, 'clinic.db'));
if (!isEmpty(db) && !process.argv.includes('--force')) {
  console.log('Database already has patients; pass --force to reseed.');
} else {
  const counts = seedDemo(db, { patients: Number(process.env.SEED_PATIENTS || 340) });
  console.log('Seeded:', counts);
}
console.log('DB:', path.join(dataDir, 'clinic.db'));
