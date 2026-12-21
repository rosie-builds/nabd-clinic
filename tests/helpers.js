'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { openDatabase } = require('../electron/core/db');
const { createApp } = require('../electron/core/app');
const { loadConfig } = require('../electron/core/config');

const MIGRATIONS = path.join(__dirname, '..', 'electron', 'core', 'migrations');

function tempDir(prefix = 'sys-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeDb() {
  const dir = tempDir();
  const { db } = openDatabase({ file: path.join(dir, 'test.sqlite'), migrationsDir: MIGRATIONS });
  return { db, dir };
}

/** Ephemeral Ed25519 keypair: private keys never live in the repo. */
function keypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }),
    sign: (text) => crypto.sign(null, Buffer.from(text), privateKey),
  };
}

function encodeKey(payloadString, signature) {
  const b64 = (buf) => Buffer.from(buf).toString('base64url');
  return `MFT1.${b64(Buffer.from(payloadString, 'utf8'))}.${b64(signature)}`;
}

function canonical(payload) {
  const order = ['v', 'kid', 'p', 'c', 'h', 'iat', 'exp', 'ed', 'id'];
  const out = {};
  for (const field of order) if (payload[field] !== undefined) out[field] = payload[field];
  return JSON.stringify(out);
}

function makeKey({ signer, product = 'test-product', hwid = 'AAAA-BBBB-CCCC-DDDD', iat = 1700000000, exp = 1900000000, edition = 'pro', id = 'T-1', customer = 'عميل تجربة' }) {
  const payload = canonical({ v: 2, kid: 'm1', p: product, c: customer, h: hwid, iat, exp, ed: edition, id });
  return encodeKey(payload, signer.sign(payload));
}

function makeApp({ product = 'test-product', edition = 'subscription', userDataDir, printPdf = null } = {}) {
  const dir = userDataDir || tempDir();
  const config = { ...loadConfig(), product, edition, isFull: edition === 'full', buildVersion: '1.0.0-test', buildEpoch: 0, root: path.join(__dirname, '..') };
  const paths = {
    root: path.join(dir, 'app'),
    dbFile: path.join(dir, 'app', 'data.sqlite'),
    licenseDir: path.join(dir, 'app', 'license'),
    backupsDir: path.join(dir, 'app', 'backups'),
    stagingDir: path.join(dir, 'app', 'updates'),
    logsDir: path.join(dir, 'app', 'logs'),
    exportDir: path.join(dir, 'app', 'exports'),
  };
  return createApp({ config, paths, migrationsDir: MIGRATIONS, printPdf });
}

module.exports = { tempDir, makeDb, keypair, makeKey, makeApp, canonical, encodeKey, MIGRATIONS };
