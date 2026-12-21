'use strict';
const { app, BrowserWindow, dialog, Notification, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { loadConfig } = require('./core/config');
const { buildPaths } = require('./core/paths');
const { createApp } = require('./core/app');
const { registerIpc } = require('./core/ipc');

const config = loadConfig();
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
let mainWindow = null;
let service = null;
let backupTimer = null;

// One instance per user profile: two copies writing one SQLite file is trouble.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

function fontPath() {
  return path.join(config.root, 'assets', 'fonts', 'ElMessiri.ttf');
}

/** Print HTML to a real PDF with Chromium (correct Arabic shaping + RTL). */
async function printPdf(html) {
  const tmp = path.join(app.getPath('temp'), `print-${Date.now()}.html`);
  fs.writeFileSync(tmp, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    webPreferences: { offscreen: false, javascript: false, sandbox: true },
  });
  try {
    await win.loadFile(tmp);
    await new Promise((resolve) => setTimeout(resolve, 250));
    const data = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      landscape: true,
      margins: { top: 0.4, bottom: 0.5, left: 0.3, right: 0.3 },
      preferCSSPageSize: true,
    });
    return data;
  } finally {
    win.destroy();
    try { fs.unlinkSync(tmp); } catch (error) { /* temp file */ }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#f8fafc',
    title: config.name.ar,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(config.root, 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function startBackupTimer() {
  if (backupTimer) clearInterval(backupTimer);
  const minutes = Number(service.settings.get('autoBackupMinutes', 30)) || 0;
  if (minutes <= 0) return;
  backupTimer = setInterval(() => {
    try {
      const result = service.autoBackup();
      service.notifications.add({ level: 'info', title: 'نسخة تلقائية', body: path.basename(result.dbFile) });
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('notifications:changed');
    } catch (error) {
      console.error('auto backup failed', error.message);
    }
  }, minutes * 60 * 1000);
}

app.whenReady().then(() => {
  const paths = buildPaths({ userDataDir: app.getPath('userData'), product: config.product });
  service = createApp({
    config,
    paths,
    migrationsDir: path.join(__dirname, 'core', 'migrations'),
    printPdf,
    log: (message) => console.log(message),
  });

  registerIpc({
    app,
    getService: () => service,
    getWindow: () => mainWindow,
    config,
    paths,
    dialog,
    Notification,
    fontPath: fontPath(),
    restart: () => { app.relaunch(); app.exit(0); },
    onSettingsChanged: () => startBackupTimer(),
  });

  createWindow();
  startBackupTimer();

  // Daily reminder in the last 4 days, on the grace day, and when locked.
  service.licenseReminder();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (backupTimer) clearInterval(backupTimer);
  try { if (service) service.close(); } catch (error) { /* already closed */ }
});
