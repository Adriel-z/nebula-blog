'use strict';
/* 端到端验证脚本：node scripts/verify.js [baseUrl] */
const base = process.argv[2] || 'http://localhost:3000';

async function req(method, path, body, token) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  if (token) opts.headers.Authorization = 'Bearer ' + token;
  const res = await fetch(base + path, opts);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) {}
  return { status: res.status, data, text };
}

let failed = 0;
function check(name, cond, extra) {
  if (cond) {
    console.log('  ✔ ' + name + (extra ? '  ' + extra : ''));
  } else {
    failed++;
    console.log('  ✘ ' + name + (extra ? '  ' + extra : ''));
  }
}

(async () => {
  console.log('== 公开接口 ==');
  let r = await req('GET', '/api/site');
  check('GET /api/site', r.status === 200 && r.data.siteTitle, 'title=' + r.data.siteTitle);
  check('site.counts.posts>=5', (r.data.counts.posts || 0) >= 5);

  r = await req('GET', '/api/posts?page=1&size=5');
  check('GET /api/posts', r.status === 200 && r.data.items.length > 0, 'total=' + r.data.total);
  const slug = r.data.items[0].slug;

  r = await req('GET', '/api/posts/' + encodeURIComponent(slug));
  check('GET /api/posts/:slug', r.status === 200 && r.data.content && r.data.category, 'views=' + r.data.views);

  r = await req('GET', '/api/categories');
  check('GET /api/categories', r.status === 200 && r.data.length > 0);
  r = await req('GET', '/api/tags');
  check('GET /api/tags', r.status === 200 && r.data.length > 0);
  r = await req('GET', '/api/archive');
  check('GET /api/archive', r.status === 200 && r.data.length > 0);

  r = await req('POST', '/api/posts/' + encodeURIComponent(slug) + '/comments', { author: '验证器', content: '端到端验证评论' });
  check('POST comment', r.status === 201 && r.data.ok);

  console.log('== 认证 ==');
  r = await req('POST', '/api/auth/login', { username: 'admin', password: 'admin123' });
  check('login', r.status === 200 && r.data.token, 'user=' + (r.data.user && r.data.user.nickname));
  const token = r.data.token;

  console.log('== 管理接口 ==');
  r = await req('GET', '/api/admin/stats', undefined, token);
  check('GET /api/admin/stats', r.status === 200 && r.data.views.series.length === 14, 'posts=' + r.data.posts.total + ' pending=' + r.data.comments.pending);

  r = await req('POST', '/api/admin/posts', { title: '验证测试文章', content: '# Hi\n\n内容', status: 'published', tags: ['验证'] }, token);
  check('POST /api/admin/posts', r.status === 201, 'slug=' + r.data.slug);
  const pid = r.data.id;

  r = await req('PUT', '/api/admin/posts/' + pid, { title: '验证测试文章-改', content: '内容2', status: 'published' }, token);
  check('PUT /api/admin/posts/:id', r.status === 200);

  r = await req('GET', '/api/admin/posts?q=验证', undefined, token);
  check('GET /api/admin/posts?q=', r.status === 200 && r.data.items.some(p => p.id === pid));

  r = await req('POST', '/api/admin/categories', { name: '验证分类' }, token);
  check('POST /api/admin/categories', r.status === 201);
  const catId = r.data.id;
  r = await req('DELETE', '/api/admin/categories/' + catId, undefined, token);
  check('DELETE /api/admin/categories', r.status === 200);

  r = await req('POST', '/api/admin/tags', { name: '验证标签' }, token);
  check('POST /api/admin/tags', r.status === 201);
  const tagId = r.data.id;
  r = await req('DELETE', '/api/admin/tags/' + tagId, undefined, token);
  check('DELETE /api/admin/tags', r.status === 200);

  r = await req('GET', '/api/admin/comments?status=pending', undefined, token);
  check('GET /api/admin/comments?status=pending', r.status === 200 && r.data.items.length > 0, 'pending=' + r.data.total);
  const cid = r.data.items[0].id;
  r = await req('PATCH', '/api/admin/comments/' + cid, { status: 'approved' }, token);
  check('PATCH comment approve', r.status === 200);

  r = await req('PUT', '/api/admin/settings', { siteTitle: 'Nebula 星云博客', accent: '#22d3ee' }, token);
  check('PUT /api/admin/settings', r.status === 200 && r.data.settings.accent === '#22d3ee');

  const px = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  r = await req('POST', '/api/admin/upload', { dataUrl: 'data:image/png;base64,' + px }, token);
  check('POST /api/admin/upload', r.status === 200 && /^\/uploads\//.test(r.data.url), r.data.url);

  r = await req('DELETE', '/api/admin/posts/' + pid, undefined, token);
  check('DELETE /api/admin/posts/:id', r.status === 200);

  r = await req('GET', '/api/admin/stats');
  check('401 without token', r.status === 401);

  console.log('== 静态页面 ==');
  for (const p of ['/', '/admin', '/css/blog.css', '/js/blog-app.js', '/admin/css/admin.css', '/admin/js/admin-app.js', '/shared/md.js', '/shared/icons.js', '/shared/net.js', '/post/' + encodeURIComponent(slug)]) {
    const res = await fetch(base + p);
    check('GET ' + p, res.status === 200, res.headers.get('content-type') || '');
  }

  console.log('');
  if (failed) {
    console.log('❌ 验证完成，' + failed + ' 项失败');
    process.exit(1);
  } else {
    console.log('✅ 全部验证通过');
  }
})().catch((e) => {
  console.error('验证脚本异常:', e.message);
  process.exit(1);
});
