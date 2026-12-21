'use strict';
/* Writes build-info.json: the version, edition and build epoch baked into this artifact. */
const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const edition = String(process.env.APP_EDITION || 'subscription').toLowerCase() === 'full' ? 'full' : 'subscription';
const version = process.env.APP_VERSION || pkg.version;
const info = {
  version,
  edition,
  buildEpoch: Math.floor(Date.now() / 1000),
  builtAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || '',
};
fs.writeFileSync(path.join(__dirname, '..', 'build-info.json'), JSON.stringify(info, null, 2));
console.log(`build-info: ${version} (${edition})`);
