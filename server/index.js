'use strict';
const path = require('path');
const express = require('express');
const { PORT, PUBLIC_DIR } = require('./config');
const { db, save } = require('./db');
const { ensureSeeded } = require('./seed');

// 首次启动自动写入种子数据
if (ensureSeeded()) {
  console.log('✔ 首次启动，已写入种子数据（管理员: admin / admin123）');
}

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

// ---- 基础安全响应头 ----
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---- API 路由 ----
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/public'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/admin', require('./routes/meta'));

// ---- 静态资源 ----
app.use(
  express.static(PUBLIC_DIR, {
    extensions: ['html'],
    index: 'index.html',
    setHeaders(res, filePath) {
      // SVG 可能内联脚本：以 CSP 阻止执行（双保险，配合上传端消毒）
      if (String(filePath).toLowerCase().endsWith('.svg')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
      }
    },
  })
);

// ---- SPA 回退 ----
const ASSET_PREFIXES = ['/uploads', '/shared', '/css', '/js'];
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
  if (req.path.startsWith('/admin')) {
    // 后台资源缺失时返回 404，而不是回退到 HTML
    if (ASSET_PREFIXES.some((p) => req.path.startsWith('/admin' + p))) return next();
    return res.sendFile(path.join(PUBLIC_DIR, 'admin', 'index.html'));
  }
  if (ASSET_PREFIXES.some((p) => req.path.startsWith(p))) return next();
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// ---- 404 / 错误处理 ----
app.use('/api', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  if (req.path.startsWith('/api')) {
    return res.status(500).json({ error: '服务器内部错误' });
  }
  res.status(500).send('Internal Server Error');
});

app.listen(PORT, () => {
  const net = require('os').networkInterfaces();
  const ip = Object.values(net)
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address)[0];
  console.log('');
  console.log('  ╔════════════════════════════════════════════╗');
  console.log('  ║   Nebula Engine v1.0 — 星云博客已启动       ║');
  console.log('  ╠════════════════════════════════════════════╣');
  console.log(`  ║   前台  http://localhost:${PORT}               ║`);
  console.log(`  ║   后台  http://localhost:${PORT}/admin         ║`);
  if (ip) console.log(`  ║   局域网 http://${ip}:${PORT}               ║`);
  console.log('  ╚════════════════════════════════════════════╝');
  console.log('');
});
