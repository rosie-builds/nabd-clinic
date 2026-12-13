'use strict';
/* Backend smoke test: runs the real repositories against a throwaway DB. */
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const { openDatabase } = require('../electron/db');
const { seedDemo } = require('../electron/db/seed');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nabd-smoke-'));
const db = openDatabase(path.join(dir, 'test.db'));
seedDemo(db, { patients: 40, historyDays: 20, futureDays: 5 });

const patients = require('../electron/db/repo/patients');
const doctors = require('../electron/db/repo/doctors');
const appointments = require('../electron/db/repo/appointments');
const visits = require('../electron/db/repo/visits');
const invoices = require('../electron/db/repo/invoices');
const reports = require('../electron/db/repo/reports');
const backup = require('../electron/db/repo/backup');
const settings = require('../electron/db/repo/settings');

const today = new Date().toISOString().slice(0, 10);
let passed = 0;
const ok = (label, fn) => { fn(); passed++; console.log('  OK', label); };

console.log('Backend smoke test');

ok('patients list + pagination', () => {
  const page = patients.list({ page: 1, pageSize: 10 });
  assert.equal(page.rows.length, 10);
  assert.equal(page.total, 40);
  const page2 = patients.list({ page: 2, pageSize: 10 });
  assert.notEqual(page.rows[0].id, page2.rows[0].id);
});

ok('patient create/update/delete', () => {
  const created = patients.create({ name_ar: 'مريم اختبار', phone: '01000000000', gender: 'female', birth_date: '1990-05-01', allergies: 'بنسلين' });
  assert.match(created.patient.code, /^P-\d{5}$/);
  const updated = patients.update(created.patient.id, { notes: 'ملاحظة' });
  assert.equal(updated.patient.notes, 'ملاحظة');
  assert.equal(patients.remove(created.patient.id).deleted, true);
});

ok('doctor working hours + deactivation guard', () => {
  const list = doctors.list();
  assert.ok(list.length >= 6);
  assert.match(list[0].work_start, /^\d{2}:\d{2}$/);
  const doc = doctors.create({ name_ar: 'د. اختبار', specialty_ar: 'باطنة', work_days: [0, 1, 2], work_start: '10:00', work_end: '14:00', slot_minutes: 30 });
  assert.equal(doctors.update(doc.id, { work_end: '15:00' }).work_end, '15:00');
  assert.equal(doctors.remove(doc.id).deleted, true);
});

ok('appointment clash detection', () => {
  const patient = patients.list({ page: 1, pageSize: 1 }).rows[0];
  const doctor = doctors.list()[0];
  const slot = appointments.nextFree(doctor.id, today);
  assert.ok(slot, 'expected a free slot');
  // Book the gap nextFree actually offered: doctors' slots are 15/20/25/30 minutes,
  // so a hardcoded 20 can overlap the next booking and look like a clash.
  const created = appointments.create({ patient_id: patient.id, doctor_id: doctor.id, starts_at: slot.starts_at, duration_min: slot.duration_min });
  assert.equal(created.status, 'scheduled');
  let clashed = false;
  try {
    appointments.create({ patient_id: patient.id, doctor_id: doctor.id, starts_at: slot.starts_at, duration_min: 20 });
  } catch (error) { clashed = error.code === 'CONFLICT'; }
  assert.ok(clashed, 'expected a conflict error');
  const waiting = appointments.setStatus(created.id, 'waiting');
  assert.equal(waiting.status, 'waiting');
  assert.ok(waiting.checked_in_at);
  appointments.remove(created.id);
});

ok('appointment day + week range', () => {
  const day = appointments.range({ from: today, to: today });
  assert.ok(day.length > 0);
  assert.ok(day.every((a) => a.starts_at.startsWith(today)));
  const week = appointments.range({ from: today, to: shift(today, 6) });
  assert.ok(week.length >= day.length);
});

ok('visit with prescription + invoice', () => {
  const patient = patients.list({ page: 1, pageSize: 1 }).rows[0];
  const doctor = doctors.list()[1];
  const visit = visits.create({
    patient_id: patient.id,
    doctor_id: doctor.id,
    chief_complaint: 'صداع',
    diagnosis: 'ارتفاع ضغط الدم',
    fee: 250,
    create_invoice: true,
    prescription: [
      { drug: 'أملوديبين 5 مجم', dose: 'قرص', frequency: 'مرة يوميًا', duration_days: 30 },
      { drug: 'باراسيتامول 500 مجم', dose: 'قرص', frequency: 'عند اللزوم', duration_days: 5 },
    ],
  });
  assert.equal(visit.prescription.length, 2);
  assert.equal(visit.invoice.total, 250);
  assert.equal(visit.invoice.status, 'unpaid');
  const paid = invoices.addPayment(visit.invoice.id, { amount: 100, method: 'cash' });
  assert.equal(paid.status, 'partial');
  assert.equal(paid.paid, 100);
  assert.throws(() => invoices.addPayment(visit.invoice.id, { amount: 500 }), /أكبر من المبلغ المتبقي/);
  const rest = invoices.addPayment(visit.invoice.id, { amount: 150, method: 'card' });
  assert.equal(rest.status, 'paid');
  const undone = invoices.removePayment(rest.payments[1].id);
  assert.equal(undone.status, 'partial');
});

ok('daily cash report', () => {
  const cash = invoices.dailyCash(today);
  assert.ok(Array.isArray(cash.byMethod));
  assert.ok(cash.total >= 0);
});

ok('reports: dashboard, trend, revenue, diagnoses, unpaid', () => {
  const dash = reports.dashboard({ date: today });
  assert.ok(dash.counts.patients > 0);
  assert.equal(dash.trend.length, 14);
  assert.equal(reports.visitsPerDay({ from: shift(today, -6), to: today }).length, 7);
  assert.ok(reports.revenueByDoctor({ from: shift(today, -30), to: today }).length >= 6);
  assert.ok(reports.topDiagnoses({ from: shift(today, -30), to: today }).length > 0);
  assert.ok(reports.unpaid({ limit: 5 }).length <= 5);
  assert.ok(reports.rangeSummary({ from: shift(today, -30), to: today }).visits >= 0);
});

ok('settings save + defaults', () => {
  const saved = settings.save({ clinic_name_ar: 'عيادة اختبار', tax_rate: 14, currency: 'EGP' });
  assert.equal(saved.clinic_name_ar, 'عيادة اختبار');
  assert.equal(saved.tax_rate, 14);
  assert.ok(saved.invoice_footer_ar.length > 0);
});

ok('tax recalculates invoice totals', () => {
  const patient = patients.list({ page: 1, pageSize: 1 }).rows[0];
  const invoice = invoices.create({ patient_id: patient.id, items: [{ description: 'كشف', qty: 1, unit_price: 100 }], tax_rate: 14 });
  assert.equal(invoice.subtotal, 100);
  assert.equal(invoice.tax_amount, 14);
  assert.equal(invoice.total, 114);
  const discounted = invoices.update(invoice.id, { discount: 10 });
  assert.equal(discounted.total, 102.6);
});

ok('backup export -> import round trip', () => {
  const before = backup.exportJson();
  assert.equal(before.app, 'nabd-clinic');
  assert.ok(before.counts.patients > 0);
  const check = backup.validate(before);
  assert.ok(check.ok, check.errors.join('; '));
  const patient = patients.create({ name_ar: 'مريض مؤقت', phone: '01111111111' });
  assert.ok(patients.get(patient.patient.id).patient.id);
  const result = backup.importJson(before);
  assert.ok(result.ok);
  assert.equal(patients.list({ q: 'مريض مؤقت' }).total, 0, 'import should restore the old state');
  assert.equal(patients.list({ page: 1, pageSize: 1 }).total, before.counts.patients);
});

ok('backup rejects corrupt payloads', () => {
  const bad = { app: 'nabd-clinic', format: 1, data: { ...backup.exportJson().data } };
  bad.data.patients = [...bad.data.patients, { id: 999999, name_ar: '', gender: 'female' }];
  const result = backup.validate(bad);
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
  let threw = false;
  try { backup.importJson(bad); } catch (_) { threw = true; }
  assert.ok(threw);
});

ok('csv export', () => {
  const csv = backup.exportCsv('patients');
  assert.ok(csv.content.startsWith('\uFEFF'));
  assert.ok(csv.content.split('\r\n').length > 10);
  assert.ok(backup.exportCsv('invoices').filename.includes('invoices'));
});

console.log(`\n${passed} checks passed.`);
db.close();
fs.rmSync(dir, { recursive: true, force: true });

// Pure calendar arithmetic in UTC: building a local-midnight Date and calling
// toISOString() shifts the result back a day in any positive UTC offset, which
// made these windows one day wider on a UTC runner than on the author's machine.
function shift(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
