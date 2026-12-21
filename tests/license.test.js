'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { verifyKey } = require('../electron/license/miftah/lib/verify');
const { ClockGuard } = require('../electron/license/miftah/lib/clockguard');
const { MemoryStore } = require('../electron/license/miftah/lib/stores');
const { Miftah } = require('../electron/license/miftah');
const { keypair, makeKey, tempDir } = require('./helpers');

const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, 'miftah-vectors.json'), 'utf8'));

test('shared Miftah vectors: every published case matches', () => {
  let count = 0;
  for (const item of vectors.cases) {
    const result = verifyKey({
      key: item.key,
      publicKey: vectors.publicKeyPem,
      product: vectors.product,
      hwid: vectors.hwid,
      now: item.now,
      clockTolerance: vectors.clockTolerance,
      warnDays: vectors.warnDays,
    });
    const code = result.ok ? result.code : result.code;
    assert.strictEqual(code, item.expect, `case ${item.name}`);
    count += 1;
  }
  assert.ok(count >= 10, `ran ${count} vectors`);
});

test('a key signed by another private key is rejected', () => {
  const attacker = keypair();
  const key = makeKey({ signer: attacker, product: vectors.product });
  const result = verifyKey({ key, publicKey: vectors.publicKeyPem, product: vectors.product, hwid: vectors.hwid, now: 1800000000 });
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.code, 'ERR_BAD_SIGNATURE');
});

test('editing the payload breaks the signature', () => {
  const valid = vectors.cases.find((c) => c.name === 'valid');
  const [prefix, payload, signature] = valid.key.split('.');
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  decoded.exp += 31536000;
  const tampered = `${prefix}.${Buffer.from(JSON.stringify(decoded)).toString('base64url')}.${signature}`;
  const result = verifyKey({ key: tampered, publicKey: vectors.publicKeyPem, product: vectors.product, hwid: vectors.hwid, now: valid.now });
  assert.strictEqual(result.code, 'ERR_BAD_SIGNATURE');
});

test('clock guard: forward progress is accepted, a rollback beyond tolerance is not', () => {
  const store = new MemoryStore('mem');
  const guard = new ClockGuard({ hwid: 'H', product: 'P', stores: [store], now: () => 1000 });
  assert.strictEqual(guard.check(1000).ok, true);
  assert.strictEqual(guard.check(2000).ok, true);
  const back = guard.check(2000 - 7 * 3600);
  assert.strictEqual(back.ok, false);
  assert.strictEqual(back.code, 'ERR_CLOCK');
  // Within the 6h tolerance (DST / CMOS drift) it still works.
  assert.strictEqual(guard.check(2000 - 5 * 3600).ok, true);
});

test('clock guard: editing the state record is detected', () => {
  const store = new MemoryStore('mem');
  const guard = new ClockGuard({ hwid: 'H', product: 'P', stores: [store], buildEpoch: 1000, now: () => 5000 });
  guard.check(5000);
  store.write({ t: 100, n: 1, m: 'deadbeef' });
  const result = guard.check(5000);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.code, 'ERR_STATE_TAMPER');
});

test('clock guard: a clock older than the build date is refused', () => {
  const guard = new ClockGuard({ hwid: 'H', product: 'P', stores: [new MemoryStore('m')], buildEpoch: 1_800_000_000, now: () => 1_700_000_000 });
  const result = guard.check();
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.code, 'ERR_CLOCK');
});

test('manager: activate, persist, expire and wrong-machine flow', () => {
  const dir = tempDir();
  const signer = keypair();
  const product = 'test-product';
  const hwid = 'AAAA-BBBB-CCCC-DDDD';
  const manager = new Miftah({
    product,
    publicKeyPem: signer.publicKeyPem,
    dataDir: dir,
    hwid,
    now: () => 1_800_000_000,
  });

  assert.strictEqual(manager.status().code, 'ERR_NO_KEY');

  const good = makeKey({ signer, product, hwid, iat: 1_790_000_000, exp: 1_900_000_000 });
  const activated = manager.activate(good);
  assert.strictEqual(activated.ok, true);
  const status = manager.status();
  assert.strictEqual(status.ok, true);
  assert.ok(status.daysLeft > 1000);

  const otherMachine = makeKey({ signer, product, hwid: 'ZZZZ-YYYY-XXXX-WWWW', iat: 1_790_000_000, exp: 1_900_000_000 });
  assert.strictEqual(manager.checkKey(otherMachine).code, 'ERR_HWID');

  const otherProduct = makeKey({ signer, product: 'other-product', hwid, iat: 1_790_000_000, exp: 1_900_000_000 });
  assert.strictEqual(manager.checkKey(otherProduct).code, 'ERR_WRONG_PRODUCT');

  const expired = makeKey({ signer, product, hwid, iat: 1_700_000_000, exp: 1_750_000_000 });
  assert.strictEqual(manager.checkKey(expired).code, 'ERR_EXPIRED');

  const expiring = makeKey({ signer, product, hwid, iat: 1_790_000_000, exp: 1_800_000_000 + 5 * 86400 });
  const warn = manager.checkKey(expiring);
  assert.strictEqual(warn.ok, true);
  assert.strictEqual(warn.code, 'OK_WARN_EXPIRING');
  assert.ok(warn.daysLeft <= 14);
});

test('manager: a key saved for one product does not unlock another install', () => {
  const dir = tempDir();
  const signer = keypair();
  const hwid = 'AAAA-BBBB-CCCC-DDDD';
  const key = makeKey({ signer, product: 'product-a', hwid, iat: 1_790_000_000, exp: 1_900_000_000 });
  const a = new Miftah({ product: 'product-a', publicKeyPem: signer.publicKeyPem, dataDir: dir, hwid, now: () => 1_800_000_000 });
  assert.strictEqual(a.activate(key).ok, true);
  const b = new Miftah({ product: 'product-b', publicKeyPem: signer.publicKeyPem, dataDir: dir, hwid, now: () => 1_800_000_000 });
  assert.strictEqual(b.status().code, 'ERR_WRONG_PRODUCT');
});

test('full edition never asks for a key', () => {
  const { makeApp } = require('./helpers');
  const app = makeApp({ edition: 'full' });
  const status = app.license.status();
  assert.strictEqual(status.ok, true);
  assert.strictEqual(status.code, 'OK_EDITION_FULL');
  app.close();
});
