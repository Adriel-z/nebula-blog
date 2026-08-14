'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { authRequired } = require('../auth');
const { db, save, DEFAULT_SETTINGS } = require('../db');
const { uid, now, genSlug, uniqueSlug, categoryWithCount, tagWithCount } = require('../utils');
const { UPLOAD_DIR, MAX_UPLOAD } = require('../config');

router.use(authRequired);

// ============ 分类 ============
router.get('/categories', (req, res) => {
  res.json(db.categories.map(categoryWithCount));
});

router.post('/categories', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: '分类名称不能为空' });
  const slug = uniqueSlug(String(req.body?.slug || '').trim() || genSlug(name), null, db.categories);
  const cat = {
    id: uid(),
    name,
    slug,
    description: String(req.body?.description || '').trim(),
    createdAt: now(),
  };
  db.categories.push(cat);
  save();
  res.status(201).json({ id: cat.id, slug: cat.slug });
});

router.put('/categories/:id', (req, res) => {
  const c = db.categories.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: '分类不存在' });
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: '分类名称不能为空' });
  c.name = name;
  c.slug = uniqueSlug(String(req.body?.slug || '').trim() || genSlug(name), c.id, db.categories);
  c.description = String(req.body?.description || '').trim();
  save();
  res.json({ id: c.id, slug: c.slug });
});

router.delete('/categories/:id', (req, res) => {
  const idx = db.categories.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '分类不存在' });
  const [removed] = db.categories.splice(idx, 1);
  db.posts.forEach((p) => {
    if (p.categoryId === removed.id) p.categoryId = null;
  });
  save();
  res.json({ ok: true });
});

// ============ 标签 ============
router.get('/tags', (req, res) => {
  res.json(db.tags.map(tagWithCount));
});

router.post('/tags', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: '标签名称不能为空' });
  if (db.tags.some((t) => t.name === name)) {
    return res.status(400).json({ error: '标签已存在' });
  }
  const tag = { id: uid(), name, slug: uniqueSlug(genSlug(name), null, db.tags) };
  db.tags.push(tag);
  save();
  res.status(201).json({ id: tag.id, slug: tag.slug });
});

router.put('/tags/:id', (req, res) => {
  const t = db.tags.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: '标签不存在' });
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: '标签名称不能为空' });
  if (db.tags.some((x) => x.name === name && x.id !== t.id)) {
    return res.status(400).json({ error: '标签已存在' });
  }
  t.name = name;
  t.slug = uniqueSlug(genSlug(name), t.id, db.tags);
  save();
  res.json({ id: t.id, slug: t.slug });
});

router.delete('/tags/:id', (req, res) => {
  const idx = db.tags.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '标签不存在' });
  const [removed] = db.tags.splice(idx, 1);
  db.posts.forEach((p) => {
    p.tags = (p.tags || []).filter((tid) => tid !== removed.id);
  });
  save();
  res.json({ ok: true });
});

// ============ 评论 ============
router.get('/comments', (req, res) => {
  let list = [...db.comments];
  const { status, page, size } = req.query;
  if (['pending', 'approved', 'rejected'].includes(status)) {
    list = list.filter((c) => c.status === status);
  }
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const { items, total, pages, page: pg } = require('../utils').paginate(list, page, size || 10);
  res.json({
    total,
    page: pg,
    pages,
    items: items.map((c) => ({
      id: c.id,
      author: c.author,
      email: c.email,
      content: c.content,
      status: c.status,
      createdAt: c.createdAt,
      postId: c.postId,
      postTitle: db.posts.find((p) => p.id === c.postId)?.title || '',
      postSlug: db.posts.find((p) => p.id === c.postId)?.slug || '',
    })),
  });
});

router.patch('/comments/:id', (req, res) => {
  const c = db.comments.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: '评论不存在' });
  const status = req.body?.status;
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: '无效的状态' });
  }
  c.status = status;
  save();
  res.json({ ok: true, status });
});

router.delete('/comments/:id', (req, res) => {
  const idx = db.comments.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '评论不存在' });
  db.comments.splice(idx, 1);
  save();
  res.json({ ok: true });
});

// ============ 站点设置 ============
router.get('/settings', (req, res) => {
  const user = db.users.find((u) => u.id === req.user.id);
  res.json({
    settings: db.settings,
    account: user
      ? { username: user.username, nickname: user.nickname, role: user.role }
      : null,
  });
});

router.put('/settings', (req, res) => {
  const b = req.body || {};
  // 防御原型污染：拒绝 __proto__ / constructor / prototype 键
  for (const key of ['__proto__', 'constructor', 'prototype']) delete b[key];
  const s = db.settings;
  const str = (v) => String(v ?? '').trim();
  const num = (v, def) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 50) : def;
  };
  s.siteTitle = str(b.siteTitle) || s.siteTitle;
  s.siteSubtitle = str(b.siteSubtitle);
  s.siteDescription = str(b.siteDescription);
  s.seoKeywords = str(b.seoKeywords);
  s.footer = str(b.footer);
  s.avatar = str(b.avatar);
  s.icp = str(b.icp);
  if (/^#[0-9a-fA-F]{6}$/.test(str(b.accent))) s.accent = str(b.accent);
  s.commentApproval = b.commentApproval !== false;
  s.postsPerPage = num(b.postsPerPage, s.postsPerPage);
  s.social = {
    github: str(b.github),
    twitter: str(b.twitter),
    email: str(b.email),
  };
  // 同步更新当前用户的昵称（顶栏显示名）
  const currentUser = db.users.find((u) => u.id === req.user.id);
  if (currentUser && str(b.nickname)) {
    currentUser.nickname = str(b.nickname).slice(0, 30);
  }
  save();
  res.json({ ok: true, settings: s });
});

// ============ 修改密码 ============
router.put('/password', (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  const { verifyPassword, hashPassword } = require('../auth');
  if (!verifyPassword(oldPassword || '', user)) {
    return res.status(400).json({ error: '原密码错误' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: '新密码至少 6 位' });
  }
  Object.assign(user, hashPassword(newPassword));
  save();
  res.json({ ok: true });
});

// ============ 图片上传（base64 dataURL）============
router.post('/upload', (req, res) => {
  const { dataUrl } = req.body || {};
  if (!dataUrl || typeof dataUrl !== 'string') {
    return res.status(400).json({ error: '缺少图片数据' });
  }
  const m = dataUrl.match(/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,(.+)$/s);
  if (!m) return res.status(400).json({ error: '仅支持 png/jpg/gif/webp/svg 图片' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_UPLOAD) return res.status(400).json({ error: '图片不能超过 8MB' });
  const extMap = {
    png: 'png',
    jpg: 'jpg',
    jpeg: 'jpg',
    gif: 'gif',
    webp: 'webp',
    'svg+xml': 'svg',
  };
  const ext = extMap[m[1]] || 'png';
  // SVG 内容消毒：拦截可执行的脚本特征，防同源存储型 XSS
  if (ext === 'svg') {
    const svgText = buf.toString('utf8');
    const SVG_BLOCK =
      /<\s*(script|foreignobject|iframe|embed|object|link|meta)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|<\s*style\b|on[a-z]+\s*=/gi;
    if (SVG_BLOCK.test(svgText)) {
      return res.status(400).json({ error: 'SVG 内容包含不安全的脚本特征，已拒绝上传' });
    }
  }
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const dir = path.join(UPLOAD_DIR, ym);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${Date.now()}-${uid().slice(0, 8)}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  res.json({ ok: true, url: `/uploads/${ym}/${name}` });
});

module.exports = router;
