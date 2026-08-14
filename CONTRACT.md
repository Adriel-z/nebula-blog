# Nebula 星云博客 — 前端开发契约（CONTRACT）

> 本文件是博客前台与后台前端开发的唯一权威依据。**禁止修改** `server/`、`public/shared/`、`public/index.html`、`public/admin/index.html` 与 `package.json`。

## 1. 项目概述

- 技术栈：**零构建、零框架**。原生 HTML/CSS/JS（ES5/ES6 均可，浏览器直接运行）。
- 后端：Node.js + Express，REST API，JSON 文件持久化，JWT 认证。
- 运行：`npm start` 后访问 `http://localhost:3000`（前台）/ `http://localhost:3000/admin`（后台）。
- 默认管理员：`admin / admin123`。

## 2. 文件归属

| 文件 | 负责人 | 状态 |
| --- | --- | --- |
| `server/**`、`public/shared/**`、`public/index.html`、`public/admin/index.html` | 主 Agent | ✅ 已完成 |
| `public/css/blog.css` | 博客子代理 | 待写 |
| `public/js/blog-app.js` | 博客子代理 | 待写 |
| `public/admin/css/admin.css` | 后台子代理 | 待写 |
| `public/admin/js/admin-app.js` | 后台子代理 | 待写 |

## 3. 共享模块 API（`public/shared/`，已加载）

```html
<script src="/shared/icons.js"></script>   <!-- window.icon(name, size) → SVG 字符串；window.ICONS 图标名集合 -->
<script src="/shared/md.js"></script>       <!-- window.MD -->
<script src="/shared/net.js"></script>      <!-- window.NET -->
```

- `icon('home', 18)`：返回 SVG 字符串（stroke 风格）。可用图标名见 `icons.js`，常用：`home archive folder tag chat gear logout search sun moon arrowRight arrowLeft arrowUp edit trash eye plus close check copy clock calendar menu user lock upload image link terminal code refresh alert dashboard file spark globe mail shield heart external send bold download layers`。
- `MD.render(mdStr)` → `{ html, toc }`；`MD.strip(md)` → 纯文本；`MD.readingTime(md)` → 分钟数；`MD.bindCopy(container)` → 为容器内 `.copy-btn` 绑定复制。
- **安全约定**：渲染器内置 URL 消毒（链接仅允许 http/https/mailto 与相对路径，图片额外允许 data:image；`javascript:`、`vbscript:`、属性注入实体一律拒绝并降级为纯文本）。**请勿移除该逻辑**。
- `NET.init(canvasEl)` → 粒子网络动画（canvas 需已定位为全屏背景）。返回 `{ destroy }`。

## 4. 数据模型

- 文章 Post：`{ id, title, slug, excerpt, content(markdown), cover(URL 或 ''), categoryId, tags: [tagId], status: 'published'|'draft', featured: bool, views: number, createdAt, updatedAt, publishedAt }`
- 分类 Category：`{ id, name, slug, description }`；标签 Tag：`{ id, name, slug }`
- 评论 Comment：`{ id, postId, author, email, content, status: 'pending'|'approved'|'rejected', createdAt, ip }`
- 摘要 postSummary：`{ id, title, slug, excerpt, cover, views, featured, categoryId, category: {id,name,slug}|null, tags: [{id,name,slug}], reading, createdAt, updatedAt, publishedAt }`

## 5. API 参考（REST / JSON）

### 公开接口
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/site` | 站点信息 `{ siteTitle, siteSubtitle, siteDescription, seoKeywords, footer, avatar, accent, social:{github,twitter,email}, icp, counts:{posts,categories,tags,views} }` |
| GET | `/api/posts?page=&size=&q=&category=&tag=` | 已发布文章分页（category/tag 传 slug 或 id），返回 `{ items:[postSummary], total, page, pages, size }`，按发布时间倒序 |
| GET | `/api/posts/:slug` | 文章详情：`{ ...postDetail, content, prev: postSummary|null, next: postSummary|null }`（自动 +1 阅读量） |
| GET | `/api/posts/:slug/comments` | 已通过评论列表 `{ items:[{id,author,content,createdAt}], total }` |
| POST | `/api/posts/:slug/comments` | 发表评论 body `{author, email?, content}`，返回 `{ ok, status, message }`（需审核时 status=pending） |
| GET | `/api/categories` | `[{ id, name, slug, description, count }]` |
| GET | `/api/tags` | `[{ id, name, slug, count }]` |
| GET | `/api/archive` | `[{ year, month, key:'YYYY-MM', count }]` 倒序 |

### 管理接口（需 `Authorization: Bearer <token>`）
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/login` | body `{username, password}` → `{ token, user:{id,username,nickname,role} }` |
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/admin/stats` | 仪表盘统计（见下方结构） |
| GET | `/api/admin/posts?page=&size=&q=&status=` | 全部文章（含草稿）分页 |
| GET | `/api/admin/posts/:id` | 文章详情（tags 返回名称数组） |
| POST | `/api/admin/posts` | 新建，body 含 `title content slug? excerpt? cover? categoryId? tags[]? status featured?` |
| PUT | `/api/admin/posts/:id` | 更新 |
| DELETE | `/api/admin/posts/:id` | 删除 |
| GET/POST/PUT/DELETE | `/api/admin/categories[/:id]` | 分类 CRUD，body `{name, slug?, description?}` |
| GET/POST/PUT/DELETE | `/api/admin/tags[/:id]` | 标签 CRUD，body `{name}` |
| GET | `/api/admin/comments?status=` | 评论列表分页 `{items:[{id,author,email,content,status,createdAt,postId,postTitle,postSlug}], total, page, pages}` |
| PATCH | `/api/admin/comments/:id` | body `{status:'pending'|'approved'|'rejected'}` |
| DELETE | `/api/admin/comments/:id` | 删除评论 |
| GET | `/api/admin/settings` | `{ settings, account:{username,nickname,role} }` |
| PUT | `/api/admin/settings` | 保存设置（flat body：siteTitle siteSubtitle siteDescription seoKeywords footer avatar accent commentApproval postsPerPage github twitter email icp） |
| PUT | `/api/admin/password` | body `{oldPassword, newPassword}` |
| POST | `/api/admin/upload` | body `{dataUrl}` → `{ ok, url }`（用于封面/头像，前端 FileReader 转 base64 后提交） |

`GET /api/admin/stats` 返回：
```json
{
  "posts": {"total": 6, "published": 5, "drafts": 1},
  "categories": 4, "tags": 7,
  "comments": {"total": 5, "pending": 2, "approved": 3, "rejected": 0},
  "views": {"total": 1674, "today": 34, "week": 300, "series": [{"date":"2026-08-08","count":30}, ...14项]},
  "latestComments": [{ "id","author","content","status","createdAt","postTitle","postSlug" }...5],
  "recentPosts": [postSummary...5],
  "popularPosts": [postSummary...5]
}
```

错误统一为 `{ "error": "中文提示" }`，状态码 400/401/404/500。401 时前端应跳转登录。

## 6. 设计系统（最重要）

### 6.1 设计语言 ——「星际科技」暗黑霓虹风
- 深空蓝黑背景 + 霓虹渐变（青 `--accent` → 紫 `--accent-2`）+ 玻璃拟态卡片 + 网格线叠加 + 发光效果 + 等宽字体点缀。
- 微标签：小号大写字母间距文字（如 `SYSTEM ONLINE`、`ARCHIVE · 2026-08`）。
- 卡片带 `::before`/`::after` 四角括号装饰（cyber corners），悬浮时边框与阴影发光。
- 渐变文字：标题/品牌名使用 `background: linear-gradient(...); -webkit-background-clip: text; color: transparent;`。
- 玻璃卡片：`background: rgba(255,255,255,.04); border: 1px solid rgba(148,163,184,.14); backdrop-filter: blur(12px);`
- 按钮：主按钮渐变底 + 发光阴影 + hover 亮度提升；幽灵按钮透明底 + 渐变边框。
- 徽章 Badge：小圆角 + 半透明底 + 彩色文字（published=绿、draft=橙、pending=黄、approved=青）。
- 骨架屏：文章卡片加载时显示 shimmer 动画。
- 空状态：居中图标 + 文案。
- 所有动画 150-300ms，`transition`；卡片进入用 `fadeUp` keyframes。
- 自定义滚动条（暗色细条）。
- 移动端响应式：侧栏折叠为抽屉 / 导航收进菜单；卡片单列。

### 6.2 CSS 变量（两套主题，后台固定 dark）
```css
:root, [data-theme="dark"] {
  --bg: #05070d;            /* 页面底色 */
  --bg-soft: #0a0f1c;       /* 卡片实底 */
  --card: rgba(255,255,255,.04);
  --card-hover: rgba(255,255,255,.07);
  --border: rgba(148,163,184,.14);
  --border-strong: rgba(148,163,184,.28);
  --text: #e6edf7;
  --text-dim: #8b98ad;
  --accent: #22d3ee;        /* 主强调色（后台从设置读取后覆盖为 --accent 变量） */
  --accent-2: #8b5cf6;      /* 次强调色 */
  --accent-soft: rgba(34,211,238,.12);
  --grad: linear-gradient(135deg, var(--accent), var(--accent-2));
  --glow: 0 0 24px rgba(34,211,238,.28);
  --glow-strong: 0 0 42px rgba(139,92,246,.35);
  --radius: 14px;
  --radius-sm: 9px;
  --mono: 'JetBrains Mono', Consolas, 'Courier New', monospace;
  --font: 'Inter', -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif;
}
[data-theme="light"] {
  --bg: #f4f6fb;
  --bg-soft: #ffffff;
  --card: rgba(255,255,255,.75);
  --card-hover: #ffffff;
  --border: rgba(15,23,42,.1);
  --border-strong: rgba(15,23,42,.2);
  --text: #0f172a;
  --text-dim: #5b6b84;
  --accent-soft: rgba(34,211,238,.18);
  --glow: 0 0 24px rgba(34,211,238,.22);
}
```
- 背景层（前台）：
```css
.net-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
.bg-orb { position: fixed; border-radius: 50%; filter: blur(120px); z-index: 0; pointer-events: none; opacity: .5; }
.orb-1 { width: 480px; height: 480px; background: radial-gradient(circle, rgba(34,211,238,.28), transparent 70%); top: -120px; right: -80px; }
.orb-2 { width: 560px; height: 560px; background: radial-gradient(circle, rgba(139,92,246,.25), transparent 70%); bottom: -160px; left: -120px; }
.grid-overlay { position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background-image: linear-gradient(rgba(148,163,184,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.05) 1px, transparent 1px);
  background-size: 44px 44px; mask-image: radial-gradient(ellipse at center, black 30%, transparent 75%); }
```
- 页面内容容器 `position: relative; z-index: 1;`。

### 6.3 通用组件规范
- `.btn` 基础按钮；`.btn-primary` 渐变底 + glow；`.btn-ghost` 透明 + 渐变边框；`.btn-danger` 红系；`.btn-block` 全宽。
- `.icon-btn`：40px 圆形玻璃按钮。
- `.glass`：玻璃卡片通用类。
- `.mono`：等宽字体。
- `.status-dot`：8px 圆点，`background: #34d399; box-shadow: 0 0 8px #34d399;` 呼吸动画。
- `.badge`：徽章；`.badge-*` 色系（green/orange/yellow/cyan/red/gray）。
- `.empty-state`：空状态（icon 48px + 标题 + 说明）。
- 表单：`.field > label + .input-wrap > .input-icon + input/textarea/select`；输入框聚焦时边框渐变发光。
- 分页 `.pagination`：按钮组，当前页渐变底。
- Toast：`.toast-wrap` 右下角固定，`.toast` 玻璃卡 + 状态色左边条，自动消失。
- 确认弹窗：`#modalMask .modal`（admin 骨架已含），包含标题/正文/操作按钮。

## 7. 博客前台规格（`public/css/blog.css` + `public/js/blog-app.js`）

### 7.1 路由（History API，监听 popstate；导航用 `navigate(path)` 内部函数 pushState）
| 路径 | 页面 |
| --- | --- |
| `/` | 首页：Hero + 精选 + 文章网格 + 侧栏 |
| `/post/:slug` | 文章详情 |
| `/category/:slug` | 分类文章列表 |
| `/tag/:slug` | 标签文章列表 |
| `/search?q=xx` | 搜索结果 |
| `/archive` | 归档（年月时间线） |
| `/categories` | 全部分类 |
| `/tags` | 全部标签 |
| `/about` | 关于（站点描述 + 社交 + 统计） |

### 7.2 骨架 ID 约定（index.html 已含，勿改 HTML 结构）
- 顶部：`#siteHeader .header-inner`、`#brandLogo`（渲染 icon('spark') 或 hexagon）、`#brandName`、`#mainNav a[data-nav]`（active 态加 `.active`）、`#searchBox/#searchInput/#searchSubmit`（回车或点击跳 `/search?q=`）、`#themeToggle`（切换 `html[data-theme]`，localStorage 记忆，图标 sun/moon 切换）、`#menuBtn`（移动端抽屉）。
- 进度条：`#readingProgress #readingBar`（仅文章页显示，宽度=滚动百分比）。
- 主区：`#main`（各页面渲染到此处 innerHTML）。
- 页脚：`#footerDesc`、`#footerSocial`（github/twitter/email 图标链接，无则隐藏）、`#footerCats`（前 4 个分类）、`#footerTags`（标签胶囊）、`#footerText`（footer 文案 + icp）、`#footerLogo`、`#footerName`。
- 其他：`#backTop`（滚动 > 600px 显示）、`#toastWrap`。

### 7.3 首页布局
```
Hero（渐变标题 + 副标题 + 统计徽章 [文章数/浏览数/分类数] + CTA 按钮）
精选文章（featured，1-2 张大卡：封面/渐变占位 + 分类徽章 + 标题 + 摘要 + 元信息）
主体网格：左侧文章卡片流（分页加载，卡片：封面图或渐变占位、分类徽章、标题、摘要、标签、元信息[日期/阅读时长/浏览]）
         右侧 320px 侧栏（吸顶）：
           - 关于卡（头像/首字母渐变圆 + 站点简介 + 社交图标）
           - 分类列表（名称 + count，hover 发光）
           - 热门文章（Top 5 浏览：序号 01-05 + 标题 + 浏览量）
           - 标签云（胶囊，大小/颜色按 count 分级）
           - 归档速览（月份 + count）
```
- 文章卡片封面：`cover` 为空时渲染 `.cover-placeholder`（`var(--grad)` 渐变 + 居中大号首字母 + 网格纹理 + 右上角 hexagon 装饰）。
- 分页：`加载更多` 按钮或数字分页，两者皆可，务必可用。
- 日期格式化 `YYYY-MM-DD`；相对时间可选。

### 7.4 文章详情页
- 顶部：封面（若有）、分类徽章 + 发布日期 + 阅读时长 + 浏览量（`mono` 风格元信息条，图标 + 等宽数字）。
- 大标题（渐变文字）、摘要（若存在，斜体灰）。
- 正文容器 `.post-content`：调用 `MD.render()`，样式覆盖 h1-h6 / p / strong / em / a / ul / ol / blockquote / table / img / code / hr / del / task-item。
  - `.code-block`：深底 + 顶部工具条（红黄绿圆点 + 语言标签 mono + 复制按钮）+ 代码高亮 `tok-c/s/k/n/f/t` 配色。
  - `blockquote`：左侧 accent 渐变边框 + 半透明底。
  - `table` 包在 `.table-wrap`（横向滚动）。
  - `img` 圆角 + 边框。
- TOC：若 toc 长度 >= 3，右侧 `aside.toc` 吸顶显示「目录」，点击平滑滚动到 `#h-N`；滚动监听高亮当前小节（可选）。移动端隐藏。
- 标签行 + 分享按钮（复制链接，调用 toast）。
- 上一篇/下一篇导航卡（渐变箭头 + 标题）。
- 评论区：标题「评论 N」+ 表单（昵称/邮箱选填/内容）+ 评论列表（头像=首字母渐变圆、昵称、时间、内容）。提交后若返回 pending 提示「等待审核」。
- 阅读进度条随滚动更新；`backTop` 显示。
- 页面标题/描述随文章更新（document.title、meta description）。

### 7.5 列表页（分类/标签/搜索）
- 页头：渐变标题（如 `# 分类 · 前端开发`）+ 描述 + 统计。
- 复用文章卡片流 + 分页。空结果显示空状态（如「没有找到相关文章」）。

### 7.6 归档页
- 渐变标题 + 时间线：`2026-08（4 篇）` 卡片式，每篇列出标题（点击进入）。

### 7.7 其他要求
- 页面加载：先取 `/api/site` 渲染 header/footer 并设置 `--accent`（`document.documentElement.style.setProperty('--accent', s.accent)`），再渲染当前路由。
- 404 路由 → 空状态页。
- 所有用户数据（标题、评论等）插入 HTML 前必须转义（可用 `MD.esc()` 或自写 esc）。
- 图标一律用 `icon('name', size)`，不要内联 SVG。

## 8. 后台规格（`public/admin/css/admin.css` + `public/admin/js/admin-app.js`）

### 8.1 认证流
- token 存 `localStorage['nb_token']`，user 存 `localStorage['nb_user']`（JSON）。
- 启动：有 token → `GET /api/auth/me` 校验 → 进后台；失败/无 token → 登录视图。
- 登录：`#loginForm` 提交 → `POST /api/auth/login` → 保存 → 切后台。
- 任意 API 401 → 清 token → 回登录页并 toast「登录已过期」。
- `#logoutBtn` → 清空 → 回登录页。
- `#loginTip` 显示错误信息；登录按钮加载态（disabled + 「验证中…」）。

### 8.2 布局与路由（hash 路由）
- `#loginView`（.login-view）/ `#adminView`（.admin）互斥显示（.hidden）。
- 侧栏 `#sideNav a[data-route]`：`dashboard posts posts-new categories tags comments settings`；`.active` 高亮（左侧渐变条 + 发光）；`#pendingBadge` 显示待审评论数（红点/数字），点击进入评论页。
- 每个链接渲染：`icon(...) + 文案`（见骨架注释；导航文案：仪表盘/文章管理/写文章/分类管理/标签管理/评论审核/站点设置；`#viewSite` = 查看博客；`#logoutBtn` = 退出登录）。
- `#topbarTitle` 随路由更新；`#userName`/`#userAvatar`（首字母）显示当前用户；`#sideToggle` 折叠侧栏（移动端抽屉）。
- 路由：`#/dashboard` `#/posts` `#/posts/new` `#/posts/edit/:id` `#/categories` `#/tags` `#/comments` `#/settings`。未知路由 → dashboard。

### 8.3 仪表盘（#/dashboard）
- 统计卡片行（4 张）：文章（总数/已发布/草稿）、评论（总数/待审）、分类、标签 —— 每卡：渐变 icon + 数字（mono 大字）+ 副文案，hover 发光。
- 访问趋势卡：canvas 折线图（14 天 `views.series`），渐变填充 + 发光线 + 坐标轴文字（mono）；鼠标悬停显示数值（tooltip）。
- 两栏：左「最新文章」（标题 + 状态徽章 + 时间）、右「待审评论」（内容摘要 + 通过/拒绝按钮，直接操作）+ 「热门文章」（Top 5 + 浏览数）。

### 8.4 文章管理（#/posts）
- 工具条：搜索框 + 状态筛选（全部/已发布/草稿）+ 「写文章」按钮。
- 表格：封面缩略图（无则渐变块）/ 标题（点击编辑）/ 分类 / 标签 / 状态徽章 / 浏览 / 更新日期 / 操作（编辑、删除）。
- 分页。
- 删除 → 确认弹窗（#modalBox）。

### 8.5 写文章 / 编辑（#/posts/new、#/posts/edit/:id）
- 标题大输入框（无边框设计，底部渐变线聚焦）。
- 元信息区：封面（图片预览 + 上传按钮 [FileReader→dataURL→POST /api/admin/upload→回填 URL] + 清空）、slug（自动从标题生成，可改）、分类下拉、标签输入（回车/逗号添加 chip，可删除，提交为名称数组）、状态单选（发布/草稿）、featured 勾选、摘要 textarea。
- 正文：左右分栏（左 textarea 写 Markdown，右实时预览 `MD.render` 结果），中间可拖分隔条（可选，简化则固定 50/50）。预览区样式同博客 `.post-content`。
- 顶部右侧操作按钮：「保存草稿」（status=draft）/「发布」（status=published）/「预览」（打开新窗口或弹窗只读预览，可选）。
- 保存成功 toast + 跳转 `#/posts`。
- 离开页面前未保存内容确认（beforeunload 或 hashchange 拦截，可选）。

### 8.6 分类管理（#/categories）
- 左侧：新建表单（名称必填、slug 自动、描述）+ 列表（名称 + slug mono + 文章数 + 编辑/删除）。
- 编辑 → 表单回填，保存走 PUT。

### 8.7 标签管理（#/tags）
- 新建输入 + 标签胶囊列表（名称 + slug + 文章数 + 删除）。

### 8.8 评论审核（#/comments）
- Tab：全部 / 待审核（带数字）/ 已通过 / 已拒绝。
- 列表卡片或表格：作者（+邮箱）+ 内容 + 所属文章链接（`/post/:slug` 新窗口）+ 时间 + 操作按钮：通过（绿）/ 拒绝（橙）/ 删除（红）。
- 分页。操作后局部刷新并更新 `#pendingBadge`。

### 8.9 站点设置（#/settings）
- 分区卡片：
  1. 基本信息：站点名称、副标题、描述、关键词、页脚文案、ICP。
  2. 外观：主题色（`<input type="color">` + hex 输入，实时预览 `--accent`）、头像（上传/URL）。
  3. 互动：评论审核开关（toggle switch）、每页文章数。
  4. 社交：GitHub / Twitter / Email。
  5. 账号：当前用户名（只读）+ 修改密码表单（原密码/新密码/确认，前端校验一致）。
- 保存按钮（每卡独立保存或统一保存皆可）→ PUT /api/admin/settings，成功 toast。

### 8.10 其他
- 所有数据操作后刷新对应数据；错误统一 toast（红）。
- 图表用原生 canvas 绘制，禁止引入图表库。
- 后台所有界面保持暗色（不提供 light 主题），但 accent 变量随设置变化。
- 时间格式化 `YYYY-MM-DD HH:mm`。

## 9. 通用约定

- 中文 UI 文案，全站一致风格。
- 不引入任何外部库/CDN 运行时依赖（字体 CDN 已在 HTML 中）。
- CSS 类名语义化（BEM 风格或简洁语义），后台类名加 `ad-` 前缀避免与前台混淆（如 `.ad-table`），两者 CSS 互不影响。
- 代码整洁、注释适度。JS 使用 ES6+。
- 子代理交付前自查：HTML 骨架中的 id 全部被 JS 使用或合理忽略；API 路径与 CONTRACT 一致；无控制台报错（语法层面）。
