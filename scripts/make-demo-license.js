'use strict';
/*
 * Demo license files for screenshots and manual tests.
 * Signed with the shared Miftah TEST key published in testdata/vectors.json —
 * never with a real private key.
 */
const fs = require('fs');
const path = require('path');

const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tests', 'miftah-vectors.json'), 'utf8'));
const outDir = path.join(__dirname, '..', 'demo', 'fixtures');
fs.mkdirSync(outDir, { recursive: true });

const keep = ['valid', 'expiring_soon', 'expired', 'other_machine', 'wrong_product', 'tampered'];
for (const item of vectors.cases) {
  if (!keep.includes(item.name)) continue;
  const file = path.join(outDir, `${item.name}.mft`);
  fs.writeFileSync(file, JSON.stringify({
    key: item.key,
    product: vectors.product,
    hwid: vectors.hwid,
    scenario: item.name,
    expect: item.expect,
    note: 'TEST key from testdata/vectors.json — not a customer license',
  }, null, 2));
  console.log(`wrote ${path.basename(file)} (${item.expect})`);
}
