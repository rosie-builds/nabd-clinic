'use strict';
/*
 * Entity descriptors: one place that describes a table's fields.
 * The grid, the forms, the importer and every export read from here, so a new
 * system only adds a descriptor + a migration.
 */
const BUILT_IN = {
  customers: {
    key: 'customers',
    table: 'customers',
    label: { ar: 'العملاء', en: 'Customers' },
    singular: { ar: 'عميل', en: 'Customer' },
    defaultSort: 'created_at',
    defaultDir: 'desc',
    columns: [
      { key: 'id', label: { ar: 'الكود', en: 'ID' }, type: 'text', width: 120, readonly: true, sortable: true },
      { key: 'name', label: { ar: 'الاسم', en: 'Name' }, type: 'text', required: true, width: 220, searchable: true, sortable: true },
      { key: 'phone', label: { ar: 'الموبايل', en: 'Phone' }, type: 'text', width: 150, searchable: true, sortable: true, unique: true },
      { key: 'email', label: { ar: 'الإيميل', en: 'Email' }, type: 'text', width: 200, searchable: true },
      { key: 'address', label: { ar: 'العنوان', en: 'Address' }, type: 'text', width: 220, searchable: true },
      { key: 'tags', label: { ar: 'تصنيفات', en: 'Tags' }, type: 'text', width: 140, searchable: true },
      { key: 'notes', label: { ar: 'ملاحظات', en: 'Notes' }, type: 'text', width: 240, hidden: true },
      { key: 'archived', label: { ar: 'مؤرشف', en: 'Archived' }, type: 'boolean', width: 90 },
      { key: 'created_at', label: { ar: 'تاريخ الإضافة', en: 'Created' }, type: 'date', width: 160, sortable: true, readonly: true },
      { key: 'updated_at', label: { ar: 'آخر تعديل', en: 'Updated' }, type: 'date', width: 160, sortable: true, readonly: true, hidden: true },
      { key: 'rev', label: { ar: 'نسخة', en: 'Rev' }, type: 'number', width: 70, readonly: true, hidden: true },
      { key: 'deleted_at', label: { ar: 'محذوف', en: 'Deleted' }, type: 'date', width: 140, readonly: true, hidden: true },
    ],
  },
  invoices: {
    key: 'invoices',
    table: 'invoices',
    label: { ar: 'الفواتير', en: 'Invoices' },
    singular: { ar: 'فاتورة', en: 'Invoice' },
    defaultSort: 'issue_date',
    defaultDir: 'desc',
    columns: [
      { key: 'id', label: { ar: 'الكود', en: 'ID' }, type: 'text', width: 120, readonly: true, sortable: true },
      { key: 'number', label: { ar: 'رقم الفاتورة', en: 'Invoice no.' }, type: 'text', required: true, width: 150, searchable: true, sortable: true },
      { key: 'customer_id', label: { ar: 'العميل', en: 'Customer' }, type: 'ref', ref: 'customers', width: 200, searchable: true, sortable: true },
      { key: 'issue_date', label: { ar: 'تاريخ الإصدار', en: 'Issued' }, type: 'date', required: true, width: 130, sortable: true },
      { key: 'due_date', label: { ar: 'تاريخ الاستحقاق', en: 'Due' }, type: 'date', width: 130, sortable: true },
      { key: 'total', label: { ar: 'الإجمالي', en: 'Total' }, type: 'money', width: 120, sortable: true },
      { key: 'paid', label: { ar: 'المدفوع', en: 'Paid' }, type: 'money', width: 120 },
      { key: 'status', label: { ar: 'الحالة', en: 'Status' }, type: 'select', width: 120,
        options: [
          { value: 'unpaid', label: { ar: 'غير مدفوعة', en: 'Unpaid' } },
          { value: 'partial', label: { ar: 'مدفوعة جزئيًا', en: 'Partial' } },
          { value: 'paid', label: { ar: 'مدفوعة', en: 'Paid' } },
        ] },
      { key: 'notes', label: { ar: 'ملاحظات', en: 'Notes' }, type: 'text', width: 220, hidden: true },
      { key: 'created_at', label: { ar: 'تاريخ الإضافة', en: 'Created' }, type: 'date', width: 160, sortable: true, readonly: true },
      { key: 'updated_at', label: { ar: 'آخر تعديل', en: 'Updated' }, type: 'date', width: 160, sortable: true, readonly: true, hidden: true },
      { key: 'rev', label: { ar: 'نسخة', en: 'Rev' }, type: 'number', width: 70, readonly: true, hidden: true },
      { key: 'deleted_at', label: { ar: 'محذوف', en: 'Deleted' }, type: 'date', width: 140, readonly: true, hidden: true },
    ],
  },
};

/*
 * The real descriptors come from system.entities.json at the repo root, so a new
 * system is described by data: add a table, describe it in JSON, no template code.
 * The built-in set below is the fallback (and what the demo/tests use).
 */
function loadEntities() {
  try {
    const file = require('path').join(__dirname, '..', '..', 'system.entities.json');
    if (require('fs').existsSync(file)) {
      const parsed = JSON.parse(require('fs').readFileSync(file, 'utf8'));
      if (parsed && Object.keys(parsed).length) return parsed;
    }
  } catch (error) {
    console.warn('system.entities.json unreadable, using built-in descriptors:', error.message);
  }
  return BUILT_IN;
}

const ENTITIES = loadEntities();

function getEntity(key) {
  const entity = ENTITIES[key];
  if (!entity) throw new Error(`unknown entity: ${key}`);
  return entity;
}

function searchableColumns(entity) {
  return entity.columns.filter((c) => c.searchable).map((c) => c.key);
}

function writableColumns(entity) {
  return entity.columns.filter((c) => !c.readonly && c.key !== 'id');
}

module.exports = { ENTITIES, getEntity, searchableColumns, writableColumns };
