'use strict';
const { getDb, nowLocal, transaction } = require('../index');
const v = require('../../lib/validate');

const BASE = `
  SELECT a.*, p.name_ar AS patient_name, p.name_en AS patient_name_en, p.code AS patient_code,
         p.phone AS patient_phone, p.allergies AS patient_allergies, p.birth_date AS patient_birth_date,
         d.name_ar AS doctor_name, d.color AS doctor_color
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  JOIN doctors d ON d.id = a.doctor_id
`;

function range({ from, to, doctorId = null, status = null } = {}) {
  const start = v.isoDate(from);
  const end = v.isoDate(to) || start;
  if (!start || !end) throw new v.ValidationError('نطاق تاريخ غير صالح', 'from');
  const params = { start: `${start}T00:00`, end: `${end}T23:59` };
  const where = ['a.starts_at BETWEEN @start AND @end'];
  if (doctorId) { where.push('a.doctor_id = @doctorId'); params.doctorId = v.int(doctorId, 0); }
  if (status) { where.push('a.status = @status'); params.status = status; }
  return getDb().prepare(`${BASE} WHERE ${where.join(' AND ')} ORDER BY a.starts_at ASC`).all(params);
}

function summary(date) {
  const day = v.isoDate(date);
  return getDb().prepare(`
    SELECT status, COUNT(*) AS n FROM appointments
    WHERE starts_at BETWEEN @start AND @end GROUP BY status
  `).all({ start: `${day}T00:00`, end: `${day}T23:59` });
}

function get(id) {
  const appointment = getDb().prepare(`${BASE} WHERE a.id = ?`).get(v.requireId(id, 'appointmentId'));
  if (!appointment) throw new v.ValidationError('الموعد غير موجود', 'appointmentId');
  return appointment;
}

function create(payload = {}) {
  const db = getDb();
  const patientId = v.requireId(payload.patient_id, 'patient_id');
  const doctorId = v.requireId(payload.doctor_id, 'doctor_id');
  const startsAt = v.isoDateTime(payload.starts_at);
  if (!startsAt) throw new v.ValidationError('وقت الموعد غير صالح', 'starts_at');
  const duration = Math.min(Math.max(v.int(payload.duration_min, 20), 5), 240);
  if (!payload.force) {
    const clash = db.prepare(`
      SELECT a.id, a.starts_at, p.name_ar AS patient_name FROM appointments a JOIN patients p ON p.id = a.patient_id
      WHERE a.doctor_id = @doctorId AND a.status NOT IN ('cancelled','no_show')
        AND datetime(replace(a.starts_at, 'T', ' ')) < datetime(@end)
        AND datetime(replace(a.starts_at, 'T', ' '), '+' || a.duration_min || ' minutes') > datetime(@start)
      LIMIT 1
    `).get({ doctorId, start: startsAt, end: addMinutes(startsAt, duration) });
    if (clash) {
      const err = new v.ValidationError('يوجد موعد متعارض لنفس الطبيب في هذا الوقت', 'starts_at');
      err.code = 'CONFLICT';
      err.detail = clash;
      throw err;
    }
  }
  const info = db.prepare(`
    INSERT INTO appointments (patient_id, doctor_id, starts_at, duration_min, status, reason, notes)
    VALUES (@patient_id, @doctor_id, @starts_at, @duration_min, @status, @reason, @notes)
  `).run({
    patient_id: patientId,
    doctor_id: doctorId,
    starts_at: startsAt,
    duration_min: duration,
    status: v.oneOf(payload.status, ['scheduled', 'waiting'], 'scheduled'),
    reason: v.str(payload.reason, 300),
    notes: v.str(payload.notes, 1000),
  });
  return get(info.lastInsertRowid);
}

function addMinutes(startsAt, minutes) {
  const [date, time] = startsAt.split('T');
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const pad = (n) => String(n).padStart(2, '0');
  const dayShift = Math.floor(total / 1440);
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + dayShift);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(Math.floor((total % 1440) / 60))}:${pad(total % 60)}`;
}

function setStatus(id, status) {
  const allowed = ['scheduled', 'waiting', 'in_room', 'done', 'no_show', 'cancelled'];
  const next = v.oneOf(status, allowed, null);
  if (!next) throw new v.ValidationError('حالة غير صالحة', 'status');
  const appointment = get(id);
  const now = nowLocal();
  const stamp = {
    waiting: { checked_in_at: now },
    in_room: { started_at: now, checked_in_at: appointment.checked_in_at || now },
    done: { finished_at: now, started_at: appointment.started_at || now, checked_in_at: appointment.checked_in_at || now },
    no_show: {},
    cancelled: {},
    scheduled: {},
  }[next];
  const sets = Object.keys(stamp).map((k) => `${k} = @${k}`).join(', ');
  getDb().prepare(`UPDATE appointments SET status = @status${sets ? ', ' + sets : ''} WHERE id = @id`)
    .run({ id: appointment.id, status: next, ...stamp });
  return get(appointment.id);
}

function update(id, payload = {}) {
  const db = getDb();
  const existing = get(id);
  const startsAt = payload.starts_at ? v.isoDateTime(payload.starts_at) : existing.starts_at;
  db.prepare(`
    UPDATE appointments SET starts_at=@starts_at, duration_min=@duration_min, reason=@reason, notes=@notes, doctor_id=@doctor_id
    WHERE id=@id
  `).run({
    id: existing.id,
    starts_at: startsAt,
    duration_min: Math.min(Math.max(v.int(payload.duration_min ?? existing.duration_min, 20), 5), 240),
    reason: v.str(payload.reason ?? existing.reason, 300),
    notes: v.str(payload.notes ?? existing.notes, 1000),
    doctor_id: v.int(payload.doctor_id ?? existing.doctor_id, existing.doctor_id),
  });
  return get(existing.id);
}

function remove(id) {
  const info = getDb().prepare('DELETE FROM appointments WHERE id = ?').run(v.requireId(id, 'appointmentId'));
  return { deleted: info.changes > 0 };
}

/** Creates an appointment at the doctor's next free slot on a day. */
function nextFree(doctorId, date) {
  const db = getDb();
  const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(v.requireId(doctorId, 'doctorId'));
  if (!doctor) throw new v.ValidationError('الطبيب غير موجود', 'doctorId');
  const booked = db.prepare(`
    SELECT starts_at, duration_min FROM appointments
    WHERE doctor_id = ? AND starts_at BETWEEN ? AND ? AND status NOT IN ('cancelled','no_show')
  `).all(doctor.id, `${date}T00:00`, `${date}T23:59`);
  const slot = Math.max(5, doctor.slot_minutes);
  const toMin = (t) => Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16));
  const start = toMin(`${date}T${doctor.work_start}`);
  const end = toMin(`${date}T${doctor.work_end}`);
  const busy = booked.map((b) => [toMin(b.starts_at), toMin(b.starts_at) + b.duration_min]).sort((a, b) => a[0] - b[0]);
  for (let t = start; t + slot <= end; t += slot) {
    if (!busy.some(([s, e]) => t < e && t + slot > s)) {
      return { starts_at: `${date}T${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, duration_min: slot };
    }
  }
  return null;
}

module.exports = { range, summary, get, create, update, setStatus, remove, nextFree };
