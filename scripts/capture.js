'use strict';
/*
 * Headless screenshot + print-export run.
 *   xvfb-run -a ./node_modules/.bin/electron scripts/capture.js
 * Writes docs/screenshots/*.png and docs/samples/*.pdf from the demo database.
 */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { openDatabase } = require('../electron/db');
const { registerIpc } = require('../electron/ipc');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const SAMPLES = path.join(ROOT, 'docs', 'samples');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(SAMPLES, { recursive: true });

const IDS = {
  patient: Number(process.env.SHOT_PATIENT || 247),
  visit: Number(process.env.SHOT_VISIT || 2431),
  invoice: Number(process.env.SHOT_INVOICE || 1975),
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SCREENS = [
  { file: '01-dashboard.png', route: '/' },
  { file: '02-patients.png', route: '/patients' },
  { file: '03-patient-file.png', route: `/patients/${IDS.patient}` },
  { file: '04-appointments-day.png', route: '/appointments' },
  { file: '05-visit-prescription.png', route: `/visits/${IDS.visit}` },
  { file: '06-invoice.png', route: `/invoices/${IDS.invoice}` },
  { file: '07-reports.png', route: '/reports' },
  { file: '08-doctors.png', route: '/doctors' },
  { file: '09-settings.png', route: '/settings' },
  { file: '10-appointments-week.png', route: '/appointments' },
];

app.disableHardwareAcceleration();

const DATA_DIR = process.env.CLINIC_DATA_DIR || path.join(ROOT, '.data');

app.whenReady().then(async () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  openDatabase(path.join(DATA_DIR, 'clinic.db'));
  registerIpc({ appVersion: app.getVersion(), dataDir: DATA_DIR });
  const win = new BrowserWindow({
    width: 1500,
    height: 940,
    show: false,
    backgroundColor: '#F3F5FA',
    webPreferences: {
      preload: path.join(ROOT, 'electron', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const problems = [];
  win.webContents.on('console-message', (...args) => {
    const details = args[1] && typeof args[1] === 'object' ? args[1] : null;
    const level = details ? details.level : args[1];
    const message = details ? details.message : args[2];
    if (level === 'error' || level === 3 || level === 'warning' || level === 2) problems.push(`[${level}] ${message}`);
  });
  win.webContents.on('render-process-gone', (_event, details) => problems.push(`render-process-gone: ${JSON.stringify(details)}`));

  await win.loadFile(path.join(ROOT, 'dist', 'index.html'), { query: { automation: '1' } });
  await sleep(1600);

  const exec = (code) => win.webContents.executeJavaScript(code, true);

  for (const screen of SCREENS) {
    await exec(`location.hash = ${JSON.stringify('#' + screen.route)}`);
    if (screen.file === '10-appointments-week.png') {
      await sleep(500);
      await exec(`
        (() => {
          const buttons = Array.from(document.querySelectorAll('.range-chips button'));
          const week = buttons.find((b) => /أسبوع|Week/.test(b.textContent || ''));
          if (week) week.click();
        })()
      `);
    }
    await sleep(1100);
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(SHOTS, screen.file), image.toPNG());
    console.log('captured', screen.file);
  }

  // Print documents: render the exact HTML the app sends to the printer.
  for (const [kind, id] of [['prescription', IDS.visit], ['invoice', IDS.invoice]]) {
    const html = await exec(`(async () => {
      try {
        if (!window.__nabdPrint) return 'ERR: no __nabdPrint (search=' + location.search + ')';
        return await window.__nabdPrint.${kind}(${id});
      } catch (error) { return 'ERR: ' + (error && error.message ? error.message : String(error)); }
    })()`);
    if (typeof html !== 'string' || html.startsWith('ERR')) { console.log('print failed:', html); continue; }
    const outPath = path.join(SAMPLES, `${kind}.pdf`);
    const result = await win.webContents.executeJavaScript(`window.clinic.print.pdf(${JSON.stringify({ html, outPath })})`, true);
    console.log('pdf', kind, result && result.bytes, 'bytes');
  }

  const overflow = await exec(`(() => {
    const wide = [];
    document.querySelectorAll('*').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        wide.push((el.className && typeof el.className === 'string' ? el.className : el.tagName) + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']');
      }
    });
    return { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, wide: wide.slice(0, 8) };
  })()`);
  console.log('LAYOUT:', JSON.stringify(overflow));

  console.log('PROBLEMS:', problems.length ? JSON.stringify(problems, null, 2) : 'none');
  win.destroy();
  app.quit();
}).catch((error) => {
  console.error('capture failed', error);
  app.exit(1);
});
