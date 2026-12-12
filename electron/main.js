'use strict';

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { openDatabase, closeDatabase } = require('./db');
const { registerIpc } = require('./ipc');

app.setName('Nabd Clinic');
if (process.platform === 'win32') app.setAppUserModelId('com.nabd.clinic');

const dataDir = process.env.CLINIC_DATA_DIR
  ? path.resolve(process.env.CLINIC_DATA_DIR)
  : path.join(app.getPath('userData'));
fs.mkdirSync(dataDir, { recursive: true });
const dbFile = path.join(dataDir, 'clinic.db');

let mainWindow = null;

function buildMenu() {
  const template = [
    {
      label: 'ملف',
      submenu: [
        { label: 'نسخة احتياطية كاملة…', accelerator: 'CmdOrCtrl+Shift+B', click: () => mainWindow && mainWindow.webContents.send('menu:backup') },
        { type: 'separator' },
        { label: 'خروج', role: 'quit' },
      ],
    },
    { label: 'تعديل', submenu: [{ role: 'undo', label: 'تراجع' }, { role: 'redo', label: 'إعادة' }, { type: 'separator' }, { role: 'cut', label: 'قص' }, { role: 'copy', label: 'نسخ' }, { role: 'paste', label: 'لصق' }, { role: 'selectAll', label: 'تحديد الكل' }] },
    {
      label: 'عرض',
      submenu: [
        { role: 'reload', label: 'إعادة تحميل' },
        { role: 'toggleDevTools', label: 'أدوات المطور' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'حجم افتراضي' },
        { role: 'zoomIn', label: 'تكبير' },
        { role: 'zoomOut', label: 'تصغير' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'ملء الشاشة' },
      ],
    },
    {
      label: 'مساعدة',
      submenu: [
        { label: 'مجلد البيانات', click: () => shell.showItemInFolder(dbFile) },
        { label: 'حول نبض', click: () => dialog.showMessageBox({ title: 'نبض', message: `نبض — إدارة العيادة\nالإصدار ${app.getVersion()}`, detail: `قاعدة البيانات: ${dbFile}` }) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    show: false,
    backgroundColor: '#F4F6FA',
    title: 'نبض — إدارة العيادة',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // Keep the app inside its own window: external links go to the system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://') && !url.startsWith('http://localhost')) event.preventDefault();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    openDatabase(dbFile);
    if (process.env.CLINIC_SEED === '1') {
      const { seedDemo, isEmpty } = require('./db/seed');
      if (isEmpty(require('./db').getDb())) {
        const counts = seedDemo(require('./db').getDb());
        console.log('Seeded demo data:', counts);
      }
    }
    registerIpc({ appVersion: app.getVersion(), dataDir });
    buildMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    try { closeDatabase(); } catch (_) {}
  });
}
