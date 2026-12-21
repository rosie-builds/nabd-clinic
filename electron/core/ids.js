'use strict';
/*
 * ULID: sortable, globally unique ids. Sync needs ids that two machines can
 * create independently without ever colliding — autoincrement cannot do that.
 */
const crypto = require('crypto');
const ENCODING = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIME_LEN = 10;
const RANDOM_LEN = 16;

function encodeTime(now, len = TIME_LEN) {
  let time = Math.floor(now);
  let out = '';
  for (let i = len - 1; i >= 0; i -= 1) {
    out = ENCODING[time % 32] + out;
    time = Math.floor(time / 32);
  }
  return out;
}

function encodeRandom(len = RANDOM_LEN) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i += 1) out += ENCODING[bytes[i] % 32];
  return out;
}

function ulid(now = Date.now()) {
  return encodeTime(now) + encodeRandom();
}

module.exports = { ulid, encodeTime };
