'use strict';
/*
 * USB / flash-drive copy: find removable volumes, write one encrypted backup
 * file bound to this machine, and restore from it.
 *
 * File layout:  MAGIC(8) | headerLen(4 LE) | header JSON | iv(12) | tag(16) | ciphertext
 * Key: scrypt(passphrase + "|" + hwid, salt, 32).
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const MAGIC = Buffer.from('MFBAK1\0\0', 'binary');
const KDF = { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

function deriveKey(passphrase, salt, hwid) {
  return crypto.scryptSync(`${passphrase}|${hwid}`, salt, 32, KDF);
}

function linuxVolumes(mountsText) {
  const out = [];
  for (const line of mountsText.split('\n')) {
    const parts = line.split(' ');
    if (parts.length < 3) continue;
    const [device, mountPoint] = parts;
    if (!mountPoint.startsWith('/media/') && !mountPoint.startsWith('/run/media/') && !mountPoint.startsWith('/mnt/')) continue;
    let removable = true;
    try {
      const name = path.basename(device).replace(/\d+$/, '');
      const flag = fs.readFileSync(`/sys/block/${name}/removable`, 'utf8').trim();
      removable = flag === '1';
    } catch (error) { /* no sysfs entry: keep /media and /run/media, drop /mnt */ removable = mountPoint !== '/mnt/'; }
    if (!removable) continue;
    out.push({ path: mountPoint, label: path.basename(mountPoint), device });
  }
  return out;
}

function windowsVolumes() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      "Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | Select-Object DeviceID,VolumeName | ConvertTo-Json -Compress"],
    { encoding: 'utf8', windowsHide: true, timeout: 8000 }).trim();
    if (!out) return [];
    const parsed = JSON.parse(out);
    return (Array.isArray(parsed) ? parsed : [parsed]).map((v) => ({
      path: v.DeviceID + '\\', label: v.VolumeName || v.DeviceID, device: v.DeviceID,
    }));
  } catch (error) {
    return [];
  }
}

function macVolumes() {
  try {
    return fs.readdirSync('/Volumes')
      .filter((name) => name !== 'Macintosh HD')
      .map((name) => ({ path: path.join('/Volumes', name), label: name, device: 'disk' }));
  } catch (error) { return []; }
}

function detectVolumes({ platform = process.platform, extraPaths = [] } = {}) {
  let volumes = [];
  if (platform === 'win32') volumes = windowsVolumes();
  else if (platform === 'darwin') volumes = macVolumes();
  else {
    try { volumes = linuxVolumes(fs.readFileSync('/proc/mounts', 'utf8')); } catch (error) { volumes = []; }
  }
  for (const extra of extraPaths) {
    if (fs.existsSync(extra) && !volumes.some((v) => v.path === extra)) {
      volumes.push({ path: extra, label: path.basename(extra), device: 'manual' });
    }
  }
  return volumes;
}

function encryptBuffer(buffer, { passphrase, hwid }) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = deriveKey(passphrase, salt, hwid);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  const header = Buffer.from(JSON.stringify({
    v: 1, kdf: 'scrypt', N: KDF.N, r: KDF.r, p: KDF.p, salt: salt.toString('base64'),
    hwid, createdAt: new Date().toISOString(), source: os.hostname(),
  }), 'utf8');
  const len = Buffer.alloc(4);
  len.writeUInt32LE(header.length, 0);
  return Buffer.concat([MAGIC, len, header, iv, tag, ciphertext]);
}

function decryptBuffer(payload, { passphrase, hwid }) {
  if (payload.length < 40 || !payload.subarray(0, 8).equals(MAGIC)) return { ok: false, error: 'not_a_backup' };
  const headerLen = payload.readUInt32LE(8);
  const headerStart = 12;
  const header = JSON.parse(payload.subarray(headerStart, headerStart + headerLen).toString('utf8'));
  const ivStart = headerStart + headerLen;
  const iv = payload.subarray(ivStart, ivStart + 12);
  const tag = payload.subarray(ivStart + 12, ivStart + 28);
  const body = payload.subarray(ivStart + 28);
  if (header.hwid && hwid && header.hwid !== hwid) {
    return { ok: false, error: 'other_machine', header };
  }
  try {
    const key = deriveKey(passphrase, Buffer.from(header.salt, 'base64'), hwid);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(body), decipher.final()]);
    return { ok: true, plain, header };
  } catch (error) {
    return { ok: false, error: 'bad_passphrase', header };
  }
}

function copyToUsb({ sourceFile, volumePath, passphrase, hwid, prefix = 'backup' }) {
  const name = `${prefix}-${path.basename(sourceFile, path.extname(sourceFile))}.mfbak`;
  const target = path.join(volumePath, name);
  const payload = encryptBuffer(fs.readFileSync(sourceFile), { passphrase, hwid });
  fs.writeFileSync(target, payload);
  return { ok: true, file: target, bytes: payload.length, name };
}

function restoreFromUsb({ backupFile, passphrase, hwid, targetFile }) {
  const result = decryptBuffer(fs.readFileSync(backupFile), { passphrase, hwid });
  if (!result.ok) return result;
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, result.plain);
  return { ok: true, targetFile, bytes: result.plain.length, header: result.header };
}

module.exports = { detectVolumes, encryptBuffer, decryptBuffer, copyToUsb, restoreFromUsb, linuxVolumes, MAGIC };
