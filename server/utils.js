'use strict';
const crypto = require('crypto');
const { db } = require('./db');

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const todayKey = () => now().slice(0, 10);

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function genSlug(title) {
  const s = slugify(title);
  if (s) return s;
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `post-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(
    d.getHours()
  )}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function uniqueSlug(base, excludeId, collection) {
  const list = collection || db.posts;
  let slug = base || genSlug('post');
  let i = 2;
  while (list.some((x) => x.slug === slug && x.id !== excludeId)) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

function paginate(items, page = 1, size = 10) {
  page = Math.max(1, parseInt(page, 10) || 1);
  size = Math.min(100, Math.max(1, parseInt(size, 10) || 10));
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const start = (page - 1) * size;
  return {
    items: items.slice(start, start + size),
    total,
    page,
    pages,
    size,
  };
}

function stripMarkdown(md) {
  return String(md || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*`_~\-|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function excerptOf(md, len = 160) {
  const t = stripMarkdown(md);
  return t.length > len ? t.slice(0, len) + '…' : t;
}

function readingMinutes(md) {
  const t = stripMarkdown(md);
  const cjk = (t.match(/[\u4e00-\u9fa5]/g) || []).length;
  const words = (t.match(/[a-zA-Z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 300 + words / 200));
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function findCategory(id) {
  return db.categories.find((c) => c.id === id) || null;
}

function findTag(id) {
  return db.tags.find((t) => t.id === id) || null;
}

function publishedPosts() {
  return db.posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
}

function postSummary(p) {
  const cat = findCategory(p.categoryId);
  const tags = (p.tags || []).map(findTag).filter(Boolean);
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt || excerptOf(p.content),
    cover: p.cover || '',
    views: p.views || 0,
    featured: !!p.featured,
    categoryId: p.categoryId,
    category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
    tags: tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug })),
    reading: readingMinutes(p.content),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    publishedAt: p.publishedAt,
  };
}

function postDetail(p) {
  return {
    ...postSummary(p),
    content: p.content,
    status: p.status,
  };
}

function categoryWithCount(c) {
  const count = db.posts.filter(
    (p) => p.categoryId === c.id && p.status === 'published'
  ).length;
  return { id: c.id, name: c.name, slug: c.slug, description: c.description || '', count };
}

function tagWithCount(t) {
  const count = db.posts.filter(
    (p) => p.status === 'published' && (p.tags || []).includes(t.id)
  ).length;
  return { id: t.id, name: t.name, slug: t.slug, count };
}

module.exports = {
  uid,
  now,
  todayKey,
  slugify,
  genSlug,
  uniqueSlug,
  paginate,
  stripMarkdown,
  excerptOf,
  readingMinutes,
  esc,
  findCategory,
  findTag,
  publishedPosts,
  postSummary,
  postDetail,
  categoryWithCount,
  tagWithCount,
};
