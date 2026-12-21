'use strict';
const path = require('path');

/** All writable paths for one install. In tests pass a temp dir. */
function buildPaths({ userDataDir, product }) {
  const root = path.join(userDataDir, product);
  return {
    root,
    dbFile: path.join(root, 'data.sqlite'),
    licenseDir: path.join(root, 'license'),
    backupsDir: path.join(root, 'backups'),
    stagingDir: path.join(root, 'updates'),
    logsDir: path.join(root, 'logs'),
    exportDir: path.join(root, 'exports'),
  };
}

module.exports = { buildPaths };
