/* Thin wrapper over the preload bridge; a mock keeps the UI usable in a browser. */
const bridge = window.sys;

const MOCK = {
  info: async () => ({ product: 'demo', name: { ar: 'نظام إدارة', en: 'Management System' }, edition: 'subscription', version: '1.0.0', platform: 'browser' }),
  entities: async () => [],
  dashboard: async () => ({ customers: 0, invoices: 0, revenue: 0, collected: 0, outstanding: 0, unpaidInvoices: 0, recentCustomers: [], recentInvoices: [] }),
  list: async () => ({ rows: [], total: 0, page: 1, pageSize: 25, pages: 1 }),
  licenseStatus: async () => ({ ok: true, code: 'OK_DEMO', message: 'demo' }),
  settings: async () => ({ language: 'ar', theme: 'light', pageSize: 25, autoBackupMinutes: 30, autoBackupKeep: 10 }),
  notifications: async () => ({ items: [], unread: 0 }),
};

function call(name) {
  const fn = bridge && bridge[name];
  if (fn) return fn;
  return MOCK[name] || (async () => null);
}

export const api = {
  ready: Boolean(bridge),
  info: () => call('info')(),
  entities: () => call('entities')(),
  dashboard: () => call('dashboard')(),
  list: (entity, options) => call('list')(entity, options),
  save: (entity, data) => call('save')(entity, data),
  remove: (entity, id) => call('remove')(entity, id),
  exportFile: (entity, format, options) => call('exportFile')(entity, format, options),
  exportAll: () => call('exportAll')(),
  importPick: (entity) => call('importPick')(entity),
  importPreview: (entity, token, mapping) => call('importPreview')(entity, token, mapping),
  importCommit: (entity, token, mapping) => call('importCommit')(entity, token, mapping),
  settings: () => call('settings')(),
  setSetting: (key, value) => call('setSetting')(key, value),
  notifications: () => call('notifications')(),
  markNotificationsRead: () => call('markNotificationsRead')(),
  licenseStatus: () => call('licenseStatus')(),
  licenseActivate: (key) => call('licenseActivate')(key),
  licenseInfo: () => call('licenseInfo')(),
  copyHwid: () => call('copyHwid')(),
  backupNow: () => call('backupNow')(),
  backupList: () => call('backupList')(),
  backupRestore: () => call('backupRestore')(),
  openBackupsFolder: () => call('openBackupsFolder')(),
  usbDetect: () => call('usbDetect')(),
  usbCopy: (volumePath, passphrase) => call('usbCopy')(volumePath, passphrase),
  usbRestore: (passphrase) => call('usbRestore')(passphrase),
  updateCheck: () => call('updateCheck')(),
  onNotificationsChanged: (cb) => bridge && bridge.onNotificationsChanged ? bridge.onNotificationsChanged(cb) : null,
};

/** Unwrap the {ok, data, error} envelope the IPC handlers return. */
export async function unwrap(promise) {
  const result = await promise;
  if (result && typeof result === 'object' && 'ok' in result && 'data' in result) {
    if (!result.ok) throw new Error(result.error || 'failed');
    return result.data;
  }
  return result;
}
