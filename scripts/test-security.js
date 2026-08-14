'use strict';
/* 安全加固回归测试：验证 XSS / 上传 / 限流 / 安全头等修复是否生效（需服务器运行）
 * 注意：本测试会触发登录限流（锁定本机 IP 15 分钟），请在验证 / 冒烟测试之后运行；
 *       触发后重启服务即可立即解除限流。独立运行：npm run test:security
 */
const base = process.argv[2] || 'http://localhost:3000';
let failed = 0;

function check(name, cond, extra) {
  if (cond) console.log('  ✔ ' + name + (extra ? '  ' + extra : ''));
  else { failed++; console.log('  ✘ ' + name + (extra ? '  ' + extra : '')); }
}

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
  return { status: res.status, data, text, headers: res.headers };
}

(async () => {
  console.log('== 1. Markdown XSS 消毒 ==');
  global.window = {};
  require('../public/shared/md.js');
  let r = window.MD.render('[点击](javascript:alert(1))');
  check('javascript: 链接被降级为纯文本', !r.html.includes('href="javascript:') && r.html.includes('点击'), r.html);
  r = window.MD.render('[点击](JaVaScRiPt:alert(1))');
  check('大小写变体也被拦截', !/href=["']javascript/i.test(r.html));
  r = window.MD.render('[点击](vbscript:msgbox(1))');
  check('vbscript: 被拦截', !/href=["']vbscript/i.test(r.html));
  r = window.MD.render('![图](javascript:alert(1))');
  check('图片 javascript: 被拦截', !/src=["']javascript/i.test(r.html) && r.html.includes('md-broken'));
  r = window.MD.render('[注入](https://ok.com/a"onclick="alert(1))');
  check('真实引号属性注入被拦截', !r.html.includes('<a') && !r.html.includes('onclick='), r.html);
  r = window.MD.render('[注入](https://ok.com/a&quot;onclick=&quot;alert(1))');
  check('字面 &quot; 变体(esc后为&amp;quot;)不产生链接', !r.html.includes('<a'), r.html);
  r = window.MD.render('[注入](https://ok.com/a onclick="alert(1))');
  check('含空格的注入写法不解析为链接(纯文本)', !r.html.includes('<a'), '输出为转义文本');
  r = window.MD.render('[正常](https://example.com?a=1&b=2)');
  check('正常 http 链接保留(&amp; 合法)', r.html.includes('href="https://example.com?a=1&amp;b=2"'), r.html);
  r = window.MD.render('![正常](data:image/png;base64,iVBORw0KGgo=)');
  check('data:image 图片允许', r.html.includes('data:image/png'));
  r = window.MD.render('[相对路径](/post/abc)');
  check('站内相对链接保留', r.html.includes('href="/post/abc"'));

  console.log('== 2. SVG 上传消毒 ==');
  const login = await req('POST', '/api/auth/login', { username: 'admin', password: 'admin123' });
  const token = login.data.token;
  check('登录成功', login.status === 200);
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
  r = await req('POST', '/api/admin/upload', { dataUrl: 'data:image/svg+xml;base64,' + b64('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') }, token);
  check('含 <script> 的 SVG 被拒绝', r.status === 400, r.data && r.data.error);
  r = await req('POST', '/api/admin/upload', { dataUrl: 'data:image/svg+xml;base64,' + b64('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>') }, token);
  check('含 onload 事件的 SVG 被拒绝', r.status === 400, r.data && r.data.error);
  r = await req('POST', '/api/admin/upload', { dataUrl: 'data:image/svg+xml;base64,' + b64('<svg xmlns="http://www.w3.org/2000/svg"><a xlink:href="javascript:alert(1)">x</a></svg>') }, token);
  check('含 javascript: 的 SVG 被拒绝', r.status === 400, r.data && r.data.error);
  const goodSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="4" fill="#22d3ee"/></svg>';
  r = await req('POST', '/api/admin/upload', { dataUrl: 'data:image/svg+xml;base64,' + b64(goodSvg) }, token);
  check('合法 SVG 上传成功', r.status === 200 && /^\/uploads\//.test(r.data.url), r.data.url);
  if (r.data && r.data.url) {
    const svgRes = await fetch(base + r.data.url);
    const csp = svgRes.headers.get('content-security-policy') || '';
    check('SVG 响应带 CSP(script 禁执行)', /script-src 'none'|default-src 'none'/.test(csp), csp);
    check('SVG 响应带 nosniff', (svgRes.headers.get('x-content-type-options') || '').toLowerCase() === 'nosniff');
  }

  console.log('== 3. 登录限流 ==');
  let blocked = false;
  for (let i = 0; i < 5; i++) {
    const lr = await req('POST', '/api/auth/login', { username: 'admin', password: 'wrong-pass' });
    if (lr.status === 429) blocked = true;
  }
  const lr6 = await req('POST', '/api/auth/login', { username: 'admin', password: 'wrong-pass' });
  check('连续 6 次错误后返回 429', lr6.status === 429 || blocked, 'status=' + lr6.status);
  check('429 提示含剩余时间', !lr6.data || /分钟/.test(lr6.data.error || ''));

  console.log('== 4. 安全响应头 ==');
  const home = await fetch(base + '/');
  check('X-Content-Type-Options: nosniff', home.headers.get('x-content-type-options') === 'nosniff');
  check('X-Frame-Options: DENY', home.headers.get('x-frame-options') === 'DENY');
  check('Referrer-Policy 存在', !!home.headers.get('referrer-policy'));
  check('无 X-Powered-By 泄露', !home.headers.get('x-powered-by'));
  const apiRes = await fetch(base + '/api/site');
  check('API 响应也带安全头', apiRes.headers.get('x-content-type-options') === 'nosniff');

  console.log('== 5. 其他加固 ==');
  r = await req('GET', '/api/posts?q=' + 'a'.repeat(5000));
  check('超长搜索词被截断处理(仍 200)', r.status === 200 && r.data.items !== undefined);
  r = await req('PUT', '/api/admin/settings', { __proto__: { polluted: 1 }, siteTitle: 'Nebula 星云博客' }, token);
  check('__proto__ 键不污染(设置仍正常)', r.status === 200 && r.data.settings.siteTitle === 'Nebula 星云博客');
  r = await req('GET', '/api/admin/stats', undefined, token);
  check('管理接口正常(修复未破坏功能)', r.status === 200);

  console.log('');
  if (failed) { console.log('❌ 安全测试 ' + failed + ' 项失败'); process.exit(1); }
  console.log('✅ 安全加固测试全部通过');
})().catch((e) => { console.error('测试异常:', e); process.exit(1); });
