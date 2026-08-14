'use strict';
const { db, save, reset } = require('./db');
const { uid, now, genSlug, uniqueSlug } = require('./utils');
const { hashPassword } = require('./auth');

const P1 = `类型体操（Type Gymnastics）是 TypeScript 社区对高级类型编程的爱称。当你的工具函数需要推导出惊人的类型时，体操技巧就是你的武器库。

## 为什么需要类型体操

业务代码中，80% 的类型问题都可以用基础类型解决，但剩下的 20% —— 从接口中提取字段、构造联合类型、递归展开 —— 就需要体操登场。

## 基础招式：条件类型与 infer

条件类型是体操的基石：

\`\`\`typescript
type IsString<T> = T extends string ? true : false;

type A = IsString<'hello'>; // true
type B = IsString<42>;      // false
\`\`\`

而 \`infer\` 则让我们从类型中“提取”出想要的部分：

\`\`\`typescript
type First<T extends any[]> = T extends [infer F, ...any[]] ? F : never;

type R = First<[1, 2, 3]>; // 1
\`\`\`

## 实战：实现一个 DeepPartial

| 特性 | 说明 |
| --- | --- |
| 递归 | 需要遍历嵌套对象 |
| 可选 | 每个字段都变为可选 |
| 数组 | 数组元素也要递归处理 |

\`\`\`typescript
type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object
    ? T[K] extends Array<infer U>
      ? Array<DeepPartial<U>>
      : DeepPartial<T[K]>
    : T[K];
};
\`\`\`

## 小结

> 体操不是炫技，而是让类型系统替你挡住 bug 的护城河。

建议从 \`keyof\`、\`infer\`、条件类型三件套开始练习，循序渐进。掌握之后，你的类型安全等级将提升一个次元。`;

const P2 = `在依赖泛滥的时代，偶尔回归原生反而是一种享受。Node.js 内置模块已经足够强大，足以支撑一个完整的小型 API 服务。

## 从零开始：http 模块

\`\`\`javascript
const http = require('node:http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: true, ts: Date.now() }));
});

server.listen(3000, () => console.log('listening on 3000'));
\`\`\`

## 密码学全家桶：crypto

- \`scrypt\` 做密码哈希，无需 bcrypt
- \`randomUUID\` 生成主键
- \`timingSafeEqual\` 防时序攻击

\`\`\`javascript
const { scryptSync, randomBytes, timingSafeEqual } = require('node:crypto');

function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(pw, salt, 64).toString('hex') };
}
\`\`\`

## 路由分发

> 当路由少于 20 个时，手写分发器比框架更清爽。

\`\`\`javascript
const routes = {
  'GET /api/posts': listPosts,
  'POST /api/posts': createPost,
  'GET /api/posts/:id': getPost,
};

function dispatch(req, res) {
  const key = req.method + ' ' + req.url.split('?')[0];
  const handler = routes[key] || notFound;
  handler(req, res);
}
\`\`\`

## 何时该引入框架

- 需要复杂中间件链（鉴权、限流、日志）
- 团队协作需要统一约定
- 路由规模超过 30 条

原生优先、框架兜底，这是一个值得坚持的原则。`;

const P3 = `容器查询（Container Queries）是响应式设计的范式级更新。从此，组件不再需要猜测视口宽度，而是感知"自己所在的容器"。

## 为什么需要容器查询

组件被放在侧边栏还是主区域，表现完全不同。媒体查询无能为力，容器查询应运而生。

\`\`\`css
.card-list {
  container-type: inline-size;
  container-name: cards;
}

@container cards (min-width: 400px) {
  .card {
    display: grid;
    grid-template-columns: 1fr 2fr;
  }
}
\`\`\`

## 容器单位：cqw / cqh

| 单位 | 含义 |
| --- | --- |
| cqw | 容器宽度的 1% |
| cqh | 容器高度的 1% |
| cqi | 容器内联尺寸的 1% |

## 与媒体查询的配合

> 媒体查询管全局布局，容器查询管局部组件，二者各司其职。

\`\`\`css
/* 全局：栅格列数 */
@media (min-width: 900px) {
  .layout { grid-template-columns: 2fr 1fr; }
}

/* 局部：卡片自适应 */
@container (min-width: 600px) {
  .media-card { flex-direction: row; }
}
\`\`\`

## 浏览器支持

2023 年起主流浏览器全部支持，可以放心在组件库中落地。把组件从"视口依赖"中解放出来，这是响应式设计的未来。`;

const P4 = `性能优化的意义在于：每一毫秒的节省，都是在为用户的时间负责。这次实战，我们把首屏加载时间砍掉了 60%。

## 第一步：量化现状

使用 Lighthouse 与 Performance 面板采集基线：

| 指标 | 优化前 | 优化后 |
| --- | --- | --- |
| FCP | 2.8s | 0.9s |
| LCP | 4.2s | 1.5s |
| 传输体积 | 1.8MB | 320KB |

## 第二步：找到元凶

\`\`\`bash
# 用构建产物分析工具定位体积来源
npx source-map-explorer dist/*.js
\`\`\`

结果：一个 UI 库的按需引入失效，导致打进了 800KB 冗余代码。

## 第三步：对症下药

1. **代码分割**：路由级 dynamic import
2. **图片优化**：WebP + 懒加载 + 响应式尺寸
3. **字体子集化**：仅加载用到的字符
4. **缓存策略**：内容 hash + 强缓存

\`\`\`javascript
// 路由级代码分割
const Editor = () => import('./Editor.vue');
\`\`\`

## 第四步：持续守护

> 性能不是一次性的战役，而是持续的过程。

接入 Lighthouse CI，在每次合并请求中对比性能预算，让回归无处遁形。`;

const P5 = `好的工具链让开发如虎添翼。这份清单是我 2025 年的日常，全部免费开源，值得一试。

## 终端

- **Windows Terminal** + **Oh My Posh**：颜值与效率兼得
- **ripgrep**：比 grep 快一个数量级的搜索
- **zoxide**：智能目录跳转，告别 cd 噩梦

\`\`\`bash
# 一个命令安装核心工具
winget install BurntSushi.ripgrep.MSVC ajeetdsouza.zoxide
\`\`\`

## 编辑器

> 编辑器是程序员的第一件武器，值得认真配置。

- **VS Code**：主力编辑器
- **Neovim**：轻量场景的备选
- 主题推荐：One Dark Pro、Ayu

## 开发效率

| 工具 | 用途 |
| --- | --- |
| TablePlus | 数据库客户端 |
| Postman / Insomnia | API 调试 |
| Charles | 抓包分析 |
| Obsidian | 知识管理 |

## 健康提醒

> 番茄工作法 + 每小时起身活动，比任何工具都重要。

工具是手段，效率是目的，健康是底线。祝大家 2025 年写码愉快！`;

function ensureSeeded(force = false) {
  if (!force && db.users.length > 0) return false;
  if (force) reset();

  const admin = {
    id: uid(),
    username: 'admin',
    nickname: '站长',
    role: 'admin',
    ...hashPassword('admin123'),
    createdAt: now(),
  };
  db.users.push(admin);

  const mk = (name, slug, description) => ({
    id: uid(),
    name,
    slug: uniqueSlug(genSlug(slug || name), null, db.categories),
    description,
    createdAt: now(),
  });
  const catFront = mk('前端开发', 'frontend', 'TypeScript / CSS / 框架与组件化实践');
  const catBack = mk('后端开发', 'backend', 'Node.js / 数据库 / 服务端架构');
  const catEng = mk('工程化', 'engineering', '构建、性能、部署与效能工具');
  const catNote = mk('随笔', 'notes', '记录思考与生活碎片');
  db.categories.push(catFront, catBack, catEng, catNote);

  const mkTag = (name) => ({ id: uid(), name, slug: uniqueSlug(genSlug(name), null, db.tags) });
  const tTs = mkTag('TypeScript');
  const tNode = mkTag('Node.js');
  const tCss = mkTag('CSS');
  const tPerf = mkTag('性能优化');
  const tArch = mkTag('架构');
  const tTool = mkTag('效率工具');
  const tEng = mkTag('工程化');
  db.tags.push(tTs, tNode, tCss, tPerf, tArch, tTool, tEng);

  const posts = [
    {
      title: '深入 TypeScript 类型体操：从入门到拍案叫绝',
      cat: catFront,
      tags: [tTs, tArch],
      content: P1,
      featured: true,
      views: 486,
      daysAgo: 3,
      published: true,
    },
    {
      title: '零依赖 Node.js 服务：用原生模块构建完整 API',
      cat: catBack,
      tags: [tNode, tArch],
      content: P2,
      featured: true,
      views: 312,
      daysAgo: 6,
      published: true,
    },
    {
      title: 'CSS 容器查询实战：告别媒体查询地狱',
      cat: catFront,
      tags: [tCss],
      content: P3,
      featured: false,
      views: 258,
      daysAgo: 9,
      published: true,
    },
    {
      title: '性能优化实录：首屏加载时间砍掉 60%',
      cat: catEng,
      tags: [tPerf, tEng],
      content: P4,
      featured: false,
      views: 421,
      daysAgo: 12,
      published: true,
    },
    {
      title: '我的 2025 开发环境与效率工具清单',
      cat: catNote,
      tags: [tTool],
      content: P5,
      featured: false,
      views: 197,
      daysAgo: 16,
      published: true,
    },
    {
      title: '（草稿）深入理解事件循环：微任务与宏任务',
      cat: catBack,
      tags: [tNode],
      content: '## 待补充\n\n本文正在写作中，敬请期待。',
      featured: false,
      views: 0,
      daysAgo: 1,
      published: false,
    },
  ];

  const postIds = [];
  posts.forEach((p) => {
    const ts = new Date();
    ts.setDate(ts.getDate() - p.daysAgo);
    const iso = ts.toISOString();
    const id = uid();
    postIds.push(id);
    db.posts.push({
      id,
      title: p.title,
      slug: uniqueSlug(genSlug(p.title)),
      excerpt: '',
      content: p.content,
      cover: '',
      categoryId: p.cat.id,
      tags: p.tags.map((t) => t.id),
      status: p.published ? 'published' : 'draft',
      featured: p.featured,
      views: p.views,
      createdAt: iso,
      updatedAt: iso,
      publishedAt: p.published ? iso : null,
    });
  });

  const mkComment = (author, email, content, postIdx, status, daysAgo) => {
    const ts = new Date();
    ts.setDate(ts.getDate() - daysAgo);
    db.comments.push({
      id: uid(),
      postId: postIds[postIdx],
      author,
      email,
      content,
      status,
      createdAt: ts.toISOString(),
      ip: '127.0.0.1',
    });
  };
  mkComment('星辰大海', 'star@example.com', '类型体操这篇文章讲得太透彻了！infer 的部分终于看懂了，已收藏。', 0, 'approved', 2);
  mkComment('CodeWalker', 'walker@example.com', 'DeepPartial 的实现非常优雅，学到了。期待下一篇！', 0, 'approved', 1);
  mkComment('匿名访客', '', '请问容器查询和容器单位在移动端适配有什么坑吗？', 2, 'pending', 0);
  mkComment('DevNote', 'dev@example.com', '零依赖方案太适合内部小工具了，已经用 crypto 替换掉了 bcrypt。', 1, 'approved', 4);

  // 近 14 天访问量种子
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    db.dailyViews[key] = Math.floor(20 + Math.random() * 60);
  }

  save();
  return true;
}

module.exports = { ensureSeeded };

if (require.main === module) {
  ensureSeeded(true);
  console.log('✔ 种子数据已写入 data/db.json');
  console.log('  管理员账号: admin / admin123');
}
