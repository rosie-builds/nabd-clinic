'use strict';
/*
 * Export: JSON, CSV (Excel-friendly with BOM), XLSX (RTL sheet), and the HTML
 * that the app prints to PDF with Chromium (real Arabic shaping + RTL).
 */
const ExcelJS = require('exceljs');
const { getEntity } = require('./entities');
const repo = require('./repo');

function label(col, locale) {
  return (col.label && (col.label[locale] || col.label.en)) || col.key;
}

function displayValue(col, row, locale) {
  const raw = row[col.key];
  if (col.type === 'ref') return row[`${col.key}__label`] || raw || '';
  if (col.type === 'boolean') return raw ? (locale === 'ar' ? 'نعم' : 'Yes') : (locale === 'ar' ? 'لا' : 'No');
  if (col.type === 'select') {
    const option = (col.options || []).find((o) => o.value === raw);
    return option ? (option.label[locale] || option.label.en) : raw || '';
  }
  return raw === null || raw === undefined ? '' : raw;
}

function columnsFor(entity, { includeHidden = false } = {}) {
  // The row id is an internal key; it only appears in a full backup export.
  return entity.columns.filter((c) => (includeHidden || !c.hidden) && (includeHidden || c.key !== 'id'));
}

function toJson(db, entityKey, { locale = 'ar', search = '', filters = {}, includeHidden = true, sort, dir } = {}) {
  const entity = getEntity(entityKey);
  const cols = columnsFor(entity, { includeHidden });
  const rows = repo.allRows(db, entityKey, { search, filters, sort, dir }).map((row) => {
    const out = {};
    for (const col of cols) out[col.key] = displayValue(col, row, locale);
    return out;
  });
  return { rows, json: JSON.stringify({ entity: entityKey, exportedAt: new Date().toISOString(), count: rows.length, rows }, null, 2) };
}

function csvCell(value) {
  const text = String(value === null || value === undefined ? '' : value);
  return /[",\n\r;]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function toCsv(db, entityKey, { locale = 'ar', search = '', filters = {}, includeHidden = false, sort, dir } = {}) {
  const entity = getEntity(entityKey);
  const cols = columnsFor(entity, { includeHidden });
  const rows = repo.allRows(db, entityKey, { search, filters, sort, dir });
  const lines = [cols.map((c) => csvCell(label(c, locale))).join(',')];
  for (const row of rows) lines.push(cols.map((c) => csvCell(displayValue(c, row, locale))).join(','));
  // BOM so Excel opens Arabic correctly; CRLF for Windows Excel.
  return { csv: '\uFEFF' + lines.join('\r\n') + '\r\n', count: rows.length };
}

async function toXlsxBuffer(db, entityKey, { locale = 'ar', search = '', filters = {}, includeHidden = false, title, sort, dir } = {}) {
  const entity = getEntity(entityKey);
  const cols = columnsFor(entity, { includeHidden });
  const rows = repo.allRows(db, entityKey, { search, filters, sort, dir });
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'system-electron';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(String(title || entity.key).slice(0, 28), {
    views: [{ rightToLeft: locale === 'ar', state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = cols.map((col) => ({
    header: label(col, locale),
    key: col.key,
    width: Math.max(10, Math.round((col.width || 120) / 8)),
    style: { numFmt: col.type === 'money' ? '#,##0.00' : undefined },
  }));
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  sheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
  for (const row of rows) {
    const record = {};
    for (const col of cols) {
      const value = displayValue(col, row, locale);
      record[col.key] = col.type === 'money' || col.type === 'number' ? Number(value) || 0 : value;
    }
    sheet.addRow(record);
  }
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  const buffer = await workbook.xlsx.writeBuffer();
  return { buffer: Buffer.from(buffer), count: rows.length };
}

function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The print document for PDF. Chromium does the Arabic shaping, so RTL text is
 * correct without any extra library.
 */
function buildPdfHtml({ title, subtitle = '', entity, rows, locale = 'ar', fontPath, meta = [], includeHidden = false, logoText = '' }) {
  const cols = columnsFor(entity, { includeHidden });
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const fontFace = fontPath
    ? `@font-face { font-family: 'ElMessiri'; src: url('file://${fontPath}') format('truetype'); font-weight: 400 700; }`
    : '';
  const head = cols.map((c) => `<th>${escapeHtml(label(c, locale))}</th>`).join('');
  const body = rows.map((row) => '<tr>' + cols.map((c) => `<td>${escapeHtml(displayValue(c, row, locale))}</td>`).join('') + '</tr>').join('');
  const metaLine = meta.map((m) => `<span>${escapeHtml(m)}</span>`).join('');
  return `<!doctype html>
<html dir="${dir}" lang="${locale}"><head><meta charset="utf-8">
<style>
  ${fontFace}
  @page { size: A4 landscape; margin: 14mm 10mm 16mm 10mm; }
  * { box-sizing: border-box; }
  body { font-family: 'ElMessiri', 'Noto Sans Arabic', sans-serif; color: #0f172a; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 12px; }
  h1 { font-size: 20px; margin: 0; }
  .sub { font-size: 12px; color: #475569; margin-top: 4px; }
  .meta { font-size: 11px; color: #475569; display: flex; gap: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  thead th { background: #0f766e; color: #fff; padding: 6px 8px; text-align: start; font-weight: 600; }
  tbody td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  footer { position: fixed; bottom: 0; left: 0; right: 0; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  .count { font-size: 11px; color: #475569; margin-top: 10px; }
</style></head>
<body>
  <header>
    <div><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(subtitle)}</div></div>
    <div class="meta">${metaLine}</div>
  </header>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
  <div class="count">${locale === 'ar' ? 'عدد السجلات' : 'Rows'}: ${rows.length}</div>
  <footer><span>${escapeHtml(logoText)}</span><span class="page"></span></footer>
</body></html>`;
}

module.exports = { toJson, toCsv, toXlsxBuffer, buildPdfHtml, columnsFor, displayValue, label };
