'use strict';
/*
 * Import from Excel/CSV: read the sheet, map columns to entity fields, validate
 * every row, show a preview, then insert only what the user confirms.
 */
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { getEntity, writableColumns } = require('./entities');
const repo = require('./repo');

const ARABIC_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

function normalizeText(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text).join('');
    if (value.text) return String(value.text);
    if (value.result !== undefined) return normalizeText(value.result);
    return '';
  }
  return String(value)
    .replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d] || d)
    .replace(/\u200f|\u200e/g, '')
    .trim();
}

function excelSerialToDate(serial) {
  const days = Math.floor(Number(serial));
  if (!Number.isFinite(days) || days < 20000 || days > 80000) return null;
  const ms = Math.round((days - 25569) * 86400 * 1000);
  return new Date(ms).toISOString().slice(0, 10);
}

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const delimiter = [';', '\t', ','].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch === '\r') { /* skip */ }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return { delimiter, rows: rows.filter((r) => r.some((c) => String(c).trim() !== '')) };
}

async function readTable(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.csv' || ext === '.txt') {
    const { rows, delimiter } = parseCsv(fs.readFileSync(filePath, 'utf8'));
    if (!rows.length) return { headers: [], rows: [], sheetName: 'CSV', delimiter };
    const headers = rows[0].map(normalizeText);
    return { headers, rows: rows.slice(1).map((r) => r.map(normalizeText)), sheetName: 'CSV', delimiter };
  }
  if (ext === '.xlsx' || ext === '.xlsm') {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new Error('empty_workbook');
    const headers = [];
    const rows = [];
    sheet.eachRow((row, rowNumber) => {
      const values = [];
      for (let c = 1; c <= sheet.columnCount; c += 1) values.push(normalizeText(row.getCell(c).value));
      if (rowNumber === 1) headers.push(...values);
      else rows.push(values);
    });
    return { headers, rows: rows.filter((r) => r.some((c) => c !== '')), sheetName: sheet.name };
  }
  throw new Error('unsupported_file_type');
}

/** Suggest a mapping header -> field by comparing labels, keys and common words. */
function guessMapping(entity, headers, locale = 'ar') {
  const mapping = {};
  const used = new Set();
  const normalize = (value) => String(value || '').toLowerCase().replace(/[\s_\-.:()]/g, '');
  for (const col of writableColumns(entity)) {
    const candidates = [col.key, col.label && col.label.ar, col.label && col.label.en].filter(Boolean).map(normalize);
    const index = headers.findIndex((header, i) => !used.has(i) && candidates.includes(normalize(header)));
    if (index >= 0) { mapping[col.key] = index; used.add(index); }
  }
  return mapping;
}

/**
 * Validate the sheet against the mapping without touching the database.
 * Returns the rows that would be inserted plus per-line errors.
 */
function previewImport({ entityKey, table, mapping, existingValues = [], maxErrors = 200 }) {
  const entity = getEntity(entityKey);
  const fields = Object.keys(mapping).filter((key) => mapping[key] >= 0);
  const seen = new Set(existingValues.map((v) => String(v).trim().toLowerCase()));
  const uniqueField = entity.columns.find((c) => c.unique);
  const rows = [];
  const errors = [];
  let validCount = 0;
  table.rows.forEach((raw, index) => {
    const line = index + 2; // header is line 1
    const input = {};
    for (const key of fields) {
      const col = entity.columns.find((c) => c.key === key);
      let value = raw[mapping[key]];
      if (col && col.type === 'date' && /^\d{5}$/.test(String(value))) {
        value = excelSerialToDate(value) || value;
      }
      input[key] = value;
    }
    const { value, errors: fieldErrors } = repo.coerce(entity, input);
    const rowErrors = Object.entries(fieldErrors).map(([field, code]) => ({ field, code }));
    if (uniqueField && mapping[uniqueField.key] !== undefined) {
      const uniqueValue = String(value[uniqueField.key] || '').trim().toLowerCase();
      if (uniqueValue && seen.has(uniqueValue)) rowErrors.push({ field: uniqueField.key, code: 'duplicate' });
      if (uniqueValue) seen.add(uniqueValue);
    }
    if (rowErrors.length) {
      if (errors.length < maxErrors) errors.push({ line, errors: rowErrors, raw: raw.slice(0, 12) });
    } else {
      validCount += 1;
      rows.push(value);
    }
  });
  return {
    ok: errors.length === 0,
    totalRows: table.rows.length,
    validCount,
    errorCount: errors.length,
    errors,
    rows,
    fields,
  };
}

function commitImport(db, entityKey, rows) {
  return repo.insertMany(db, entityKey, rows);
}

module.exports = { readTable, parseCsv, guessMapping, previewImport, commitImport, normalizeText, excelSerialToDate };
