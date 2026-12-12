'use strict';

const { BrowserWindow } = require('electron');
const fs = require('fs');

function printableWindow() {
  return new BrowserWindow({
    show: false,
    width: 820,
    height: 1160,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
}

async function loadHtml(win, html) {
  const url = 'data:text/html;charset=utf-8;base64,' + Buffer.from(html, 'utf8').toString('base64');
  await win.loadURL(url);
  // Give web fonts and layout a beat to settle before printing.
  await new Promise((resolve) => setTimeout(resolve, 250));
}

async function printHtml({ html }) {
  const win = printableWindow();
  try {
    await loadHtml(win, html);
    await new Promise((resolve) => {
      win.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'default' } }, () => resolve());
    });
    return { printed: true };
  } finally {
    setTimeout(() => { if (!win.isDestroyed()) win.close(); }, 1500);
  }
}

async function htmlToPdf({ html, outPath }) {
  const win = printableWindow();
  try {
    await loadHtml(win, html);
    const data = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
    fs.writeFileSync(outPath, data);
    return { path: outPath, bytes: data.length };
  } finally {
    if (!win.isDestroyed()) win.close();
  }
}

module.exports = { printHtml, htmlToPdf };
