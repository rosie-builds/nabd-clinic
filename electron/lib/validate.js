'use strict';

class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION';
    this.field = field || null;
  }
}

const str = (value, max = 2000) => (value === null || value === undefined ? '' : String(value)).trim().slice(0, max);
const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const money = (value) => Math.round(num(value) * 100) / 100;
const int = (value, fallback = 0) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};
const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const isoDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : null);
const isoDateTime = (value) => {
  const s = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) return s.slice(0, 16).replace(' ', 'T');
  return null;
};
const requireText = (value, field, max = 200) => {
  const s = str(value, max);
  if (!s) throw new ValidationError(`الحقل مطلوب: ${field}`, field);
  return s;
};
const requireId = (value, field) => {
  const id = int(value, 0);
  if (id <= 0) throw new ValidationError(`معرّف غير صالح: ${field}`, field);
  return id;
};

module.exports = { ValidationError, str, num, money, int, oneOf, isoDate, isoDateTime, requireText, requireId };
