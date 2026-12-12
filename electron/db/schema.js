'use strict';

/**
 * Versioned schema. Each entry is applied once, in order, inside a transaction.
 * Add new entries at the end; never edit an entry that has shipped.
 */
const migrations = [
  {
    version: 1,
    name: 'core',
    sql: `
      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE doctors (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        name_ar      TEXT NOT NULL,
        name_en      TEXT NOT NULL DEFAULT '',
        specialty_ar TEXT NOT NULL DEFAULT '',
        specialty_en TEXT NOT NULL DEFAULT '',
        phone        TEXT NOT NULL DEFAULT '',
        color        TEXT NOT NULL DEFAULT '#2456A6',
        work_days    TEXT NOT NULL DEFAULT '0,1,2,3,4',
        work_start   TEXT NOT NULL DEFAULT '09:00',
        work_end     TEXT NOT NULL DEFAULT '17:00',
        slot_minutes INTEGER NOT NULL DEFAULT 20 CHECK (slot_minutes BETWEEN 5 AND 120),
        active       INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
        created_at   TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE patients (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        code        TEXT NOT NULL UNIQUE,
        name_ar     TEXT NOT NULL,
        name_en     TEXT NOT NULL DEFAULT '',
        phone       TEXT NOT NULL DEFAULT '',
        phone_alt   TEXT NOT NULL DEFAULT '',
        gender      TEXT NOT NULL DEFAULT 'female' CHECK (gender IN ('female','male')),
        birth_date  TEXT,
        national_id TEXT NOT NULL DEFAULT '',
        address     TEXT NOT NULL DEFAULT '',
        allergies   TEXT NOT NULL DEFAULT '',
        chronic     TEXT NOT NULL DEFAULT '',
        notes       TEXT NOT NULL DEFAULT '',
        created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        updated_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_patients_name    ON patients(name_ar);
      CREATE INDEX idx_patients_name_en ON patients(name_en);
      CREATE INDEX idx_patients_phone   ON patients(phone);
      CREATE INDEX idx_patients_created ON patients(created_at DESC);

      CREATE TABLE appointments (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id     INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
        starts_at     TEXT NOT NULL,
        duration_min  INTEGER NOT NULL DEFAULT 20 CHECK (duration_min BETWEEN 5 AND 240),
        status        TEXT NOT NULL DEFAULT 'scheduled'
                      CHECK (status IN ('scheduled','waiting','in_room','done','no_show','cancelled')),
        reason        TEXT NOT NULL DEFAULT '',
        notes         TEXT NOT NULL DEFAULT '',
        checked_in_at TEXT,
        started_at    TEXT,
        finished_at   TEXT,
        created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_appt_doctor_start ON appointments(doctor_id, starts_at);
      CREATE INDEX idx_appt_start        ON appointments(starts_at);
      CREATE INDEX idx_appt_patient      ON appointments(patient_id, starts_at DESC);
      CREATE INDEX idx_appt_status       ON appointments(status, starts_at);

      CREATE TABLE visits (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id      INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id       INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
        appointment_id  INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
        visited_at      TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        chief_complaint TEXT NOT NULL DEFAULT '',
        diagnosis       TEXT NOT NULL DEFAULT '',
        diagnosis_code  TEXT NOT NULL DEFAULT '',
        notes           TEXT NOT NULL DEFAULT '',
        vitals          TEXT NOT NULL DEFAULT '{}',
        fee             REAL NOT NULL DEFAULT 0 CHECK (fee >= 0),
        follow_up_date  TEXT,
        created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_visits_patient ON visits(patient_id, visited_at DESC);
      CREATE INDEX idx_visits_date    ON visits(visited_at);
      CREATE INDEX idx_visits_doctor  ON visits(doctor_id, visited_at);
      CREATE INDEX idx_visits_diag    ON visits(diagnosis);

      CREATE TABLE prescription_items (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        visit_id      INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
        drug          TEXT NOT NULL,
        dose          TEXT NOT NULL DEFAULT '',
        frequency     TEXT NOT NULL DEFAULT '',
        duration_days INTEGER NOT NULL DEFAULT 0,
        instructions  TEXT NOT NULL DEFAULT '',
        position      INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX idx_rx_visit ON prescription_items(visit_id, position);

      CREATE TABLE invoices (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        number     TEXT NOT NULL UNIQUE,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        doctor_id  INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
        visit_id   INTEGER REFERENCES visits(id) ON DELETE SET NULL,
        issued_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        subtotal   REAL NOT NULL DEFAULT 0,
        discount   REAL NOT NULL DEFAULT 0 CHECK (discount >= 0),
        tax_rate   REAL NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
        tax_amount REAL NOT NULL DEFAULT 0,
        total      REAL NOT NULL DEFAULT 0,
        paid       REAL NOT NULL DEFAULT 0,
        status     TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid')),
        notes      TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX idx_inv_patient ON invoices(patient_id, issued_at DESC);
      CREATE INDEX idx_inv_issued  ON invoices(issued_at);
      CREATE INDEX idx_inv_status  ON invoices(status, issued_at);
      CREATE INDEX idx_inv_doctor  ON invoices(doctor_id, issued_at);

      CREATE TABLE invoice_items (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id  INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        qty         REAL NOT NULL DEFAULT 1 CHECK (qty > 0),
        unit_price  REAL NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
        position    INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX idx_item_invoice ON invoice_items(invoice_id, position);

      CREATE TABLE payments (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
        amount     REAL NOT NULL CHECK (amount > 0),
        method     TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','card','transfer','other')),
        paid_at    TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        note       TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX idx_pay_invoice ON payments(invoice_id, paid_at);
      CREATE INDEX idx_pay_date    ON payments(paid_at);
    `,
  },
  {
    version: 2,
    name: 'appointment-waitlist-index',
    sql: `
      CREATE INDEX idx_appt_patient_status ON appointments(patient_id, status);
      CREATE INDEX idx_visits_created      ON visits(created_at);
    `,
  },
];

module.exports = { migrations };
