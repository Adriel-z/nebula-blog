'use strict';
const fs = require('fs');
const { DATA_DIR, DB_FILE } = require('./config');

const DEFAULT_SETTINGS = {
  siteTitle: 'Nebula 星云博客',
  siteSubtitle: '以代码为笔，绘技术星河',
  siteDescription:
    '一个充满科技气息的个人技术博客，专注于前端、后端与工程化实践。记录代码世界的每一次脉冲。',
  seoKeywords: '技术博客,前端,后端,Node.js,TypeScript,架构,性能优化',
  footer: '© 2025 Nebula Blog · 保留所有权利',
  avatar: '',
  accent: '#22d3ee',
  commentApproval: true,
  postsPerPage: 8,
  social: { github: '', twitter: '', email: '' },
  icp: '',
};

function defaults() {
  return {
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    users: [],
    categories: [],
    tags: [],
    posts: [],
    comments: [],
    dailyViews: {},
  };
}

let db;
try {
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  db = JSON.parse(raw);
  db.settings = Object.assign(
    JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    db.settings || {}
  );
  db.settings.social = Object.assign(
    { github: '', twitter: '', email: '' },
    db.settings.social || {}
  );
  db.users = db.users || [];
  db.categories = db.categories || [];
  db.tags = db.tags || [];
  db.posts = db.posts || [];
  db.comments = db.comments || [];
  db.dailyViews = db.dailyViews || {};
} catch (e) {
  db = defaults();
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function reset() {
  const fresh = defaults();
  Object.keys(db).forEach((k) => delete db[k]);
  Object.assign(db, fresh);
}

module.exports = { db, save, reset, DEFAULT_SETTINGS };
