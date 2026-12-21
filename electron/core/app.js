'use strict';
/*
 * The application service layer: everything the UI can do, with no Electron
 * imports. Tests and the demo scripts use this same object.
 */
const fs = require('fs');
const path = require('path');
const { openDatabase, tableCount } = require('./db');
const { createSettings } = require('./settings');
const { createNotifications } = require('./notifications');
const { createLicense } = require('./license');
const { ENTITIES, getEntity, writableColumns } = require('./entities');
const repo = require('./repo');
const exporter = require('./exporter');
const importer = require('./importer');
const backup = require('./backup');
const usb = require('./usb');
const updater = require('./updater');

function createApp({ config, paths, migrationsDir, printPdf = null, log = () => {} }) {
  fs.mkdirSync(paths.root, { recursive: true });
  const { db, applied } = openDatabase({ file: paths.dbFile, migrationsDir, log });
  const settings = createSettings(db);
  const notifications = createNotifications(db);
  const license = createLicense({ config, paths, db });

  function locale() {
    return settings.get('language', config.locale) === 'en' ? 'en' : 'ar';
  }

  /** Dashboard is entity-driven: adding a table to the JSON adds a card. */
  function dashboard() {
    const cards = Object.keys(ENTITIES).map((key) => {
      const entity = ENTITIES[key];
      const hasDeleted = entity.columns.some((c) => c.key === 'deleted_at');
      const count = Number(db.prepare(`SELECT COUNT(*) c FROM ${entity.table}${hasDeleted ? ' WHERE deleted_at IS NULL' : ''}`).get().c);
      return { key, label: entity.label, count };
    });
    const invoiceTable = Object.values(ENTITIES).find((e) => e.columns.some((c) => c.key === 'total'));
    let money = null;
    if (invoiceTable) {
      const row = db.prepare(`SELECT COALESCE(SUM(total),0) AS total, COALESCE(SUM(${invoiceTable.columns.some((c) => c.key === 'paid') ? 'paid' : 'total'}),0) AS paid, COUNT(*) AS count FROM ${invoiceTable.table}`).get();
      money = { total: Number(row.total), paid: Number(row.paid), outstanding: Number(row.total) - Number(row.paid) };
    }
    const recent = Object.keys(ENTITIES).slice(0, 2).map((key) => {
      const entity = ENTITIES[key];
      const rows = repo.list(db, key, { page: 1, pageSize: 6 }).rows;
      const columns = entity.columns.filter((c) => !c.hidden && c.key !== 'id' && c.key !== 'deleted_at').slice(0, 3);
      return { key, label: entity.label, rows, columns };
    });
    return {
      cards, money, recent,
      edition: config.edition,
      version: config.buildVersion,
    };
  }

  function entityList(entityKey, options) {
    return repo.list(db, entityKey, options);
  }

  function entitySave(entityKey, data) {
    if (data && data.id) return repo.update(db, entityKey, data.id, data);
    return repo.create(db, entityKey, data || {});
  }

  function entityDelete(entityKey, id) {
    return repo.remove(db, entityKey, id);
  }

  function exportData(entityKey, format, options = {}) {
    const entity = getEntity(entityKey);
    const opts = { locale: locale(), search: options.search || '', filters: options.filters || {} };
    if (format === 'json') return { kind: 'text', ext: 'json', ...exporter.toJson(db, entityKey, opts) };
    if (format === 'csv') return { kind: 'text', ext: 'csv', ...exporter.toCsv(db, entityKey, opts) };
    if (format === 'xlsx') return { kind: 'buffer', ext: 'xlsx', ...{} , promise: exporter.toXlsxBuffer(db, entityKey, opts) };
    if (format === 'pdf') {
      if (!printPdf) throw new Error('pdf_unavailable');
      const rows = repo.allRows(db, entityKey, opts);
      const html = exporter.buildPdfHtml({
        title: (entity.label && entity.label[locale()]) || entityKey,
        subtitle: config.name[locale()],
        entity,
        rows,
        locale: locale(),
        fontPath: options.fontPath,
        meta: [new Date().toISOString().slice(0, 10), `${config.product} ${config.buildVersion}`],
        logoText: config.name[locale()],
      });
      return { kind: 'pdf', ext: 'pdf', rows: rows.length, promise: printPdf(html) };
    }
    throw new Error('unknown_format');
  }

  async function exportAll(targetDir) {
    fs.mkdirSync(targetDir, { recursive: true });
    const written = [];
    for (const key of Object.keys(ENTITIES)) {
      const json = exporter.toJson(db, key, { locale: locale(), includeHidden: true });
      const file = path.join(targetDir, `${key}.json`);
      fs.writeFileSync(file, json.json);
      written.push({ file, rows: json.rows.length });
      const csv = exporter.toCsv(db, key, { locale: locale(), includeHidden: true });
      const csvFile = path.join(targetDir, `${key}.csv`);
      fs.writeFileSync(csvFile, csv.csv);
      written.push({ file: csvFile, rows: csv.count });
    }
    const snapshot = backup.createBackup({ db, targetDir, prefix: 'all-data' });
    written.push({ file: snapshot.dbFile, rows: null });
    return { targetDir, written };
  }

  function importPreviewFile(filePath) {
    const name = path.basename(filePath).toLowerCase();
    return (name.endsWith('.xlsx') || name.endsWith('.csv'))
      ? importer.readTable(filePath).then((table) => ({ table }))
      : Promise.reject(new Error('unsupported_file_type'));
  }

  function previewImport(entityKey, table, mapping) {
    const entity = getEntity(entityKey);
    const uniqueField = entity.columns.find((c) => c.unique);
    let existing = [];
    if (uniqueField) {
      existing = db.prepare(`SELECT ${uniqueField.key} AS v FROM ${entity.table}`).all().map((r) => r.v);
    }
    return importer.previewImport({ entityKey, table, mapping, existingValues: existing });
  }

  function commitImport(entityKey, rows) {
    const inserted = importer.commitImport(db, entityKey, rows);
    notifications.add({ level: 'success', title: 'تم الاستيراد', body: `${inserted} ${entityKey}` });
    return { ok: true, inserted };
  }

  function backupNow({ dir = paths.backupsDir, prefix = 'manual' } = {}) {
    const result = backup.createBackup({ db, targetDir: dir, prefix });
    notifications.add({ level: 'info', title: 'نسخة احتياطية', body: path.basename(result.dbFile) });
    return result;
  }

  function autoBackup() {
    const result = backup.createBackup({ db, targetDir: paths.backupsDir, prefix: 'auto' });
    const removed = backup.pruneBackups(paths.backupsDir, Number(settings.get('autoBackupKeep', 10)) || 10, 'auto');
    return { ...result, removed };
  }

  function listBackups() {
    if (!fs.existsSync(paths.backupsDir)) return [];
    return fs.readdirSync(paths.backupsDir)
      .filter((f) => f.endsWith('.sqlite'))
      .map((f) => {
        const full = path.join(paths.backupsDir, f);
        const stat = fs.statSync(full);
        return { name: f, file: full, size: stat.size, modified: stat.mtime.toISOString() };
      })
      .sort((a, b) => (a.modified < b.modified ? 1 : -1));
  }

  function restore(file) {
    db.close();
    const result = backup.restoreBackup({ backupFile: file, liveFile: paths.dbFile });
    return result;
  }

  function detectUsb() {
    const extra = process.env.USB_TEST_PATHS ? process.env.USB_TEST_PATHS.split(path.delimiter) : [];
    return usb.detectVolumes({ extraPaths: extra });
  }

  function usbCopy({ volumePath, passphrase }) {
    const snapshot = backup.createBackup({ db, targetDir: paths.backupsDir, prefix: 'usb' });
    const result = usb.copyToUsb({ sourceFile: snapshot.dbFile, volumePath, passphrase, hwid: license.manager.hwid });
    notifications.add({ level: 'success', title: 'نسخة على الفلاشة', body: result.name });
    return result;
  }

  function usbRestore({ backupFile, passphrase }) {
    const temp = path.join(paths.stagingDir, `restore-${Date.now()}.sqlite`);
    const result = usb.restoreFromUsb({ backupFile, passphrase, hwid: license.manager.hwid, targetFile: temp });
    if (!result.ok) return result;
    const info = backup.inspectBackup(temp);
    return { ...result, info };
  }

  async function checkUpdate({ manifestText, signatureB64 }) {
    const keyFile = path.join(config.root, 'electron', 'license', 'keys', 'update_public_key.pem');
    if (!fs.existsSync(keyFile)) return { ok: false, error: 'no_update_key' };
    const result = updater.evaluateUpdate({
      manifestText,
      signatureB64,
      publicKeyPem: fs.readFileSync(keyFile, 'utf8'),
      currentVersion: config.buildVersion,
      stagingDir: paths.stagingDir,
    });
    settings.set('lastUpdateCheck', new Date().toISOString());
    if (result.ok) notifications.add({ level: 'info', title: 'تحديث متاح', body: result.to });
    return result;
  }

  /**
   * One reminder per day in the last 4 days, on the grace day, and when locked.
   * Returns the notification it wrote (or null) so the caller can toast it.
   */
  function licenseReminder() {
    if (config.isFull) return null;
    const status = license.status();
    const today = new Date().toISOString().slice(0, 10);
    if (settings.get('licenseReminderDate', '') === today) return null;
    let entry = null;
    if (!status.ok) {
      entry = { level: 'error', title: 'الترخيص متوقف', body: status.message };
    } else if (status.code === 'OK_GRACE') {
      entry = { level: 'error', title: 'آخر يوم سماح', body: status.message };
    } else if (status.daysLeft !== null && status.daysLeft !== undefined && status.daysLeft <= 4) {
      entry = { level: 'warning', title: 'الاشتراك قرب ينتهي', body: `باقي ${status.daysLeft} يوم — للتجديد يرجى التوجه للمطور.` };
    }
    if (!entry) return null;
    notifications.add(entry);
    settings.set('licenseReminderDate', today);
    return entry;
  }

  return {
    config, paths, db, settings, notifications, license, licenseReminder,
    appliedMigrations: applied,
    dashboard, entityList, entitySave, entityDelete,
    exportData, exportAll, importPreviewFile, previewImport, commitImport,
    backupNow, autoBackup, listBackups, restore,
    detectUsb, usbCopy, usbRestore,
    checkUpdate,
    locale,
    entities: () => Object.values(ENTITIES).map((e) => ({
      key: e.key, label: e.label, singular: e.singular,
      columns: e.columns, defaultSort: e.defaultSort, defaultDir: e.defaultDir,
    })),
    close: () => db.close(),
    _repo: repo, _exporter: exporter, _importer: importer, _backup: backup, _usb: usb, _updater: updater,
  };
}

module.exports = { createApp };
