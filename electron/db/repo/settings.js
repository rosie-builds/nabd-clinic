'use strict';
const { getDb, transaction } = require('../index');
const v = require('../../lib/validate');

const DEFAULTS = {
  clinic_name_ar: 'عيادة نبض',
  clinic_name_en: 'Nabd Clinic',
  clinic_phone: '+20 100 000 0000',
  clinic_address_ar: '١٢ شارع التحرير، الدقهلية',
  clinic_address_en: '12 El Tahrir St, Dakahlia',
  currency: 'EGP',
  tax_rate: 0,
  work_start: '09:00',
  work_end: '21:00',
  slot_minutes: 20,
  language: 'ar',
  invoice_footer_ar: 'شكرًا لثقتكم. يُرجى الحضور قبل الموعد بعشر دقائق.',
  invoice_footer_en: 'Thank you. Please arrive ten minutes before your appointment.',
};

const ALLOWED_KEYS = Object.keys(DEFAULTS);

function all() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all();
  const stored = {};
  for (const row of rows) stored[row.key] = row.value;
  const result = { ...DEFAULTS };
  for (const key of ALLOWED_KEYS) {
    if (stored[key] === undefined) continue;
    const value = stored[key];
    result[key] = key === 'tax_rate' || key === 'slot_minutes' ? v.num(value, DEFAULTS[key]) : value;
  }
  return result;
}

function save(payload = {}) {
  return transaction(() => {
    const db = getDb();
    const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    for (const key of ALLOWED_KEYS) {
      if (payload[key] === undefined || payload[key] === null) continue;
      let value = payload[key];
      if (key === 'tax_rate') value = Math.min(Math.max(v.num(value, 0), 0), 100);
      else if (key === 'slot_minutes') value = Math.min(Math.max(v.int(value, 20), 5), 120);
      else if (key === 'language') value = v.oneOf(value, ['ar', 'en'], 'ar');
      else if (key === 'work_start' || key === 'work_end') value = /^\d{2}:\d{2}$/.test(String(value)) ? String(value) : DEFAULTS[key];
      else value = v.str(value, 500);
      upsert.run(key, String(value));
    }
    return all();
  });
}

module.exports = { all, save, DEFAULTS, ALLOWED_KEYS };
