'use strict';
/*
 * The only bridge between the UI and the machine. Everything the renderer can
 * do is listed here; nothing else is exposed.
 */
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, payload) => ipcRenderer.invoke(channel, payload);

contextBridge.exposeInMainWorld('sys', {
  info: () => invoke('app:info'),
  entities: () => invoke('app:entities'),
  dashboard: () => invoke('dashboard:get'),

  list: (entity, options) => invoke('entity:list', { entity, options }),
  save: (entity, data) => invoke('entity:save', { entity, data }),
  remove: (entity, id) => invoke('entity:delete', { entity, id }),

  exportFile: (entity, format, options) => invoke('export:save', { entity, format, options }),
  exportAll: () => invoke('export:all'),
  importPick: (entity) => invoke('import:pick', { entity }),
  importPreview: (entity, table, mapping) => invoke('import:preview', { entity, table, mapping }),
  importCommit: (entity, rows) => invoke('import:commit', { entity, rows }),

  settings: () => invoke('settings:get'),
  setSetting: (key, value) => invoke('settings:set', { key, value }),

  notifications: () => invoke('notifications:list'),
  markNotificationsRead: () => invoke('notifications:read'),
  onNotificationsChanged: (cb) => { ipcRenderer.on('notifications:changed', () => cb()); },

  licenseStatus: () => invoke('license:status'),
  licenseActivate: (key) => invoke('license:activate', { key }),
  licenseInfo: () => invoke('license:info'),
  copyHwid: () => invoke('license:copy-hwid'),

  backupNow: () => invoke('backup:now'),
  backupList: () => invoke('backup:list'),
  backupRestore: () => invoke('backup:restore'),
  openBackupsFolder: () => invoke('backup:open-folder'),

  usbDetect: () => invoke('usb:detect'),
  usbCopy: (volumePath, passphrase) => invoke('usb:copy', { volumePath, passphrase }),
  usbRestore: (passphrase) => invoke('usb:restore', { passphrase }),

  updateCheck: () => invoke('update:check'),
  openExternal: (url) => invoke('app:open-external', { url }),
});
