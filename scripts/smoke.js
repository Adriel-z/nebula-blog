'use strict';
/* 浏览器级冒烟测试：加载真实页面 + 真实 API（需要服务器运行在 3000 端口） */
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

function makeDom(url) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.detail ? e.detail.message || e.detail : e.message)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  vc.on('warn', () => {});
  return JSDOM.fromURL(url, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.fetch = (input, init) => fetch(new URL(String(input), window.location.href).href, init);
      window.matchMedia = window.matchMedia || function () {
        return { matches: false, addListener() {}, removeListener() {} };
      };
      window.IntersectionObserver = class {
        constructor(cb) { this.cb = cb; }
        observe() {}
        unobserve() {}
        disconnect() {}
      };
      window.scrollTo = () => {};
      window.confirm = () => true;
    },
  });
}

async function waitFor(fn, timeout = 6000, step = 120) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return true;
    await sleep(step);
  }
  return false;
}

(async () => {
  let failed = 0;
  const check = (name, cond, extra) => {
    if (cond) console.log('  ✔ ' + name + (extra ? '  ' + extra : ''));
    else { failed++; console.log('  ✘ ' + name + (extra ? '  ' + extra : '')); }
  };

  console.log('== 博客前台 ==');
  const blog = await makeDom(BASE + '/');
  const bdoc = blog.window.document;

  check('页面加载（header 渲染）', await waitFor(() => bdoc.getElementById('brandName') && bdoc.getElementById('brandName').textContent.includes('Nebula')), bdoc.getElementById('brandName') && bdoc.getElementById('brandName').textContent);
  check('Hero 渲染', await waitFor(() => bdoc.querySelector('.hero h1')));
  check('文章卡片渲染', await waitFor(() => bdoc.querySelectorAll('.post-card').length >= 4), bdoc.querySelectorAll('.post-card').length + ' 张卡片');
  check('侧栏分类渲染', await waitFor(() => bdoc.querySelectorAll('#sideCats .cat-item').length >= 3));
  check('侧栏热门文章', await waitFor(() => bdoc.querySelectorAll('#sideHot .hot-item').length >= 3));
  check('页脚渲染', await waitFor(() => bdoc.querySelector('.footer-bottom')));

  // 导航到文章详情
  const firstLink = bdoc.querySelector('.post-card h3 a');
  if (firstLink) {
    firstLink.click();
    await sleep(800);
    check('文章详情标题', await waitFor(() => bdoc.querySelector('.post-hero h1')));
    check('正文 Markdown 渲染', await waitFor(() => bdoc.querySelector('#postContent h2')), '含 h2 标题');
    check('代码块渲染', await waitFor(() => bdoc.querySelector('#postContent .code-block')));
    check('评论表单存在', !!bdoc.getElementById('commentForm'));
    check('阅读进度条显示', bdoc.getElementById('readingProgress').classList.contains('show'));
  }

  // 搜索
  blog.window.history.pushState({}, '', '/search?q=TypeScript');
  blog.window.dispatchEvent(new blog.window.PopStateEvent('popstate'));
  await sleep(800);
  check('搜索结果页', await waitFor(() => bdoc.querySelector('.page-head h1') && bdoc.querySelector('.page-head h1').textContent.includes('搜索')));
  check('搜索结果条目', await waitFor(() => bdoc.querySelectorAll('.post-card').length >= 1));

  console.log('== 后台管理 ==');
  const adm = await makeDom(BASE + '/admin/');
  const adoc = adm.window.document;

  check('登录页显示', await waitFor(() => !adoc.getElementById('loginView').classList.contains('hidden')));
  adoc.getElementById('loginUser').value = 'admin';
  adoc.getElementById('loginPass').value = 'admin123';
  adoc.getElementById('loginForm').dispatchEvent(new adm.window.Event('submit', { bubbles: true, cancelable: true }));
  check('登录成功进入后台', await waitFor(() => !adoc.getElementById('adminView').classList.contains('hidden')), 'adminView 可见');

  // 等待仪表盘渲染
  check('统计卡片渲染', await waitFor(() => adoc.querySelectorAll('.stat-card').length === 4), adoc.querySelectorAll('.stat-card').length + ' 张');
  check('折线图 canvas', await waitFor(() => !!adoc.getElementById('trendChart') && adoc.getElementById('trendChart').width > 0));
  check('待审徽章显示', await waitFor(() => adoc.querySelector('#pendingBadge') && adoc.querySelector('#pendingBadge').classList.contains('show')));

  // 文章管理页（用 pushState 模拟 hash 路由跳转，避免 jsdom 整页重载）
  function gotoAdminHash(h) {
    adm.window.history.pushState(null, '', h);
    adm.window.dispatchEvent(new adm.window.HashChangeEvent('hashchange'));
  }
  gotoAdminHash('#/posts');
  await sleep(1200);
  const contentHtml = adoc.getElementById('content') ? adoc.getElementById('content').innerHTML : '(no #content)';
  console.log('  [diag] #content 长度:', contentHtml.length, '| 前 120 字:', contentHtml.replace(/<[^>]+>/g, ' ').trim().slice(0, 120));
  check('文章列表表格', await waitFor(() => adoc.querySelectorAll('.ad-table tbody tr').length >= 5), adoc.querySelectorAll('.ad-table tbody tr').length + ' 行');

  // 写文章页
  gotoAdminHash('#/posts/new');
  await sleep(900);
  check('编辑器渲染', await waitFor(() => !!adoc.getElementById('eTitle') && !!adoc.getElementById('eContent')));
  adoc.getElementById('eTitle').value = 'jsdom 冒烟测试文章';
  adoc.getElementById('eContent').value = '# 测试标题\n\n这是**冒烟测试**内容\n\n```javascript\nconst a = 1;\n```';
  adoc.getElementById('eContent').dispatchEvent(new adm.window.Event('input', { bubbles: true }));
  await sleep(300);
  check('实时预览渲染', await waitFor(() => adoc.querySelector('#ePreview h1') && adoc.querySelector('#ePreview .code-block')));
  adoc.getElementById('eSave').click();
  check('文章创建成功（跳转列表）', await waitFor(() => adoc.location.hash.startsWith('#/posts/edit/')), 'hash=' + adoc.location.hash);
  const createdPid = (adoc.location.hash.match(/edit\/(.+)/) || [])[1];
  await sleep(600);

  // 评论页
  gotoAdminHash('#/comments');
  await sleep(900);
  check('评论审核列表', await waitFor(() => adoc.querySelectorAll('.comment-card').length >= 1));

  // 设置页
  gotoAdminHash('#/settings');
  await sleep(900);
  check('设置页渲染', await waitFor(() => !!adoc.getElementById('sTitle') && !!adoc.getElementById('sColor')));

  // 清理：删除冒烟测试文章
  if (createdPid) {
    const token = adm.window.localStorage.getItem('nb_token');
    await fetch(BASE + '/api/admin/posts/' + createdPid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
    console.log('  ✔ 已清理冒烟测试文章');
  }

  console.log('');
  const realErrors = errors.filter((e) =>
    !/favicon|fonts\.googleapis|net::ERR/i.test(e) &&
    !/Not implemented: HTMLCanvasElement's getContext/i.test(e) // jsdom 无 canvas 实现的预期限制
  );
  if (realErrors.length) {
    failed++;
    console.log('❌ 页面运行时错误 ' + realErrors.length + ' 条:');
    realErrors.slice(0, 10).forEach((e) => console.log('   ' + e));
  } else {
    console.log('✔ 无页面运行时错误');
  }

  if (failed) { console.log('\n❌ 冒烟测试发现 ' + failed + ' 处问题'); process.exit(1); }
  console.log('\n✅ 冒烟测试全部通过');
})().catch((e) => {
  console.error('冒烟测试异常:', e);
  process.exit(1);
});
