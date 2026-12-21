'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { tempDir } = require('./helpers');
const usb = require('../electron/core/usb');

const HWID = 'AAAA-BBBB-CCCC-DDDD';

test('encrypt then decrypt round-trips a database file', () => {
  const dir = tempDir();
  const source = path.join(dir, 'data.sqlite');
  const content = Buffer.from('SQLite format 3\0' + 'x'.repeat(5000));
  fs.writeFileSync(source, content);
  const volume = path.join(dir, 'usb');
  fs.mkdirSync(volume);

  const copy = usb.copyToUsb({ sourceFile: source, volumePath: volume, passphrase: 'سر-123456', hwid: HWID });
  assert.strictEqual(copy.ok, true);
  const payload = fs.readFileSync(copy.file);
  assert.ok(!payload.includes(Buffer.from('SQLite format 3')));
  assert.ok(payload.length > content.length);

  const out = path.join(dir, 'restored.sqlite');
  const restored = usb.restoreFromUsb({ backupFile: copy.file, passphrase: 'سر-123456', hwid: HWID, targetFile: out });
  assert.strictEqual(restored.ok, true);
  assert.ok(fs.readFileSync(out).equals(content));
});

test('a wrong passphrase fails cleanly', () => {
  const dir = tempDir();
  const source = path.join(dir, 'a.bin');
  fs.writeFileSync(source, 'hello');
  const volume = path.join(dir, 'usb');
  fs.mkdirSync(volume);
  const copy = usb.copyToUsb({ sourceFile: source, volumePath: volume, passphrase: 'right-pass', hwid: HWID });
  const result = usb.restoreFromUsb({ backupFile: copy.file, passphrase: 'wrong-pass', hwid: HWID, targetFile: path.join(dir, 'out.bin') });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'bad_passphrase');
  assert.strictEqual(fs.existsSync(path.join(dir, 'out.bin')), false);
});

test('the copy is bound to the machine it was made on', () => {
  const dir = tempDir();
  const source = path.join(dir, 'a.bin');
  fs.writeFileSync(source, 'hello');
  const volume = path.join(dir, 'usb');
  fs.mkdirSync(volume);
  const copy = usb.copyToUsb({ sourceFile: source, volumePath: volume, passphrase: 'pass-123456', hwid: HWID });
  const result = usb.restoreFromUsb({ backupFile: copy.file, passphrase: 'pass-123456', hwid: 'ZZZZ-YYYY-XXXX-WWWW', targetFile: path.join(dir, 'out.bin') });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'other_machine');
});

test('a random file is not accepted as a backup', () => {
  const dir = tempDir();
  const fake = path.join(dir, 'nope.mfbak');
  fs.writeFileSync(fake, 'nope');
  const result = usb.restoreFromUsb({ backupFile: fake, passphrase: 'x', hwid: HWID, targetFile: path.join(dir, 'o') });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.error, 'not_a_backup');
});

test('removable volumes are detected from /proc/mounts', () => {
  const mounts = ['/dev/sda1 / ext4 rw 0 0', '/dev/sdb1 /media/mohamed/USB-DISK vfat rw 0 0', '/dev/sdc1 /mnt/backup ext4 rw 0 0'].join('\n');
  const volumes = usb.linuxVolumes(mounts);
  assert.ok(volumes.some((v) => v.path === '/media/mohamed/USB-DISK'));
});
