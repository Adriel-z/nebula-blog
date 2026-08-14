'use strict';
/* 静态一致性检查：图标名与 DOM id 引用 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const iconsJs = fs.readFileSync(path.join(root, 'public', 'shared', 'icons.js'), 'utf8');
const icons = [...iconsJs.matchAll(/^\s{2}(\w+):\s*'/gm)].map((m) => m[1]);
const iconSet = new Set(icons);

let failed = 0;

function checkIcons(file) {
  const src = fs.readFileSync(file, 'utf8');
  const used = new Set([...src.matchAll(/icon\(\s*'([^']+)'/g)].map((m) => m[1]));
  const missing = [...used].filter((i) => !iconSet.has(i));
  if (missing.length) {
    failed++;
    console.log('✘ ' + path.basename(file) + ' 使用了不存在的图标: ' + missing.join(', '));
  } else {
    console.log('✔ ' + path.basename(file) + ' 图标引用全部有效 (' + used.size + ' 种)');
  }
}

function checkIds(file, htmlFile) {
  const src = fs.readFileSync(file, 'utf8');
  const html = fs.readFileSync(htmlFile, 'utf8');
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  // JS 内动态创建的 id（渲染模板里出现 id="xxx"）
  const createdInJs = new Set([...src.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const used = new Set([...src.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]));
  const missing = [...used].filter((id) => !htmlIds.has(id) && !createdInJs.has(id));
  if (missing.length) {
    failed++;
    console.log('✘ ' + path.basename(file) + ' 引用了骨架与 JS 中都不存在的 id: ' + missing.join(', '));
  } else {
    console.log('✔ ' + path.basename(file) + ' DOM id 引用全部有效 (' + used.size + ' 个)');
  }
}

console.log('== 图标检查 ==');
checkIcons(path.join(root, 'public', 'js', 'blog-app.js'));
checkIcons(path.join(root, 'public', 'admin', 'js', 'admin-app.js'));

console.log('== DOM id 检查 ==');
checkIds(path.join(root, 'public', 'js', 'blog-app.js'), path.join(root, 'public', 'index.html'));
checkIds(path.join(root, 'public', 'admin', 'js', 'admin-app.js'), path.join(root, 'public', 'admin', 'index.html'));

if (failed) { console.log('\n❌ 发现 ' + failed + ' 处问题'); process.exit(1); }
console.log('\n✅ 静态一致性检查全部通过');
