/* ShenTechin MED — kahramanın açıklanışı (yalnızca ShenCode sonuç ekranı).

   0,0–0,9  Beş sütunun ışığı sarmal çizerek madalyonun yerinde toplanır
   0,9      Kahramanın iki rengiyle dalga; madalyon belirir (CSS medalIn)
   0,9–2,1  Madalyondan çıkan nabız kartı geçer, haneler sırayla kilitlenir

   code.js #reveal kartına is-in ekleyince başlar. Sonuç zaten yazılıdır;
   burada yalnızca CSS animasyonları geciktirilir ve üstüne ışık çizilir. */
(function (w, d) {
  'use strict';

  var card = d.getElementById('reveal');
  if (!card || w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var HUES = ['#818cf8', '#fb923c', '#4ade80', '#22d3ee', '#f472b6'];
  var HIT = 850, END = 2300, TAU = Math.PI * 2;

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function span(t, a, b) { return clamp((t - a) / (b - a)); }

  function start() {
    if (d.hidden) return;
    var medal = d.getElementById('hero-medal');
    var digits = Array.prototype.slice.call(card.querySelectorAll('.codebar__digit'));
    var total = d.getElementById('code-total');
    var cv = d.createElement('canvas'), g = cv.getContext('2d');
    if (!medal || !g) return;

    var box = card.getBoundingClientRect(), m = medal.getBoundingClientRect();
    var W = box.width, H = box.height;
    var cx = m.left - box.left + m.width / 2, cy = m.top - box.top + m.height / 2, R = m.width / 2;
    var k = Math.min(2, w.devicePixelRatio || 1);
    cv.width = W * k; cv.height = H * k;
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
    card.insertBefore(cv, card.children[1] || null);
    g.scale(k, k);
    g.lineCap = g.lineJoin = 'round';
    g.globalCompositeOperation = 'lighter';
    var css = w.getComputedStyle(card);
    var ca = css.getPropertyValue('--ca').trim() || HUES[0], cb = css.getPropertyValue('--cb').trim() || HUES[4];

    /* Yazılar ışık varınca gelsin. */
    medal.style.animationDelay = (HIT - 120) + 'ms';
    card.querySelectorAll('h1, .reveal-card__tag').forEach(function (x, i) { x.style.animationDelay = HIT + 60 + i * 90 + 'ms'; });
    digits.forEach(function (x, i) { x.style.animationDelay = HIT + 180 + i * 90 + 'ms'; });
    var real = digits.map(function (x) { return x.textContent; });
    var sum = Number(total.textContent), sumText = total.textContent;
    var locked = false;
    function settle() {
      if (locked) return;
      locked = true;
      digits.forEach(function (x, i) { x.textContent = real[i]; });
      total.textContent = sumText;
    }

    /* Işıklar kartın içinden görünerek gelsin: geniş kartta yatık elips. */
    var reach = Math.max(W * 0.62, H * 0.7), flat = Math.min(1, H * 0.85 / reach);
    function at(n, t) {
      var p = Math.pow(span(t, n * 35 - 120, HIT), 1.7);
      var a = n * TAU / 5 - 1.2 + p * 5.2, r = reach * (1 - p);
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * (flat + (1 - flat) * p)];
    }
    function neon(colour, width, a) {
      g.strokeStyle = colour;
      [[7, 0.08], [3, 0.22], [1, 1]].forEach(function (l) { g.lineWidth = width * l[0]; g.globalAlpha = a * l[1]; g.stroke(); });
    }
    function beat(x) {
      var q = [[-0.24, 0], [-0.16, 0.14], [-0.02, -1], [0.11, 0.46], [0.19, 0]], n;
      for (n = 1; n < 5; n++) if (x >= q[n - 1][0] && x < q[n][0]) return q[n - 1][1] + (q[n][1] - q[n - 1][1]) * (x - q[n - 1][0]) / (q[n][0] - q[n - 1][0]);
      return -0.2 * Math.exp(-Math.pow(x - 0.58, 2) / 0.024);
    }

    function draw(t) {
      var n, i;
      g.clearRect(0, 0, W, H);
      if (t < HIT) {
        g.lineCap = 'butt';
        for (n = 0; n < 5; n++) for (i = 24; i > 0; i--) {
          var a = at(n, Math.max(0, t - i * 9)), b = at(n, Math.max(0, t - (i - 1) * 9)), f = 1 - i / 25;
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
          g.strokeStyle = HUES[n];
          g.lineWidth = 12 * f; g.globalAlpha = 0.15 * f; g.stroke();
          g.lineWidth = 3 * f + 0.4; g.globalAlpha = 0.95 * f; g.stroke();
        }
        g.lineCap = 'round';
        return;
      }
      [[0, 700, 3.2, ca], [110, 900, 4.6, cb]].forEach(function (s) {
        var p = span(t, HIT + s[0], HIT + s[0] + s[1]);
        if (!p || p === 1) return;
        g.beginPath();
        g.arc(cx, cy, R * (0.9 + (1 - Math.pow(1 - p, 3)) * s[2]), 0, TAU);
        neon(s[3], 2.4 * (1 - p) + 0.3, (1 - p) * 0.9);
      });
      /* Nabız madalyondan kartın sağ kenarına koşar ve söner. */
      var run = span(t, HIT, HIT + 1000), x0 = cx + R * 0.9, len = W - x0;
      if (run > 0) {
        var head = x0 + len * (1 - Math.pow(1 - run, 2)), tail = Math.max(x0, head - len * 0.55), y = H - 26;
        if (len < W * 0.3) { head = W * run; tail = Math.max(0, head - W * 0.55); }
        g.beginPath();
        for (i = tail; i <= head; i += 2) g.lineTo(i, y + beat((i - (W * 0.62)) / 70) * 20);
        var paint = g.createLinearGradient(tail, 0, head + 1, 0);
        paint.addColorStop(0, 'rgba(255,255,255,0)');
        paint.addColorStop(1, '#fff');
        neon(paint, 1.8, 1 - span(t, HIT + 750, HIT + 1300));
      }
    }

    var t0 = 0, last = 0;
    w.requestAnimationFrame(function f(now) {
      t0 = t0 || now;
      var t = now - t0;
      if (t >= END) { settle(); cv.remove(); return; }
      draw(t);
      if (!locked && now - last > 55) {
        last = now;
        digits.forEach(function (x, i) {
          x.textContent = t > HIT + 520 + i * 150 ? real[i] : String(1 + Math.floor(Math.random() * 9));
        });
        if (!isNaN(sum)) total.textContent = String(Math.round(sum * (1 - Math.pow(1 - span(t, HIT, HIT + 1100), 3))));
        if (t > HIT + 1200) settle();
      }
      w.requestAnimationFrame(f);
    });
    /* Sekme arkaya atılırsa kareler durur; sayılar yine de doğru kalsın. */
    w.setTimeout(settle, END + 300);
  }

  if (card.classList.contains('is-in')) { start(); return; }
  var mo = new w.MutationObserver(function () {
    if (card.classList.contains('is-in')) { mo.disconnect(); start(); }
  });
  mo.observe(card, { attributes: true, attributeFilter: ['class'] });
})(window, document);
