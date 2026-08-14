/* ============================================================
   Nebula Blog — 前台应用
   路由 / 渲染 / 主题 / 粒子 / 评论 / 搜索 / 归档
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function fmtDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return fmtDate(iso) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  async function api(path) {
    const res = await fetch(path);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || '请求失败 (' + res.status + ')');
    }
    return res.json();
  }

  function toast(msg, type) {
    const wrap = document.getElementById('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML =
      icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'spark', 18) +
      '<span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      setTimeout(() => el.remove(), 320);
    }, 2600);
  }

  /* ---------- 全局状态 ---------- */
  const state = {
    site: null,
    postsCache: {},
    page: 1,
    pages: 1,
  };

  const $ = (id) => document.getElementById(id);

  /* ---------- 站点初始化 ---------- */
  async function initSite() {
    try {
      state.site = await api('/api/site');
      const s = state.site;
      document.documentElement.style.setProperty('--accent', s.accent || '#22d3ee');
      document.title = s.siteTitle;
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.content = s.siteDescription || '';
      const kw = document.querySelector('meta[name="keywords"]');
      if (kw) kw.content = s.seoKeywords || '';
      $('brandName').textContent = s.siteTitle || 'Nebula';
      $('brandTag').textContent = 'BLOG';
      $('brandLogo').innerHTML = icon('spark', 30);
      $('footerLogo').innerHTML = icon('spark', 24);
      $('footerName').textContent = s.siteTitle || 'Nebula 星云';
      $('footerDesc').textContent = s.siteDescription || '';
      $('footerText').innerHTML =
        esc(s.footer || '') + (s.icp ? ' · ' + esc(s.icp) : '');
      // 社交
      const social = s.social || {};
      const socialHtml = [];
      if (social.github) socialHtml.push('<a href="' + esc(social.github) + '" target="_blank" rel="noopener" title="GitHub">' + icon('github', 16) + '</a>');
      if (social.twitter) socialHtml.push('<a href="' + esc(social.twitter) + '" target="_blank" rel="noopener" title="Twitter">' + icon('twitter', 16) + '</a>');
      if (social.email) socialHtml.push('<a href="mailto:' + esc(social.email) + '" title="邮箱">' + icon('mail', 16) + '</a>');
      $('footerSocial').innerHTML = socialHtml.join('');
      if (!socialHtml.length) $('footerSocial').style.display = 'none';
      // 热门分类 / 标签
      api('/api/categories').then((cats) => {
        $('footerCats').innerHTML = cats.slice(0, 4)
          .map((c) => '<a href="/category/' + encodeURIComponent(c.slug) + '">' + esc(c.name) + '</a>')
          .join('');
      }).catch(() => {});
      api('/api/tags').then((tags) => {
        $('footerTags').innerHTML = tags.slice(0, 8)
          .map((t) => '<a href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + '</a>')
          .join('');
      }).catch(() => {});
    } catch (e) {
      console.error('站点初始化失败', e);
    }
  }

  /* ---------- 主题切换 ---------- */
  function initTheme() {
    const saved = localStorage.getItem('nb_theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcon();
    $('themeToggle').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', cur);
      localStorage.setItem('nb_theme', cur);
      updateThemeIcon();
    });
  }
  function updateThemeIcon() {
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    $('themeToggle').innerHTML = icon(light ? 'moon' : 'sun', 18);
  }

  /* ---------- 搜索 / 菜单 / 返回顶部 ---------- */
  function initHeader() {
    const doSearch = () => {
      const q = $('searchInput').value.trim();
      if (q) navigate('/search?q=' + encodeURIComponent(q));
    };
    $('searchSubmit').innerHTML = icon('search', 16);
    $('searchSubmit').addEventListener('click', doSearch);
    $('searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doSearch();
    });
    $('menuBtn').innerHTML = icon('menu', 20);
    $('menuBtn').addEventListener('click', () => {
      $('mainNav').classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
      if (!$('mainNav').classList.contains('open')) return;
      if (!e.target.closest('.main-nav') && !e.target.closest('#menuBtn')) {
        $('mainNav').classList.remove('open');
      }
    });
    $('backTop').innerHTML = icon('arrowUp', 20);
    window.addEventListener('scroll', () => {
      $('backTop').classList.toggle('show', window.scrollY > 600);
      updateProgress();
    }, { passive: true });
    $('backTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* 阅读进度 */
  function updateProgress() {
    const bar = $('readingBar');
    const prog = $('readingProgress');
    if (!bar || !prog) return;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const p = h > 0 ? (window.scrollY / h) * 100 : 0;
    bar.style.width = p + '%';
  }

  /* ---------- 路由 ---------- */
  const routes = [
    { re: /^\/$/, page: 'home' },
    { re: /^\/post\/([^/]+)\/?$/, page: 'post' },
    { re: /^\/category\/([^/]+)\/?$/, page: 'category' },
    { re: /^\/tag\/([^/]+)\/?$/, page: 'tag' },
    { re: /^\/search\/?$/, page: 'search' },
    { re: /^\/archive\/?$/, page: 'archive' },
    { re: /^\/categories\/?$/, page: 'categories' },
    { re: /^\/tags\/?$/, page: 'tags' },
    { re: /^\/about\/?$/, page: 'about' },
  ];

  function matchRoute(path) {
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) return { page: r.page, param: m[1] || null };
    }
    return { page: '404' };
  }

  function navigate(path) {
    if (location.pathname + location.search === path) {
      render();
      return;
    }
    history.pushState({}, '', path);
    render();
  }

  function setNavActive(page) {
    const map = { home: 'home', archive: 'archive', categories: 'categories', tags: 'tags', about: 'about' };
    const key = map[page] || 'home';
    document.querySelectorAll('#mainNav a').forEach((a) => {
      a.classList.toggle('active', a.dataset.nav === key);
    });
  }

  async function render() {
    const main = $('main');
    const path = location.pathname;
    const { page, param } = matchRoute(path);
    setNavActive(page);
    window.scrollTo({ top: 0 });
    $('readingProgress').classList.toggle('show', page === 'post');

    try {
      if (page === 'home') await renderHome(main);
      else if (page === 'post') await renderPost(main, decodeURIComponent(param));
      else if (page === 'category') await renderList(main, 'category', decodeURIComponent(param));
      else if (page === 'tag') await renderList(main, 'tag', decodeURIComponent(param));
      else if (page === 'search') await renderSearch(main);
      else if (page === 'archive') await renderArchive(main);
      else if (page === 'categories') await renderCategories(main);
      else if (page === 'tags') await renderTags(main);
      else if (page === 'about') await renderAbout(main);
      else render404(main);
    } catch (e) {
      console.error(e);
      render404(main);
    }
  }

  /* ---------- 组件 ---------- */
  function postCard(p, i) {
    const cover = p.cover
      ? '<img src="' + esc(p.cover) + '" alt="' + esc(p.title) + '" loading="lazy">'
      : '<div class="cover-placeholder"><span>' + esc((p.title || 'N').charAt(0)) + '</span></div>';
    const cat = p.category
      ? '<a class="badge" href="/category/' + encodeURIComponent(p.category.slug) + '">' + esc(p.category.name) + '</a>'
      : '<span class="badge badge-gray">未分类</span>';
    const tags = (p.tags || []).map((t) =>
      '<a href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + '</a>'
    ).join('');
    return (
      '<article class="post-card corner" style="animation-delay:' + (i * 0.06) + 's">' +
      '<div class="post-cover"><a href="/post/' + encodeURIComponent(p.slug) + '">' + cover + '</a></div>' +
      '<div class="post-card-body">' +
      '<div class="post-meta">' + cat +
      '<span class="meta-item">' + icon('calendar', 13) + fmtDate(p.publishedAt) + '</span>' +
      '<span class="meta-item">' + icon('clock', 13) + p.reading + ' 分钟</span>' +
      '<span class="meta-item">' + icon('eye', 13) + p.views + '</span>' +
      '</div>' +
      '<h3><a href="/post/' + encodeURIComponent(p.slug) + '">' + esc(p.title) + '</a></h3>' +
      '<p class="post-excerpt">' + esc(p.excerpt || '') + '</p>' +
      (tags ? '<div class="post-tags">' + tags + '</div>' : '') +
      '</div></article>'
    );
  }

  function featuredCard(p) {
    const cover = p.cover
      ? '<img src="' + esc(p.cover) + '" alt="' + esc(p.title) + '" loading="lazy">'
      : '<div class="cover-placeholder"><span>' + esc((p.title || 'N').charAt(0)) + '</span></div>';
    return (
      '<article class="post-card featured-card corner">' +
      '<div class="post-cover"><span class="featured-flag">' + icon('spark', 12) + 'FEATURED</span>' +
      '<a href="/post/' + encodeURIComponent(p.slug) + '">' + cover + '</a></div>' +
      '<div class="post-card-body">' +
      '<div class="post-meta">' +
      (p.category ? '<a class="badge" href="/category/' + encodeURIComponent(p.category.slug) + '">' + esc(p.category.name) + '</a>' : '') +
      '<span class="meta-item">' + icon('calendar', 13) + fmtDate(p.publishedAt) + '</span>' +
      '<span class="meta-item">' + icon('clock', 13) + p.reading + ' 分钟</span>' +
      '<span class="meta-item">' + icon('eye', 13) + p.views + '</span>' +
      '</div>' +
      '<h3><a href="/post/' + encodeURIComponent(p.slug) + '">' + esc(p.title) + '</a></h3>' +
      '<p class="post-excerpt">' + esc(p.excerpt || '') + '</p>' +
      '<div class="post-tags">' +
      (p.tags || []).map((t) => '<a href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + '</a>').join('') +
      '</div>' +
      '</div></article>'
    );
  }

  function skeleton(count) {
    let html = '';
    for (let i = 0; i < count; i++) {
      html += '<div class="skeleton"><div class="sk-line w80"></div><div class="sk-line"></div><div class="sk-line w60"></div></div>';
    }
    return html;
  }

  async function renderSidebar(main) {
    const s = state.site;
    const avatar = s.avatar
      ? '<img src="' + esc(s.avatar) + '" alt="avatar">'
      : esc((s.siteTitle || 'N').charAt(0));
    let html =
      '<aside class="sidebar">' +
      '<div class="side-card about-card">' +
      '<div class="about-avatar">' + avatar + '</div>' +
      '<div class="about-name">' + esc(s.siteTitle) + '</div>' +
      '<p class="about-desc">' + esc(s.siteSubtitle || s.siteDescription || '') + '</p>' +
      '<div class="about-social" id="sideSocial">' +
      (s.social.github ? '<a href="' + esc(s.social.github) + '" target="_blank" rel="noopener" title="GitHub">' + icon('github', 15) + '</a>' : '') +
      (s.social.twitter ? '<a href="' + esc(s.social.twitter) + '" target="_blank" rel="noopener" title="Twitter">' + icon('twitter', 15) + '</a>' : '') +
      (s.social.email ? '<a href="mailto:' + esc(s.social.email) + '" title="邮箱">' + icon('mail', 15) + '</a>' : '') +
      '</div></div>' +
      '<div class="side-card"><h4>' + icon('folder', 15) + '分类</h4><div class="cat-list" id="sideCats"></div></div>' +
      '<div class="side-card"><h4>' + icon('spark', 15) + '热门文章</h4><div class="hot-list" id="sideHot"></div></div>' +
      '<div class="side-card"><h4>' + icon('tag', 15) + '标签云</h4><div class="tag-cloud" id="sideTags"></div></div>' +
      '<div class="side-card"><h4>' + icon('archive', 15) + '归档</h4><div class="arch-mini" id="sideArch"></div></div>' +
      '</aside>';
    main.insertAdjacentHTML('beforeend', html);
    // 填充数据
    api('/api/categories').then((cats) => {
      $('sideCats').innerHTML = cats.map((c) =>
        '<a class="cat-item" href="/category/' + encodeURIComponent(c.slug) + '"><span>' + esc(c.name) + '</span><span class="cat-count">' + c.count + '</span></a>'
      ).join('') || '<p class="comment-empty">暂无分类</p>';
    }).catch(() => {});
    api('/api/posts?size=5').then((r) => {
      $('sideHot').innerHTML = r.items.map((p, i) =>
        '<a class="hot-item" href="/post/' + encodeURIComponent(p.slug) + '">' +
        '<span class="hot-rank">0' + (i + 1) + '</span>' +
        '<span class="hot-title">' + esc(p.title) + '</span>' +
        '<span class="hot-views">' + icon('eye', 11) + p.views + '</span></a>'
      ).join('');
    }).catch(() => {});
    api('/api/tags').then((tags) => {
      $('sideTags').innerHTML = tags.slice(0, 14).map((t) =>
        '<a href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + '</a>'
      ).join('');
    }).catch(() => {});
    api('/api/archive').then((arch) => {
      $('sideArch').innerHTML = arch.slice(0, 6).map((a) =>
        '<a href="/archive">' + a.key + ' <span>(' + a.count + ')</span></a>'
      ).join('');
    }).catch(() => {});
  }

  function pagination(total, page, pages, base) {
    if (pages <= 1) return '';
    let html = '<div class="pagination">';
    html += '<button class="page-btn" data-pg="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>' + icon('arrowLeft', 15) + '</button>';
    const start = Math.max(1, page - 2);
    const end = Math.min(pages, page + 2);
    for (let i = start; i <= end; i++) {
      html += '<button class="page-btn' + (i === page ? ' active' : '') + '" data-pg="' + i + '">' + i + '</button>';
    }
    html += '<button class="page-btn" data-pg="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>' + icon('arrowRight', 15) + '</button>';
    html += '</div>';
    return html;
  }

  function bindPagination(container, page, pages, loadFn) {
    container.querySelectorAll('.page-btn[data-pg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pg = parseInt(btn.dataset.pg, 10);
        if (pg >= 1 && pg <= pages && pg !== page) loadFn(pg);
      });
    });
  }

  /* ---------- 页面：首页 ---------- */
  async function renderHome(main) {
    const s = state.site;
    const c = s.counts || {};
    main.innerHTML =
      '<section class="hero">' +
      '<span class="hero-eyebrow"><i class="status-dot"></i>NEBULA ENGINE v1.0 · 系统在线</span>' +
      '<h1>' + esc(s.siteTitle) + '</h1>' +
      '<p class="hero-sub">' + esc(s.siteSubtitle || '') + '</p>' +
      '<div class="hero-stats">' +
      '<div class="hero-stat">' + icon('file', 15) + '<span>文章 <b>' + c.posts + '</b></span></div>' +
      '<div class="hero-stat">' + icon('eye', 15) + '<span>浏览 <b>' + c.views + '</b></span></div>' +
      '<div class="hero-stat">' + icon('folder', 15) + '<span>分类 <b>' + c.categories + '</b></span></div>' +
      '<div class="hero-stat">' + icon('tag', 15) + '<span>标签 <b>' + c.tags + '</b></span></div>' +
      '</div>' +
      '<div class="hero-cta">' +
      '<a class="btn btn-primary" href="/archive">' + icon('terminal', 16) + '开始阅读</a>' +
      '<a class="btn btn-ghost" href="/about">' + icon('info', 16) + '关于本站</a>' +
      '</div>' +
      '<div class="hero-terminal glass">' +
      '<div class="terminal-head"><i></i><i></i><i></i><span class="terminal-title">nebula@blog: ~</span></div>' +
      '<div class="terminal-body">' +
      '<span class="t-prompt">$</span> <span class="t-cmd">npm start</span><br>' +
      '<span class="t-comment"># Nebula Engine 已启动 · 监听 3000 端口</span><br>' +
      '<span class="t-ok">✔ 系统初始化完成 · 等待你的探索</span><span class="terminal-cursor"></span>' +
      '</div></div>' +
      '</section>' +
      '<div class="layout-main"><div class="posts-col">' +
      '<div id="postList">' + skeleton(3) + '</div>' +
      '</div><div id="sideSlot"></div></div>';

    const postList = $('postList');
    const sideSlot = $('sideSlot');
    const data = await api('/api/posts?page=1&size=' + (s.postsPerPage || 8));
    state.page = data.page;
    state.pages = data.pages;
    const featured = data.items.filter((p) => p.featured).slice(0, 1);
    const rest = data.items.filter((p) => !p.featured);
    let html = '';
    featured.forEach((p) => { html += featuredCard(p); });
    html += '<div class="section-title">' + icon('layers', 18) + '最新文章</div>';
    html += '<div class="post-grid">' + rest.map(postCard).join('') + '</div>';
    html += pagination(data.total, data.page, data.pages, '/');
    postList.innerHTML = html;
    const loadMore = async (pg) => {
      postList.innerHTML = skeleton(3);
      const d = await api('/api/posts?page=' + pg + '&size=' + (s.postsPerPage || 8));
      state.page = d.page;
      state.pages = d.pages;
      let h = '';
      d.items.forEach((p, i) => { h += postCard(p, i); });
      h += pagination(d.total, d.page, d.pages, '/');
      postList.innerHTML = h;
      bindPagination(postList, d.page, d.pages, loadMore);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    bindPagination(postList, data.page, data.pages, loadMore);

    sideSlot.innerHTML = skeleton(1);
    await renderSidebar(sideSlot);
  }

  /* ---------- 页面：文章详情 ---------- */
  async function renderPost(main, slug) {
    main.innerHTML = '<div class="post-page">' + skeleton(2) + '</div>';
    const data = await api('/api/posts/' + encodeURIComponent(slug));
    document.title = data.title + ' · ' + (state.site ? state.site.siteTitle : 'Nebula');
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = (data.excerpt || '').slice(0, 150);

    const cover = data.cover
      ? '<div class="post-hero-cover"><img src="' + esc(data.cover) + '" alt="' + esc(data.title) + '"></div>'
      : '';
    const rendered = MD.render(data.content);

    let tocHtml = '';
    if (rendered.toc.length >= 3) {
      tocHtml =
        '<aside class="toc" id="tocBox"><div class="toc-title">' + icon('code', 14) + '目录</div><ul>' +
        rendered.toc.map((t, i) =>
          '<li><a href="#' + t.id + '" data-toc="' + i + '" class="lv-' + t.level + '">' + esc(t.text) + '</a></li>'
        ).join('') + '</ul></aside>';
    }

    const tagRow = (data.tags && data.tags.length)
      ? '<div class="post-tag-row"><span class="label">TAGS //</span>' +
        data.tags.map((t) => '<a class="post-tags" href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + '</a>').join('') +
        '<div class="post-share"><button class="icon-btn" id="shareBtn" title="复制链接">' + icon('link', 16) + '</button></div></div>'
      : '<div class="post-tag-row"><div class="post-share"><button class="icon-btn" id="shareBtn" title="复制链接">' + icon('link', 16) + '</button></div></div>';

    const pn = (p, isNext) =>
      '<a class="pn-card ' + (isNext ? 'next' : '') + '" href="/post/' + encodeURIComponent(p.slug) + '">' +
      '<span class="pn-icon">' + icon(isNext ? 'arrowRight' : 'arrowLeft', 18) + '</span>' +
      '<span><div class="pn-label">' + (isNext ? 'NEXT · 下一篇' : 'PREV · 上一篇') + '</div>' +
      '<div class="pn-title">' + esc(p.title) + '</div></span></a>';

    main.innerHTML =
      '<div class="post-page">' +
      '<div class="post-hero">' +
      (data.category ? '<a class="badge" href="/category/' + encodeURIComponent(data.category.slug) + '">' + esc(data.category.name) + '</a>' : '') +
      '<h1>' + esc(data.title) + '</h1>' +
      '<div class="post-hero-meta">' +
      '<span class="meta-item">' + icon('user', 14) + (state.site ? esc(state.site.siteTitle) : '站长') + '</span>' +
      '<span class="meta-item">' + icon('calendar', 14) + fmtDate(data.publishedAt) + '</span>' +
      '<span class="meta-item">' + icon('clock', 14) + data.reading + ' 分钟阅读</span>' +
      '<span class="meta-item">' + icon('eye', 14) + data.views + ' 次浏览</span>' +
      '</div>' + cover +
      (data.excerpt ? '<p class="post-excerpt-lead">' + esc(data.excerpt) + '</p>' : '') +
      '</div>' +
      '<div class="post-layout">' +
      '<article class="post-content" id="postContent">' + rendered.html + '</article>' +
      tocHtml +
      '</div>' +
      '<div class="post-bottom">' + tagRow +
      '<div class="prev-next">' +
      (data.prev ? pn(data.prev, false) : '<span></span>') +
      (data.next ? pn(data.next, true) : '<span></span>') +
      '</div>' +
      '<div class="comments" id="commentsBox"><h3>' + icon('chat', 18) + '评论 <em id="commentCount">0</em></h3>' +
      '<form class="comment-form" id="commentForm">' +
      '<input class="form-input" id="cAuthor" placeholder="昵称（必填）" maxlength="30" required>' +
      '<input class="form-input" id="cEmail" type="email" placeholder="邮箱（选填，不会公开）">' +
      '<textarea class="form-input" id="cContent" placeholder="写下你的想法…（2-2000 字）" maxlength="2000" required></textarea>' +
      '<button class="btn btn-primary" type="submit" id="cSubmit">' + icon('send', 15) + '发表评论</button>' +
      '</form><div id="commentList"><div class="comment-empty">加载中…</div></div></div>' +
      '</div></div>';

    const contentEl = $('postContent');
    MD.bindCopy(contentEl);

    // TOC 高亮
    if ($('tocBox')) {
      const links = $('tocBox').querySelectorAll('a[data-toc]');
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            links.forEach((l) => l.classList.remove('active'));
            const id = en.target.id;
            const link = $('tocBox').querySelector('a[href="#' + id + '"]');
            if (link) link.classList.add('active');
          }
        });
      }, { rootMargin: '-15% 0px -70% 0px' });
      rendered.toc.forEach((t) => {
        const el = document.getElementById(t.id);
        if (el) observer.observe(el);
      });
      $('tocBox').querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          const el = document.getElementById(a.getAttribute('href').slice(1));
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        });
      });
    }

    // 分享
    $('shareBtn').addEventListener('click', () => {
      const url = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => toast('链接已复制', 'success'));
      } else {
        toast(location.href, '');
      }
    });

    // 评论
    loadComments(data.slug);
    $('commentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const author = $('cAuthor').value.trim();
      const content = $('cContent').value.trim();
      if (!author || !content) return toast('请填写昵称和内容', 'error');
      const btn = $('cSubmit');
      btn.disabled = true;
      btn.innerHTML = icon('refresh', 15) + '提交中…';
      try {
        const r = await fetch('/api/posts/' + encodeURIComponent(data.slug) + '/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ author, email: $('cEmail').value.trim(), content }),
        });
        const res = await r.json();
        if (!r.ok) throw new Error(res.error || '提交失败');
        $('commentForm').reset();
        toast(res.message || '评论成功', 'success');
        if (res.status === 'approved') loadComments(data.slug);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = icon('send', 15) + '发表评论';
      }
    });
  }

  async function loadComments(slug) {
    const box = $('commentList');
    try {
      const r = await api('/api/posts/' + encodeURIComponent(slug) + '/comments');
      $('commentCount').textContent = r.total;
      if (!r.items.length) {
        box.innerHTML = '<div class="comment-empty">' + icon('chat', 20) + '<p style="margin-top:8px">还没有评论，来抢沙发吧～</p></div>';
        return;
      }
      box.innerHTML = r.items.map((c) =>
        '<div class="comment-item">' +
        '<div class="comment-avatar">' + esc((c.author || '客').charAt(0)) + '</div>' +
        '<div class="comment-main"><div class="comment-head">' +
        '<span class="comment-author">' + esc(c.author) + '</span>' +
        '<span class="comment-time">' + fmtDateTime(c.createdAt) + '</span></div>' +
        '<div class="comment-content">' + esc(c.content) + '</div></div></div>'
      ).join('');
    } catch (e) {
      box.innerHTML = '<div class="comment-empty">评论加载失败</div>';
    }
  }

  /* ---------- 页面：列表（分类/标签） ---------- */
  async function renderList(main, kind, param) {
    main.innerHTML = skeleton(3);
    let title, desc, data;
    if (kind === 'category') {
      const cats = await api('/api/categories');
      const cat = cats.find((c) => c.slug === param) || cats.find((c) => c.name === param);
      title = cat ? cat.name : param;
      desc = cat ? cat.description : '';
      data = await api('/api/posts?category=' + encodeURIComponent(param) + '&page=1&size=8');
    } else {
      const tags = await api('/api/tags');
      const tag = tags.find((t) => t.slug === param) || tags.find((t) => t.name === param);
      title = tag ? tag.name : param;
      desc = tag ? ('共 ' + tag.count + ' 篇文章' ) : '';
      data = await api('/api/posts?tag=' + encodeURIComponent(param) + '&page=1&size=8');
    }
    document.title = title + ' · Nebula 星云博客';
    renderListPage(main, title, desc, data, kind, param);
  }

  function renderListPage(main, title, desc, data, kind, param) {
    main.innerHTML =
      '<div class="page-head"><h1>' + (kind === 'category' ? '分类 · ' : '标签 · ') + esc(title) + '</h1>' +
      (desc ? '<p class="page-desc">' + esc(desc) + '</p>' : '') +
      '<span class="page-stat">' + icon('file', 13) + '共 ' + data.total + ' 篇文章</span></div>' +
      '<div class="layout-main"><div class="posts-col">' +
      (data.items.length
        ? '<div class="post-grid" id="listGrid">' + data.items.map(postCard).join('') + '</div>'
        : emptyState('没有找到相关文章', '换个分类或标签试试吧')) +
      '<div id="listPager">' + pagination(data.total, data.page, data.pages) + '</div>' +
      '</div><div id="sideSlot"></div></div>';

    const loadList = async (pg) => {
      const url = kind === 'category'
        ? '/api/posts?category=' + encodeURIComponent(param) + '&page=' + pg + '&size=8'
        : '/api/posts?tag=' + encodeURIComponent(param) + '&page=' + pg + '&size=8';
      const d = await api(url);
      $('listGrid').innerHTML = d.items.map(postCard).join('');
      $('listPager').innerHTML = pagination(d.total, d.page, d.pages);
      bindPagination($('listPager'), d.page, d.pages, loadList);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    bindPagination($('listPager'), data.page, data.pages, loadList);
    renderSidebar($('sideSlot'));
  }

  /* ---------- 页面：搜索 ---------- */
  async function renderSearch(main) {
    const q = new URLSearchParams(location.search).get('q') || '';
    main.innerHTML = '<div class="page-head"><h1>搜索</h1><p class="page-desc">' + icon('search', 14) + ' 关键词：<b>' + esc(q) + '</b></p></div>' + skeleton(3);
    if (!q) {
      main.innerHTML = '<div class="page-head"><h1>搜索</h1></div>' + emptyState('请输入关键词', '在站内搜索你感兴趣的内容');
      return;
    }
    const data = await api('/api/posts?q=' + encodeURIComponent(q) + '&page=1&size=10');
    document.title = '搜索「' + q + '」 · Nebula 星云博客';
    main.innerHTML =
      '<div class="page-head"><h1>搜索</h1>' +
      '<span class="page-stat">' + icon('search', 13) + '“' + esc(q) + '” · ' + data.total + ' 条结果</span></div>' +
      '<div class="layout-main"><div class="posts-col">' +
      (data.items.length
        ? '<div class="post-grid" id="listGrid">' + data.items.map(postCard).join('') + '</div>'
        : emptyState('没有找到相关文章', '试试其他关键词')) +
      '<div id="listPager">' + pagination(data.total, data.page, data.pages) + '</div>' +
      '</div><div id="sideSlot"></div></div>';
    const loadSearch = async (pg) => {
      const d = await api('/api/posts?q=' + encodeURIComponent(q) + '&page=' + pg + '&size=10');
      $('listGrid').innerHTML = d.items.map(postCard).join('');
      $('listPager').innerHTML = pagination(d.total, d.page, d.pages);
      bindPagination($('listPager'), d.page, d.pages, loadSearch);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    bindPagination($('listPager'), data.page, data.pages, loadSearch);
    renderSidebar($('sideSlot'));
  }

  /* ---------- 页面：归档 ---------- */
  async function renderArchive(main) {
    main.innerHTML = '<div class="page-head"><h1>归档</h1><span class="page-stat">' + icon('archive', 13) + 'ALL POSTS</span></div>' + skeleton(2);
    const arch = await api('/api/archive');
    const posts = await api('/api/posts?size=50');
    document.title = '归档 · Nebula 星云博客';
    const groups = {};
    posts.items.forEach((p) => {
      if (!p.publishedAt) return;
      const d = new Date(p.publishedAt);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      (groups[key] = groups[key] || []).push(p);
    });
    main.innerHTML =
      '<div class="page-head"><h1>归档</h1>' +
      '<span class="page-stat">' + icon('file', 13) + '共 ' + posts.total + ' 篇文章</span></div>' +
      '<div class="arch-timeline">' +
      Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0])).map(([key, list]) =>
        '<div class="arch-group"><div class="arch-month">' + key + ' <span class="count">' + list.length + ' 篇</span></div>' +
        '<div class="arch-list">' + list.map((p) =>
          '<a class="arch-item" href="/post/' + encodeURIComponent(p.slug) + '">' +
          '<span class="date">' + fmtDate(p.publishedAt) + '</span>' +
          '<span class="title">' + esc(p.title) + '</span>' +
          '<span class="views">' + icon('eye', 12) + p.views + '</span></a>'
        ).join('') + '</div></div>'
      ).join('') + '</div>';
  }

  /* ---------- 页面：全部分类 ---------- */
  async function renderCategories(main) {
    main.innerHTML = '<div class="page-head"><h1>分类</h1></div>' + skeleton(2);
    const cats = await api('/api/categories');
    document.title = '分类 · Nebula 星云博客';
    main.innerHTML =
      '<div class="page-head"><h1>分类</h1><span class="page-stat">' + icon('folder', 13) + '共 ' + cats.length + ' 个分类</span></div>' +
      (cats.length
        ? '<div class="all-cats">' + cats.map((c) =>
          '<a class="cat-card corner" href="/category/' + encodeURIComponent(c.slug) + '">' +
          '<h3>' + icon('folder', 17) + esc(c.name) + '</h3>' +
          '<p class="desc">' + esc(c.description || '暂无描述') + '</p>' +
          '<span class="count">' + icon('file', 12) + ' ' + c.count + ' 篇文章</span></a>'
        ).join('') + '</div>'
        : emptyState('暂无分类'));
  }

  /* ---------- 页面：全部标签 ---------- */
  async function renderTags(main) {
    main.innerHTML = '<div class="page-head"><h1>标签</h1></div>' + skeleton(2);
    const tags = await api('/api/tags');
    document.title = '标签 · Nebula 星云博客';
    main.innerHTML =
      '<div class="page-head"><h1>标签</h1><span class="page-stat">' + icon('tag', 13) + '共 ' + tags.length + ' 个标签</span></div>' +
      (tags.length
        ? '<div class="all-tags">' + tags.map((t) =>
          '<a href="/tag/' + encodeURIComponent(t.slug) + '">#' + esc(t.name) + ' <b>' + t.count + '</b></a>'
        ).join('') + '</div>'
        : emptyState('暂无标签'));
  }

  /* ---------- 页面：关于 ---------- */
  async function renderAbout(main) {
    const s = state.site;
    const c = s.counts || {};
    const avatar = s.avatar
      ? '<img src="' + esc(s.avatar) + '" alt="avatar">'
      : esc((s.siteTitle || 'N').charAt(0));
    document.title = '关于 · Nebula 星云博客';
    main.innerHTML =
      '<div class="about-page">' +
      '<div class="about-hero"><div class="about-avatar">' + avatar + '</div>' +
      '<h1>' + esc(s.siteTitle) + '</h1>' +
      '<p class="page-desc">' + esc(s.siteSubtitle || '') + '</p></div>' +
      '<div class="about-section"><h2>' + icon('spark', 17) + '关于本站</h2>' +
      '<p>' + esc(s.siteDescription || '') + '</p></div>' +
      '<div class="about-section"><h2>' + icon('dashboard', 17) + '站点数据</h2>' +
      '<div class="about-stats">' +
      '<div class="about-stat"><b>' + c.posts + '</b><span>文章</span></div>' +
      '<div class="about-stat"><b>' + c.views + '</b><span>总浏览</span></div>' +
      '<div class="about-stat"><b>' + c.tags + '</b><span>标签</span></div>' +
      '</div></div>' +
      '<div class="about-section"><h2>' + icon('terminal', 17) + '技术栈</h2>' +
      '<p>Node.js · Express · JSON 存储 · 原生前端 —— 零构建、零框架，用最朴素的方式呈现技术之美。</p></div>' +
      '</div>';
  }

  /* ---------- 404 ---------- */
  function render404(main) {
    document.title = '404 · Nebula 星云博客';
    main.innerHTML = emptyState('页面不存在 (404)', '你访问的页面可能已被移除或地址有误') +
      '<div style="text-align:center;padding-bottom:40px"><a class="btn btn-primary" href="/">返回首页</a></div>';
  }

  function emptyState(title, desc) {
    return '<div class="empty-state">' + icon('alert', 52) +
      '<h3>' + esc(title) + '</h3><p>' + esc(desc || '') + '</p></div>';
  }

  /* ---------- 启动 ---------- */
  async function boot() {
    initTheme();
    initHeader();
    NET.init($('net'));
    await initSite();
    window.addEventListener('popstate', render);
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('mailto') || href.startsWith('#')) return;
      if (href.startsWith('/') && !href.startsWith('/uploads')) {
        e.preventDefault();
        navigate(href);
      }
    });
    await render();
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
