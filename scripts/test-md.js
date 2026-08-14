'use strict';
global.window = {};
require('../public/shared/md.js');
const { db } = require('../server/db');

const post = db.posts.find((p) => p.status === 'published');
const r = window.MD.render(post.content);
const hasTokens = r.html.includes('tok-k') || r.html.includes('tok-s') || r.html.includes('tok-f') || r.html.includes('tok-c') || r.html.includes('tok-n');
console.log('has highlight spans:', hasTokens);
const classes = [...new Set((r.html.match(/class="tok-[a-z]"/g) || []))];
console.log('token classes:', classes.join(', '));
const cb = r.html.match(/<div class="code-block"[\s\S]*?<\/pre><\/div>/);
console.log('code block rendered:', !!cb);
const langLabel = r.html.match(/<span class="code-lang">([^<]+)<\/span>/);
console.log('code lang label:', langLabel ? langLabel[1] : 'none');
console.log(hasTokens && cb && langLabel ? 'MD HIGHLIGHT OK' : 'MD HIGHLIGHT FAIL');
process.exit(hasTokens && cb ? 0 : 1);
