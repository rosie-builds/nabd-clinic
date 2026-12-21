'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { tempDir, keypair } = require('./helpers');
const updater = require('../electron/core/updater');

function stage(dir, files) {
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

function manifestFor(files, version = '1.1.0') {
  return JSON.stringify({
    version, channel: 'stable', releasedAt: '2026-12-20T00:00:00Z', notes: 'تحسينات',
    files: Object.entries(files).map(([name, content]) => ({
      path: name, sha256: crypto.createHash('sha256').update(content).digest('hex'), size: Buffer.byteLength(content),
    })),
  });
}

test('a signed manifest with matching hashes is accepted', () => {
  const dir = tempDir();
  const signer = keypair();
  const files = { 'app.asar': 'binary-app-1.1.0' };
  stage(dir, files);
  const manifestText = manifestFor(files);
  const result = updater.evaluateUpdate({
    manifestText, signatureB64: signer.sign(manifestText).toString('base64url'), publicKeyPem: signer.publicKeyPem,
    currentVersion: '1.0.0', stagingDir: dir,
  });
  assert.strictEqual(result.ok, true, result.error);
  assert.strictEqual(result.to, '1.1.0');
});

test('a manifest signed by another key is refused', () => {
  const dir = tempDir();
  const signer = keypair();
  const attacker = keypair();
  const files = { 'app.asar': 'evil' };
  stage(dir, files);
  const manifestText = manifestFor(files);
  const result = updater.evaluateUpdate({
    manifestText, signatureB64: attacker.sign(manifestText).toString('base64url'), publicKeyPem: signer.publicKeyPem,
    currentVersion: '1.0.0', stagingDir: dir,
  });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'bad_signature');
});

test('swapping a staged file after signing is refused', () => {
  const dir = tempDir();
  const signer = keypair();
  const files = { 'app.asar': 'good' };
  stage(dir, files);
  const manifestText = manifestFor(files);
  const signature = signer.sign(manifestText).toString('base64url');
  fs.writeFileSync(path.join(dir, 'app.asar'), 'swapped');
  const result = updater.evaluateUpdate({ manifestText, signatureB64: signature, publicKeyPem: signer.publicKeyPem, currentVersion: '1.0.0', stagingDir: dir });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'hash_mismatch');
});

test('an equal or older version is not offered', () => {
  const dir = tempDir();
  const signer = keypair();
  const files = { 'app.asar': 'same' };
  stage(dir, files);
  const manifestText = manifestFor(files, '1.0.0');
  const result = updater.evaluateUpdate({ manifestText, signatureB64: signer.sign(manifestText).toString('base64url'), publicKeyPem: signer.publicKeyPem, currentVersion: '1.0.0', stagingDir: dir });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'already_latest');
});

test('path traversal in the manifest is refused', () => {
  const signer = keypair();
  const manifestText = JSON.stringify({ version: '2.0.0', files: [{ path: '../../etc/passwd', sha256: 'x' }] });
  const result = updater.evaluateUpdate({ manifestText, signatureB64: signer.sign(manifestText).toString('base64url'), publicKeyPem: signer.publicKeyPem, currentVersion: '1.0.0', stagingDir: tempDir() });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'manifest_file_entry_invalid');
});

test('version comparison works across segment counts', () => {
  assert.strictEqual(updater.compareVersions('1.2.0', '1.10.0'), -1);
  assert.strictEqual(updater.compareVersions('1.0.10', '1.0.9'), 1);
  assert.strictEqual(updater.compareVersions('2.0', '2.0.0'), 0);
});
