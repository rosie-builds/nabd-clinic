'use strict';
const { getDb, nowLocal, transaction } = require('../index');
const v = require('../../lib/validate');

const SELECT_COLUMNS = `
  p.id, p.code, p.name_ar, p.name_en, p.phone, p.phone_alt, p.gender, p.birth_date,
  p.national_id, p.address, p.allergies, p.chronic, p.notes, p.created_at, p.updated_at,
  (SELECT COUNT(*) FROM visits v WHERE v.patient_id = p.id) AS visit_count,
  (SELECT MAX(v.visited_at) FROM visits v WHERE v.patient_id = p.id) AS last_visit_at,
  (SELECT COALESCE(SUM(i.total - i.paid), 0) FROM invoices i WHERE i.patient_id = p.id AND i.status != 'paid') AS balance
`;

function list({ q = '', page = 1, pageSize = 50, doctorId = null, sort = 'recent' } = {}) {
  const db = getDb();
  const size = Math.min(Math.max(v.int(pageSize, 50), 1), 500);
  const current = Math.max(v.int(page, 1), 1);
  const term = v.str(q, 120);
  const params = {};
  const where = ['1=1'];
  if (term) {
    where.push(`(p.name_ar LIKE @q OR p.name_en LIKE @q OR p.phone LIKE @q OR p.code LIKE @q OR p.national_id LIKE @q)`);
    params.q = `%${term}%`;
  }
  if (doctorId) {
    where.push(`(EXISTS (SELECT 1 FROM visits v2 WHERE v2.patient_id = p.id AND v2.doctor_id = @doctorId)
              OR EXISTS (SELECT 1 FROM appointments a2 WHERE a2.patient_id = p.id AND a2.doctor_id = @doctorId))`);
    params.doctorId = v.int(doctorId, 0);
  }
  const orderBy = {
    recent: 'p.created_at DESC, p.id DESC',
    name: 'p.name_ar COLLATE NOCASE ASC',
    visits: 'visit_count DESC, p.id DESC',
  }[sort] || 'p.created_at DESC, p.id DESC';

  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM patients p WHERE ${whereSql}`).get(params).n;
  const rows = db.prepare(`
    SELECT ${SELECT_COLUMNS} FROM patients p
    WHERE ${whereSql}
    ORDER BY ${orderBy}
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit: size, offset: (current - 1) * size });

  return { rows, total, page: current, pageSize: size, pages: Math.max(1, Math.ceil(total / size)) };
}

function get(id) {
  const db = getDb();
  const patient = db.prepare(`SELECT ${SELECT_COLUMNS} FROM patients p WHERE p.id = ?`).get(v.requireId(id, 'patientId'));
  if (!patient) throw new v.ValidationError('المريض غير موجود', 'patientId');
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = @id AND a.starts_at >= datetime('now','localtime','-1 day')) AS upcoming,
      (SELECT COALESCE(SUM(i.paid),0) FROM invoices i WHERE i.patient_id = @id) AS lifetime_paid,
      (SELECT COUNT(*) FROM invoices i WHERE i.patient_id = @id AND i.status != 'paid') AS open_invoices,
      (SELECT MIN(a.starts_at) FROM appointments a WHERE a.patient_id = @id AND a.starts_at >= datetime('now','localtime') AND a.status IN ('scheduled','waiting')) AS next_appointment
  `).get({ id: patient.id });
  return { patient, stats };
}

function create(payload = {}) {
  const db = getDb();
  const name = v.requireText(payload.name_ar || payload.name_en, 'name_ar', 120);
  return transaction(() => {
    const nextId = (db.prepare('SELECT COALESCE(MAX(id),0) + 1 AS n FROM patients').get().n) || 1;
    const code = v.str(payload.code, 20) || `P-${String(nextId).padStart(5, '0')}`;
    const info = db.prepare(`
      INSERT INTO patients (code, name_ar, name_en, phone, phone_alt, gender, birth_date, national_id, address, allergies, chronic, notes)
      VALUES (@code, @name_ar, @name_en, @phone, @phone_alt, @gender, @birth_date, @national_id, @address, @allergies, @chronic, @notes)
    `).run({
      code,
      name_ar: name,
      name_en: v.str(payload.name_en, 120),
      phone: v.str(payload.phone, 30),
      phone_alt: v.str(payload.phone_alt, 30),
      gender: v.oneOf(payload.gender, ['female', 'male'], 'female'),
      birth_date: v.isoDate(payload.birth_date),
      national_id: v.str(payload.national_id, 30),
      address: v.str(payload.address, 300),
      allergies: v.str(payload.allergies, 500),
      chronic: v.str(payload.chronic, 500),
      notes: v.str(payload.notes, 2000),
    });
    return get(info.lastInsertRowid);
  });
}

function update(id, payload = {}) {
  const db = getDb();
  const patientId = v.requireId(id, 'patientId');
  const existing = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
  if (!existing) throw new v.ValidationError('المريض غير موجود', 'patientId');
  const merged = { ...existing, ...payload };
  db.prepare(`
    UPDATE patients SET
      name_ar = @name_ar, name_en = @name_en, phone = @phone, phone_alt = @phone_alt,
      gender = @gender, birth_date = @birth_date, national_id = @national_id,
      address = @address, allergies = @allergies, chronic = @chronic, notes = @notes,
      updated_at = @updated_at
    WHERE id = @id
  `).run({
    id: patientId,
    name_ar: v.requireText(merged.name_ar, 'name_ar', 120),
    name_en: v.str(merged.name_en, 120),
    phone: v.str(merged.phone, 30),
    phone_alt: v.str(merged.phone_alt, 30),
    gender: v.oneOf(merged.gender, ['female', 'male'], 'female'),
    birth_date: v.isoDate(merged.birth_date),
    national_id: v.str(merged.national_id, 30),
    address: v.str(merged.address, 300),
    allergies: v.str(merged.allergies, 500),
    chronic: v.str(merged.chronic, 500),
    notes: v.str(merged.notes, 2000),
    updated_at: nowLocal(),
  });
  return get(patientId);
}

function remove(id) {
  const db = getDb();
  const patientId = v.requireId(id, 'patientId');
  const info = db.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
  return { deleted: info.changes > 0 };
}

function visits(patientId, limit = 50) {
  return getDb().prepare(`
    SELECT v.id, v.visited_at, v.diagnosis, v.chief_complaint, v.fee, d.name_ar AS doctor_name, d.id AS doctor_id,
           (SELECT COUNT(*) FROM prescription_items p WHERE p.visit_id = v.id) AS rx_count
    FROM visits v JOIN doctors d ON d.id = v.doctor_id
    WHERE v.patient_id = ? ORDER BY v.visited_at DESC LIMIT ?
  `).all(v.requireId(patientId, 'patientId'), Math.min(v.int(limit, 50), 500));
}

function appointments(patientId, limit = 50) {
  return getDb().prepare(`
    SELECT a.id, a.starts_at, a.status, a.duration_min, a.reason, d.name_ar AS doctor_name, d.id AS doctor_id
    FROM appointments a JOIN doctors d ON d.id = a.doctor_id
    WHERE a.patient_id = ? ORDER BY a.starts_at DESC LIMIT ?
  `).all(v.requireId(patientId, 'patientId'), Math.min(v.int(limit, 50), 500));
}

function invoices(patientId, limit = 50) {
  return getDb().prepare(`
    SELECT i.id, i.number, i.issued_at, i.total, i.paid, i.status, d.name_ar AS doctor_name
    FROM invoices i LEFT JOIN doctors d ON d.id = i.doctor_id
    WHERE i.patient_id = ? ORDER BY i.issued_at DESC LIMIT ?
  `).all(v.requireId(patientId, 'patientId'), Math.min(v.int(limit, 50), 500));
}

module.exports = { list, get, create, update, remove, visits, appointments, invoices };
