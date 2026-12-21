'use strict';
/*
 * License gate for the app. FULL edition: no key needed.
 * SUBSCRIPTION edition: Miftah (Ed25519) key + HWID + clock guard.
 */
const fs = require('fs');
const path = require('path');
const { Miftah } = require('../license/miftah');
const { message } = require('../license/miftah/lib/messages');

function readPublicKey(root) {
  const file = path.join(root, 'electron', 'license', 'keys', 'public_key.pem');
  try { return fs.readFileSync(file, 'utf8'); } catch (error) { return ''; }
}

function createLicense({ config, paths, db }) {
  const publicKeyPem = readPublicKey(config.root);
  // Dev-only override so screenshots/demo runs can show an activated machine.
  const demoHwid = process.env.SYS_DEMO === '1' ? (process.env.MIFTAH_HWID || null) : null;
  const dbAdapter = {
    read() {
      const row = db.prepare("SELECT value FROM settings WHERE key = 'miftah_state'").get();
      if (!row) return null;
      try { return JSON.parse(row.value); } catch (error) { return null; }
    },
    write(record) {
      db.prepare("INSERT INTO settings (key, value) VALUES ('miftah_state', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        .run(JSON.stringify(record));
    },
  };
  const manager = new Miftah({
    product: config.product,
    publicKeyPem,
    dataDir: paths.licenseDir,
    buildEpoch: config.buildEpoch,
    dbAdapter,
    hwid: demoHwid || undefined,
  });

  const graceSeconds = Math.max(0, Number(config.graceDays ?? 1)) * 86400;

  function status() {
    if (config.isFull) {
      return {
        ok: true, code: 'OK_EDITION_FULL', edition: 'full',
        message: config.locale === 'ar' ? 'نسخة شراء كامل — مش محتاجة مفتاح' : 'Full edition — no key needed',
        hwid: manager.hwid, product: config.product,
      };
    }
    const result = manager.status();
    if (result.ok) return { ...result, edition: 'subscription' };

    // One grace day after expiry: the app still opens, but says so loudly.
    if (result.code === 'ERR_EXPIRED' && graceSeconds > 0) {
      const checked = manager.checkKey(manager.readLicenseText());
      const expiresAt = checked && checked.payload ? Number(checked.payload.exp) || 0 : 0;
      const now = Math.floor(Date.now() / 1000);
      if (expiresAt && now <= expiresAt + graceSeconds) {
        const hoursLeft = Math.max(0, Math.ceil((expiresAt + graceSeconds - now) / 3600));
        return {
          ...result,
          ok: true,
          code: 'OK_GRACE',
          daysLeft: 0,
          expiresAt,
          hoursLeft,
          edition: 'subscription',
          message: config.locale === 'ar'
            ? `انتهى الاشتراك — باقي ${hoursLeft} ساعة سماح. للتجديد يرجى التوجه للمطور.`
            : `Subscription ended — ${hoursLeft}h grace left. Contact the developer to renew.`,
        };
      }
    }
    return { ...result, edition: 'subscription' };
  }

  function activate(keyText) {
    if (config.isFull) return { ok: true, code: 'OK_EDITION_FULL', message: 'full edition' };
    const result = manager.activate(keyText);
    return result;
  }

  function info() {
    return {
      product: config.product,
      edition: config.edition,
      hwid: manager.hwid,
      hasPublicKey: Boolean(publicKeyPem),
      warningText: message('OK_WARN_EXPIRING', { days: 14 }),
    };
  }

  return { status, activate, info, manager, publicKeyPem };
}

module.exports = { createLicense };
