'use strict';
const express = require('express');
const router = express.Router();
const { db, save } = require('../db');
const {
  uid,
  now,
  todayKey,
  paginate,
  postSummary,
  postDetail,
  categoryWithCount,
  tagWithCount,
  publishedPosts,
} = require('../utils');

// GET /api/site — 站点公开信息
router.get('/site', (req, res) => {
  const s = db.settings;
  const posts = publishedPosts();
  res.json({
    siteTitle: s.siteTitle,
    siteSubtitle: s.siteSubtitle,
    siteDescription: s.siteDescription,
    seoKeywords: s.seoKeywords,
    footer: s.footer,
    avatar: s.avatar,
    accent: s.accent,
    social: s.social,
    icp: s.icp,
    counts: {
      posts: posts.length,
      categories: db.categories.length,
      tags: db.tags.length,
      views: posts.reduce((a, p) => a + (p.views || 0), 0),
    },
  });
});

// GET /api/posts?page=&size=&q=&category=&tag=
router.get('/posts', (req, res) => {
  let list = publishedPosts();
  const { q, category, tag, page, size } = req.query;
  if (q) {
    // 限制搜索词长度，防止超长输入造成 CPU 占用（轻微 DoS）
    const k = String(q).slice(0, 100).toLowerCase();
    list = list.filter((p) =>
      (p.title + ' ' + p.excerpt + ' ' + p.content).toLowerCase().includes(k)
    );
  }
  if (category) {
    const cid =
      db.categories.find((c) => c.slug === category)?.id || category;
    list = list.filter((p) => p.categoryId === cid);
  }
  if (tag) {
    const tid = db.tags.find((t) => t.slug === tag)?.id || tag;
    list = list.filter((p) => (p.tags || []).includes(tid));
  }
  const r = paginate(list, page, size || db.settings.postsPerPage);
  res.json({ ...r, items: r.items.map(postSummary) });
});

// GET /api/posts/:slug — 文章详情（计数 +1）
router.get('/posts/:slug', (req, res) => {
  const p = db.posts.find(
    (x) => x.slug === req.params.slug && x.status === 'published'
  );
  if (!p) return res.status(404).json({ error: '文章不存在或未发布' });
  p.views = (p.views || 0) + 1;
  const key = todayKey();
  db.dailyViews[key] = (db.dailyViews[key] || 0) + 1;
  save();
  const list = publishedPosts();
  const idx = list.findIndex((x) => x.id === p.id);
  res.json({
    ...postDetail(p),
    prev: idx > 0 ? postSummary(list[idx - 1]) : null,
    next: idx >= 0 && idx < list.length - 1 ? postSummary(list[idx + 1]) : null,
  });
});

// GET /api/posts/:slug/comments — 已通过评论
router.get('/posts/:slug/comments', (req, res) => {
  const p = db.posts.find(
    (x) => x.slug === req.params.slug && x.status === 'published'
  );
  if (!p) return res.status(404).json({ error: '文章不存在' });
  const items = db.comments
    .filter((c) => c.postId === p.id && c.status === 'approved')
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  res.json({
    items: items.map((c) => ({
      id: c.id,
      author: c.author,
      content: c.content,
      createdAt: c.createdAt,
    })),
    total: items.length,
  });
});

// POST /api/posts/:slug/comments — 发表评论（带简单限流：每 IP 每分钟 10 条）
const commentRates = new Map();
setInterval(() => commentRates.clear(), 60 * 1000).unref();
router.post('/posts/:slug/comments', (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const nowTs = Date.now();
  const windowStart = nowTs - 60 * 1000;
  const list = (commentRates.get(ip) || []).filter((t) => t > windowStart);
  if (list.length >= 10) {
    return res.status(429).json({ error: '评论过于频繁，请稍后再试' });
  }
  list.push(nowTs);
  commentRates.set(ip, list);

  const p = db.posts.find(
    (x) => x.slug === req.params.slug && x.status === 'published'
  );
  if (!p) return res.status(404).json({ error: '文章不存在' });
  const { author, email, content } = req.body || {};
  const authorName = String(author || '').trim();
  const body = String(content || '').trim();
  if (authorName.length < 2 || authorName.length > 30) {
    return res.status(400).json({ error: '昵称长度需在 2-30 个字符之间' });
  }
  if (body.length < 2 || body.length > 2000) {
    return res.status(400).json({ error: '评论内容长度需在 2-2000 个字符之间' });
  }
  const status = db.settings.commentApproval ? 'pending' : 'approved';
  db.comments.push({
    id: uid(),
    postId: p.id,
    author: authorName,
    email: String(email || '').trim(),
    content: body,
    status,
    createdAt: now(),
    ip: req.ip || '',
  });
  save();
  res.status(201).json({ ok: true, status, message: status === 'pending' ? '评论已提交，等待审核' : '评论成功' });
});

// GET /api/categories
router.get('/categories', (req, res) => {
  res.json(db.categories.map(categoryWithCount));
});

// GET /api/tags
router.get('/tags', (req, res) => {
  res.json(db.tags.map(tagWithCount));
});

// GET /api/archive — 按年月的归档
router.get('/archive', (req, res) => {
  const map = {};
  publishedPosts().forEach((p) => {
    if (!p.publishedAt) return;
    const d = new Date(p.publishedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map[key] = (map[key] || 0) + 1;
  });
  const items = Object.entries(map)
    .map(([key, count]) => {
      const [year, month] = key.split('-');
      return { year: +year, month: +month, key, count };
    })
    .sort((a, b) => b.key.localeCompare(a.key));
  res.json(items);
});

module.exports = router;
