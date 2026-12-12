'use strict';
const { getDb, nowLocal, transaction } = require('../index');
const v = require('../../lib/validate');

const BASE = `
  SELECT i.*, p.name_ar AS patient_name, p.name_en AS patient_name_en, p.code AS patient_code, p.phone AS patient_phone,
         d.name_ar AS doctor_name, d.color AS doctor_color,
         (SELECT COUNT(*) FROM invoice_items it WHERE it.invoice_id = i.id) AS item_count,
         (SELECT COUNT(*) FROM payments pay WHERE pay.invoice_id = i.id) AS payment_count
  FROM invoices i
  JOIN patients p ON p.id = i.patient_id
  LEFT JOIN doctors d ON d.id = i.doctor_id
`;

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

/** Recomputes stored totals and status from items + payments. Call inside a transaction. */
function recalcInvoice(db, invoiceId) {
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  if (!invoice) return;
  const subtotal = round2(db.prepare('SELECT COALESCE(SUM(qty * unit_price), 0) AS s FROM invoice_items WHERE invoice_id = ?').get(invoiceId).s);
  const paid = round2(db.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE invoice_id = ?').get(invoiceId).s);
  const discount = round2(Math.min(Math.max(invoice.discount, 0), subtotal));
  const taxable = round2(subtotal - discount);
  const taxAmount = round2((taxable * (invoice.tax_rate || 0)) / 100);
  const total = round2(taxable + taxAmount);
  const status = paid <= 0.004 ? 'unpaid' : paid >= total - 0.01 ? 'paid' : 'partial';
  db.prepare(`
    UPDATE invoices SET subtotal = ?, discount = ?, tax_amount = ?, total = ?, paid = ?, status = ? WHERE id = ?
  `).run(subtotal, discount, taxAmount, total, paid, status, invoiceId);
}

function nextNumber(db, issuedAt) {
  const year = String(issuedAt || nowLocal()).slice(0, 4);
  const row = db.prepare(`SELECT number FROM invoices WHERE number LIKE ? ORDER BY id DESC LIMIT 1`).get(`INV-${year}-%`);
  const last = row ? Number(String(row.number).split('-').pop()) || 0 : 0;
  return `INV-${year}-${String(last + 1).padStart(4, '0')}`;
}

/** Inserts an invoice with its line items. Must run inside a transaction. */
function insertInvoice(db, payload = {}) {
  const patientId = v.requireId(payload.patient_id, 'patient_id');
  const issuedAt = v.isoDateTime(payload.issued_at)?.replace('T', ' ') || nowLocal();
  const items = Array.isArray(payload.items) ? payload.items.filter((it) => v.str(it.description, 200)) : [];
  const info = db.prepare(`
    INSERT INTO invoices (number, patient_id, doctor_id, visit_id, issued_at, discount, tax_rate, notes)
    VALUES (@number, @patient_id, @doctor_id, @visit_id, @issued_at, @discount, @tax_rate, @notes)
  `).run({
    number: nextNumber(db, issuedAt),
    patient_id: patientId,
    doctor_id: payload.doctor_id ? v.int(payload.doctor_id, 0) || null : null,
    visit_id: payload.visit_id ? v.int(payload.visit_id, 0) || null : null,
    issued_at: issuedAt,
    discount: v.money(payload.discount),
    tax_rate: Math.max(v.num(payload.tax_rate, 0), 0),
    notes: v.str(payload.notes, 500),
  });
  const invoiceId = info.lastInsertRowid;
  const insertItem = db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, unit_price, position) VALUES (?, ?, ?, ?, ?)');
  items.forEach((it, index) => insertItem.run(invoiceId, v.str(it.description, 200), Math.max(v.num(it.qty, 1), 0.01), v.money(it.unit_price), index));
  recalcInvoice(db, invoiceId);
  if (payload.payment && v.money(payload.payment.amount) > 0) {
    db.prepare('INSERT INTO payments (invoice_id, amount, method, paid_at, note) VALUES (?, ?, ?, ?, ?)')
      .run(invoiceId, v.money(payload.payment.amount), v.oneOf(payload.payment.method, ['cash', 'card', 'transfer', 'other'], 'cash'), issuedAt, v.str(payload.payment.note, 200));
    recalcInvoice(db, invoiceId);
  }
  return invoiceId;
}

function list({ q = '', status = '', from = null, to = null, doctorId = null, page = 1, pageSize = 50 } = {}) {
  const db = getDb();
  const size = Math.min(Math.max(v.int(pageSize, 50), 1), 500);
  const current = Math.max(v.int(page, 1), 1);
  const params = {};
  const where = ['1=1'];
  const term = v.str(q, 120);
  if (term) {
    where.push(`(i.number LIKE @q OR p.name_ar LIKE @q OR p.name_en LIKE @q OR p.phone LIKE @q OR p.code LIKE @q)`);
    params.q = `%${term}%`;
  }
  if (status && ['unpaid', 'partial', 'paid'].includes(status)) { where.push('i.status = @status'); params.status = status; }
  if (from) { where.push('i.issued_at >= @from'); params.from = `${v.isoDate(from)} 00:00:00`; }
  if (to) { where.push('i.issued_at <= @to'); params.to = `${v.isoDate(to)} 23:59:59`; }
  if (doctorId) { where.push('i.doctor_id = @doctorId'); params.doctorId = v.int(doctorId, 0); }
  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM invoices i JOIN patients p ON p.id = i.patient_id WHERE ${whereSql}`).get(params).n;
  const totals = db.prepare(`
    SELECT COALESCE(SUM(i.total),0) AS total, COALESCE(SUM(i.paid),0) AS paid
    FROM invoices i JOIN patients p ON p.id = i.patient_id WHERE ${whereSql}
  `).get(params);
  const rows = db.prepare(`${BASE} WHERE ${whereSql} ORDER BY i.issued_at DESC, i.id DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: size, offset: (current - 1) * size });
  return { rows, total, totals, page: current, pageSize: size, pages: Math.max(1, Math.ceil(total / size)) };
}

function get(id) {
  const db = getDb();
  const invoiceId = v.requireId(id, 'invoiceId');
  const invoice = db.prepare(`${BASE} WHERE i.id = ?`).get(invoiceId);
  if (!invoice) throw new v.ValidationError('الفاتورة غير موجودة', 'invoiceId');
  invoice.items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY position, id').all(invoiceId);
  invoice.payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at, id').all(invoiceId);
  invoice.visit = invoice.visit_id
    ? db.prepare('SELECT id, visited_at, diagnosis, chief_complaint FROM visits WHERE id = ?').get(invoice.visit_id)
    : null;
  return invoice;
}

function create(payload = {}) {
  return transaction(() => {
    const db = getDb();
    const id = insertInvoice(db, payload);
    return get(id);
  });
}

function addPayment(id, payload = {}) {
  return transaction(() => {
    const db = getDb();
    const invoice = get(id);
    const amount = v.money(payload.amount);
    if (amount <= 0) throw new v.ValidationError('قيمة الدفعة يجب أن تكون أكبر من صفر', 'amount');
    const remaining = round2(invoice.total - invoice.paid);
    if (amount > remaining + 0.01) throw new v.ValidationError('الدفعة أكبر من المبلغ المتبقي', 'amount');
    db.prepare('INSERT INTO payments (invoice_id, amount, method, paid_at, note) VALUES (?, ?, ?, ?, ?)')
      .run(invoice.id, amount, v.oneOf(payload.method, ['cash', 'card', 'transfer', 'other'], 'cash'),
        v.isoDateTime(payload.paid_at)?.replace('T', ' ') || nowLocal(), v.str(payload.note, 200));
    recalcInvoice(db, invoice.id);
    return get(invoice.id);
  });
}

function removePayment(paymentId) {
  return transaction(() => {
    const db = getDb();
    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(v.requireId(paymentId, 'paymentId'));
    if (!payment) throw new v.ValidationError('الدفعة غير موجودة', 'paymentId');
    db.prepare('DELETE FROM payments WHERE id = ?').run(payment.id);
    recalcInvoice(db, payment.invoice_id);
    return get(payment.invoice_id);
  });
}

function update(id, payload = {}) {
  return transaction(() => {
    const db = getDb();
    const invoice = get(id);
    db.prepare('UPDATE invoices SET discount = ?, tax_rate = ?, notes = ? WHERE id = ?')
      .run(v.money(payload.discount ?? invoice.discount), Math.max(v.num(payload.tax_rate ?? invoice.tax_rate, 0), 0), v.str(payload.notes ?? invoice.notes, 500), invoice.id);
    recalcInvoice(db, invoice.id);
    return get(invoice.id);
  });
}

function remove(id) {
  const info = getDb().prepare('DELETE FROM invoices WHERE id = ?').run(v.requireId(id, 'invoiceId'));
  return { deleted: info.changes > 0 };
}

function dailyCash(date) {
  const db = getDb();
  const day = v.isoDate(date) || nowLocal().slice(0, 10);
  const byMethod = db.prepare(`
    SELECT method, COUNT(*) AS count, COALESCE(SUM(amount),0) AS total
    FROM payments WHERE paid_at BETWEEN @start AND @end GROUP BY method ORDER BY total DESC
  `).all({ start: `${day} 00:00:00`, end: `${day} 23:59:59` });
  const payments = db.prepare(`
    SELECT pay.id, pay.amount, pay.method, pay.paid_at, pay.note, i.number, i.id AS invoice_id, p.name_ar AS patient_name
    FROM payments pay JOIN invoices i ON i.id = pay.invoice_id JOIN patients p ON p.id = i.patient_id
    WHERE pay.paid_at BETWEEN @start AND @end ORDER BY pay.paid_at DESC
  `).all({ start: `${day} 00:00:00`, end: `${day} 23:59:59` });
  const issued = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total, COALESCE(SUM(paid),0) AS paid
    FROM invoices WHERE issued_at BETWEEN @start AND @end
  `).get({ start: `${day} 00:00:00`, end: `${day} 23:59:59` });
  return { date: day, byMethod, payments, issued, total: round2(payments.reduce((s, p) => s + p.amount, 0)) };
}

module.exports = { list, get, create, update, remove, addPayment, removePayment, dailyCash, recalcInvoice, insertInvoice, nextNumber };
