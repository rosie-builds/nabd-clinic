'use strict';
/*
 * نبض: the clinic system built on the template. Proves the template carries a
 * different domain (patients/appointments) with no UI or export code changes.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { makeDb, tempDir } = require('./helpers');
const repo = require('../electron/core/repo');
const exporter = require('../electron/core/exporter');
const importer = require('../electron/core/importer');
const backup = require('../electron/core/backup');
const { getEntity } = require('../electron/core/entities');
const { transaction } = require('../electron/core/db');
const { ulid } = require('../electron/core/ids');

test('the clinic migrations extend the template without touching its tables', () => {
  const { db } = makeDb();
  const versions = db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map((r) => Number(r.version));
  assert.deepStrictEqual(versions, [1, 2, 3, 4, 5]);
  const columns = db.prepare('PRAGMA table_info(patients)').all().map((c) => c.name);
  for (const column of ['id', 'name', 'phone', 'gender', 'birth_date', 'deleted_at', 'rev']) assert.ok(columns.includes(column), column);
  const invoiceColumns = db.prepare('PRAGMA table_info(invoices)').all().map((c) => c.name);
  assert.ok(invoiceColumns.includes('patient_id'));
});

test('a patient is created, edited and soft-deleted like any template entity', () => {
  const { db } = makeDb();
  const created = repo.create(db, 'patients', { name: 'منى سعيد', phone: '01001112223', gender: 'female', birth_date: '1994-05-01' });
  assert.strictEqual(created.ok, true);
  assert.match(created.id, /^[0-9A-HJKMNP-TV-Z]{26}$/);
  const updated = repo.update(db, 'patients', created.id, { address: 'المعادي' });
  assert.strictEqual(updated.row.rev, 2);
  repo.remove(db, 'patients', created.id);
  assert.strictEqual(repo.list(db, 'patients', {}).total, 0);
  assert.ok(db.prepare('SELECT deleted_at FROM patients WHERE id = ?').get(created.id).deleted_at);
});

test('an appointment resolves its patient through the ref join', () => {
  const { db } = makeDb();
  const patient = repo.create(db, 'patients', { name: 'كريم فتحي', phone: '0123' });
  repo.create(db, 'appointments', { patient_id: patient.id, doctor: 'د. هالة', scheduled_at: '2026-12-21 17:30', fee: 300, status: 'booked' });
  const rows = repo.list(db, 'appointments', {}).rows;
  assert.strictEqual(rows[0].patient_id__label, 'كريم فتحي');
  assert.strictEqual(repo.list(db, 'appointments', { search: 'هالة' }).total, 1);
});

test('clinic exports work from the same descriptors', async () => {
  const { db } = makeDb();
  const patient = repo.create(db, 'patients', { name: 'سارة', phone: '0100' });
  repo.create(db, 'invoices', { number: 'CL-1', patient_id: patient.id, issue_date: '2026-12-20', total: 450, paid: 450, status: 'paid' });

  const xlsx = await exporter.toXlsxBuffer(db, 'invoices', { locale: 'ar' });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(xlsx.buffer);
  assert.strictEqual(workbook.worksheets[0].views[0].rightToLeft, true);
  assert.strictEqual(workbook.worksheets[0].getRow(2).getCell(2).value, 'سارة');

  const html = exporter.buildPdfHtml({ title: 'المرضى', entity: getEntity('patients'), rows: repo.allRows(db, 'patients', {}), locale: 'ar' });
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(html.includes('سارة'));
});

test('Excel import maps Arabic clinic headers automatically', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'patients.xlsx');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('المرضى');
  sheet.addRow(['الاسم', 'الموبايل', 'النوع', 'تاريخ الميلاد']);
  sheet.addRow(['أحمد علي', '01001112223', 'male', '1988-02-02']);
  sheet.addRow(['', '0100', 'female', '1990-01-01']);
  await workbook.xlsx.writeFile(file);

  const table = await importer.readTable(file);
  const mapping = importer.guessMapping(getEntity('patients'), table.headers);
  assert.strictEqual(mapping.name, 0);
  assert.strictEqual(mapping.phone, 1);
  const preview = importer.previewImport({ entityKey: 'patients', table, mapping });
  assert.strictEqual(preview.validCount, 1);
  assert.strictEqual(preview.errorCount, 1);
});

test('backup and restore keep clinic data', () => {
  const { db, dir } = makeDb();
  for (let i = 0; i < 4; i += 1) repo.create(db, 'patients', { name: `مريض ${i}`, phone: `010${i}` });
  const result = backup.createBackup({ db, targetDir: path.join(dir, 'backups'), prefix: 'clinic' });
  const info = backup.inspectBackup(result.dbFile);
  assert.strictEqual(info.ok, true);
  assert.strictEqual(info.counts.patients, 4);
});

test('50k patients stay fast', () => {
  const { db } = makeDb();
  const insert = db.prepare('INSERT INTO patients (id, name, phone, address) VALUES (?, ?, ?, ?)');
  const started = process.hrtime.bigint();
  transaction(db, () => {
    for (let i = 0; i < 50000; i += 1) insert.run(ulid(), `مريض رقم ${i}`, `0100${String(i).padStart(7, '0')}`, `شارع ${i % 200}`);
  });
  const insertMs = Number(process.hrtime.bigint() - started) / 1e6;
  const page = repo.list(db, 'patients', { page: 1, pageSize: 50, sort: 'id', dir: 'asc' });
  const deep = repo.list(db, 'patients', { page: 800, pageSize: 50, sort: 'id', dir: 'asc' });
  const search = repo.list(db, 'patients', { search: 'مريض رقم 49999' });
  console.log('CLINIC-PERF ' + JSON.stringify({ insertMs: Math.round(insertMs), page1: Number(page.elapsedMs.toFixed(1)), deep: Number(deep.elapsedMs.toFixed(1)), search: Number(search.elapsedMs.toFixed(1)) }));
  assert.strictEqual(page.total, 50000);
  assert.strictEqual(search.total, 1);
  assert.ok(page.elapsedMs < 60);
  assert.ok(search.elapsedMs < 250);
});
