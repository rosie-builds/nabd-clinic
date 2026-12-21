'use strict';
/* Real screenshots of the direction-3 board: desktop pages + a mobile capture. */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const DEMO_DIR = path.join(ROOT, '.demo', 'userdata');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const SAMPLES = path.join(ROOT, 'docs', 'samples');

app.disableHardwareAcceleration();
app.setPath('userData', DEMO_DIR);
process.env.SYS_DEMO = '1';
process.env.MIFTAH_HWID = 'CKYP-XEAG-C8Z5-XG3D';

const { loadConfig } = require('../electron/core/config');
const { buildPaths } = require('../electron/core/paths');
const { createApp } = require('../electron/core/app');
const { registerIpc } = require('../electron/core/ipc');
const { dialog, Notification } = app;

const config = loadConfig();
const paths = buildPaths({ userDataDir: DEMO_DIR, product: config.product });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function printPdf(html) {
  const tmp = path.join(app.getPath('temp'), `print-${Date.now()}.html`);
  fs.writeFileSync(tmp, html, 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
  try {
    await win.loadFile(tmp);
    await wait(250);
    return await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4', landscape: true, preferCSSPageSize: true });
  } finally {
    win.destroy();
    try { fs.unlinkSync(tmp); } catch (error) { /* temp */ }
  }
}

app.whenReady().then(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.mkdirSync(SAMPLES, { recursive: true });
  fs.mkdirSync(paths.licenseDir, { recursive: true });

  const fixture = path.join(ROOT, 'demo', 'fixtures', 'valid.mft');
  if (fs.existsSync(fixture)) fs.copyFileSync(fixture, path.join(paths.licenseDir, 'license.mft'));
  require('./seed').seed({ dbFile: paths.dbFile, rows: 90 });

  const service = createApp({ config, paths, migrationsDir: path.join(ROOT, 'electron', 'core', 'migrations'), printPdf });
  registerIpc({ app, getService: () => service, getWindow: () => win, config, paths, dialog, Notification, fontPath: path.join(ROOT, 'assets', 'fonts', 'ElMessiri.ttf'), restart: () => {} });

  const win = new BrowserWindow({
    width: 1440, height: 900, show: false,
    webPreferences: { preload: path.join(ROOT, 'electron', 'preload.js'), contextIsolation: true, sandbox: true },
  });
  await win.loadFile(path.join(ROOT, 'dist', 'index.html'));
  await wait(2200);

  // Wait until the page actually has data, not just until React mounted.
  const waitForContent = async (selector, timeout = 10000) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      const found = await win.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (found) { await wait(400); return true; }
      await wait(200);
    }
    console.log(`WARN: ${selector} never appeared`);
    return false;
  };
  const goto = async (hash) => {
    await win.webContents.executeJavaScript(`window.location.hash = '#/${hash}';`);
    await wait(600);
    await waitForContent(hash === 'patients' ? '.nv-prow' : hash === 'dashboard' ? '.nv-kpis' : 'table.grid, .nv-split, .settings-grid, .card');
    await wait(900);
  };
  const shot = async (name) => {
    const image = await win.webContents.capturePage();
    const file = path.join(SHOTS, `${name}.png`);
    fs.writeFileSync(file, image.toPNG());
    console.log(`shot ${name}: ${image.getSize().width}x${image.getSize().height} ${Math.round(fs.statSync(file).size / 1024)}KB`);
  };

  console.log('license:', service.license.status().code);

  await goto('dashboard'); await shot('01-board-dashboard');
  await goto('patients'); await shot('02-board-patients');
  await goto('appointments'); await shot('03-appointments');
  await goto('invoices'); await shot('04-invoices');

  // Theme and language are switched through the UI, exactly like a user would.
  const clickByTitle = (needle) => win.webContents.executeJavaScript(`
    (() => { const b=[...document.querySelectorAll('.nv-icon-btn')].find(x => (x.title||'').includes(${JSON.stringify(needle)})); if (b) { b.click(); return true; } return false; })()
  `);
  const clickByText = (text) => win.webContents.executeJavaScript(`
    (() => { const b=[...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(text)}); if (b) { b.click(); return true; } return false; })()
  `);

  await goto('dashboard');
  await clickByTitle('الوضع'); await wait(900);
  await shot('05-board-dark');
  await clickByTitle('الوضع'); await wait(600);

  await clickByText('EN'); await wait(1000);
  await goto('dashboard'); await shot('06-board-english');
  await clickByText('ع'); await wait(1000);

  // Mobile width (390x844 like the design spec).
  win.setSize(420, 900);
  await wait(800);
  await goto('dashboard'); await shot('07-mobile-dashboard');
  await goto('patients'); await shot('08-mobile-patients');

  // Real export files.
  const pdf = await service.exportData('patients', 'pdf', { fontPath: path.join(ROOT, 'assets', 'fonts', 'ElMessiri.ttf') }).promise;
  fs.writeFileSync(path.join(SAMPLES, 'patients.pdf'), pdf);
  const xlsx = await service.exportData('patients', 'xlsx').promise;
  fs.writeFileSync(path.join(SAMPLES, 'patients.xlsx'), xlsx.buffer);
  console.log(`pdf ${Math.round(pdf.length / 1024)}KB · xlsx ${Math.round(xlsx.buffer.length / 1024)}KB · rows ${xlsx.count}`);

  app.exit(0);
});
