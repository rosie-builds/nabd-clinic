'use strict';
const { getDb, nowLocal } = require('../index');
const v = require('../../lib/validate');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function dashboard({ date } = {}) {
  const db = getDb();
  const day = v.isoDate(date) || nowLocal().slice(0, 10);
  const monthStart = `${day.slice(0, 7)}-01`;
  const statusRows = db.prepare(`
    SELECT status, COUNT(*) AS n FROM appointments WHERE starts_at BETWEEN @start AND @end GROUP BY status
  `).all({ start: `${day}T00:00`, end: `${day}T23:59` });
  const appointments = { scheduled: 0, waiting: 0, in_room: 0, done: 0, no_show: 0, cancelled: 0 };
  for (const row of statusRows) appointments[row.status] = row.n;
  const appointmentTotal = Object.values(appointments).reduce((a, b) => a + b, 0);

  const schedule = db.prepare(`
    SELECT a.id, a.starts_at, a.status, a.duration_min, a.reason,
           p.name_ar AS patient_name, p.code AS patient_code, p.allergies AS patient_allergies,
           d.name_ar AS doctor_name, d.color AS doctor_color
    FROM appointments a JOIN patients p ON p.id = a.patient_id JOIN doctors d ON d.id = a.doctor_id
    WHERE a.starts_at BETWEEN @start AND @end AND a.status != 'cancelled'
    ORDER BY a.starts_at ASC
  `).all({ start: `${day}T00:00`, end: `${day}T23:59` });

  const revenue = db.prepare(`SELECT COALESCE(SUM(amount),0) AS s, COUNT(*) AS n FROM payments WHERE paid_at BETWEEN @start AND @end`)
    .get({ start: `${day} 00:00:00`, end: `${day} 23:59:59` });
  const issued = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS total, COALESCE(SUM(paid),0) AS paid FROM invoices WHERE issued_at BETWEEN @start AND @end`)
    .get({ start: `${day} 00:00:00`, end: `${day} 23:59:59` });

  const counts = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM patients) AS patients,
      (SELECT COUNT(*) FROM patients WHERE created_at >= @monthStart) AS new_patients,
      (SELECT COUNT(*) FROM doctors WHERE active = 1) AS doctors,
      (SELECT COUNT(*) FROM visits) AS visits,
      (SELECT COUNT(*) FROM visits WHERE date(visited_at) = @day) AS visits_today,
      (SELECT COUNT(*) FROM invoices WHERE status != 'paid') AS open_invoices,
      (SELECT COALESCE(SUM(total - paid),0) FROM invoices WHERE status != 'paid') AS outstanding
  `).get({ monthStart: `${monthStart} 00:00:00`, day });

  const trend = fillDays(
    db.prepare(`SELECT date(visited_at) AS d, COUNT(*) AS visits FROM visits WHERE date(visited_at) BETWEEN date(@from) AND @day GROUP BY d`).all({ from: shift(day, -13), day }),
    db.prepare(`SELECT date(paid_at) AS d, COALESCE(SUM(amount),0) AS revenue FROM payments WHERE date(paid_at) BETWEEN date(@from) AND @day GROUP BY d`).all({ from: shift(day, -13), day }),
    shift(day, -13),
    day,
  );

  const diagnoses = db.prepare(`
    SELECT diagnosis, COUNT(*) AS n FROM visits
    WHERE diagnosis != '' AND visited_at >= date(@day, '-30 day')
    GROUP BY diagnosis ORDER BY n DESC LIMIT 5
  `).all({ day });

  const unpaid = db.prepare(`
    SELECT i.id, i.number, i.issued_at, i.total, i.paid, i.status, p.name_ar AS patient_name, p.code AS patient_code
    FROM invoices i JOIN patients p ON p.id = i.patient_id
    WHERE i.status != 'paid' ORDER BY i.issued_at ASC LIMIT 5
  `).all();

  return {
    date: day,
    appointments: { ...appointments, total: appointmentTotal },
    schedule,
    revenueToday: round2(revenue.s),
    paymentsToday: revenue.n,
    invoicesToday: { count: issued.n, total: round2(issued.total), paid: round2(issued.paid) },
    counts: { ...counts, outstanding: round2(counts.outstanding) },
    trend,
    topDiagnoses: diagnoses,
    unpaid,
  };
}

function visitsPerDay({ from, to } = {}) {
  const db = getDb();
  const start = v.isoDate(from) || nowLocal().slice(0, 10);
  const end = v.isoDate(to) || start;
  return fillDays(
    db.prepare(`SELECT date(visited_at) AS d, COUNT(*) AS visits FROM visits WHERE date(visited_at) BETWEEN date(@start) AND date(@end) GROUP BY d`).all({ start, end }),
    db.prepare(`SELECT date(paid_at) AS d, COALESCE(SUM(amount),0) AS revenue FROM payments WHERE date(paid_at) BETWEEN date(@start) AND date(@end) GROUP BY d`).all({ start, end }),
    start,
    end,
    db.prepare(`SELECT date(created_at) AS d, COUNT(*) AS n FROM patients WHERE date(created_at) BETWEEN date(@start) AND date(@end) GROUP BY d`).all({ start, end }),
  );
}

function revenueByDoctor({ from, to } = {}) {
  const db = getDb();
  const start = `${v.isoDate(from) || nowLocal().slice(0, 10)} 00:00:00`;
  const end = `${v.isoDate(to) || nowLocal().slice(0, 10)} 23:59:59`;
  return db.prepare(`
    SELECT d.id, d.name_ar AS doctor_name, d.color,
      (SELECT COUNT(*) FROM visits vi WHERE vi.doctor_id = d.id AND vi.visited_at BETWEEN @start AND @end) AS visits,
      (SELECT COALESCE(SUM(pay.amount),0) FROM payments pay JOIN invoices i ON i.id = pay.invoice_id
        WHERE i.doctor_id = d.id AND pay.paid_at BETWEEN @start AND @end) AS revenue,
      (SELECT COALESCE(SUM(i.total - i.paid),0) FROM invoices i WHERE i.doctor_id = d.id AND i.status != 'paid') AS outstanding
    FROM doctors d ORDER BY revenue DESC
  `).all({ start, end }).map((r) => ({ ...r, revenue: round2(r.revenue), outstanding: round2(r.outstanding) }));
}

function topDiagnoses({ from, to, limit = 8 } = {}) {
  const db = getDb();
  const start = `${v.isoDate(from) || nowLocal().slice(0, 10)} 00:00:00`;
  const end = `${v.isoDate(to) || nowLocal().slice(0, 10)} 23:59:59`;
  return db.prepare(`
    SELECT diagnosis, COUNT(*) AS n,
      (SELECT COUNT(*) FROM visits v2 WHERE v2.diagnosis = visits.diagnosis AND v2.visited_at BETWEEN @start AND @end) AS period
    FROM visits WHERE diagnosis != '' AND visited_at BETWEEN @start AND @end
    GROUP BY diagnosis ORDER BY n DESC LIMIT @limit
  `).all({ start, end, limit: Math.min(Math.max(v.int(limit, 8), 1), 50) });
}

function unpaid({ limit = 100 } = {}) {
  const db = getDb();
  return db.prepare(`
    SELECT i.id, i.number, i.issued_at, i.total, i.paid, i.status, i.doctor_id,
           p.name_ar AS patient_name, p.code AS patient_code, p.phone AS patient_phone,
           d.name_ar AS doctor_name,
           CAST(julianday(date('now','localtime')) - julianday(date(i.issued_at)) AS INTEGER) AS age_days
    FROM invoices i JOIN patients p ON p.id = i.patient_id LEFT JOIN doctors d ON d.id = i.doctor_id
    WHERE i.status != 'paid'
    ORDER BY i.issued_at ASC LIMIT @limit
  `).all({ limit: Math.min(Math.max(v.int(limit, 100), 1), 500) });
}

function rangeSummary({ from, to } = {}) {
  const db = getDb();
  const start = `${v.isoDate(from) || nowLocal().slice(0, 10)} 00:00:00`;
  const end = `${v.isoDate(to) || nowLocal().slice(0, 10)} 23:59:59`;
  const row = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM visits WHERE visited_at BETWEEN @start AND @end) AS visits,
      (SELECT COUNT(DISTINCT patient_id) FROM visits WHERE visited_at BETWEEN @start AND @end) AS patients,
      (SELECT COUNT(*) FROM appointments WHERE starts_at BETWEEN @start AND @end) AS appointments,
      (SELECT COUNT(*) FROM appointments WHERE starts_at BETWEEN @start AND @end AND status = 'no_show') AS no_shows,
      (SELECT COALESCE(SUM(total),0) FROM invoices WHERE issued_at BETWEEN @start AND @end) AS invoiced,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE paid_at BETWEEN @start AND @end) AS collected,
      (SELECT COUNT(*) FROM patients WHERE created_at BETWEEN @start AND @end) AS new_patients
  `).get({ start, end });
  return { ...row, invoiced: round2(row.invoiced), collected: round2(row.collected) };
}

function shift(iso, days) {
  const date = new Date(iso + 'T00:00:00');
  date.setDate(date.getDate() + days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Builds a continuous day series from sparse GROUP BY results (fast for long ranges). */
function fillDays(visits, payments, start, end, patients = []) {
  const visitMap = new Map(visits.map((row) => [row.d, row.visits]));
  const revenueMap = new Map(payments.map((row) => [row.d, row.revenue]));
  const patientMap = new Map(patients.map((row) => [row.d, row.n]));
  const rows = [];
  for (let day = start; day <= end; day = shift(day, 1)) {
    rows.push({
      day,
      visits: visitMap.get(day) || 0,
      revenue: round2(revenueMap.get(day) || 0),
      new_patients: patientMap.get(day) || 0,
    });
  }
  return rows;
}

module.exports = { dashboard, visitsPerDay, revenueByDoctor, topDiagnoses, unpaid, rangeSummary };
