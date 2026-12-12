'use strict';
const { getDb } = require('../index');
const v = require('../../lib/validate');

function list({ includeInactive = false } = {}) {
  return getDb().prepare(`
    SELECT d.*,
      (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = d.id AND a.starts_at >= date('now','localtime') AND a.status IN ('scheduled','waiting','in_room')) AS upcoming,
      (SELECT COUNT(*) FROM visits v WHERE v.doctor_id = d.id) AS total_visits,
      (SELECT COUNT(*) FROM visits v WHERE v.doctor_id = d.id AND date(v.visited_at) = date('now','localtime')) AS today_visits
    FROM doctors d
    ${includeInactive ? '' : 'WHERE d.active = 1'}
    ORDER BY d.active DESC, d.name_ar COLLATE NOCASE
  `).all();
}

function get(id) {
  const doctor = getDb().prepare('SELECT * FROM doctors WHERE id = ?').get(v.requireId(id, 'doctorId'));
  if (!doctor) throw new v.ValidationError('الطبيب غير موجود', 'doctorId');
  return doctor;
}

function create(payload = {}) {
  const db = getDb();
  const info = db.prepare(`
    INSERT INTO doctors (name_ar, name_en, specialty_ar, specialty_en, phone, color, work_days, work_start, work_end, slot_minutes, active)
    VALUES (@name_ar, @name_en, @specialty_ar, @specialty_en, @phone, @color, @work_days, @work_start, @work_end, @slot_minutes, @active)
  `).run(normalize(payload));
  return get(info.lastInsertRowid);
}

function update(id, payload = {}) {
  const db = getDb();
  const existing = get(id);
  db.prepare(`
    UPDATE doctors SET name_ar=@name_ar, name_en=@name_en, specialty_ar=@specialty_ar, specialty_en=@specialty_en,
      phone=@phone, color=@color, work_days=@work_days, work_start=@work_start, work_end=@work_end,
      slot_minutes=@slot_minutes, active=@active
    WHERE id=@id
  `).run({ ...normalize({ ...existing, ...payload }), id: existing.id });
  return get(existing.id);
}

function normalize(payload) {
  const days = Array.isArray(payload.work_days)
    ? payload.work_days.map((d) => v.int(d, -1)).filter((d) => d >= 0 && d <= 6)
    : String(payload.work_days || '0,1,2,3,4').split(',').map((d) => v.int(d, -1)).filter((d) => d >= 0 && d <= 6);
  return {
    name_ar: v.requireText(payload.name_ar || payload.name_en, 'name_ar', 120),
    name_en: v.str(payload.name_en, 120),
    specialty_ar: v.str(payload.specialty_ar, 120),
    specialty_en: v.str(payload.specialty_en, 120),
    phone: v.str(payload.phone, 30),
    color: /^#[0-9a-fA-F]{6}$/.test(String(payload.color)) ? String(payload.color) : '#2456A6',
    work_days: [...new Set(days)].sort().join(','),
    work_start: /^\d{2}:\d{2}$/.test(String(payload.work_start)) ? String(payload.work_start) : '09:00',
    work_end: /^\d{2}:\d{2}$/.test(String(payload.work_end)) ? String(payload.work_end) : '17:00',
    slot_minutes: Math.min(Math.max(v.int(payload.slot_minutes, 20), 5), 120),
    active: payload.active === 0 || payload.active === false ? 0 : 1,
  };
}

function remove(id) {
  const doctorId = v.requireId(id, 'doctorId');
  const db = getDb();
  const used = db.prepare('SELECT COUNT(*) AS n FROM appointments WHERE doctor_id = ?').get(doctorId).n;
  if (used > 0) {
    // Keep history intact: deactivate instead of deleting a doctor with appointments.
    db.prepare('UPDATE doctors SET active = 0 WHERE id = ?').run(doctorId);
    return { deleted: false, deactivated: true };
  }
  const info = db.prepare('DELETE FROM doctors WHERE id = ?').run(doctorId);
  return { deleted: info.changes > 0, deactivated: false };
}

module.exports = { list, get, create, update, remove };
