'use strict';
/*
 * Reads system.config.json — the single file you edit to turn this template
 * into a new program (product code, name, accent, edition default).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { return fallback; }
}

function loadConfig(overrides = {}) {
  const fileConfig = readJson(path.join(ROOT, 'system.config.json'), {});
  const buildInfo = readJson(path.join(ROOT, 'build-info.json'), {});
  const cfg = {
    product: 'demo-system',
    appId: 'com.mohamed.system.demo',
    name: { ar: 'نظام إدارة', en: 'Management System' },
    edition: 'subscription',
    accent: '#0f766e',
    currency: 'EGP',
    locale: 'ar',
    updateUrl: '',
    icon: '▦',
    graceDays: 1,
    brand: { vendor: 'Nexus Arab', author: 'Mohamed-Nitro' },
    ...fileConfig,
  };
  // Build-time values win over the repo file: one codebase, two artifacts.
  const edition = process.env.APP_EDITION || buildInfo.edition || cfg.edition;
  return {
    ...cfg,
    ...overrides,
    edition: String(edition).toLowerCase() === 'full' ? 'full' : 'subscription',
    buildEpoch: Number(buildInfo.buildEpoch || 0),
    buildVersion: buildInfo.version || '0.0.0-dev',
    root: ROOT,
    isFull: String(edition).toLowerCase() === 'full',
  };
}

module.exports = { loadConfig, ROOT };
