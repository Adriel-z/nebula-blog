'use strict';
const fs = require('fs');
const md = fs.readFileSync('docs/USER_MANUAL.md', 'utf8');
const lines = md.split('\n');

const fences = md.match(/^\s*```\s*\w*\s*$/gm) || [];
console.log('代码围栏数(应为偶数):', fences.length, fences.length % 2 === 0 ? 'OK' : 'MISMATCH!');

const secs = lines.filter((l) => /^## \d+\./.test(l));
console.log('一级章节数:', secs.length);

const h1 = lines.filter((l) => /^# /.test(l));
console.log('H1 标题:', h1.length, '个');

console.log('总行数:', lines.length, '| 体积:', (fs.statSync('docs/USER_MANUAL.md').size / 1024).toFixed(1), 'KB');
console.log('残留占位符:', md.includes('<!--MORE-->') ? 'FOUND!' : '无');

const lastSec = secs[secs.length - 1];
console.log('最后一章:', lastSec, lastSec.includes('常见问题') ? 'OK(FAQ在最后)' : 'FAIL');

// 每章题点数复核
let current = null;
const counts = {};
for (const line of lines) {
  const s = line.match(/^## (\d+)\./);
  if (s) { current = s[1]; counts[current] = 0; continue; }
  if (current && /^\d+\. /.test(line.trim())) counts[current]++;
}
const bad = Object.entries(counts).filter(([, n]) => n < 20);
console.log('题点数复核:', bad.length ? 'FAIL ' + JSON.stringify(bad) : '全部章节 >=20 条');
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log('总题点数:', total);
process.exit(bad.length ? 1 : 0);
