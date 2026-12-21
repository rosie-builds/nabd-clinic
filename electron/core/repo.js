'use strict';
/*
 * Generic repository for any entity descriptor. One code path for list, search,
 * sort, paging, create, update, delete, validation and export.
 */
const { getEntity, writableColumns, ENTITIES } = require('./entities');
const { transaction } = require('./db');
const { ulid } = require('./ids');

/** A ref column points at another entity; the label shown is that entity's name column. */
function refTables() {
  const out = {};
  for (const [key, entity] of Object.entries(ENTITIES)) {
    const labelColumn = entity.columns.find((c) => c.key === 'name') || entity.columns.find((c) => c.key === 'number') || entity.columns.find((c) => c.type === 'text');
    out[key] = { table: entity.table, label: labelColumn ? labelColumn.key : 'id' };
  }
  return out;
}
const REF_TABLES = refTables();

function likeEscape(value) {
  return String(value).replace(/[\\%_]/g, (m) => '\\' + m);
}

function buildSelect(entity) {
  const parts = [`t.*`];
  const joins = [];
  for (const col of entity.columns) {
    if (col.type !== 'ref') continue;
    const ref = REF_TABLES[col.ref];
    if (!ref) continue;
    const alias = `r_${col.key}`;
    joins.push(`LEFT JOIN ${ref.table} ${alias} ON ${alias}.id = t.${col.key}`);
    parts.push(`${alias}.${ref.label} AS ${col.key}__label`);
  }
  return { select: parts.join(', '), joins: joins.join(' ') };
}

function buildWhere(entity, { search = '', filters = {}, includeDeleted = false } = {}) {
  const clauses = [];
  const hasDeleted = entity.columns.some((c) => c.key === 'deleted_at');
  if (hasDeleted && !includeDeleted) clauses.push('t.deleted_at IS NULL');
  const params = [];
  const term = String(search || '').trim();
  if (term) {
    const ors = [];
    for (const col of entity.columns) {
      if (!col.searchable) continue;
      if (col.type === 'ref') {
        const ref = REF_TABLES[col.ref];
        ors.push(`r_${col.key}.${ref.label} LIKE ? ESCAPE '\\'`);
      } else {
        ors.push(`t.${col.key} LIKE ? ESCAPE '\\'`);
      }
      params.push(`%${likeEscape(term)}%`);
    }
    if (ors.length) clauses.push('(' + ors.join(' OR ') + ')');
  }
  for (const [key, value] of Object.entries(filters || {})) {
    if (value === undefined || value === null || value === '') continue;
    const col = entity.columns.find((c) => c.key === key);
    if (!col) continue;
    clauses.push(`t.${key} = ?`);
    params.push(value);
  }
  return { where: clauses.length ? 'WHERE ' + clauses.join(' AND ') : '', params };
}

function orderClause(entity, sort, dir) {
  const col = entity.columns.find((c) => c.key === sort && c.sortable);
  const safeSort = col ? col.key : entity.defaultSort;
  const safeDir = String(dir).toLowerCase() === 'asc' ? 'ASC' : String(dir).toLowerCase() === 'desc' ? 'DESC' : (entity.defaultDir || 'ASC').toUpperCase();
  return `ORDER BY t.${safeSort} ${safeDir}`;
}

function list(db, entityKey, options = {}) {
  const entity = getEntity(entityKey);
  const page = Math.max(1, Number(options.page) || 1);
  const pageSize = Math.min(500, Math.max(1, Number(options.pageSize) || 25));
  const { select, joins } = buildSelect(entity);
  const { where, params } = buildWhere(entity, options);
  const sql = `SELECT ${select} FROM ${entity.table} t ${joins} ${where} ${orderClause(entity, options.sort, options.dir)} LIMIT ? OFFSET ?`;
  const started = process.hrtime.bigint();
  const rows = db.prepare(sql).all(...params, pageSize, (page - 1) * pageSize);
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
  const total = Number(db.prepare(`SELECT COUNT(*) AS c FROM ${entity.table} t ${joins} ${where}`).get(...params).c);
  return { rows, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)), elapsedMs };
}

function allRows(db, entityKey, options = {}) {
  const entity = getEntity(entityKey);
  const { select, joins } = buildSelect(entity);
  const { where, params } = buildWhere(entity, options);
  const sql = `SELECT ${select} FROM ${entity.table} t ${joins} ${where} ${orderClause(entity, options.sort, options.dir)}`;
  return db.prepare(sql).all(...params);
}

function iterateRows(db, entityKey, options = {}) {
  const entity = getEntity(entityKey);
  const { select, joins } = buildSelect(entity);
  const { where, params } = buildWhere(entity, options);
  const sql = `SELECT ${select} FROM ${entity.table} t ${joins} ${where} ${orderClause(entity, options.sort, options.dir)}`;
  return db.prepare(sql).iterate(...params);
}

function getById(db, entityKey, id) {
  const entity = getEntity(entityKey);
  const { select, joins } = buildSelect(entity);
  return db.prepare(`SELECT ${select} FROM ${entity.table} t ${joins} WHERE t.id = ?`).get(String(id)) || null;
}

function coerce(entity, input, { partial = false } = {}) {
  const value = {};
  const errors = {};
  for (const col of writableColumns(entity)) {
    let raw = input[col.key];
    if (typeof raw === 'string') raw = raw.trim();
    const absent = raw === undefined;
    if (col.required && !(partial && absent) && (raw === '' || raw === null || raw === undefined)) {
      errors[col.key] = 'required';
      continue;
    }
    if (raw === undefined) continue;
    if (raw === '' || raw === null) { value[col.key] = col.type === 'number' || col.type === 'money' ? 0 : ''; continue; }
    if (col.type === 'number' || col.type === 'money') {
      const num = Number(String(raw).replace(/,/g, ''));
      if (!Number.isFinite(num)) { errors[col.key] = 'not_a_number'; continue; }
      value[col.key] = num;
    } else if (col.type === 'boolean') {
      value[col.key] = (raw === true || raw === 1 || raw === '1' || raw === 'true') ? 1 : 0;
    } else if (col.type === 'date') {
      const text = String(raw).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) { errors[col.key] = 'not_a_date'; continue; }
      value[col.key] = text;
    } else if (col.type === 'select') {
      const allowed = (col.options || []).map((o) => o.value);
      if (allowed.length && !allowed.includes(String(raw))) { errors[col.key] = 'not_allowed'; continue; }
      value[col.key] = String(raw);
    } else if (col.type === 'ref') {
      const text = String(raw).trim();
      if (!text) { errors[col.key] = 'not_a_reference'; continue; }
      value[col.key] = text;
    } else {
      value[col.key] = String(raw);
    }
  }
  return { value, errors };
}

/** Every local write leaves a row in the outbox: a future server replays it. */
function logOutbox(db, entityKey, rowId, op, payload) {
  try {
    db.prepare('INSERT INTO sync_outbox (entity, row_id, op, payload) VALUES (?, ?, ?, ?)')
      .run(entityKey, rowId, op, JSON.stringify(payload || {}));
  } catch (error) {
    if (!/no such table/.test(error.message)) throw error;
  }
}

function create(db, entityKey, input) {
  const entity = getEntity(entityKey);
  const { value, errors } = coerce(entity, input);
  if (Object.keys(errors).length) return { ok: false, errors };
  const id = input.id ? String(input.id) : ulid();
  const keys = ['id', ...Object.keys(value)];
  const row = { id, ...value };
  const sql = `INSERT INTO ${entity.table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`;
  db.prepare(sql).run(...keys.map((k) => row[k]));
  logOutbox(db, entityKey, id, 'insert', row);
  return { ok: true, id, row: getById(db, entityKey, id) };
}

function update(db, entityKey, id, input) {
  const entity = getEntity(entityKey);
  const { value, errors } = coerce(entity, input, { partial: true });
  if (Object.keys(errors).length) return { ok: false, errors };
  const keys = Object.keys(value);
  if (!keys.length) return { ok: false, errors: { _: 'nothing_to_update' } };
  const hasUpdatedAt = entity.columns.some((c) => c.key === 'updated_at');
  const hasRev = entity.columns.some((c) => c.key === 'rev');
  const setSql = keys.map((k) => `${k} = ?`).join(', ')
    + (hasUpdatedAt ? ", updated_at = datetime('now')" : '')
    + (hasRev ? ', rev = rev + 1' : '');
  db.prepare(`UPDATE ${entity.table} SET ${setSql} WHERE id = ?`).run(...keys.map((k) => value[k]), String(id));
  logOutbox(db, entityKey, String(id), 'update', value);
  return { ok: true, row: getById(db, entityKey, id) };
}

/**
 * Soft delete by default: the row stays with deleted_at set, so a delete can be
 * synced later and a wrong delete can be undone. hard=true really removes it.
 */
function remove(db, entityKey, id, { hard = false } = {}) {
  const entity = getEntity(entityKey);
  const hasDeleted = entity.columns.some((c) => c.key === 'deleted_at');
  if (hard || !hasDeleted) {
    const info = db.prepare(`DELETE FROM ${entity.table} WHERE id = ?`).run(String(id));
    logOutbox(db, entityKey, String(id), 'delete', { id });
    return { ok: info.changes > 0, deleted: Number(info.changes), hard: true };
  }
  const info = db.prepare(`UPDATE ${entity.table} SET deleted_at = datetime('now'), updated_at = datetime('now'), rev = rev + 1 WHERE id = ? AND deleted_at IS NULL`).run(String(id));
  logOutbox(db, entityKey, String(id), 'delete', { id });
  return { ok: info.changes > 0, deleted: Number(info.changes), soft: true };
}

/** Undo a soft delete (support, or a mis-click). */
function restore(db, entityKey, id) {
  const entity = getEntity(entityKey);
  const info = db.prepare(`UPDATE ${entity.table} SET deleted_at = NULL, updated_at = datetime('now'), rev = rev + 1 WHERE id = ?`).run(String(id));
  logOutbox(db, entityKey, String(id), 'update', { id, deleted_at: null });
  return { ok: info.changes > 0, row: getById(db, entityKey, id) };
}

/** Bulk insert used by the importer — one transaction, all or nothing. */
function insertMany(db, entityKey, rows) {
  const entity = getEntity(entityKey);
  const writable = writableColumns(entity).map((c) => c.key);
  return transaction(db, () => {
    let inserted = 0;
    for (const row of rows) {
      const keys = writable.filter((k) => row[k] !== undefined && row[k] !== '');
      if (!keys.length) continue;
      const id = ulid();
      const sql = `INSERT INTO ${entity.table} (id, ${keys.join(', ')}) VALUES (?, ${keys.map(() => '?').join(', ')})`;
      db.prepare(sql).run(id, ...keys.map((k) => row[k]));
      logOutbox(db, entityKey, id, 'insert', row);
      inserted += 1;
    }
    return inserted;
  });
}

module.exports = { list, allRows, iterateRows, getById, create, update, remove, restore, insertMany, coerce, likeEscape, logOutbox };
