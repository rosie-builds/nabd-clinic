'use strict';
/* Clinic demo data: patients, appointments, invoices. */
const path = require('path');
const { openDatabase, transaction } = require('../electron/core/db');
const { ulid } = require('../electron/core/ids');

const migrationsDir = path.join(__dirname, '..', 'electron', 'core', 'migrations');

const NAMES = ['أحمد علي', 'منى سعيد', 'كريم فتحي', 'سارة الشريف', 'يوسف فؤاد', 'نور الدين', 'هشام رجب', 'ليلى مصطفى', 'طارق حسن', 'دينا إبراهيم', 'محمود عبد الله', 'ريم سامي'];
const DOCTORS = ['د. هالة منصور', 'د. شريف كامل', 'د. إيمان رشاد'];
const AREAS = ['المعادي', 'مدينة نصر', 'الدقي', 'شبرا', 'الهرم', 'مصر الجديدة'];
const STATUSES = ['booked', 'done', 'cancelled', 'no_show'];

function seed({ dbFile, rows = 60, quiet = false }) {
  const { db } = openDatabase({ file: dbFile, migrationsDir });
  const existing = Number(db.prepare('SELECT COUNT(*) c FROM patients').get().c);
  if (existing > 0) {
    if (!quiet) console.log(`seed skipped: ${existing} patients already in ${dbFile}`);
    db.close();
    return { skipped: true, existing };
  }
  const pick = (list, i) => list[i % list.length];
  const started = Date.now();
  transaction(db, () => {
    const insertPatient = db.prepare('INSERT INTO patients (id, name, phone, gender, birth_date, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
    const ids = [];
    for (let i = 0; i < rows; i += 1) {
      const id = ulid();
      insertPatient.run(id, `${pick(NAMES, i)} ${i > 11 ? i : ''}`.trim(), `010${String(10000000 + i * 191).slice(0, 8)}`,
        i % 2 ? 'female' : 'male', `19${70 + (i % 30)}-0${1 + (i % 9)}-1${i % 9}`, pick(AREAS, i), i % 6 === 0 ? 'حساسية بنسلين' : '');
      ids.push(id);
    }
    const insertAppointment = db.prepare('INSERT INTO appointments (id, patient_id, doctor, scheduled_at, duration_min, status, fee, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (let i = 0; i < rows * 2; i += 1) {
      const day = new Date(Date.now() + (i - rows) * 3600000).toISOString().slice(0, 10);
      const hour = 9 + (i % 9);
      insertAppointment.run(ulid(), pick(ids, i * 3), pick(DOCTORS, i), `${day} ${String(hour).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
        30, pick(STATUSES, i), 250 + (i % 5) * 50, '');
    }
    const insertInvoice = db.prepare('INSERT INTO invoices (id, number, patient_id, issue_date, total, paid, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (let i = 0; i < Math.round(rows * 0.7); i += 1) {
      const total = 250 + (i % 6) * 75;
      const status = i % 3 === 0 ? 'paid' : i % 3 === 1 ? 'partial' : 'unpaid';
      insertInvoice.run(ulid(), `CL-2026-${1000 + i}`, pick(ids, i * 2), new Date(Date.now() - i * 86400000).toISOString().slice(0, 10), total,
        status === 'paid' ? total : status === 'partial' ? Math.round(total / 2) : 0, status);
    }
    db.prepare("INSERT INTO notifications (id, level, title, body) VALUES (?, 'warning', 'الاشتراك قرب ينتهي', 'باقي 12 يوم — للتجديد يرجى التوجه للمطور.')").run(ulid());
    db.prepare("INSERT INTO notifications (id, level, title, body) VALUES (?, 'info', 'نسخة احتياطية', 'auto-20261220-153000.sqlite')").run(ulid());
  });
  db.close();
  if (!quiet) console.log(`seeded ${rows} patients + appointments + invoices into ${dbFile} in ${Date.now() - started}ms`);
  return { skipped: false, rows };
}

module.exports = { seed };

if (require.main === module) {
  const args = process.argv.slice(2);
  const arg = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
  };
  seed({ dbFile: arg('db', path.join(__dirname, '..', '.demo', 'data.sqlite')), rows: Number(arg('rows', 60)) });
}
