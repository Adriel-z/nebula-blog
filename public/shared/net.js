/* Nebula Blog — 粒子网络背景动画 */
window.NET = (function () {
  'use strict';

  function init(canvas, opts) {
    if (!canvas || !canvas.getContext) return null;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      canvas.style.display = 'none';
      return null;
    }
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, pts = [], raf = null;

    function accent() {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      return v || opts.accent || '#22d3ee';
    }
    var ACCENT = accent();

    function resize() {
      W = canvas.width = canvas.offsetWidth || window.innerWidth;
      H = canvas.height = canvas.offsetHeight || window.innerHeight;
      var n = Math.min(90, Math.max(30, Math.floor((W * H) / 22000)));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
        });
      }
    }

    function step() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      var i, j, p;
      for (i = 0; i < pts.length; i++) {
        p = pts[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = ACCENT;
        ctx.globalAlpha = 0.45;
        ctx.fill();
      }
      for (i = 0; i < pts.length; i++) {
        for (j = i + 1; j < pts.length; j++) {
          var dx = pts[i].x - pts[j].x;
          var dy = pts[i].y - pts[j].y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 120) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.strokeStyle = ACCENT;
            ctx.globalAlpha = (1 - d / 120) * 0.16;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(step);
    }

    resize();
    step();
    window.addEventListener('resize', resize);

    return {
      destroy: function () {
        if (raf) cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
      },
    };
  }

  return { init: init };
})();
