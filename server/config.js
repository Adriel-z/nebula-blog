'use strict';
const path = require('path');

const ROOT = path.join(__dirname, '..');

module.exports = {
  ROOT,
  PORT: process.env.PORT || 3000,
  DATA_DIR: path.join(ROOT, 'data'),
  DB_FILE: path.join(ROOT, 'data', 'db.json'),
  SECRET_FILE: path.join(ROOT, 'data', 'secret.json'),
  PUBLIC_DIR: path.join(ROOT, 'public'),
  UPLOAD_DIR: path.join(ROOT, 'public', 'uploads'),
  TOKEN_TTL: '7d',
  MAX_UPLOAD: 8 * 1024 * 1024, // 8MB
};
