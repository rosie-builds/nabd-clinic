'use strict';

const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, ...args) {
  const result = await ipcRenderer.invoke(channel, ...args);
  if (result && result.ok) return result.data;
  const error = new Error(result && result.error ? result.error.message : 'IPC failed');
  if (result && result.error) {
    error.code = result.error.code;
    error.field = result.error.field;
    error.details = result.error.details;
  }
  throw error;
}

const api = {
  app: {
    info: () => call('app:info'),
    openDataFolder: () => call('app:openDataFolder'),
  },
  settings: {
    get: () => call('settings:get'),
    save: (payload) => call('settings:save', payload),
  },
  doctors: {
    list: (opts) => call('doctors:list', opts),
    get: (id) => call('doctors:get', id),
    create: (payload) => call('doctors:create', payload),
    update: (id, payload) => call('doctors:update', id, payload),
    remove: (id) => call('doctors:remove', id),
  },
  patients: {
    list: (opts) => call('patients:list', opts),
    get: (id) => call('patients:get', id),
    create: (payload) => call('patients:create', payload),
    update: (id, payload) => call('patients:update', id, payload),
    remove: (id) => call('patients:remove', id),
    visits: (id, limit) => call('patients:visits', id, limit),
    appointments: (id, limit) => call('patients:appointments', id, limit),
    invoices: (id, limit) => call('patients:invoices', id, limit),
  },
  appointments: {
    range: (opts) => call('appointments:range', opts),
    summary: (date) => call('appointments:summary', date),
    get: (id) => call('appointments:get', id),
    create: (payload) => call('appointments:create', payload),
    update: (id, payload) => call('appointments:update', id, payload),
    setStatus: (id, status) => call('appointments:setStatus', id, status),
    remove: (id) => call('appointments:remove', id),
    nextFree: (doctorId, date) => call('appointments:nextFree', doctorId, date),
  },
  visits: {
    list: (opts) => call('visits:list', opts),
    get: (id) => call('visits:get', id),
    create: (payload) => call('visits:create', payload),
    update: (id, payload) => call('visits:update', id, payload),
    remove: (id) => call('visits:remove', id),
  },
  invoices: {
    list: (opts) => call('invoices:list', opts),
    get: (id) => call('invoices:get', id),
    create: (payload) => call('invoices:create', payload),
    update: (id, payload) => call('invoices:update', id, payload),
    addPayment: (id, payload) => call('invoices:addPayment', id, payload),
    removePayment: (id) => call('invoices:removePayment', id),
    remove: (id) => call('invoices:remove', id),
    dailyCash: (date) => call('invoices:dailyCash', date),
  },
  reports: {
    dashboard: (opts) => call('reports:dashboard', opts),
    visitsPerDay: (opts) => call('reports:visitsPerDay', opts),
    revenueByDoctor: (opts) => call('reports:revenueByDoctor', opts),
    topDiagnoses: (opts) => call('reports:topDiagnoses', opts),
    unpaid: (opts) => call('reports:unpaid', opts),
    rangeSummary: (opts) => call('reports:rangeSummary', opts),
  },
  backup: {
    exportJson: () => call('backup:exportJson'),
    validate: (payload) => call('backup:validate', payload),
    importJson: (payload) => call('backup:importJson', payload),
    exportCsv: (kind) => call('backup:exportCsv', kind),
  },
  dialog: {
    saveFile: (payload) => call('dialog:saveFile', payload),
    openJson: () => call('dialog:openJson'),
  },
  print: {
    html: (payload) => call('print:html', payload),
    pdf: (payload) => call('print:pdf', payload),
  },
  env: { platform: process.platform, isElectron: true },
};

contextBridge.exposeInMainWorld('clinic', api);
