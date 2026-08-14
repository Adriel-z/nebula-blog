'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { SECRET_FILE, TOKEN_TTL } = require('./config');

let _secret = null;

function getSecret() {
  if (_secret) return _secret;
  try {
    _secret = fs.readFileSync(SECRET_FILE, 'utf8').trim();
  } catch (e) {
    _secret = crypto.randomBytes(48).toString('hex');
    fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
    fs.writeFileSync(SECRET_FILE, _secret, 'utf8');
  }
  return _secret;
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(pw, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const hash = crypto.scryptSync(String(pw), rec.salt, 64);
  const expected = Buffer.from(rec.hash, 'hex');
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
}

function sign(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    getSecret(),
    { expiresIn: TOKEN_TTL }
  );
}

function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未登录或登录已过期' });
  }
  try {
    // 显式限定算法为 HS256，防止算法混淆攻击（如 RS256→HS256 混淆）
    req.user = jwt.verify(h.slice(7), getSecret(), { algorithms: ['HS256'] });
    next();
  } catch (e) {
    return res.status(401).json({ error: '未登录或登录已过期' });
  }
}

module.exports = { getSecret, hashPassword, verifyPassword, sign, authRequired };
