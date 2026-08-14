/* ============================================================
   Nebula Admin — 管理平台应用
   登录 / 路由 / 仪表盘 / 文章 / 分类 / 标签 / 评论 / 设置
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function fmtDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return fmtDate(iso) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function toast(msg, type) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML = icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info', 18) + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      setTimeout(() => el.remove(), 320);
    }, 2600);
  }

  function skeleton(count) {
    let h = '';
    for (let i = 0; i < count; i++) {
      h += '<div class="ad-card" style="margin-bottom:14px"><div class="sk-line w60"></div><div class="sk-line"></div><div class="sk-line w80"></div></div>';
    }
    return h;
  }

  function emptyState(title, desc) {
    return '<div class="empty-state">' + icon('alert', 44) +
      '<h3>' + esc(title) + '</h3><p>' + esc(desc || '') + '</p></div>';
  }

  /* ---------- API ---------- */
  let token = localStorage.getItem('nb_token') || '';
  let currentUser = null;

  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign({}, opts.headers || {});
    if (token) headers.Authorization = 'Bearer ' + token;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : undefined,
    });
    if (res.status === 401) {
      logout('登录已过期，请重新登录');
      throw new Error('未授权');
    }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || '请求失败 (' + res.status + ')');
    return data;
  }

  function logout(msg) {
    token = '';
    currentUser = null;
    localStorage.removeItem('nb_token');
    localStorage.removeItem('nb_user');
    showLogin();
    if (msg) toast(msg, 'error');
  }

  /* ---------- 视图切换 ---------- */
  function showLogin() {
    $('loginView').classList.remove('hidden');
    $('adminView').classList.add('hidden');
  }
  function showAdmin() {
    $('loginView').classList.add('hidden');
    $('adminView').classList.remove('hidden');
  }

  /* ---------- 登录 ---------- */
  function initLogin() {
    $('loginLogo').innerHTML = icon('spark', 52);
    $('loginUserIcon').innerHTML = icon('user', 16);
    $('loginPassIcon').innerHTML = icon('lock', 16);
    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('loginUser').value.trim();
      const password = $('loginPass').value;
      const btn = $('loginBtn');
      $('loginTip').textContent = '';
      if (!username || !password) {
        $('loginTip').textContent = '请输入用户名和密码';
        return;
      }
      btn.disabled = true;
      btn.textContent = '验证中…';
      try {
        const data = await api('/api/auth/login', { method: 'POST', body: { username, password } });
        token = data.token;
        currentUser = data.user;
        localStorage.setItem('nb_token', token);
        localStorage.setItem('nb_user', JSON.stringify(data.user));
        toast('欢迎回来，' + data.user.nickname, 'success');
        showAdmin();
        initShell();
        router();
      } catch (err) {
        $('loginTip').textContent = err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '登 录';
      }
    });
    // Enter 快捷提交
    $('loginPass').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('loginForm').requestSubmit();
    });
  }

  /* ---------- 侧栏 / 顶栏 ---------- */
  const NAV_ITEMS = [
    { route: 'dashboard', label: '仪表盘', icon: 'dashboard' },
    { route: 'posts', label: '文章管理', icon: 'file' },
    { route: 'posts-new', label: '写文章', icon: 'edit' },
    { route: 'categories', label: '分类管理', icon: 'folder' },
    { route: 'tags', label: '标签管理', icon: 'tag' },
    { route: 'comments', label: '评论审核', icon: 'chat', badge: true },
    { route: 'settings', label: '站点设置', icon: 'gear' },
  ];

  const TITLES = {
    dashboard: '仪表盘',
    posts: '文章管理',
    'posts-new': '写文章',
    'posts-edit': '编辑文章',
    categories: '分类管理',
    tags: '标签管理',
    comments: '评论审核',
    settings: '站点设置',
  };

  function initShell() {
    $('sideLogo').innerHTML = icon('spark', 26);
    $('sideToggle').innerHTML = icon('menu', 18);
    $('viewSite').innerHTML = icon('external', 15) + '查看博客';
    $('logoutBtn').innerHTML = icon('logout', 15) + '退出登录';
    $('sideToggle').addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        $('sidebar').classList.toggle('open');
      } else {
        document.body.classList.toggle('sidebar-collapsed');
      }
    });
    $('logoutBtn').addEventListener('click', () => logout());

    // 渲染导航
    $('sideNav').innerHTML = NAV_ITEMS.map((n) =>
      '<a href="#/' + n.route + '" data-route="' + n.route + '">' +
      icon(n.icon, 17) + '<span>' + n.label + '</span>' +
      (n.badge ? '<span class="nav-badge" id="pendingBadge"></span>' : '') +
      '</a>'
    ).join('');

    // 用户信息
    const u = currentUser || JSON.parse(localStorage.getItem('nb_user') || 'null');
    if (u) {
      $('userName').textContent = u.nickname || u.username;
      $('userAvatar').textContent = (u.nickname || u.username || 'A').charAt(0);
    }
    refreshPendingBadge();
  }

  async function refreshPendingBadge() {
    try {
      const stats = await api('/api/admin/stats');
      const badge = $('pendingBadge');
      if (badge) {
        const n = stats.comments.pending;
        badge.textContent = n > 99 ? '99+' : n;
        badge.classList.toggle('show', n > 0);
      }
    } catch (e) {}
  }

  function setActiveRoute(route) {
    document.querySelectorAll('#sideNav a[data-route]').forEach((a) => {
      a.classList.toggle('active', a.dataset.route === route);
    });
  }

  /* ---------- 路由 ---------- */
  async function router() {
    const hash = location.hash || '#/dashboard';
    const parts = hash.replace(/^#\//, '').split('/');
    const route = parts[0] || 'dashboard';
    const content = $('content');
    let title = TITLES[route] || '仪表盘';
    $('topbarTitle').textContent = title;

    if (route === 'dashboard') {
      setActiveRoute('dashboard');
      await pageDashboard(content);
    } else if (route === 'posts-new' || (route === 'posts' && parts[1] === 'new')) {
      setActiveRoute('posts-new');
      await pageEditor(content, null);
    } else if (route === 'posts') {
      setActiveRoute('posts');
      await pagePosts(content);
    } else if (route === 'posts-edit' || (route === 'posts' && parts[1] === 'edit')) {
      setActiveRoute('posts');
      await pageEditor(content, parts[2]);
    } else if (route === 'categories') {
      setActiveRoute('categories');
      await pageCategories(content);
    } else if (route === 'tags') {
      setActiveRoute('tags');
      await pageTags(content);
    } else if (route === 'comments') {
      setActiveRoute('comments');
      await pageComments(content);
    } else if (route === 'settings') {
      setActiveRoute('settings');
      await pageSettings(content);
    } else {
      location.hash = '#/dashboard';
    }
  }

  /* ================= 仪表盘 ================= */
  async function pageDashboard(el) {
    el.innerHTML = skeleton(2);
    const stats = await api('/api/admin/stats');
    const statusBadge = (s) =>
      s === 'published' ? '<span class="badge badge-green">已发布</span>'
      : s === 'draft' ? '<span class="badge badge-orange">草稿</span>'
      : '<span class="badge badge-gray">' + esc(s) + '</span>';

    el.innerHTML =
      '<div class="stat-grid">' +
      statCard('file', '文章总数', stats.posts.total, stats.posts.published + ' 已发布 · ' + stats.posts.drafts + ' 草稿', '') +
      statCard('eye', '总浏览量', stats.views.total, '今日 ' + stats.views.today + ' · 本周 ' + stats.views.week, '') +
      statCard('chat', '评论总数', stats.comments.total, stats.comments.pending + ' 待审核', 'orange') +
      statCard('folder', '分类 / 标签', stats.categories, stats.tags + ' 个标签', 'purple') +
      '</div>' +
      '<div class="dash-grid">' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('dashboard', 17) + '访问趋势（近 14 天）</div>' +
      '<div class="chart-box"><canvas id="trendChart"></canvas></div></div>' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('chat', 17) + '最新评论</div><div id="dashComments"></div></div>' +
      '</div>' +
      '<div class="dash-grid-2">' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('file', 17) + '最近文章</div><div id="dashPosts"></div></div>' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('spark', 17) + '热门文章</div><div id="dashHot"></div></div>' +
      '</div>';

    drawTrend($('trendChart'), stats.views.series);

    $('dashComments').innerHTML = stats.latestComments.length
      ? stats.latestComments.map((c) =>
        '<div class="list-line">' +
        '<span class="badge ' + (c.status === 'pending' ? 'badge-orange' : c.status === 'approved' ? 'badge-green' : 'badge-gray') + '">' +
        (c.status === 'pending' ? '待审' : c.status === 'approved' ? '通过' : '拒绝') + '</span>' +
        '<span class="list-title" title="' + esc(c.content) + '">' + esc(c.content) + '</span>' +
        '<span class="list-meta">' + esc(c.author) + '</span></div>'
      ).join('')
      : emptyState('暂无评论');

    $('dashPosts').innerHTML = stats.recentPosts.length
      ? stats.recentPosts.map((p) =>
        '<div class="list-line">' + statusBadge(p.status) +
        '<a class="list-title" href="#/posts/edit/' + p.id + '">' + esc(p.title) + '</a>' +
        '<span class="list-meta">' + fmtDate(p.updatedAt) + '</span></div>'
      ).join('')
      : emptyState('暂无文章');

    $('dashHot').innerHTML = stats.popularPosts.length
      ? stats.popularPosts.map((p, i) =>
        '<div class="list-line">' +
        '<span class="mono" style="color:var(--accent);font-weight:700;width:22px">' + (i + 1) + '</span>' +
        '<a class="list-title" href="#/posts/edit/' + p.id + '">' + esc(p.title) + '</a>' +
        '<span class="list-meta">' + icon('eye', 12) + ' ' + p.views + '</span></div>'
      ).join('')
      : emptyState('暂无数据');
  }

  function statCard(iconName, label, num, sub, variant) {
    return '<div class="stat-card">' +
      '<div class="stat-icon ' + (variant || '') + '">' + icon(iconName, 22) + '</div>' +
      '<div><div class="stat-num">' + num + '</div>' +
      '<div class="stat-label">' + esc(label) + '</div>' +
      '<div class="stat-sub">' + esc(sub) + '</div></div></div>';
  }

  /* 折线图 */
  function drawTrend(canvas, series) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; // 无 canvas 环境（如测试）直接跳过
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth || 400;
    const H = canvas.clientHeight || 240;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const pad = { l: 34, r: 12, t: 14, b: 26 };
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#22d3ee';
    const accent2 = getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim() || '#8b5cf6';
    const max = Math.max.apply(null, series.map((s) => s.count).concat([1]));
    const values = series.map((s) => s.count);
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const px = (i) => pad.l + (values.length <= 1 ? iw / 2 : (i / (values.length - 1)) * iw);
    const py = (v) => pad.t + ih - (v / max) * ih;

    // 网格
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const y = pad.t + (ih / 4) * g;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(W - pad.r, y);
      ctx.stroke();
    }
    // Y 轴刻度
    ctx.fillStyle = '#8b98ad';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let g = 0; g <= 4; g++) {
      const v = Math.round((max / 4) * (4 - g));
      ctx.fillText(String(v), pad.l - 7, pad.t + (ih / 4) * g);
    }

    // 渐变填充
    const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
    grad.addColorStop(0, hexA(accent, 0.32));
    grad.addColorStop(1, hexA(accent, 0.02));
    ctx.beginPath();
    values.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
    ctx.lineTo(px(values.length - 1), py(values[values.length - 1] || 0));
    ctx.lineTo(px(values.length - 1), H - pad.b);
    ctx.lineTo(px(0), H - pad.b);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 折线
    ctx.beginPath();
    values.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
    const lineGrad = ctx.createLinearGradient(0, 0, W, 0);
    lineGrad.addColorStop(0, accent);
    lineGrad.addColorStop(1, accent2);
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 数据点 + 悬停
    const pts = values.map((v, i) => ({ x: px(i), y: py(v), v }));
    pts.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#0a0f1c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // X 轴日期
    ctx.fillStyle = '#8b98ad';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const step = Math.max(1, Math.floor(series.length / 7));
    series.forEach((s, i) => {
      if (i % step === 0) {
        ctx.fillText(s.date.slice(5), px(i), H - pad.b + 8);
      }
    });

    // tooltip
    let hover = -1;
    const tip = document.createElement('div');
    tip.style.cssText = 'position:absolute;pointer-events:none;background:#0d1424;border:1px solid ' + accent + ';color:#e6edf7;padding:5px 10px;border-radius:8px;font:11px "JetBrains Mono",monospace;display:none;z-index:5;box-shadow:0 0 16px rgba(34,211,238,.25)';
    canvas.parentNode.appendChild(tip);

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      let found = -1;
      pts.forEach((p, i) => {
        if (Math.abs(mx - p.x) < 22) found = i;
      });
      ctx.clearRect(0, 0, W, H);
      drawTrendStatic();
      if (found >= 0) {
        const p = pts[found];
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = hexA(accent, 0.25);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        tip.style.display = 'block';
        tip.style.left = Math.min(Math.max(p.x - 40, 0), rect.width - 90) + 'px';
        tip.style.top = (p.y - 44) + 'px';
        tip.innerHTML = series[found].date + ' · ' + p.v + ' 次';
      } else {
        tip.style.display = 'none';
      }
    });
    canvas.addEventListener('mouseleave', () => {
      tip.style.display = 'none';
      ctx.clearRect(0, 0, W, H);
      drawTrendStatic();
    });

    function drawTrendStatic() {
      // 重新绘制基础内容（省略 tooltip 高亮）
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = pad.t + (ih / 4) * g;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
      }
      ctx.fillStyle = '#8b98ad';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let g = 0; g <= 4; g++) {
        ctx.fillText(String(Math.round((max / 4) * (4 - g))), pad.l - 7, pad.t + (ih / 4) * g);
      }
      const grad2 = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
      grad2.addColorStop(0, hexA(accent, 0.32));
      grad2.addColorStop(1, hexA(accent, 0.02));
      ctx.beginPath();
      values.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
      ctx.lineTo(px(values.length - 1), H - pad.b);
      ctx.lineTo(px(0), H - pad.b);
      ctx.closePath();
      ctx.fillStyle = grad2;
      ctx.fill();
      ctx.beginPath();
      values.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
      const lg = ctx.createLinearGradient(0, 0, W, 0);
      lg.addColorStop(0, accent); lg.addColorStop(1, accent2);
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      pts.forEach((p) => {
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = accent; ctx.fill();
        ctx.strokeStyle = '#0a0f1c'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      ctx.fillStyle = '#8b98ad';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      series.forEach((s, i) => {
        if (i % step === 0) ctx.fillText(s.date.slice(5), px(i), H - pad.b + 8);
      });
    }

    function hexA(hex, a) {
      const h = hex.replace('#', '');
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    }
  }

  /* ================= 文章管理 ================= */
  let postsQuery = { q: '', status: '', page: 1 };

  async function pagePosts(el) {
    const data = await api('/api/admin/posts?page=' + postsQuery.page + '&size=10&q=' + encodeURIComponent(postsQuery.q) + '&status=' + postsQuery.status);
    el.innerHTML =
      '<div class="toolbar">' +
      '<div class="input-wrap"><span class="input-icon">' + icon('search', 15) + '</span>' +
      '<input id="postSearch" class="form-input" style="padding-left:40px" placeholder="搜索标题 / 内容…" value="' + esc(postsQuery.q) + '"></div>' +
      '<select id="postStatus" class="form-select">' +
      '<option value="" ' + (postsQuery.status === '' ? 'selected' : '') + '>全部状态</option>' +
      '<option value="published" ' + (postsQuery.status === 'published' ? 'selected' : '') + '>已发布</option>' +
      '<option value="draft" ' + (postsQuery.status === 'draft' ? 'selected' : '') + '>草稿</option>' +
      '</select>' +
      '<span class="spacer"></span>' +
      '<a class="btn btn-primary" href="#/posts/new">' + icon('plus', 15) + '写文章</a>' +
      '</div>' +
      '<div class="ad-table-wrap"><table class="ad-table">' +
      '<thead><tr><th>文章</th><th>分类</th><th>标签</th><th>状态</th><th>浏览</th><th>更新</th><th style="text-align:right">操作</th></tr></thead>' +
      '<tbody>' + (data.items.length ? data.items.map(postRow).join('') :
        '<tr><td colspan="7">' + emptyState('暂无文章', '点击右上角「写文章」开始创作') + '</td></tr>') +
      '</tbody></table></div>' +
      '<div id="postPager">' + pagination(data.page, data.pages) + '</div>';

    const searchInput = $('postSearch');
    let timer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        postsQuery.q = searchInput.value.trim();
        postsQuery.page = 1;
        pagePosts(el);
      }, 400);
    });
    $('postStatus').addEventListener('change', (e) => {
      postsQuery.status = e.target.value;
      postsQuery.page = 1;
      pagePosts(el);
    });
    bindPager('postPager', data.page, data.pages, (pg) => {
      postsQuery.page = pg;
      pagePosts(el);
    });
    el.querySelectorAll('.del-post').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        confirmModal('删除文章', '确定要删除这篇文章吗？此操作不可恢复。', async () => {
          try {
            await api('/api/admin/posts/' + id, { method: 'DELETE' });
            toast('文章已删除', 'success');
            pagePosts(el);
          } catch (e) { toast(e.message, 'error'); }
        });
      });
    });
  }

  function postRow(p) {
    const thumb = p.cover
      ? '<img src="' + esc(p.cover) + '" alt="">'
      : esc((p.title || 'N').charAt(0));
    const status = p.status === 'published'
      ? '<span class="badge badge-green">已发布</span>'
      : '<span class="badge badge-orange">草稿</span>';
    return '<tr>' +
      '<td><div style="display:flex;align-items:center;gap:12px">' +
      '<div class="thumb">' + thumb + '</div>' +
      '<a class="cell-title" href="#/posts/edit/' + p.id + '">' + esc(p.title) + '</a></div></td>' +
      '<td>' + (p.category ? '<span class="badge badge-cyan">' + esc(p.category.name) + '</span>' : '<span class="badge badge-gray">未分类</span>') + '</td>' +
      '<td>' + (p.tags || []).slice(0, 2).map((t) => '<span class="badge badge-purple" style="margin-right:4px">#' + esc(t.name) + '</span>').join('') + (p.tags && p.tags.length > 2 ? '<span class="badge badge-gray">+' + (p.tags.length - 2) + '</span>' : '') + '</td>' +
      '<td>' + status + '</td>' +
      '<td class="mono">' + p.views + '</td>' +
      '<td class="mono" style="color:var(--text-dim)">' + fmtDate(p.updatedAt) + '</td>' +
      '<td><div class="row-actions">' +
      '<a class="act-btn" href="#/posts/edit/' + p.id + '" title="编辑">' + icon('edit', 14) + '</a>' +
      '<button class="act-btn danger del-post" data-id="' + p.id + '" title="删除">' + icon('trash', 14) + '</button>' +
      '</div></td></tr>';
  }

  function pagination(page, pages) {
    if (pages <= 1) return '';
    let h = '<div class="pagination">';
    h += '<button class="page-btn" data-pg="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>' + icon('arrowLeft', 14) + '</button>';
    for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) {
      h += '<button class="page-btn' + (i === page ? ' active' : '') + '" data-pg="' + i + '">' + i + '</button>';
    }
    h += '<button class="page-btn" data-pg="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>' + icon('arrowRight', 14) + '</button>';
    h += '</div>';
    return h;
  }

  function bindPager(id, page, pages, fn) {
    const box = $(id);
    if (!box) return;
    box.querySelectorAll('.page-btn[data-pg]').forEach((b) => {
      b.addEventListener('click', () => {
        const pg = parseInt(b.dataset.pg, 10);
        if (pg >= 1 && pg <= pages && pg !== page) fn(pg);
      });
    });
  }

  /* ================= 编辑器 ================= */
  let editorState = { id: null, tags: [], dirty: false };

  async function pageEditor(el, id) {
    editorState = { id: id || null, tags: [], dirty: false };
    let post = null;
    if (id) {
      post = await api('/api/admin/posts/' + id);
      editorState.tags = (post.tags || []).slice();
    }
    $('topbarTitle').textContent = id ? '编辑文章' : '写文章';

    const cats = await api('/api/admin/categories');
    const catOptions = '<option value="">未分类</option>' + cats.map((c) =>
      '<option value="' + c.id + '" ' + (post && post.categoryId === c.id ? 'selected' : '') + '>' + esc(c.name) + '</option>'
    ).join('');
    const coverUrl = post && post.cover ? post.cover : '';

    el.innerHTML =
      '<div class="editor-wrap">' +
      '<input id="eTitle" class="editor-title-input" placeholder="输入文章标题…" value="' + esc(post ? post.title : '') + '">' +
      '<div class="editor-meta">' +
      '<div class="field"><label>分类</label><select id="eCategory" class="form-select">' + catOptions + '</select></div>' +
      '<div class="field"><label>Slug（留空自动生成）</label><input id="eSlug" class="form-input mono" placeholder="article-slug" value="' + esc(post ? post.slug : '') + '"></div>' +
      '<div class="field"><label>标签（回车添加）</label><input id="eTagInput" class="form-input" placeholder="输入后按回车"><div class="tag-chips" id="eTags"></div></div>' +
      '<div class="field"><label>封面</label><div class="cover-preview">' +
      '<div class="cover-thumb" id="coverThumb" data-url="' + esc(coverUrl) + '">' + (coverUrl ? '<img src="' + esc(coverUrl) + '">' : esc('封面')) + '</div>' +
      '<div class="cover-actions">' +
      '<button class="btn btn-ghost btn-sm" id="eCoverBtn">' + icon('upload', 13) + '上传</button>' +
      '<input type="file" id="eCoverFile" accept="image/*" style="display:none">' +
      '<button class="btn btn-danger btn-sm" id="eCoverClear" style="' + (coverUrl ? '' : 'display:none') + '">' + icon('trash', 12) + '清除</button>' +
      '</div></div></div>' +
      '<div class="field"><label>摘要（留空自动截取）</label><textarea id="eExcerpt" class="form-textarea" rows="2" placeholder="文章摘要…">' + esc(post ? post.excerpt : '') + '</textarea></div>' +
      '<div class="field"><label style="margin-bottom:0">状态</label>' +
      '<div style="display:flex;gap:18px;margin-top:9px">' +
      '<label style="display:flex;align-items:center;gap:7px;font-size:14px;cursor:pointer"><input type="radio" name="eStatus" value="draft" ' + ((!post || post.status === 'draft') ? 'checked' : '') + '> 草稿</label>' +
      '<label style="display:flex;align-items:center;gap:7px;font-size:14px;cursor:pointer"><input type="radio" name="eStatus" value="published" ' + (post && post.status === 'published' ? 'checked' : '') + '> 发布</label>' +
      '<label style="display:flex;align-items:center;gap:7px;font-size:14px;cursor:pointer"><input type="checkbox" id="eFeatured" ' + (post && post.featured ? 'checked' : '') + '> 精选</label>' +
      '</div></div>' +
      '</div>' +
      '<div class="editor-split">' +
      '<div class="editor-pane"><div class="pane-head">' + icon('code', 13) + 'MARKDOWN · 编辑</div>' +
      '<textarea id="eContent" class="editor-textarea" placeholder="使用 Markdown 写作…">' + esc(post ? post.content : '') + '</textarea></div>' +
      '<div class="editor-pane"><div class="pane-head"><i class="dot"></i>PREVIEW · 实时预览</div>' +
      '<div class="preview-pane" id="ePreview"></div></div>' +
      '</div>' +
      '<div class="editor-actions">' +
      '<span class="save-state" id="saveState">' + icon('clock', 13) + ' ' + (post ? '最后编辑 ' + fmtDateTime(post.updatedAt) : '新文章') + '</span>' +
      '<a class="btn btn-ghost" href="#/posts">' + icon('close', 15) + '返回列表</a>' +
      '<button class="btn btn-primary" id="eSave">' + icon('check', 15) + (post ? '保存修改' : '创建文章') + '</button>' +
      '</div></div>';

    // 实时预览
    const preview = $('ePreview');
    const renderPreview = () => {
      const md = $('eContent').value;
      const r = MD.render(md);
      preview.innerHTML = '<style>' + previewStyles() + '</style>' + r.html;
      MD.bindCopy(preview);
      editorState.dirty = true;
    };
    $('eContent').addEventListener('input', renderPreview);
    if (post) {
      renderPreview();
      editorState.dirty = false;
    } else {
      $('eContent').dispatchEvent(new Event('input'));
      editorState.dirty = false;
    }

    // 标签 chips
    renderTagChips();
    $('eTagInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const v = $('eTagInput').value.trim();
        if (v && !editorState.tags.includes(v)) {
          editorState.tags.push(v);
          renderTagChips();
        }
        $('eTagInput').value = '';
      }
    });

    // slug 自动生成
    $('eTitle').addEventListener('blur', () => {
      if (!$('eSlug').value.trim()) {
        $('eSlug').value = autoSlug($('eTitle').value);
      }
    });

    // 封面上传
    $('eCoverBtn').addEventListener('click', () => $('eCoverFile').click());
    $('eCoverFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) return toast('请选择图片文件', 'error');
      if (file.size > 8 * 1024 * 1024) return toast('图片不能超过 8MB', 'error');
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await api('/api/admin/upload', { method: 'POST', body: { dataUrl: reader.result } });
          $('coverThumb').innerHTML = '<img src="' + res.url + '">';
          $('coverThumb').dataset.url = res.url;
          $('eCoverClear').style.display = 'inline-flex';
          toast('封面上传成功', 'success');
        } catch (err) { toast(err.message, 'error'); }
      };
      reader.readAsDataURL(file);
    });
    $('eCoverClear').addEventListener('click', () => {
      $('coverThumb').innerHTML = esc('封面');
      $('coverThumb').dataset.url = '';
      $('eCoverClear').style.display = 'none';
    });

    // 保存
    $('eSave').addEventListener('click', savePost);
    // Ctrl+S（只绑定一次）
    if (!window.__nbCtrlS) {
      window.__nbCtrlS = true;
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's' && !$('adminView').classList.contains('hidden')) {
          e.preventDefault();
          if (typeof savePost === 'function' && $('eSave')) savePost();
        }
      });
    }
  }

  function autoSlug(title) {
    const s = String(title || '').toLowerCase().trim()
      .replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    if (s) return s;
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return 'post-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  function renderTagChips() {
    $('eTags').innerHTML = editorState.tags.map((t, i) =>
      '<span class="chip">' + esc(t) + '<button data-ti="' + i + '">' + icon('close', 10) + '</button></span>'
    ).join('');
    $('eTags').querySelectorAll('button[data-ti]').forEach((b) => {
      b.addEventListener('click', () => {
        editorState.tags.splice(parseInt(b.dataset.ti, 10), 1);
        renderTagChips();
      });
    });
  }

  async function savePost() {
    const title = $('eTitle').value.trim();
    if (!title) return toast('请填写标题', 'error');
    const status = document.querySelector('input[name="eStatus"]:checked').value;
    const body = {
      title,
      slug: $('eSlug').value.trim(),
      excerpt: $('eExcerpt').value.trim(),
      cover: $('coverThumb').dataset.url || '',
      categoryId: $('eCategory').value || null,
      tags: editorState.tags,
      status,
      featured: $('eFeatured').checked,
      content: $('eContent').value,
    };
    const btn = $('eSave');
    const oldHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = icon('refresh', 15) + '保存中…';
    try {
      if (editorState.id) {
        await api('/api/admin/posts/' + editorState.id, { method: 'PUT', body });
        toast('文章已更新', 'success');
      } else {
        const res = await api('/api/admin/posts', { method: 'POST', body });
        toast('文章已创建', 'success');
        location.hash = '#/posts/edit/' + res.id;
        return;
      }
      editorState.dirty = false;
      location.hash = '#/posts';
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = oldHtml;
    }
  }

  function previewStyles() {
    return '.preview-pane{font-size:14.5px;line-height:1.85;color:var(--text);word-break:break-word}'
      + '.preview-pane h1,.preview-pane h2,.preview-pane h3,.preview-pane h4{margin:18px 0 10px;font-weight:800;line-height:1.4}'
      + '.preview-pane h1{font-size:22px}.preview-pane h2{font-size:19px;padding-left:12px;border-left:3px solid var(--accent)}'
      + '.preview-pane h3{font-size:16.5px}.preview-pane p{margin:10px 0;color:var(--text-dim)}'
      + '.preview-pane a{color:var(--accent)}'
      + '.preview-pane ul,.preview-pane ol{padding-left:24px}.preview-pane li{margin:4px 0;color:var(--text-dim)}'
      + '.preview-pane blockquote{border-left:3px solid var(--accent);background:var(--accent-soft);padding:10px 14px;border-radius:0 10px 10px 0;color:var(--text-dim);font-style:italic;margin:12px 0}'
      + '.preview-pane code{font-family:var(--mono);font-size:.88em;background:rgba(139,92,246,.14);color:#c4b5fd;padding:2px 6px;border-radius:5px}'
      + '.preview-pane pre code{background:none;padding:0;color:inherit}'
      + '.preview-pane .code-block{background:#0b1120;border:1px solid var(--border);border-radius:10px;overflow:hidden;margin:12px 0;font-size:13px}'
      + '.preview-pane .code-block pre{padding:14px 16px;overflow-x:auto;font-family:var(--mono);line-height:1.7;color:#d7e2f4}'
      + '.preview-pane img{border-radius:10px;border:1px solid var(--border);margin:8px auto}'
      + '.preview-pane hr{border:none;height:1px;background:var(--border);margin:20px 0}'
      + '.preview-pane table{width:100%;border-collapse:collapse;font-size:13.5px;margin:12px 0}'
      + '.preview-pane th,.preview-pane td{padding:9px 13px;border-bottom:1px solid var(--border);text-align:left}'
      + '.preview-pane th{color:var(--accent);font-family:var(--mono);font-size:12px;background:var(--card-2)}'
      + '.tok-c{color:#64748b;font-style:italic}.tok-s{color:#a5e075}.tok-k{color:#7dd3fc}.tok-n{color:#fbbf24}.tok-f{color:#c4b5fd}.tok-t{color:#f472b6}';
  }

  /* ================= 分类管理 ================= */
  async function pageCategories(el) {
    const cats = await api('/api/admin/categories');
    el.innerHTML =
      '<div class="mg-grid">' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('plus', 16) + '新建分类</div>' +
      '<div class="field"><label>名称 *</label><input id="cName" class="form-input" placeholder="如：前端开发"></div>' +
      '<div class="field"><label>Slug（留空自动生成）</label><input id="cSlug" class="form-input mono" placeholder="frontend"></div>' +
      '<div class="field"><label>描述</label><textarea id="cDesc" class="form-textarea" rows="2" placeholder="分类简介…"></textarea></div>' +
      '<button class="btn btn-primary btn-block" id="cAdd">' + icon('check', 15) + '创建</button>' +
      '</div>' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('folder', 16) + '全部分类（' + cats.length + '）</div>' +
      '<div class="mg-list" id="catList">' + (cats.length ? cats.map((c) =>
        '<div class="mg-item">' +
        '<div><div class="mg-name">' + esc(c.name) + '</div><div class="mg-slug">/' + esc(c.slug) + '</div></div>' +
        '<span class="mg-count">' + c.count + ' 篇</span>' +
        '<div class="mg-actions">' +
        '<button class="act-btn edit-cat" data-id="' + c.id + '" title="编辑">' + icon('edit', 13) + '</button>' +
        '<button class="act-btn danger del-cat" data-id="' + c.id + '" title="删除">' + icon('trash', 13) + '</button>' +
        '</div></div>'
      ).join('') : emptyState('暂无分类')) + '</div></div></div>';

    $('cAdd').addEventListener('click', async () => {
      const name = $('cName').value.trim();
      if (!name) return toast('请输入分类名称', 'error');
      try {
        await api('/api/admin/categories', { method: 'POST', body: { name, slug: $('cSlug').value.trim(), description: $('cDesc').value.trim() } });
        toast('分类已创建', 'success');
        pageCategories(el);
      } catch (e) { toast(e.message, 'error'); }
    });

    el.querySelectorAll('.del-cat').forEach((b) => {
      b.addEventListener('click', () => {
        confirmModal('删除分类', '删除后该分类下的文章将变为「未分类」，确定继续？', async () => {
          try {
            await api('/api/admin/categories/' + b.dataset.id, { method: 'DELETE' });
            toast('分类已删除', 'success');
            pageCategories(el);
          } catch (e) { toast(e.message, 'error'); }
        });
      });
    });

    el.querySelectorAll('.edit-cat').forEach((b) => {
      b.addEventListener('click', async () => {
        const cat = cats.find((c) => c.id === b.dataset.id);
        if (!cat) return;
        $('cName').value = cat.name;
        $('cSlug').value = cat.slug;
        $('cDesc').value = cat.description || '';
        const btn = $('cAdd');
        btn.innerHTML = icon('check', 15) + '保存修改';
        btn.onclick = async () => {
          try {
            await api('/api/admin/categories/' + cat.id, {
              method: 'PUT',
              body: { name: $('cName').value.trim(), slug: $('cSlug').value.trim(), description: $('cDesc').value.trim() },
            });
            toast('分类已更新', 'success');
            pageCategories(el);
          } catch (e) { toast(e.message, 'error'); }
        };
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  /* ================= 标签管理 ================= */
  async function pageTags(el) {
    const tags = await api('/api/admin/tags');
    el.innerHTML =
      '<div class="mg-grid">' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('plus', 16) + '新建标签</div>' +
      '<div class="field"><label>名称 *</label><input id="tName" class="form-input" placeholder="如：TypeScript"></div>' +
      '<button class="btn btn-primary btn-block" id="tAdd">' + icon('check', 15) + '创建</button>' +
      '</div>' +
      '<div class="ad-card"><div class="ad-card-title">' + icon('tag', 16) + '全部标签（' + tags.length + '）</div>' +
      '<div class="mg-list" id="tagList">' + (tags.length ? tags.map((t) =>
        '<div class="mg-item">' +
        '<span class="badge badge-purple">#' + esc(t.name) + '</span>' +
        '<div class="mg-slug">/' + esc(t.slug) + '</div>' +
        '<span class="mg-count">' + t.count + ' 篇</span>' +
        '<div class="mg-actions">' +
        '<button class="act-btn danger del-tag" data-id="' + t.id + '" title="删除">' + icon('trash', 13) + '</button>' +
        '</div></div>'
      ).join('') : emptyState('暂无标签')) + '</div></div></div>';

    $('tAdd').addEventListener('click', async () => {
      const name = $('tName').value.trim();
      if (!name) return toast('请输入标签名称', 'error');
      try {
        await api('/api/admin/tags', { method: 'POST', body: { name } });
        toast('标签已创建', 'success');
        pageTags(el);
      } catch (e) { toast(e.message, 'error'); }
    });
    $('tName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('tAdd').click();
    });

    el.querySelectorAll('.del-tag').forEach((b) => {
      b.addEventListener('click', () => {
        confirmModal('删除标签', '删除后该标签将从所有文章中移除，确定继续？', async () => {
          try {
            await api('/api/admin/tags/' + b.dataset.id, { method: 'DELETE' });
            toast('标签已删除', 'success');
            pageTags(el);
          } catch (e) { toast(e.message, 'error'); }
        });
      });
    });
  }

  /* ================= 评论审核 ================= */
  let commentsState = { status: 'pending', page: 1 };

  async function pageComments(el) {
    const data = await api('/api/admin/comments?status=' + commentsState.status + '&page=' + commentsState.page + '&size=10');
    const counts = { pending: 0, approved: 0, rejected: 0, total: 0 };
    try {
      const all = await api('/api/admin/comments?page=1&size=100');
      counts.total = all.total;
      const pending = await api('/api/admin/comments?status=pending&page=1&size=1');
      const approved = await api('/api/admin/comments?status=approved&page=1&size=1');
      const rejected = await api('/api/admin/comments?status=rejected&page=1&size=1');
      counts.pending = pending.total;
      counts.approved = approved.total;
      counts.rejected = rejected.total;
    } catch (e) {}

    const tab = (key, label, n) =>
      '<button class="tab ' + (commentsState.status === key ? 'active' : '') + '" data-tab="' + key + '">' +
      label + ' <span class="num">' + n + '</span></button>';

    el.innerHTML =
      '<div class="tabs">' +
      tab('', '全部', counts.total) +
      tab('pending', '待审核', counts.pending) +
      tab('approved', '已通过', counts.approved) +
      tab('rejected', '已拒绝', counts.rejected) +
      '</div>' +
      '<div id="commentList">' +
      (data.items.length ? data.items.map(commentCard).join('') : emptyState('暂无评论', '这里空空如也')) +
      '</div>' +
      '<div id="commentPager">' + pagination(data.page, data.pages) + '</div>';

    el.querySelectorAll('.tab[data-tab]').forEach((t) => {
      t.addEventListener('click', () => {
        commentsState.status = t.dataset.tab;
        commentsState.page = 1;
        pageComments(el);
        refreshPendingBadge();
      });
    });
    bindPager('commentPager', data.page, data.pages, (pg) => {
      commentsState.page = pg;
      pageComments(el);
    });

    el.querySelectorAll('.c-op').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const op = btn.dataset.op;
        try {
          if (op === 'del') {
            confirmModal('删除评论', '确定要删除这条评论吗？', async () => {
              await api('/api/admin/comments/' + id, { method: 'DELETE' });
              toast('评论已删除', 'success');
              pageComments(el);
              refreshPendingBadge();
            });
          } else {
            await api('/api/admin/comments/' + id, { method: 'PATCH', body: { status: op } });
            toast(op === 'approved' ? '评论已通过' : '评论已拒绝', 'success');
            pageComments(el);
            refreshPendingBadge();
          }
        } catch (e) { toast(e.message, 'error'); }
      });
    });
  }

  function commentCard(c) {
    const badge = c.status === 'pending' ? '<span class="badge badge-orange">待审核</span>'
      : c.status === 'approved' ? '<span class="badge badge-green">已通过</span>'
      : '<span class="badge badge-red">已拒绝</span>';
    return '<div class="comment-card">' +
      '<div class="c-avatar">' + esc((c.author || '客').charAt(0)) + '</div>' +
      '<div class="c-main">' +
      '<div class="c-head"><span class="c-author">' + esc(c.author) + '</span>' +
      (c.email ? '<span class="c-email">' + esc(c.email) + '</span>' : '') +
      badge +
      '<span class="c-time">' + fmtDateTime(c.createdAt) + '</span></div>' +
      '<div class="c-content">' + esc(c.content) + '</div>' +
      (c.postTitle
        ? '<a class="c-post" href="/post/' + encodeURIComponent(c.postSlug) + '" target="_blank" rel="noopener">' +
          icon('link', 12) + esc(c.postTitle) + '</a>'
        : '') +
      '<div class="c-actions">' +
      (c.status !== 'approved' ? '<button class="btn btn-ok btn-sm c-op" data-id="' + c.id + '" data-op="approved">' + icon('check', 13) + '通过</button>' : '') +
      (c.status !== 'rejected' ? '<button class="btn btn-warn btn-sm c-op" data-id="' + c.id + '" data-op="rejected">' + icon('close', 13) + '拒绝</button>' : '') +
      '<button class="btn btn-danger btn-sm c-op" data-id="' + c.id + '" data-op="del">' + icon('trash', 13) + '删除</button>' +
      '</div></div></div>';
  }

  /* ================= 站点设置 ================= */
  async function pageSettings(el) {
    const { settings: s, account } = await api('/api/admin/settings');
    el.innerHTML =
      '<div class="settings-grid">' +
      '<div>' +
      '<div class="ad-card settings-section"><div class="ad-card-title">' + icon('gear', 16) + '基本信息</div>' +
      '<div class="field"><label>站点名称</label><input id="sTitle" class="form-input" value="' + esc(s.siteTitle) + '"></div>' +
      '<div class="field"><label>副标题</label><input id="sSubtitle" class="form-input" value="' + esc(s.siteSubtitle) + '"></div>' +
      '<div class="field"><label>站点描述</label><textarea id="sDesc" class="form-textarea" rows="3">' + esc(s.siteDescription) + '</textarea></div>' +
      '<div class="field"><label>SEO 关键词（逗号分隔）</label><input id="sKeywords" class="form-input" value="' + esc(s.seoKeywords) + '"></div>' +
      '<div class="field"><label>页脚文案</label><input id="sFooter" class="form-input" value="' + esc(s.footer) + '"></div>' +
      '<div class="field"><label>ICP 备案号</label><input id="sIcp" class="form-input" placeholder="选填" value="' + esc(s.icp) + '"></div>' +
      '</div>' +
      '<div class="ad-card settings-section"><div class="ad-card-title">' + icon('shield', 16) + '互动设置</div>' +
      '<div class="setting-row"><div><div class="s-label">评论需审核</div><div class="s-desc">开启后，访客评论需在后台审核通过才显示</div></div>' +
      '<label class="switch"><input type="checkbox" id="sApproval" ' + (s.commentApproval ? 'checked' : '') + '><i></i></label></div>' +
      '<div class="setting-row"><div><div class="s-label">每页文章数</div><div class="s-desc">博客首页每页显示的文章数量</div></div>' +
      '<input id="sPerPage" type="number" min="1" max="50" class="form-input" style="width:90px" value="' + s.postsPerPage + '"></div>' +
      '</div>' +
      '<div class="ad-card settings-section"><div class="ad-card-title">' + icon('globe', 16) + '社交链接</div>' +
      '<div class="field"><label>GitHub</label><input id="sGithub" class="form-input" placeholder="https://github.com/xxx" value="' + esc(s.social.github) + '"></div>' +
      '<div class="field"><label>Twitter / X</label><input id="sTwitter" class="form-input" placeholder="https://x.com/xxx" value="' + esc(s.social.twitter) + '"></div>' +
      '<div class="field"><label>邮箱</label><input id="sEmail" class="form-input" type="email" placeholder="you@example.com" value="' + esc(s.social.email) + '"></div>' +
      '</div>' +
      '<button class="btn btn-primary btn-block" id="sSave">' + icon('check', 15) + '保存全部设置</button>' +
      '</div>' +
      '<div>' +
      '<div class="ad-card settings-section"><div class="ad-card-title">' + icon('spark', 16) + '外观主题</div>' +
      '<div class="setting-row"><div><div class="s-label">主题色</div><div class="s-desc">全站霓虹主色，实时预览</div></div>' +
      '<div class="color-row"><input type="color" id="sColor" value="' + esc(s.accent) + '">' +
      '<input class="form-input mono" id="sColorText" value="' + esc(s.accent) + '"></div></div>' +
      '<div class="setting-row"><div><div class="s-label">头像</div><div class="s-desc">显示在博客侧栏与关于页</div></div>' +
      '<div class="avatar-set"><div class="about-avatar" id="avatarPrev" data-url="' + esc(s.avatar) + '">' +
      (s.avatar ? '<img src="' + esc(s.avatar) + '">' : esc((s.siteTitle || 'N').charAt(0))) +
      '</div>' +
      '<button class="btn btn-ghost btn-sm" id="sAvatarBtn">' + icon('upload', 13) + '上传</button>' +
      '<input type="file" id="sAvatarFile" accept="image/*" style="display:none">' +
      '</div></div>' +
      '</div>' +
      '<div class="ad-card settings-section"><div class="ad-card-title">' + icon('user', 16) + '账号信息</div>' +
      '<div class="setting-row"><div><div class="s-label">用户名</div><div class="s-desc">登录账号（不可修改）</div></div>' +
      '<span class="mono" style="color:var(--accent)">' + esc(account.username) + '</span></div>' +
      '<div class="setting-row"><div><div class="s-label">昵称</div><div class="s-desc">显示名称</div></div>' +
      '<input id="sNickname" class="form-input" style="width:160px" value="' + esc(account.nickname) + '"></div>' +
      '<div style="margin-top:16px;padding-top:14px;border-top:1px dashed var(--border)">' +
      '<div class="field"><label>原密码</label><input id="sOldPw" type="password" class="form-input" autocomplete="off"></div>' +
      '<div class="field"><label>新密码（至少 6 位）</label><input id="sNewPw" type="password" class="form-input" autocomplete="off"></div>' +
      '<div class="field"><label>确认新密码</label><input id="sNewPw2" type="password" class="form-input" autocomplete="off"></div>' +
      '<button class="btn btn-ghost btn-block" id="sPwBtn">' + icon('lock', 14) + '修改密码</button>' +
      '</div></div>' +
      '</div></div>';

    // 主题色实时预览
    const applyAccent = (hex) => {
      document.documentElement.style.setProperty('--accent', hex);
      $('sColor').value = hex;
      $('sColorText').value = hex;
    };
    $('sColor').addEventListener('input', (e) => applyAccent(e.target.value));
    $('sColorText').addEventListener('input', (e) => {
      if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) applyAccent(e.target.value);
    });

    // 头像上传
    $('sAvatarBtn').addEventListener('click', () => $('sAvatarFile').click());
    $('sAvatarFile').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await api('/api/admin/upload', { method: 'POST', body: { dataUrl: reader.result } });
          $('avatarPrev').innerHTML = '<img src="' + res.url + '">';
          $('avatarPrev').dataset.url = res.url;
          toast('头像已上传，保存设置后生效', 'success');
        } catch (err) { toast(err.message, 'error'); }
      };
      reader.readAsDataURL(file);
    });

    // 保存
    $('sSave').addEventListener('click', async () => {
      const body = {
        siteTitle: $('sTitle').value.trim(),
        siteSubtitle: $('sSubtitle').value.trim(),
        siteDescription: $('sDesc').value.trim(),
        seoKeywords: $('sKeywords').value.trim(),
        footer: $('sFooter').value.trim(),
        icp: $('sIcp').value.trim(),
        accent: $('sColorText').value.trim(),
        commentApproval: $('sApproval').checked,
        postsPerPage: parseInt($('sPerPage').value, 10) || 8,
        github: $('sGithub').value.trim(),
        twitter: $('sTwitter').value.trim(),
        email: $('sEmail').value.trim(),
        avatar: $('avatarPrev').dataset.url || '',
        nickname: $('sNickname').value.trim(),
      };
      try {
        await api('/api/admin/settings', { method: 'PUT', body });
        toast('设置已保存', 'success');
        const u = JSON.parse(localStorage.getItem('nb_user') || '{}');
        if (body.nickname && u) {
          u.nickname = body.nickname;
          localStorage.setItem('nb_user', JSON.stringify(u));
          currentUser = u;
          $('userName').textContent = u.nickname;
          $('userAvatar').textContent = u.nickname.charAt(0);
        }
      } catch (e) { toast(e.message, 'error'); }
    });

    // 修改密码
    $('sPwBtn').addEventListener('click', async () => {
      const oldPw = $('sOldPw').value;
      const np = $('sNewPw').value;
      const np2 = $('sNewPw2').value;
      if (!oldPw) return toast('请输入原密码', 'error');
      if (np.length < 6) return toast('新密码至少 6 位', 'error');
      if (np !== np2) return toast('两次输入的新密码不一致', 'error');
      try {
        await api('/api/admin/password', { method: 'PUT', body: { oldPassword: oldPw, newPassword: np } });
        toast('密码修改成功', 'success');
        $('sOldPw').value = $('sNewPw').value = $('sNewPw2').value = '';
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /* ---------- 确认弹窗 ---------- */
  function confirmModal(title, text, onOk) {
    const mask = $('modalMask');
    $('modalBox').innerHTML =
      '<div class="modal-icon">' + icon('alert', 24) + '</div>' +
      '<h3>' + esc(title) + '</h3>' +
      '<p>' + esc(text) + '</p>' +
      '<div class="modal-actions">' +
      '<button class="btn btn-ghost" id="mCancel">取消</button>' +
      '<button class="btn btn-danger" id="mOk">' + icon('trash', 14) + '确认删除</button>' +
      '</div>';
    mask.classList.remove('hidden');
    $('mCancel').addEventListener('click', closeModal);
    mask.addEventListener('click', (e) => {
      if (e.target === mask) closeModal();
    });
    $('mOk').addEventListener('click', async () => {
      closeModal();
      await onOk();
    });
  }
  function closeModal() {
    $('modalMask').classList.add('hidden');
  }

  /* ---------- 启动 ---------- */
  async function boot() {
    NET.init($('net'));
    initLogin();
    document.documentElement.style.setProperty('--accent', '#22d3ee');
    // 统一注册 hash 路由监听
    window.addEventListener('hashchange', router);

    if (token) {
      try {
        const me = await api('/api/auth/me');
        currentUser = me.user;
        localStorage.setItem('nb_user', JSON.stringify(me.user));
        showAdmin();
        initShell();
        router();
        return;
      } catch (e) {
        logout();
      }
    }
    showLogin();
    $('loginUser').focus();
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
