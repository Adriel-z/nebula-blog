/* Nebula Blog — 轻量 Markdown 渲染器（含代码高亮与目录提取） */
window.MD = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function plain(s) {
    return String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  /* ---------- 行内语法 ---------- */
  // URL 消毒：协议白名单 + 防属性注入（esc 后 &quot; 等实体会在 HTML 解析时还原为引号）
  function sanitizeUrl(raw, isImg) {
    var url = String(raw || '').trim();
    if (!url) return '';
    // 拒绝任何可还原为引号/尖括号的实体（&quot; &#34; &#39; &lt; &gt; 及其 &amp; 前缀变体）
    if (/&(?:amp;)?(?:quot|#0?34|#0?39|lt|gt|#0?60);/i.test(url)) return '';
    // 无协议前缀 → 相对路径 / 锚点，安全
    var m = url.match(/^([a-z][a-z0-9+.-]*):/i);
    if (!m) return url;
    var p = m[1].toLowerCase();
    // 图片允许 data:image（如 base64 图）
    if (isImg && p === 'data') return /^data:image\//i.test(url) ? url : '';
    // 链接仅允许 http/https/mailto，杜绝 javascript:/vbscript:/data: 等
    return p === 'http' || p === 'https' || p === 'mailto' ? url : '';
  }

  function inline(s) {
    let t = esc(s);
    // 图片
    t = t.replace(
      /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
      function (m, alt, url, title) {
        var src = sanitizeUrl(url, true);
        if (!src) return '<span class="md-broken">[' + esc(alt) + ']</span>';
        return (
          '<img src="' + src + '" alt="' + esc(alt) + '" loading="lazy"' +
          (title ? ' title="' + esc(title) + '"' : '') + '>'
        );
      }
    );
    // 链接
    t = t.replace(
      /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
      function (m, text, url, title) {
        var href = sanitizeUrl(url, false);
        if (!href) return text; // 危险链接降级为纯文本
        var ext = /^(https?:|mailto:)/i.test(href);
        return (
          '<a href="' + href + '"' +
          (ext ? ' target="_blank" rel="noopener noreferrer nofollow"' : '') +
          (title ? ' title="' + esc(title) + '"' : '') +
          '>' + text + '</a>'
        );
      }
    );
    // 行内代码
    t = t.replace(/`([^`]+)`/g, function (m, c) {
      return '<code>' + c + '</code>';
    });
    // 加粗
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // 斜体
    t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    // 删除线
    t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return t;
  }

  /* ---------- 代码高亮 ---------- */
  var TOKEN_PATTERNS = {
    js: {
      cls: ['c', 's', 'k', 'n', 'f'],
      re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(?:const|let|var|function|return|if|else|for|while|do|new|typeof|instanceof|class|extends|implements|interface|type|enum|import|export|from|async|await|try|catch|finally|throw|switch|case|default|break|continue|in|of|this|super|readonly|public|private|protected|static|get|set|keyof|infer|never|unknown|any|string|number|boolean|void|symbol|null|undefined|true|false|yield|delete)\b|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*(?=\s*\()/g
    },
    ts: {
      cls: ['c', 's', 'k', 'n', 'f'],
      re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(?:const|let|var|function|return|if|else|for|while|do|new|typeof|instanceof|class|extends|implements|interface|type|enum|import|export|from|async|await|try|catch|finally|throw|switch|case|default|break|continue|in|of|this|super|readonly|public|private|protected|static|get|set|keyof|infer|never|unknown|any|string|number|boolean|void|symbol|null|undefined|true|false|yield|delete|namespace|declare|abstract|as|satisfies)\b|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*(?=\s*\()/g
    },
    css: {
      cls: ['c', 's', 'k', 'n'],
      re: /(\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(@[\w-]+|[a-zA-Z-]+(?=\s*:)|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|vmin|vmax|s|ms|fr)?\b|!important)/g
    },
    html: {
      cls: ['c', 't', 's'],
      re: /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w-]*(?:\s[^<>]*?)?\/?>)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g
    },
    bash: {
      cls: ['c', 's', 'k', 'n'],
      re: /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(?:sudo|npm|pnpm|yarn|node|cd|ls|mkdir|rm|cp|mv|git|echo|export|curl|wget|install|run|start|build|test|add|create|npx|cat|grep|rg|find|chmod|docker|kubectl|pnpm|nvm)\b|\b\d+(?:\.\d+)?\b/g
    },
    json: {
      cls: ['s', 'k', 'n'],
      re: /("(?:[^"\\\n]|\\.)*")|\b(?:true|false|null)\b|\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g
    },
    python: {
      cls: ['c', 's', 'k', 'n', 'f'],
      re: /(#[^\n]*|"""(?:[^"\\]|\\.)*"""|'''(?:[^'\\]|\\.)*''')|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(?:def|class|return|if|elif|else|for|while|import|from|as|try|except|finally|with|lambda|yield|raise|pass|break|continue|in|is|not|and|or|None|True|False|self|async|await|global|nonlocal)\b|\b\d+(?:\.\d+)?\b|[A-Za-z_][\w]*(?=\s*\()/g
    },
    shell: {
      cls: ['c', 's', 'k'],
      re: /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\$[\w]+|\b(?:echo|cd|ls|export|rm|mv|cp|mkdir|cat|sudo|curl|wget|git|docker|npm|pnpm|node)\b)/g
    },
  };

  var LANG_ALIAS = {
    javascript: 'js', jsx: 'js', node: 'js', ecmascript: 'js',
    typescript: 'ts', tsx: 'ts',
    shell: 'bash', sh: 'bash', zsh: 'bash', bash: 'bash',
    yml: 'json', yaml: 'json',
    py: 'python', python3: 'python',
    html: 'html', xml: 'html', svg: 'html', vue: 'html',
    css: 'css', scss: 'css', less: 'css',
  };

  function highlight(code, lang) {
    var key = (lang || '').toLowerCase();
    var def = TOKEN_PATTERNS[LANG_ALIAS[key] || key];
    if (!def) return null;
    var out = '';
    var last = 0;
    var m;
    var re = new RegExp(def.re.source, 'g');
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out += esc(code.slice(last, m.index));
      var cls = '';
      for (var i = 1; i < m.length; i++) {
        if (m[i] !== undefined) {
          cls = def.cls[i - 1] || '';
          break;
        }
      }
      out += '<span class="tok-' + cls + '">' + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    out += esc(code.slice(last));
    return out;
  }

  function renderCode(code, lang) {
    var label = (lang || 'text').toLowerCase();
    var body = highlight(code, lang) || esc(code);
    return (
      '<div class="code-block" data-lang="' + esc(label) + '">' +
      '<div class="code-head"><span class="code-dots"><i></i><i></i><i></i></span>' +
      '<span class="code-lang">' + esc(label) + '</span>' +
      '<button type="button" class="copy-btn" title="复制代码">复制</button></div>' +
      '<pre><code class="lang-' + esc(label) + '">' + body + '</code></pre>' +
      '</div>'
    );
  }

  /* ---------- 块级解析 ---------- */
  function render(md) {
    var toc = [];
    var src = String(md || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = src.split('\n');
    var html = [];
    var i = 0;
    var codeBuf = [];
    var codeLang = '';
    var inCode = false;

    function flushCode() {
      if (codeBuf.length) {
        html.push(renderCode(codeBuf.join('\n'), codeLang));
        codeBuf = [];
      }
    }

    function addInline(line) {
      html.push('<p>' + inline(line) + '</p>');
    }

    while (i < lines.length) {
      var line = lines[i];
      var fence = line.match(/^```(\w*)\s*$/);
      if (fence) {
        if (inCode) {
          inCode = false;
          flushCode();
        } else {
          inCode = true;
          codeLang = fence[1] || '';
          codeBuf = [];
        }
        i++;
        continue;
      }
      if (inCode) {
        codeBuf.push(line);
        i++;
        continue;
      }

      // 标题
      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        var level = h[1].length;
        var text = inline(h[2]);
        var id = 'h-' + toc.length;
        toc.push({ id: id, text: plain(text), level: level });
        html.push('<h' + level + ' id="' + id + '">' + text + '</h' + level + '>');
        i++;
        continue;
      }
      // 分隔线
      if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) {
        html.push('<hr>');
        i++;
        continue;
      }
      // 引用块
      if (/^\s*>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        html.push('<blockquote>' + quote.map(inline).join('<br>') + '</blockquote>');
        continue;
      }
      // 列表
      var listMatch = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
      if (listMatch) {
        var ordered = /^\d/.test(listMatch[1]);
        var items = [];
        while (i < lines.length) {
          var lm = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
          if (!lm) {
            // 列表内换行续行（缩进文本）
            if (/^\s+\S/.test(lines[i]) && items.length) {
              items[items.length - 1] += ' ' + lines[i].trim();
              i++;
              continue;
            }
            break;
          }
          var task = lm[2].match(/^\[([ xX])\]\s+(.*)$/);
          if (task) {
            var checked = /[xX]/.test(task[1]);
            items.push(
              '<li class="task-item"><input type="checkbox" disabled' +
                (checked ? ' checked' : '') + '><span>' + inline(task[2]) + '</span></li>'
            );
          } else {
            items.push('<li>' + inline(lm[2]) + '</li>');
          }
          i++;
        }
        html.push(ordered ? '<ol>' + items.join('') + '</ol>' : '<ul>' + items.join('') + '</ul>');
        continue;
      }
      // 表格
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|/.test(lines[i + 1])) {
        var rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(lines[i].trim().replace(/^\||\|$/g, ''));
          i++;
        }
        var header = rows[0].split('|').map(function (c) { return c.trim(); });
        var body = rows.slice(2).map(function (r) {
          return r.split('|').map(function (c) { return c.trim(); });
        });
        var th = header.map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('');
        var trs = body
          .map(function (r) {
            return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
          })
          .join('');
        html.push(
          '<div class="table-wrap"><table><thead><tr>' + th + '</tr></thead><tbody>' + trs + '</tbody></table></div>'
        );
        continue;
      }
      // 段落
      if (line.trim() === '') {
        i++;
        continue;
      }
      var para = [line];
      i++;
      while (i < lines.length && lines[i].trim() !== '' && !/^(#{1,6}\s|```|>|[-*+]|\d+[.)]\s|\s*\|)/.test(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      addInline(para.join('\n').replace(/\n/g, '<br>'));
    }
    flushCode();
    return { html: html.join('\n'), toc: toc };
  }

  function strip(src) {
    return String(src || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[#>*`_~\-|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function readingTime(src) {
    var t = strip(src);
    var cjk = (t.match(/[\u4e00-\u9fa5]/g) || []).length;
    var words = (t.match(/[a-zA-Z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 300 + words / 200));
  }

  /* 代码块复制按钮事件委托 */
  function bindCopy(container) {
    if (!container) return;
    container.addEventListener('click', function (e) {
      var btn = e.target.closest('.copy-btn');
      if (!btn) return;
      var block = btn.closest('.code-block');
      var codeEl = block && block.querySelector('code');
      if (!codeEl) return;
      var text = codeEl.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { btn.textContent = '已复制'; setTimeout(function () { btn.textContent = '复制'; }, 1500); },
          function () { fallbackCopy(text, btn); }
        );
      } else {
        fallbackCopy(text, btn);
      }
    });
  }

  function fallbackCopy(text, btn) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      btn.textContent = '已复制';
      setTimeout(function () { btn.textContent = '复制'; }, 1500);
    } catch (err) {}
    document.body.removeChild(ta);
  }

  return { render: render, strip: strip, readingTime: readingTime, esc: esc, bindCopy: bindCopy };
})();
