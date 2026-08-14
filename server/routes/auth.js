'use strict';
const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { verifyPassword, sign, authRequired } = require('../auth');

// ---- 登录失败限流（内存版）：同一 IP 连续失败 N 次后锁定 M 分钟 ----
// 可用环境变量调整：LOGIN_MAX_FAILS（失败次数）、LOGIN_LOCK_MINUTES（锁定分钟数）
// 注意：限流记录存于内存，重启服务即清零；经反向代理部署时默认按代理 IP 统计，
//       可设置 app.set('trust proxy', ...) 后按真实客户端 IP 统计（见文档安全章节）。
const LOGIN_MAX_FAILS = parseInt(process.env.LOGIN_MAX_FAILS, 10) || 5;
const LOGIN_LOCK_MS = (parseInt(process.env.LOGIN_LOCK_MINUTES, 10) || 15) * 60 * 1000;
const loginFails = new Map(); // ip -> { count, lockUntil }

function loginRateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const rec = loginFails.get(ip);
  const now = Date.now();
  if (rec && rec.lockUntil && rec.lockUntil > now) {
    const remain = Math.ceil((rec.lockUntil - now) / 60000);
    return res.status(429).json({ error: `尝试次数过多，请 ${remain} 分钟后再试` });
  }
  if (rec && rec.lockUntil && rec.lockUntil <= now) {
    loginFails.delete(ip);
  }
  req._loginIp = ip;
  next();
}

function recordLoginFail(ip) {
  const now = Date.now();
  const rec = loginFails.get(ip) || { count: 0, lockUntil: 0 };
  if (rec.lockUntil > now) return;
  rec.count += 1;
  if (rec.count >= LOGIN_MAX_FAILS) {
    rec.lockUntil = now + LOGIN_LOCK_MS;
    rec.count = 0;
  }
  loginFails.set(ip, rec);
}

function recordLoginSuccess(ip) {
  loginFails.delete(ip);
}

// 定期清理过期的限流记录，防止 Map 无限增长
setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of loginFails) {
    if (rec.lockUntil && rec.lockUntil <= now) loginFails.delete(ip);
  }
}, 10 * 60 * 1000).unref();

// POST /api/auth/login
router.post('/auth/login', loginRateLimit, (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: '请输入用户名和密码' });
  }
  const user = db.users.find((u) => u.username === String(username).trim());
  if (!user || !verifyPassword(password, user)) {
    recordLoginFail(req._loginIp);
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  recordLoginSuccess(req._loginIp);
  const token = sign(user);
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      role: user.role,
    },
  });
});

// GET /api/auth/me
router.get('/auth/me', authRequired, (req, res) => {
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  res.json({
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      role: user.role,
    },
  });
});

module.exports = router;
