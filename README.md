# 🌌 Nebula 星云博客

> 一个带有**完整后端**、**完整管理平台**、极具**科技气息**的漂亮 UI 主题的博客系统。
> 零构建、零框架，`npm start` 一条命令即可运行。

![tech](https://img.shields.io/badge/style-cyberpunk%20nebula-8b5cf6) ![node](https://img.shields.io/badge/node-%3E%3D18-22d3ee) ![license](https://img.shields.io/badge/license-MIT-green)

---

## ✨ 特性一览

### 🖥️ 完整后端（Node.js + Express）
- RESTful API，JWT 登录鉴权（7 天有效）
- 文章 / 分类 / 标签 / 评论 完整 CRUD
- 评论审核流（待审 → 通过/拒绝）
- 站点设置（标题、SEO、主题色、社交链接…）
- 图片上传（base64 → 文件，8MB 上限）
- 阅读量统计 + 按日访问记录（仪表盘趋势图数据源）
- JSON 文件持久化，零数据库依赖，首次启动自动写入种子数据

### 🎛️ 完整管理平台（`/admin`）
- 登录验证、Token 会话管理
- 仪表盘：统计卡片 + 14 天访问量 Canvas 折线图 + 最新文章 + 待审评论 + 热门文章
- 文章管理：搜索 / 筛选 / 分页 / 状态切换
- Markdown 编辑器：**左右分栏实时预览**、封面图上传、标签 chips、slug 自动生成、发布/草稿
- 分类 / 标签管理、评论审核（一键通过/拒绝/删除）
- 站点设置：外观主题色实时预览、评论开关、社交链接、修改密码

### 🚀 科技感博客前台
- 暗黑「星际科技」主题：粒子网络背景、渐变光晕、网格叠加、玻璃拟态卡片、霓虹发光、渐变文字、四角括号装饰
- 亮色/暗色主题一键切换（本地记忆）
- 首页 Hero + 精选文章 + 文章卡片流 + 吸顶侧栏（关于/分类/热门/标签云/归档）
- 文章详情：Markdown 渲染 + 代码高亮 + 一键复制、目录 TOC、阅读进度条、上一篇/下一篇、评论系统
- 归档时间线、分类/标签聚合页、全站搜索
- 完全响应式（移动端抽屉导航）

---

## 📖 文档

- **[用户手册（完整版）](docs/USER_MANUAL.md)** —— 15 大章节、381 个条目：产品概述 / 架构 / 安装部署 / 配置 / 数据模型 / API 文档 / 前台与后台使用指南 / Markdown 语法 / 主题定制 / 安全 / 备份迁移 / 性能 / 测试，以及 44 条**常见问题与解决方法（FAQ）**
- **[开发契约（CONTRACT）](CONTRACT.md)** —— API 与设计系统规范，供二次开发参考

---

## 🚀 快速开始

```bash
# 1. 安装依赖（仅需一次）
npm install

# 2. 启动服务
npm start

# 3. 打开浏览器
#    前台: http://localhost:3000
#    后台: http://localhost:3000/admin
```

**默认管理员账号：`admin` / `admin123`**（登录后请在「站点设置 → 账号」中修改密码）

> 首次启动会自动生成种子数据（5 篇示例文章 + 分类/标签/评论 + 14 天访问记录）。
> 如需重置演示数据：`npm run seed`（会清空当前数据）。
> 忘记后台密码：`node scripts/reset-password.js admin 新密码`（需在服务停止时执行或执行后重启）。

## 🧪 运行测试

```bash
npm test   # 端到端 API 验证 + 浏览器级冒烟测试（jsdom）
```

---

## 📁 目录结构

```
nebula-blog/
├── package.json
├── CONTRACT.md              # 前端开发契约（API/设计系统文档）
├── server/                  # 后端
│   ├── index.js             # Express 入口（静态托管 + SPA 回退）
│   ├── config.js            # 端口/路径配置
│   ├── db.js                # JSON 文件数据库（原子写入）
│   ├── auth.js              # scrypt 密码哈希 + JWT
│   ├── seed.js              # 种子数据
│   ├── utils.js             # 工具函数
│   └── routes/
│       ├── auth.js          # 登录 / 当前用户
│       ├── public.js        # 前台公开 API
│       ├── admin.js         # 管理 API（统计/文章）
│       └── meta.js          # 分类/标签/评论/设置/上传
├── public/                  # 前端（静态托管）
│   ├── index.html           # 博客前台
│   ├── css/blog.css         # 前台主题样式
│   ├── js/blog-app.js       # 前台应用
│   ├── admin/               # 管理平台
│   │   ├── index.html
│   │   ├── css/admin.css
│   │   └── js/admin-app.js
│   ├── shared/              # 共享模块
│   │   ├── icons.js         # SVG 图标库
│   │   ├── md.js            # Markdown 渲染器（代码高亮/TOC）
│   │   └── net.js           # 粒子网络动画
│   └── uploads/             # 上传的图片
└── data/                    # 运行时数据（db.json、secret.json）
```

---

## 🔌 API 速览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/site` | 站点信息 |
| GET | `/api/posts?page=&q=&category=&tag=` | 文章列表（已发布） |
| GET | `/api/posts/:slug` | 文章详情（阅读量 +1） |
| GET/POST | `/api/posts/:slug/comments` | 评论列表 / 发表评论 |
| GET | `/api/categories` `/api/tags` `/api/archive` | 分类 / 标签 / 归档 |
| POST | `/api/auth/login` | 登录 → `{ token }` |
| GET | `/api/auth/me` | 当前用户（需 Token） |
| GET | `/api/admin/stats` | 仪表盘统计 |
| GET/POST/PUT/DELETE | `/api/admin/posts[/:id]` | 文章管理 |
| GET/POST/PUT/DELETE | `/api/admin/categories[/:id]` | 分类管理 |
| GET/POST/PUT/DELETE | `/api/admin/tags[/:id]` | 标签管理 |
| GET/PATCH/DELETE | `/api/admin/comments[/:id]` | 评论审核 |
| GET/PUT | `/api/admin/settings` | 站点设置 |
| PUT | `/api/admin/password` | 修改密码 |
| POST | `/api/admin/upload` | 图片上传（base64） |

管理接口需请求头 `Authorization: Bearer <token>`。

---

## 🎨 设计系统

- 主色 `#22d3ee`（青）→ 次色 `#8b5cf6`（紫），后台可在「站点设置」中更换主题色，全站实时生效
- 字体：Inter + JetBrains Mono（含中文回退字体）
- 组件：玻璃拟态卡片、霓虹渐变按钮、四角括号装饰、等宽字体状态标签、骨架屏、toast、确认弹窗

---

## 📝 技术栈

**后端**：Node.js ≥ 18 · Express 4 · jsonwebtoken · scrypt（内置加密）
**前端**：原生 HTML / CSS / JS（零构建、零框架、零运行时依赖）
**存储**：JSON 文件（`data/db.json`，原子写入）

## 🛡️ 安全特性（v1.0 加固版）

- **依赖零漏洞**：运行时依赖仅 2 个（express / jsonwebtoken），`npm audit` 扫描 0 漏洞
- **XSS 防护**：全量 HTML 转义 + Markdown URL 协议白名单（拦截 `javascript:` 与属性注入）+ SVG 上传消毒 + `.svg` 静态响应 CSP
- **暴力破解防护**：登录失败限流（5 次/15 分钟，环境变量可调）+ 评论提交限流
- **JWT 加固**：签名密钥随机 96 位十六进制 + `verify` 显式限定 HS256（防算法混淆）
- **纵深防御**：原型污染键剔除、请求体/搜索词/分页上限、`nosniff` / `X-Frame-Options: DENY` / `Referrer-Policy` 安全头、密码 scrypt 加盐哈希 + 常量时间比较

## 📄 License

MIT
