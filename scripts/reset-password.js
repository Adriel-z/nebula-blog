'use strict';
/* 重置管理员密码脚本
 * 用法: node scripts/reset-password.js <用户名> <新密码>
 * 或:   npm run reset:password -- admin newpass123
 */
const path = require('path');
const { db, save } = require(path.join(__dirname, '..', 'server', 'db'));
const { hashPassword } = require(path.join(__dirname, '..', 'server', 'auth'));

const [, , username, password] = process.argv;

if (!username || !password) {
  console.error('用法: node scripts/reset-password.js <用户名> <新密码>');
  console.error('示例: node scripts/reset-password.js admin newpass123');
  process.exit(1);
}

const user = db.users.find((u) => u.username === String(username).trim());
if (!user) {
  console.error('✘ 用户不存在: ' + username);
  console.error('  当前用户列表: ' + db.users.map((u) => u.username).join(', '));
  process.exit(1);
}

if (String(password).length < 6) {
  console.error('✘ 新密码至少 6 位');
  process.exit(1);
}

Object.assign(user, hashPassword(String(password)));
save();
console.log('✔ 已重置用户「' + user.username + '」的密码（' + user.nickname + '）');
console.log('  请立即使用新密码登录后台，登录后可在「站点设置 → 账号」再次修改。');
