'use strict';

const { ipcMain, dialog, shell, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const settings = require('./db/repo/settings');
const doctors = require('./db/repo/doctors');
const patients = require('./db/repo/patients');
const appointments = require('./db/repo/appointments');
const visits = require('./db/repo/visits');
const invoices = require('./db/repo/invoices');
const reports = require('./db/repo/reports');
const backup = require('./db/repo/backup');
const { getDbFile } = require('./db');
const { printHtml, htmlToPdf } = require('./print');

function handle(channel, fn) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (error) {
      const payload = {
        message: error && error.message ? error.message : 'حدث خطأ غير متوقع',
        code: error && error.code ? error.code : 'ERROR',
        field: error && error.field ? error.field : null,
        details: error && error.details ? error.details : error && error.detail ? error.detail : null,
      };
      return { ok: false, error: payload };
    }
  });
}

function registerIpc({ appVersion, dataDir }) {
  handle('app:info', () => ({
    version: appVersion,
    dbPath: getDbFile(),
    dataDir,
    platform: process.platform,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  }));

  handle('app:openDataFolder', () => { shell.showItemInFolder(getDbFile()); return { ok: true }; });

  handle('settings:get', () => settings.all());
  handle('settings:save', (payload) => settings.save(payload));

  handle('doctors:list', (opts) => doctors.list(opts));
  handle('doctors:get', (id) => doctors.get(id));
  handle('doctors:create', (payload) => doctors.create(payload));
  handle('doctors:update', (id, payload) => doctors.update(id, payload));
  handle('doctors:remove', (id) => doctors.remove(id));

  handle('patients:list', (opts) => patients.list(opts));
  handle('patients:get', (id) => patients.get(id));
  handle('patients:create', (payload) => patients.create(payload));
  handle('patients:update', (id, payload) => patients.update(id, payload));
  handle('patients:remove', (id) => patients.remove(id));
  handle('patients:visits', (id, limit) => patients.visits(id, limit));
  handle('patients:appointments', (id, limit) => patients.appointments(id, limit));
  handle('patients:invoices', (id, limit) => patients.invoices(id, limit));

  handle('appointments:range', (opts) => appointments.range(opts));
  handle('appointments:summary', (date) => appointments.summary(date));
  handle('appointments:get', (id) => appointments.get(id));
  handle('appointments:create', (payload) => appointments.create(payload));
  handle('appointments:update', (id, payload) => appointments.update(id, payload));
  handle('appointments:setStatus', (id, status) => appointments.setStatus(id, status));
  handle('appointments:remove', (id) => appointments.remove(id));
  handle('appointments:nextFree', (doctorId, date) => appointments.nextFree(doctorId, date));

  handle('visits:list', (opts) => visits.list(opts));
  handle('visits:get', (id) => visits.get(id));
  handle('visits:create', (payload) => visits.create(payload));
  handle('visits:update', (id, payload) => visits.update(id, payload));
  handle('visits:remove', (id) => visits.remove(id));

  handle('invoices:list', (opts) => invoices.list(opts));
  handle('invoices:get', (id) => invoices.get(id));
  handle('invoices:create', (payload) => invoices.create(payload));
  handle('invoices:update', (id, payload) => invoices.update(id, payload));
  handle('invoices:addPayment', (id, payload) => invoices.addPayment(id, payload));
  handle('invoices:removePayment', (id) => invoices.removePayment(id));
  handle('invoices:remove', (id) => invoices.remove(id));
  handle('invoices:dailyCash', (date) => invoices.dailyCash(date));

  handle('reports:dashboard', (opts) => reports.dashboard(opts));
  handle('reports:visitsPerDay', (opts) => reports.visitsPerDay(opts));
  handle('reports:revenueByDoctor', (opts) => reports.revenueByDoctor(opts));
  handle('reports:topDiagnoses', (opts) => reports.topDiagnoses(opts));
  handle('reports:unpaid', (opts) => reports.unpaid(opts));
  handle('reports:rangeSummary', (opts) => reports.rangeSummary(opts));

  handle('backup:exportJson', () => backup.exportJson());
  handle('backup:validate', (payload) => backup.validate(payload));
  handle('backup:importJson', (payload) => backup.importJson(payload));
  handle('backup:exportCsv', (kind) => backup.exportCsv(kind));

  handle('dialog:saveFile', async ({ defaultName, content, filters } = {}) => {
    const win = BrowserWindow.getFocusedWindow();
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(dataDir, defaultName || 'export.txt'),
      filters: filters || [{ name: 'All files', extensions: ['*'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };
    fs.writeFileSync(result.filePath, content, 'utf8');
    return { saved: true, path: result.filePath };
  });

  handle('dialog:openJson', async () => {
    const win = BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'JSON backup', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths.length) return { opened: false };
    const filePath = result.filePaths[0];
    const stat = fs.statSync(filePath);
    if (stat.size > 300 * 1024 * 1024) return { opened: false, error: 'الملف أكبر من 300 ميجابايت' };
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { opened: true, path: filePath, payload };
  });

  handle('print:html', (payload) => printHtml(payload));
  handle('print:pdf', (payload) => htmlToPdf(payload));
}

module.exports = { registerIpc };
