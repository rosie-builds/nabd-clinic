'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { getDb, getDbFile, nowLocal, transaction, applyMigrations } = require('../index');
const v = require('../../lib/validate');

const APP_ID = 'nabd-clinic';
const FORMAT = 1;

const TABLES = {
  settings: ['key', 'value'],
  doctors: ['id', 'name_ar', 'name_en', 'specialty_ar', 'specialty_en', 'phone', 'color', 'work_days', 'work_start', 'work_end', 'slot_minutes', 'active', 'created_at'],
  patients: ['id', 'code', 'name_ar', 'name_en', 'phone', 'phone_alt', 'gender', 'birth_date', 'national_id', 'address', 'allergies', 'chronic', 'notes', 'created_at', 'updated_at'],
  appointments: ['id', 'patient_id', 'doctor_id', 'starts_at', 'duration_min', 'status', 'reason', 'notes', 'checked_in_at', 'started_at', 'finished_at', 'created_at'],
  visits: ['id', 'patient_id', 'doctor_id', 'appointment_id', 'visited_at', 'chief_complaint', 'diagnosis', 'diagnosis_code', 'notes', 'vitals', 'fee', 'follow_up_date', 'created_at'],
  prescription_items: ['id', 'visit_id', 'drug', 'dose', 'frequency', 'duration_days', 'instructions', 'position'],
  invoices: ['id', 'number', 'patient_id', 'doctor_id', 'visit_id', 'issued_at', 'subtotal', 'discount', 'tax_rate', 'tax_amount', 'total', 'paid', 'status', 'notes', 'created_at'],
  invoice_items: ['id', 'invoice_id', 'description', 'qty', 'unit_price', 'position'],
  payments: ['id', 'invoice_id', 'amount', 'method', 'paid_at', 'note'],
};

const ORDER = ['settings', 'doctors', 'patients', 'appointments', 'visits', 'prescription_items', 'invoices', 'invoice_items', 'payments'];
const DELETE_ORDER = [...ORDER].reverse();

function exportJson() {
  const db = getDb();
  const data = {};
  const counts = {};
  for (const table of ORDER) {
    data[table] = db.prepare(`SELECT ${TABLES[table].join(', ')} FROM ${table}`).all();
    counts[table] = data[table].length;
  }
  return { app: APP_ID, format: FORMAT, exported_at: nowLocal(), counts, data };
}

function validate(payload) {
  const errors = [];
  const summary = { counts: {} };
  const fail = (message) => { if (errors.length < 25) errors.push(message); };
  if (!payload || typeof payload !== 'object') return { ok: false, errors: ['الملف ليس نسخة احتياطية صالحة'], summary };
  if (payload.app !== APP_ID) fail('الملف لا يخص تطبيق نبض (app id غير مطابق)');
  if (v.int(payload.format, 0) !== FORMAT) fail(`إصدار النسخة غير مدعوم (${payload.format ?? '؟'})`);
  if (!payload.data || typeof payload.data !== 'object') return { ok: false, errors: errors.concat('لا توجد بيانات في الملف'), summary };

  for (const table of ORDER) {
    const rows = payload.data[table];
    if (!Array.isArray(rows)) { fail(`جدول مفقود أو غير صالح: ${table}`); continue; }
    summary.counts[table] = rows.length;
  }
  if (errors.length) return { ok: false, errors, summary };

  const ids = {};
  for (const table of ORDER) {
    if (table === 'settings') continue;
    const seen = new Set();
    for (const row of payload.data[table]) {
      const id = v.int(row && row.id, 0);
      if (id <= 0) { fail(`${table}: معرّف غير صالح`); break; }
      if (seen.has(id)) { fail(`${table}: معرّف مكرر ${id}`); break; }
      seen.add(id);
    }
    ids[table] = seen;
  }
  const checkRef = (table, field, target) => {
    for (const row of payload.data[table]) {
      const value = row[field];
      if (value === null || value === undefined || value === '') continue;
      if (!ids[target].has(v.int(value, -1))) { fail(`${table}: يشير إلى ${target} غير موجود (${value})`); break; }
    }
  };
  checkRef('appointments', 'patient_id', 'patients');
  checkRef('appointments', 'doctor_id', 'doctors');
  checkRef('visits', 'patient_id', 'patients');
  checkRef('visits', 'doctor_id', 'doctors');
  checkRef('visits', 'appointment_id', 'appointments');
  checkRef('prescription_items', 'visit_id', 'visits');
  checkRef('invoices', 'patient_id', 'patients');
  checkRef('invoices', 'visit_id', 'visits');
  checkRef('invoice_items', 'invoice_id', 'invoices');
  checkRef('payments', 'invoice_id', 'invoices');

  for (const row of payload.data.patients) {
    if (!v.str(row.name_ar, 200)) { fail('مريض بدون اسم'); break; }
  }
  for (const row of payload.data.doctors) {
    if (!v.str(row.name_ar, 200)) { fail('طبيب بدون اسم'); break; }
  }
  for (const row of payload.data.payments) {
    if (v.money(row.amount) <= 0) { fail('دفعة بقيمة غير صالحة'); break; }
  }
  const numbers = new Set();
  for (const row of payload.data.invoices) {
    const number = v.str(row.number, 40);
    if (!number) { fail('فاتورة بدون رقم'); break; }
    if (numbers.has(number)) { fail(`رقم فاتورة مكرر: ${number}`); break; }
    numbers.add(number);
  }
  return { ok: errors.length === 0, errors, summary };
}

function insertAll(db, data) {
  for (const table of ORDER) {
    const rows = data[table];
    if (!rows.length) continue;
    const columns = TABLES[table];
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((c) => '@' + c).join(', ')})`;
    const stmt = db.prepare(sql);
    for (const row of rows) {
      const params = {};
      for (const column of columns) params[column] = row[column] === undefined ? null : row[column];
      stmt.run(params);
    }
  }
}

function importJson(payload) {
  const check = validate(payload);
  if (!check.ok) {
    const err = new v.ValidationError('النسخة الاحتياطية غير صالحة: ' + check.errors.slice(0, 4).join(' — '), 'backup');
    err.details = check.errors;
    throw err;
  }
  const file = getDbFile();
  const dir = path.dirname(file);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tempFile = path.join(dir, `import-${stamp}.db`);

  // 1. Rehearse the import on a throwaway database first.
  const temp = new Database(tempFile);
  try {
    temp.pragma('foreign_keys = ON');
    applyMigrations(temp);
    temp.transaction(() => insertAll(temp, payload.data))();
    const integrity = temp.pragma('integrity_check', { simple: true });
    if (integrity !== 'ok') throw new v.ValidationError('فشل فحص سلامة البيانات المستوردة', 'backup');
    for (const table of ORDER) {
      const n = temp.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
      if (n !== payload.data[table].length) throw new v.ValidationError(`عدد السجلات غير مطابق في ${table}`, 'backup');
    }
  } finally {
    temp.close();
  }

  // 2. Snapshot the current database so the import can be undone.
  const snapshotFile = path.join(dir, `before-import-${stamp}.json`);
  fs.writeFileSync(snapshotFile, JSON.stringify(exportJson()), 'utf8');

  // 3. Replace the live data atomically.
  transaction(() => {
    const db = getDb();
    for (const table of DELETE_ORDER) db.prepare(`DELETE FROM ${table}`).run();
    insertAll(db, payload.data);
    for (const row of db.prepare('SELECT id FROM invoices').all()) {
      require('./invoices').recalcInvoice(db, row.id);
    }
  });
  const db = getDb();
  const integrity = db.pragma('integrity_check', { simple: true });
  try { fs.unlinkSync(tempFile); } catch (_) {}
  return { ok: integrity === 'ok', imported: check.summary.counts, snapshot: snapshotFile, integrity };
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(headers, rows) {
  const lines = [headers.join(',')];
  for (const row of rows) lines.push(row.map(csvCell).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function exportCsv(kind) {
  const db = getDb();
  if (kind === 'patients') {
    const rows = db.prepare(`
      SELECT p.code, p.name_ar, p.name_en, p.phone, p.phone_alt, p.gender, p.birth_date, p.address, p.allergies, p.chronic,
        (SELECT COUNT(*) FROM visits v WHERE v.patient_id = p.id) AS visits,
        (SELECT COALESCE(SUM(i.total - i.paid),0) FROM invoices i WHERE i.patient_id = p.id AND i.status != 'paid') AS balance
      FROM patients p ORDER BY p.id
    `).all();
    return {
      filename: `patients-${nowLocal().slice(0, 10)}.csv`,
      content: toCsv(['code', 'name_ar', 'name_en', 'phone', 'phone_alt', 'gender', 'birth_date', 'address', 'allergies', 'chronic', 'visits', 'balance'], rows.map((r) => [r.code, r.name_ar, r.name_en, r.phone, r.phone_alt, r.gender, r.birth_date, r.address, r.allergies, r.chronic, r.visits, r.balance])),
    };
  }
  if (kind === 'invoices') {
    const rows = db.prepare(`
      SELECT i.number, i.issued_at, p.code AS patient_code, p.name_ar AS patient_name, d.name_ar AS doctor_name,
             i.subtotal, i.discount, i.tax_amount, i.total, i.paid, i.status
      FROM invoices i JOIN patients p ON p.id = i.patient_id LEFT JOIN doctors d ON d.id = i.doctor_id
      ORDER BY i.issued_at
    `).all();
    return {
      filename: `invoices-${nowLocal().slice(0, 10)}.csv`,
      content: toCsv(['number', 'issued_at', 'patient_code', 'patient_name', 'doctor', 'subtotal', 'discount', 'tax', 'total', 'paid', 'status'], rows.map((r) => [r.number, r.issued_at, r.patient_code, r.patient_name, r.doctor_name, r.subtotal, r.discount, r.tax_amount, r.total, r.paid, r.status])),
    };
  }
  if (kind === 'payments') {
    const rows = db.prepare(`
      SELECT pay.paid_at, i.number, p.name_ar AS patient_name, pay.amount, pay.method, pay.note
      FROM payments pay JOIN invoices i ON i.id = pay.invoice_id JOIN patients p ON p.id = i.patient_id ORDER BY pay.paid_at
    `).all();
    return {
      filename: `payments-${nowLocal().slice(0, 10)}.csv`,
      content: toCsv(['paid_at', 'invoice', 'patient', 'amount', 'method', 'note'], rows.map((r) => [r.paid_at, r.number, r.patient_name, r.amount, r.method, r.note])),
    };
  }
  throw new v.ValidationError('نوع تصدير غير معروف', 'kind');
}

module.exports = { exportJson, validate, importJson, exportCsv, APP_ID, FORMAT, TABLES };
