'use strict';
/* Prints ids of representative rows from the demo database for the screenshot run. */
const path = require('path');
const { openDatabase } = require('../electron/db');
const dir = process.env.CLINIC_DATA_DIR || path.join(__dirname, '..', '.data');
const db = openDatabase(path.join(dir, 'clinic.db'));

const patient = db.prepare(`
  SELECT p.id, p.name_ar, COUNT(v.id) AS visits FROM patients p JOIN visits v ON v.patient_id = p.id
  GROUP BY p.id ORDER BY visits DESC LIMIT 1
`).get();

const visit = db.prepare(`
  SELECT v.id, v.patient_id, COUNT(rx.id) AS rx, i.id AS invoice_id
  FROM visits v JOIN prescription_items rx ON rx.visit_id = v.id JOIN invoices i ON i.visit_id = v.id
  WHERE i.status = 'partial'
  GROUP BY v.id HAVING rx >= 3 ORDER BY rx DESC LIMIT 1
`).get();

const invoice = db.prepare(`
  SELECT i.id, i.number FROM invoices i JOIN payments p ON p.invoice_id = i.id
  WHERE i.status = 'partial' GROUP BY i.id ORDER BY i.total DESC LIMIT 1
`).get();

const doctor = db.prepare(`SELECT id, name_ar FROM doctors ORDER BY id LIMIT 1`).get();

console.log(JSON.stringify({ patient, visit, invoice, doctor }, null, 2));
db.close();
