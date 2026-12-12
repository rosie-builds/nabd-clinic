'use strict';
const { getDb, nowLocal, transaction } = require('../index');
const v = require('../../lib/validate');
const invoicesRepo = require('./invoices');

const BASE = `
  SELECT vi.*, p.name_ar AS patient_name, p.name_en AS patient_name_en, p.code AS patient_code, p.phone AS patient_phone,
         p.allergies AS patient_allergies, p.gender AS patient_gender, p.birth_date AS patient_birth_date,
         d.name_ar AS doctor_name, d.color AS doctor_color,
         (SELECT COUNT(*) FROM prescription_items rx WHERE rx.visit_id = vi.id) AS rx_count,
         (SELECT i.id FROM invoices i WHERE i.visit_id = vi.id ORDER BY i.id DESC LIMIT 1) AS invoice_id,
         (SELECT i.number FROM invoices i WHERE i.visit_id = vi.id ORDER BY i.id DESC LIMIT 1) AS invoice_number,
         (SELECT i.status FROM invoices i WHERE i.visit_id = vi.id ORDER BY i.id DESC LIMIT 1) AS invoice_status
  FROM visits vi
  JOIN patients p ON p.id = vi.patient_id
  JOIN doctors d ON d.id = vi.doctor_id
`;

function list({ q = '', doctorId = null, from = null, to = null, page = 1, pageSize = 50 } = {}) {
  const db = getDb();
  const size = Math.min(Math.max(v.int(pageSize, 50), 1), 500);
  const current = Math.max(v.int(page, 1), 1);
  const params = {};
  const where = ['1=1'];
  const term = v.str(q, 120);
  if (term) {
    where.push(`(p.name_ar LIKE @q OR p.name_en LIKE @q OR p.code LIKE @q OR vi.diagnosis LIKE @q OR vi.chief_complaint LIKE @q)`);
    params.q = `%${term}%`;
  }
  if (doctorId) { where.push('vi.doctor_id = @doctorId'); params.doctorId = v.int(doctorId, 0); }
  if (from) { where.push('vi.visited_at >= @from'); params.from = `${v.isoDate(from)} 00:00:00`; }
  if (to) { where.push('vi.visited_at <= @to'); params.to = `${v.isoDate(to)} 23:59:59`; }
  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM visits vi JOIN patients p ON p.id = vi.patient_id WHERE ${whereSql}`).get(params).n;
  const rows = db.prepare(`${BASE} WHERE ${whereSql} ORDER BY vi.visited_at DESC, vi.id DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: size, offset: (current - 1) * size });
  return { rows, total, page: current, pageSize: size, pages: Math.max(1, Math.ceil(total / size)) };
}

function get(id) {
  const db = getDb();
  const visitId = v.requireId(id, 'visitId');
  const visit = db.prepare(`${BASE} WHERE vi.id = ?`).get(visitId);
  if (!visit) throw new v.ValidationError('الزيارة غير موجودة', 'visitId');
  visit.vitals = safeJson(visit.vitals);
  visit.prescription = db.prepare('SELECT * FROM prescription_items WHERE visit_id = ? ORDER BY position, id').all(visitId);
  visit.invoice = visit.invoice_id ? invoicesRepo.get(visit.invoice_id) : null;
  visit.patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(visit.patient_id);
  return visit;
}

function safeJson(text) {
  try { return JSON.parse(text || '{}'); } catch (_) { return {}; }
}

function cleanPrescription(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => v.str(it.drug, 200))
    .slice(0, 40)
    .map((it, index) => ({
      drug: v.str(it.drug, 200),
      dose: v.str(it.dose, 100),
      frequency: v.str(it.frequency, 100),
      duration_days: Math.max(v.int(it.duration_days, 0), 0),
      instructions: v.str(it.instructions, 300),
      position: index,
    }));
}

function create(payload = {}) {
  return transaction(() => {
    const db = getDb();
    const patientId = v.requireId(payload.patient_id, 'patient_id');
    const doctorId = v.requireId(payload.doctor_id, 'doctor_id');
    const visitedAt = v.isoDateTime(payload.visited_at)?.replace('T', ' ') || nowLocal();
    const vitals = payload.vitals && typeof payload.vitals === 'object' ? payload.vitals : {};
    const info = db.prepare(`
      INSERT INTO visits (patient_id, doctor_id, appointment_id, visited_at, chief_complaint, diagnosis, diagnosis_code, notes, vitals, fee, follow_up_date)
      VALUES (@patient_id, @doctor_id, @appointment_id, @visited_at, @chief_complaint, @diagnosis, @diagnosis_code, @notes, @vitals, @fee, @follow_up_date)
    `).run({
      patient_id: patientId,
      doctor_id: doctorId,
      appointment_id: payload.appointment_id ? v.int(payload.appointment_id, 0) || null : null,
      visited_at: visitedAt,
      chief_complaint: v.str(payload.chief_complaint, 1000),
      diagnosis: v.str(payload.diagnosis, 300),
      diagnosis_code: v.str(payload.diagnosis_code, 30),
      notes: v.str(payload.notes, 4000),
      vitals: JSON.stringify(vitals).slice(0, 2000),
      fee: v.money(payload.fee),
      follow_up_date: v.isoDate(payload.follow_up_date),
    });
    const visitId = info.lastInsertRowid;
    const insertRx = db.prepare('INSERT INTO prescription_items (visit_id, drug, dose, frequency, duration_days, instructions, position) VALUES (@visit_id, @drug, @dose, @frequency, @duration_days, @instructions, @position)');
    for (const item of cleanPrescription(payload.prescription)) insertRx.run({ ...item, visit_id: visitId });

    if (payload.appointment_id) {
      db.prepare(`UPDATE appointments SET status = 'done', finished_at = COALESCE(finished_at, ?), started_at = COALESCE(started_at, ?) WHERE id = ?`)
        .run(nowLocal(), nowLocal(), v.int(payload.appointment_id, 0));
    }

    if (payload.create_invoice) {
      const settings = require('./settings').all();
      const items = Array.isArray(payload.invoice_items) && payload.invoice_items.length
        ? payload.invoice_items
        : [{ description: payload.invoice_description || 'Consultation', qty: 1, unit_price: v.money(payload.fee) }];
      invoicesRepo.insertInvoice(db, {
        patient_id: patientId,
        doctor_id: doctorId,
        visit_id: visitId,
        issued_at: visitedAt,
        discount: payload.discount || 0,
        tax_rate: payload.tax_rate ?? v.num(settings.tax_rate, 0),
        items,
      });
    }
    return get(visitId);
  });
}

function update(id, payload = {}) {
  return transaction(() => {
    const db = getDb();
    const existing = get(id);
    const vitals = payload.vitals && typeof payload.vitals === 'object' ? payload.vitals : existing.vitals;
    db.prepare(`
      UPDATE visits SET chief_complaint=@chief_complaint, diagnosis=@diagnosis, diagnosis_code=@diagnosis_code,
        notes=@notes, vitals=@vitals, fee=@fee, follow_up_date=@follow_up_date WHERE id=@id
    `).run({
      id: existing.id,
      chief_complaint: v.str(payload.chief_complaint ?? existing.chief_complaint, 1000),
      diagnosis: v.str(payload.diagnosis ?? existing.diagnosis, 300),
      diagnosis_code: v.str(payload.diagnosis_code ?? existing.diagnosis_code, 30),
      notes: v.str(payload.notes ?? existing.notes, 4000),
      vitals: JSON.stringify(vitals).slice(0, 2000),
      fee: v.money(payload.fee ?? existing.fee),
      follow_up_date: v.isoDate(payload.follow_up_date ?? existing.follow_up_date),
    });
    if (Array.isArray(payload.prescription)) {
      db.prepare('DELETE FROM prescription_items WHERE visit_id = ?').run(existing.id);
      const insertRx = db.prepare('INSERT INTO prescription_items (visit_id, drug, dose, frequency, duration_days, instructions, position) VALUES (@visit_id, @drug, @dose, @frequency, @duration_days, @instructions, @position)');
      for (const item of cleanPrescription(payload.prescription)) insertRx.run({ ...item, visit_id: existing.id });
    }
    return get(existing.id);
  });
}

function remove(id) {
  const info = getDb().prepare('DELETE FROM visits WHERE id = ?').run(v.requireId(id, 'visitId'));
  return { deleted: info.changes > 0 };
}

module.exports = { list, get, create, update, remove };
