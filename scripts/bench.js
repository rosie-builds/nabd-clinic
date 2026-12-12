'use strict';
/* Load test: seeds 20k patients / ~60k visits into a throwaway DB and times the real queries. */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { openDatabase } = require('../electron/db');
const { seedDemo } = require('../electron/db/seed');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nabd-bench-'));
const db = openDatabase(path.join(dir, 'bench.db'));

console.log('Seeding 20,000 patients with 2 years of activity…');
const t0 = Date.now();
const counts = seedDemo(db, { patients: 20000, historyDays: 730, futureDays: 30, seed: 7 });
console.log('Seed took', Date.now() - t0, 'ms', counts);

const patients = require('../electron/db/repo/patients');
const visits = require('../electron/db/repo/visits');
const invoices = require('../electron/db/repo/invoices');
const reports = require('../electron/db/repo/reports');

function time(label, fn, runs = 5) {
  fn();
  const times = [];
  for (let i = 0; i < runs; i++) {
    const start = process.hrtime.bigint();
    fn();
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  times.sort((a, b) => a - b);
  console.log(`${label.padEnd(46)} median ${times[Math.floor(runs / 2)].toFixed(2)} ms  max ${times[runs - 1].toFixed(2)} ms`);
}

const today = new Date().toISOString().slice(0, 10);
time('patients page 1 (no search)', () => patients.list({ page: 1, pageSize: 50 }));
time('patients page 200', () => patients.list({ page: 200, pageSize: 50 }));
time('patients search "مريم"', () => patients.list({ q: 'مريم', page: 1, pageSize: 50 }));
time('visits page 1', () => visits.list({ page: 1, pageSize: 50 }));
time('visits filtered by doctor', () => visits.list({ doctorId: 3, page: 1, pageSize: 50 }));
time('invoices unpaid page 1', () => invoices.list({ status: 'unpaid', page: 1, pageSize: 50 }));
time('appointments day view', () => require('../electron/db/repo/appointments').range({ from: today, to: today }));
time('dashboard', () => reports.dashboard({ date: today }));
time('visits per day (30d)', () => reports.visitsPerDay({ from: shift(today, -30), to: today }));
time('revenue by doctor (30d)', () => reports.revenueByDoctor({ from: shift(today, -30), to: today }));
time('top diagnoses (90d)', () => reports.topDiagnoses({ from: shift(today, -90), to: today, limit: 8 }));
time('unpaid invoices list', () => reports.unpaid({ limit: 100 }));

function shift(iso, days) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

console.log('DB size:', (fs.statSync(path.join(dir, 'bench.db')).size / 1024 / 1024).toFixed(1), 'MB');
db.close();
fs.rmSync(dir, { recursive: true, force: true });
