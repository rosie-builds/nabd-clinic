'use strict';
const fs = require('fs');
const path = require('path');
const { clipboard } = require('electron');
const { guessMapping } = require('./importer');
const { getEntity } = require('./entities');

function registerIpc({ app, getService, getWindow, config, paths, dialog, Notification, fontPath, restart, onSettingsChanged }) {
  const { ipcMain } = require('electron');
  const pendingImports = new Map();
  const svc = () => getService();

  const handle = (channel, fn) => {
    ipcMain.handle(channel, async (event, payload) => {
      try {
        return { ok: true, data: await fn(payload || {}) };
      } catch (error) {
        console.error(`[ipc] ${channel}:`, error);
        return { ok: false, error: error.message };
      }
    });
  };

  handle('app:info', () => ({
    ...config,
    version: config.buildVersion,
    edition: config.edition,
    platform: process.platform,
    paths: { backups: paths.backupsDir, data: paths.root },
  }));

  handle('app:entities', () => svc().entities());
  handle('app:open-external', ({ url }) => {
    if (/^https?:/.test(String(url))) return require('electron').shell.openExternal(url);
    return null;
  });

  handle('dashboard:get', () => svc().dashboard());
  handle('entity:list', ({ entity, options }) => svc().entityList(entity, options || {}));
  handle('entity:save', ({ entity, data }) => svc().entitySave(entity, data));
  handle('entity:delete', ({ entity, id }) => svc().entityDelete(entity, id));

  handle('export:save', async ({ entity, format, options = {} }) => {
    const stamp = new Date().toISOString().slice(0, 10);
    const ext = format === 'xlsx' ? 'xlsx' : format;
    const result = await dialog.showSaveDialog(getWindow(), {
      title: 'حفظ الملف',
      defaultPath: path.join(app.getPath('documents'), `${entity}-${stamp}.${ext}`),
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const payload = svc().exportData(entity, format, { ...options, fontPath });
    if (payload.kind === 'text') {
      fs.writeFileSync(result.filePath, payload.json || payload.csv, 'utf8');
      return { file: result.filePath, rows: payload.rows ? payload.rows.length : payload.count };
    }
    const buffer = await payload.promise;
    fs.writeFileSync(result.filePath, buffer);
    return { file: result.filePath, rows: payload.rows || payload.count || null, bytes: buffer.length };
  });

  handle('export:all', async () => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'اختار فولدر لتصدير كل البيانات',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    return svc().exportAll(result.filePaths[0]);
  });

  handle('import:pick', async ({ entity }) => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'اختار ملف إكسل أو CSV',
      properties: ['openFile'],
      filters: [{ name: 'Excel / CSV', extensions: ['xlsx', 'xlsm', 'csv'] }],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const file = result.filePaths[0];
    const table = await svc().importPreviewFile(file);
    const token = `imp-${Date.now()}`;
    pendingImports.set(token, table.table);
    const mapping = guessMapping(getEntity(entity), table.table.headers);
    return {
      token,
      file,
      sheetName: table.table.sheetName,
      headers: table.table.headers,
      totalRows: table.table.rows.length,
      sample: table.table.rows.slice(0, 5),
      mapping,
    };
  });

  handle('import:preview', ({ entity, token, mapping }) => {
    const table = pendingImports.get(token);
    if (!table) throw new Error('import_session_expired');
    const preview = svc().previewImport(entity, table, mapping);
    return { ...preview, rows: preview.rows.slice(0, 0), preview: (preview.rows || []).slice(0, 5) };
  });

  handle('import:commit', ({ entity, token, mapping }) => {
    const table = pendingImports.get(token);
    if (!table) throw new Error('import_session_expired');
    const preview = svc().previewImport(entity, table, mapping);
    if (!preview.rows.length) return { ok: false, inserted: 0, errors: preview.errors };
    const result = svc().commitImport(entity, preview.rows);
    pendingImports.delete(token);
    return { ...result, skipped: preview.errorCount };
  });

  handle('settings:get', () => svc().settings.all());
  handle('settings:set', ({ key, value }) => {
    const saved = svc().settings.set(key, value);
    onSettingsChanged();
    return saved;
  });

  handle('notifications:list', () => ({ items: svc().notifications.list(), unread: svc().notifications.unreadCount() }));
  handle('notifications:read', () => { svc().notifications.markAllRead(); return { unread: 0 }; });

  handle('license:status', () => svc().license.status());
  handle('license:info', () => svc().license.info());
  handle('license:activate', ({ key }) => svc().license.activate(key));
  handle('license:copy-hwid', () => { clipboard.writeText(svc().license.manager.hwid); return { copied: true }; });

  handle('backup:now', () => svc().backupNow());
  handle('backup:list', () => svc().listBackups());
  handle('backup:open-folder', () => require('electron').shell.openPath(paths.backupsDir));
  handle('backup:restore', async () => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'اختار ملف نسخة احتياطية',
      properties: ['openFile'],
      defaultPath: paths.backupsDir,
      filters: [{ name: 'SQLite', extensions: ['sqlite', 'db'] }],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const confirm = await dialog.showMessageBox(getWindow(), {
      type: 'warning',
      buttons: ['استعادة وإعادة تشغيل', 'إلغاء'],
      defaultId: 1,
      cancelId: 1,
      title: 'استعادة نسخة',
      message: 'كل البيانات الحالية هتتبدل بالنسخة دي. نسخة أمان من الحالة الحالية هتتحفظ.',
    });
    if (confirm.response !== 0) return { canceled: true };
    const restored = svc().restore(result.filePaths[0]);
    if (restored.ok) setTimeout(restart, 400);
    return restored;
  });

  handle('usb:detect', () => svc().detectUsb());
  handle('usb:copy', ({ volumePath, passphrase }) => {
    if (!passphrase || String(passphrase).length < 6) throw new Error('passphrase_too_short');
    return svc().usbCopy({ volumePath, passphrase });
  });
  handle('usb:restore', async ({ passphrase }) => {
    const picked = await dialog.showOpenDialog(getWindow(), {
      title: 'اختار نسخة الفلاشة',
      properties: ['openFile'],
      filters: [{ name: 'Miftah backup', extensions: ['mfbak'] }],
    });
    if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
    const decrypted = svc().usbRestore({ backupFile: picked.filePaths[0], passphrase });
    if (!decrypted.ok) return decrypted;
    const confirm = await dialog.showMessageBox(getWindow(), {
      type: 'warning',
      buttons: ['استعادة', 'إلغاء'],
      defaultId: 1,
      cancelId: 1,
      title: 'استعادة من الفلاشة',
      message: `النسخة دي فيها ${JSON.stringify(decrypted.info.counts)}. تتبدل بالبيانات الحالية؟`,
    });
    if (confirm.response !== 0) return { canceled: true };
    const restored = svc().restore(decrypted.targetFile);
    if (restored.ok) setTimeout(restart, 400);
    return restored;
  });

  handle('update:check', async () => {
    const manifestPick = await dialog.showOpenDialog(getWindow(), {
      title: 'اختار manifest.json',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (manifestPick.canceled || !manifestPick.filePaths[0]) return { canceled: true };
    const manifestFile = manifestPick.filePaths[0];
    // Plan B: a USB folder with manifest.json + manifest.sig next to each other.
    const sibling = path.join(path.dirname(manifestFile), 'manifest.sig');
    let signatureFile = sibling;
    if (!fs.existsSync(sibling)) {
      const sigPick = await dialog.showOpenDialog(getWindow(), {
        title: 'اختار manifest.sig',
        properties: ['openFile'],
        filters: [{ name: 'Signature', extensions: ['sig', 'txt'] }],
      });
      if (sigPick.canceled || !sigPick.filePaths[0]) return { canceled: true };
      signatureFile = sigPick.filePaths[0];
    }
    const manifestText = fs.readFileSync(manifestFile, 'utf8');
    const signatureB64 = fs.readFileSync(signatureFile, 'utf8');
    return svc().checkUpdate({ manifestText, signatureB64 });
  });

  // OS-level notification for important events (the bell also records them).
  ipcMain.on('notify:os', (event, { title, body }) => {
    if (Notification.isSupported()) new Notification({ title, body }).show();
  });
}

module.exports = { registerIpc };
