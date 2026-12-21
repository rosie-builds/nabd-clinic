'use strict';
/*
 * Self-update with a signed manifest.
 *
 * manifest.json (exact bytes are what gets signed):
 *   { "version":"1.2.0", "channel":"stable", "releasedAt":"...", "notes":"...",
 *     "files":[{"path":"app.asar","sha256":"...","size":123}],
 *     "installer":"Setup-1.2.0.exe" }
 * manifest.sig = base64url(Ed25519(manifest bytes))
 *
 * The app refuses anything it cannot verify: no signature, bad signature,
 * wrong key, hash mismatch, or a version that is not newer.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function verifySignature({ manifestText, signatureB64, publicKeyPem }) {
  let signature;
  try {
    signature = Buffer.from(String(signatureB64).trim().replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  } catch (error) {
    return { ok: false, error: 'bad_signature_encoding' };
  }
  if (signature.length !== 64) return { ok: false, error: 'bad_signature_length' };
  try {
    const key = crypto.createPublicKey({ key: publicKeyPem, format: 'pem' });
    const ok = crypto.verify(null, Buffer.from(manifestText, 'utf8'), key, signature);
    return ok ? { ok: true } : { ok: false, error: 'bad_signature' };
  } catch (error) {
    return { ok: false, error: 'bad_public_key' };
  }
}

function compareVersions(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

function parseManifest(manifestText) {
  const manifest = JSON.parse(manifestText);
  if (!manifest || typeof manifest.version !== 'string') throw new Error('manifest_version_missing');
  if (!Array.isArray(manifest.files)) throw new Error('manifest_files_missing');
  for (const file of manifest.files) {
    if (typeof file.path !== 'string' || typeof file.sha256 !== 'string' || file.path.includes('..')) {
      throw new Error('manifest_file_entry_invalid');
    }
  }
  return manifest;
}

/** Full gate: signature -> parse -> version -> hashes. */
function evaluateUpdate({ manifestText, signatureB64, publicKeyPem, currentVersion, stagingDir }) {
  const signature = verifySignature({ manifestText, signatureB64, publicKeyPem });
  if (!signature.ok) return { ok: false, error: signature.error };
  let manifest;
  try { manifest = parseManifest(manifestText); } catch (error) { return { ok: false, error: error.message }; }
  const comparison = compareVersions(manifest.version, currentVersion);
  if (comparison <= 0) return { ok: false, error: 'already_latest', manifest, currentVersion };
  const files = [];
  for (const file of manifest.files) {
    const local = path.join(stagingDir, file.path);
    if (!fs.existsSync(local)) return { ok: false, error: 'missing_file', file: file.path, manifest };
    const bytes = fs.readFileSync(local);
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    if (hash !== file.sha256.toLowerCase()) return { ok: false, error: 'hash_mismatch', file: file.path, manifest };
    if (file.size && Number(file.size) !== bytes.length) return { ok: false, error: 'size_mismatch', file: file.path, manifest };
    files.push({ path: file.path, sha256: hash, size: bytes.length });
  }
  return { ok: true, manifest, files, from: currentVersion, to: manifest.version };
}

/** What happens on restart, per platform — kept explicit so it is auditable. */
function applyPlan(manifest, { platform = process.platform } = {}) {
  if (platform === 'win32') {
    return { action: 'run_installer', command: manifest.installer || null, args: ['/S'], restart: true };
  }
  if (platform === 'darwin') return { action: 'open_dmg', command: manifest.installer || null, restart: true };
  return { action: 'replace_files', files: manifest.files.map((f) => f.path), restart: true };
}

module.exports = { verifySignature, compareVersions, parseManifest, evaluateUpdate, applyPlan };
