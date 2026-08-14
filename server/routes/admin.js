'use strict';
const express = require('express');
const router = express.Router();
const { authRequired } = require('../auth');
const { db, save } = require('../db');
const {
  uid,
  now,
  todayKey,
  paginate,
  genSlug,
  uniqueSlug,
  postSummary,
} = require('../utils');

router.use(authRequired);

// ---- 统计 ----
router.get('/stats', (req, res) => {
  const posts = db.posts;
  const comments = db.comments;
  const viewsTotal = posts.reduce((a, p) => a + (p.views || 0), 0);

  // 近 14 天访问序列
  const series = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    series.push({ date: key, count: db.dailyViews[key] || 0 });
  }
  const week = series.slice(-7).reduce((a, s) => a + s.count, 0);

  const sortByTime = (arr) =>
    [...arr].sort((a, b) => String(b.createdAt || b.publishedAt || '').localeCompare(String(a.createdAt || a.publishedAt || '')));

  res.json({
    posts: {
      total: posts.length,
      published: posts.filter((p) => p.status === 'published').length,
      drafts: posts.filter((p) => p.status === 'draft').length,
    },
    categories: db.categories.length,
    tags: db.tags.length,
    comments: {
      total: comments.length,
      pending: comments.filter((c) => c.status === 'pending').length,
      approved: comments.filter((c) => c.status === 'approved').length,
      rejected: comments.filter((c) => c.status === 'rejected').length,
    },
    views: {
      total: viewsTotal,
      today: db.dailyViews[todayKey()] || 0,
      week,
      series,
    },
    latestComments: sortByTime(comments)
      .slice(0, 5)
      .map((c) => ({
        id: c.id,
        author: c.author,
        content: c.content.slice(0, 60),
        status: c.status,
        createdAt: c.createdAt,
        postTitle: db.posts.find((p) => p.id === c.postId)?.title || '',
        postSlug: db.posts.find((p) => p.id === c.postId)?.slug || '',
      })),
    recentPosts: sortByTime(posts)
      .slice(0, 5)
      .map((p) => postSummary(p)),
    popularPosts: [...posts]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((p) => postSummary(p)),
  });
});

// ---- 文章管理 ----
router.get('/posts', (req, res) => {
  let list = [...db.posts];
  const { q, status, page, size } = req.query;
  if (q) {
    const k = String(q).toLowerCase();
    list = list.filter((p) => (p.title + ' ' + p.excerpt + ' ' + p.content).toLowerCase().includes(k));
  }
  if (status === 'published' || status === 'draft') {
    list = list.filter((p) => p.status === status);
  }
  list.sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  const r = paginate(list, page, size || 10);
  res.json({
    ...r,
    items: r.items.map((p) => ({
      ...postSummary(p),
      status: p.status,
      updatedAt: p.updatedAt,
    })),
  });
});

router.get('/posts/:id', (req, res) => {
  const p = db.posts.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: '文章不存在' });
  res.json({
    ...postSummary(p),
    content: p.content,
    status: p.status,
    tags: (p.tags || []).map((tid) => {
      const t = db.tags.find((x) => x.id === tid);
      return t ? t.name : null;
    }).filter(Boolean),
  });
});

// 解析标签：支持传 id 或名称，不存在的名称自动创建
function resolveTags(tags) {
  const out = [];
  (tags || []).forEach((t) => {
    const name = String(t || '').trim();
    if (!name) return;
    let tag = db.tags.find((x) => x.id === name) || db.tags.find((x) => x.name === name);
    if (!tag) {
      tag = { id: uid(), name, slug: uniqueSlug(genSlug(name), null, db.tags) };
      db.tags.push(tag);
    }
    if (!out.includes(tag.id)) out.push(tag.id);
  });
  return out;
}

function normalizePostInput(body, excludeId) {
  // 防御原型污染：拒绝 __proto__ / constructor / prototype 键
  for (const key of ['__proto__', 'constructor', 'prototype']) delete body[key];
  const title = String(body.title || '').trim();
  if (!title) return { error: '标题不能为空' };
  if (title.length > 100) return { error: '标题过长（最多 100 字）' };
  const content = String(body.content || '');
  const slug = uniqueSlug(String(body.slug || '').trim() || genSlug(title), excludeId);
  const status = body.status === 'published' ? 'published' : 'draft';
  return {
    title,
    slug,
    content,
    excerpt: String(body.excerpt || '').trim(),
    cover: String(body.cover || '').trim(),
    categoryId: body.categoryId || null,
    tags: resolveTags(body.tags),
    status,
    featured: !!body.featured,
  };
}

router.post('/posts', (req, res) => {
  const data = normalizePostInput(req.body || {});
  if (data.error) return res.status(400).json({ error: data.error });
  const post = {
    id: uid(),
    ...data,
    views: 0,
    createdAt: now(),
    updatedAt: now(),
    publishedAt: data.status === 'published' ? now() : null,
  };
  db.posts.push(post);
  save();
  res.status(201).json({ id: post.id, slug: post.slug });
});

router.put('/posts/:id', (req, res) => {
  const p = db.posts.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: '文章不存在' });
  const data = normalizePostInput(req.body || {}, p.id);
  if (data.error) return res.status(400).json({ error: data.error });
  Object.assign(p, data, { updatedAt: now() });
  if (p.status === 'published' && !p.publishedAt) p.publishedAt = now();
  save();
  res.json({ id: p.id, slug: p.slug });
});

router.delete('/posts/:id', (req, res) => {
  const idx = db.posts.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: '文章不存在' });
  db.posts.splice(idx, 1);
  db.comments = db.comments.filter((c) => c.postId !== req.params.id);
  save();
  res.json({ ok: true });
});

module.exports = router;
