/* ShenTechin MED — 4 saniyelik açılış sahnesi (yalnızca ana sayfa).

   0,00–1,15  Nabız: bir ışık noktası logodaki EKG çizgisini çizer
   1,15–2,30  Atım patlar; beş sütunun rengi beşgeni kurar, sarmalla döner
   2,30–3,10  Birleşmeden logo doğar
   3,10–4,00  Karanlık iris gibi açılır, logo menüdeki yerine uçar

   Her kare yalnızca zamanın (t) fonksiyonudur; biriken durum yoktur.
   Yavaş makinede kare atlansa bile sahne yine tam 4 saniyede biter.
   Tıklama, tuş, kaydırma ya da "Geç" düğmesi doğrudan açılışa atlar. */
(function (w, d) {
  'use strict';

  var root = d.documentElement;
  var box = d.querySelector('.intro');
  if (!box) return;
  var cv = box.querySelector('canvas');
  var g = cv.getContext && cv.getContext('2d');
  /* Örtü hiç açılmadıysa ya da emniyet animasyonu çoktan kaldırdıysa çekil. */
  if (!g || !root.classList.contains('intro-on') || w.getComputedStyle(box).opacity !== '1') {
    box.remove();
    return;
  }
  box.style.animation = 'none';

  var BURST = 1150, GATHER = 1880, FUSE = 2300, OPEN = 3100, END = 4000;
  var TAU = Math.PI * 2;
  /* rest, move, fuel, mind, bond — PILLAR_HEX'in koyu zemin için açılmış tonları */
  var HUES = ['#818cf8', '#fb923c', '#4ade80', '#22d3ee', '#f472b6'];

  var W, H, S, cx, cy, sky, rainbow;
  var navLogo = d.querySelector('.navbar .logo');
  var skipBtn = box.querySelector('.intro__skip');
  var meta = d.querySelector('meta[name="theme-color"]');
  var metaWas = meta && meta.getAttribute('content');

  /* ---------- yardımcılar ---------- */
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function span(t, a, b) { return clamp((t - a) / (b - a)); }
  function outCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function outExpo(x) { return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); }
  function outBack(x) { return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); }
  function inOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; }
  function bell(x, m, s) { return Math.exp(-(x - m) * (x - m) / (2 * s * s)); }

  /* Tohumlu rastgele: sahne her açılışta aynı koreografiyi oynar. */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  /* Işık lekeleri bir kez çizilip damga gibi basılır (shadowBlur çok yavaş). */
  function glow(hex) {
    var c = d.createElement('canvas');
    c.width = c.height = 64;
    var x = c.getContext('2d');
    var r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.14, hex);
    r.addColorStop(0.4, hex + '55');
    r.addColorStop(1, hex + '00');
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
    return c;
  }
  var lights = HUES.map(glow);
  var blue = glow('#38bdf8');

  function stamp(img, x, y, r, a) {
    if (a <= 0.004 || r <= 0) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(img, x - r, y - r, r * 2, r * 2);
  }

  var i, stars = [], sparks = [];
  for (i = 0; i < 120; i++) stars.push({ x: rnd() - 0.5, y: rnd() - 0.5, z: 0.3 + rnd() * 0.7, p: rnd() * TAU });
  for (i = 0; i < 150; i++) sparks.push({ a: rnd() * TAU, v: 0.15 + rnd() * 0.75, r: 1.5 + rnd() * 4.5, l: 500 + rnd() * 700, c: i % 5 });

  /* ---------- ölçü ---------- */
  function fit() {
    W = w.innerWidth; H = w.innerHeight;
    S = Math.min(W, H * 0.9); cx = W / 2; cy = H / 2;
    /* Büyük ekranda piksel sayısı 5 milyonu geçmesin. */
    var k = Math.min(w.devicePixelRatio || 1, 2, Math.sqrt(5e6 / (W * H)));
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    rainbow = null;
    sky = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.7);
    sky.addColorStop(0, '#0e1c3a');
    sky.addColorStop(0.5, '#081022');
    sky.addColorStop(1, '#050914');
    measure();
  }

  /* ---------- logo ---------- */
  var ghost = null, lit = null, veil = null, letters = [], big = 1, fly = null, logoW = 0;

  function makeLogos() {
    if (!navLogo) return;
    ghost = d.createElement('span');
    ghost.className = 'logo';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.innerHTML = navLogo.innerHTML;
    lit = ghost.cloneNode(true);
    lit.className = 'logo logo--lit';
    /* Harfler tek tek yükselsin diye ayrılır; rozet bütün kalır. */
    var word = d.createElement('span');
    lit.firstChild.textContent.split('').forEach(function (ch) {
      var s = d.createElement('span');
      s.textContent = ch;
      word.appendChild(s);
      letters.push(s);
    });
    lit.replaceChild(word, lit.firstChild);
    letters.push(lit.querySelector('.med-badge'));
    /* Sıra: sayfa < ghost (sayfanın renginde) < tuval < lit (beyaz).
       İris yazının üstünden geçerken renk kendiliğinden değişir. */
    box.insertBefore(ghost, cv);
    veil = d.createElement('div');
    veil.className = 'intro__lit';
    veil.appendChild(lit);
    box.insertBefore(veil, skipBtn);
  }

  function measure() {
    if (!navLogo) return;
    var r = navLogo.getBoundingClientRect();
    if (!r.width) return;
    logoW = Math.min(W * 0.78, 660);
    big = logoW / r.width;
    fly = { x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy };
    var size = parseFloat(w.getComputedStyle(navLogo).fontSize) * big + 'px';
    if (ghost) ghost.style.fontSize = lit.style.fontSize = size;
  }

  function placeLogos(t, hole) {
    if (!fly || skipped) return;
    var on = t >= FUSE;
    ghost.style.visibility = t >= OPEN ? 'visible' : 'hidden';
    lit.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    var f = inOut(span(t, OPEN + 60, END - 60));
    var k = 1 + (1 / big - 1) * f;
    /* Düz çizgi yerine hafif bir yay: önce yukarı, sonra köşeye. */
    var tr = 'translate(-50%,-50%) translate(' + (fly.x * Math.pow(f, 1.25)).toFixed(2) + 'px,' +
      (fly.y * Math.pow(f, 0.85)).toFixed(2) + 'px) scale(' + k.toFixed(4) + ')';
    ghost.style.transform = lit.style.transform = tr;
    if (hole > 0) {
      veil.classList.add('is-cut');
      veil.style.setProperty('--hole', hole.toFixed(1) + 'px');
    }
    if (t < OPEN) {
      letters.forEach(function (s, n) {
        var from = Math.abs(n - 4.5) * 26;
        var p = outBack(span(t, FUSE + 20 + from, FUSE + 380 + from));
        s.style.opacity = clamp(p * 1.4);
        s.style.transform = 'translateY(' + ((1 - p) * 0.7).toFixed(3) + 'em) scale(' + (0.5 + p * 0.5).toFixed(3) + ')';
      });
    } else if (letters[0].style.transform) {
      letters.forEach(function (s) { s.style.transform = s.style.opacity = ''; });
    }
  }

  /* ---------- EKG ---------- */
  var QRS = [[-0.24, 0], [-0.16, 0.14], [-0.02, -1], [0.11, 0.46], [0.19, 0]];
  function beat(x) {
    var y = -0.13 * bell(x, -0.55, 0.08) - 0.24 * bell(x, 0.58, 0.11);
    for (var n = 1; n < QRS.length; n++) {
      var a = QRS[n - 1], b = QRS[n];
      if (x >= a[0] && x < b[0]) return y + a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    }
    return y;
  }
  function ecg(x) {
    var u = (x - cx) / (S * 0.32);
    return (beat(u) + 0.3 * (beat(u + 1.75) + beat(u - 1.75))) * S * 0.27;
  }

  /* Aynı yolu üç kalınlıkta üst üste çizmek: ucuz ve pürüzsüz bir ışıma. */
  function neon(paint, width, a) {
    g.strokeStyle = paint;
    [[9, 0.07], [3.6, 0.2], [1, 1]].forEach(function (l) {
      g.lineWidth = width * l[0];
      g.globalAlpha = a * l[1];
      g.stroke();
    });
  }

  function drawPulse(t) {
    if (t > BURST + 60) return;
    var run = span(t, 40, 1020);
    var head = (0.5 + (run - 0.5) * (0.72 + 0.28 * Math.pow(2 * run - 1, 2))) * W * 1.04 - W * 0.02;
    /* Son 130 ms: çizgi ışık olarak merkeze çekilir. */
    var pull = Math.pow(span(t, 1000, BURST + 20), 2);
    var tail = Math.max(-10, head - W * 1.15);
    var x, first = true;
    g.beginPath();
    for (x = tail; x <= head; x += 2) {
      var px = cx + (x - cx) * (1 - pull), py = cy + ecg(x) * (1 - pull);
      if (first) { g.moveTo(px, py); first = false; } else g.lineTo(px, py);
    }
    var p = g.createLinearGradient(tail, 0, Math.max(tail + 1, head), 0);
    p.addColorStop(0, 'rgba(37,99,235,0)');
    p.addColorStop(0.45, '#2563eb');
    p.addColorStop(0.85, '#38bdf8');
    p.addColorStop(1, '#fff');
    neon(pull ? '#7dd3fc' : p, 2.4, 1);
    if (!pull) {
      var y = cy + ecg(head);
      stamp(blue, head, y, 46, span(t, 0, 120));
      stamp(blue, head, y, 14, 1);
    }
    stamp(blue, cx, cy, S * 0.3 * pull, pull);
  }

  function drawGrid(t) {
    var a = 0.075 * span(t, 0, 350) * (1 - span(t, 950, BURST + 200));
    if (!a) return;
    var step = 44, n;
    g.strokeStyle = '#60a5fa'; g.lineWidth = 1; g.globalAlpha = a;
    g.beginPath();
    for (n = cx % step; n < W; n += step) { g.moveTo(n, 0); g.lineTo(n, H); }
    for (n = cy % step; n < H; n += step) { g.moveTo(0, n); g.lineTo(W, n); }
    g.stroke();
  }

  /* ---------- beş sütun ---------- */
  function orb(n, t) {
    var out = outBack(span(t, BURST, BURST + 560));
    var back = Math.pow(span(t, GATHER, FUSE), 2.6);
    var r = S * 0.27 * out * (1 - back) * (1 + 0.05 * bell(t, 1790, 50));
    var a = -Math.PI / 2 + n * TAU / 5 - 3.4 * (1 - outCubic(span(t, BURST, BURST + 640))) + 4.6 * back;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  }

  function drawPillars(t) {
    if (t < BURST || t > FUSE) return;
    var pts = [0, 1, 2, 3, 4].map(function (n) { return orb(n, t); });
    var web = outCubic(span(t, BURST + 380, BURST + 680));
    var n, m;
    if (web) {
      [1, 0.66, 0.33].forEach(function (k, ring) {
        g.beginPath();
        for (n = 0; n < 5; n++) {
          var a = pts[n], b = pts[(n + 1) % 5];
          var ax = cx + (a[0] - cx) * k, ay = cy + (a[1] - cy) * k;
          g.moveTo(ax, ay);
          g.lineTo(ax + (b[0] - a[0]) * k * web, ay + (b[1] - a[1]) * k * web);
          if (!ring) { g.moveTo(cx, cy); g.lineTo(cx + (a[0] - cx) * web, cy + (a[1] - cy) * web); }
        }
        if (ring) { g.strokeStyle = '#93c5fd'; g.lineWidth = 1; g.globalAlpha = 0.25 * web; g.stroke(); }
        else neon('#93c5fd', 1.1, 0.5 * web);
      });
    }
    for (n = 0; n < 5; n++) {
      /* Kuyruk: son 200 ms'lik yol, uca doğru incelip sönen parçalar. */
      g.lineCap = 'butt';
      g.strokeStyle = HUES[n];
      for (m = 26; m > 0; m--) {
        var q = orb(n, Math.max(BURST, t - m * 8)), o = orb(n, Math.max(BURST, t - (m - 1) * 8));
        var f = 1 - m / 27;
        g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(o[0], o[1]);
        g.lineWidth = S * 0.05 * f; g.globalAlpha = 0.16 * f; g.stroke();
        g.lineWidth = S * 0.013 * f + 0.5; g.globalAlpha = 0.75 * f; g.stroke();
      }
      g.lineCap = 'round';
      stamp(lights[n], pts[n][0], pts[n][1], S * 0.1, 0.75);
      stamp(lights[n], pts[n][0], pts[n][1], S * 0.034, 1);
    }
  }

  function drawSparks(t, at, reach) {
    var e = t - at;
    if (e < 0 || e > 1200) return;
    sparks.forEach(function (s) {
      var life = e / s.l;
      if (life >= 1) return;
      var r = outExpo(life) * s.v * S * reach;
      stamp(lights[s.c], cx + Math.cos(s.a) * r, cy + Math.sin(s.a) * r + life * life * 26, s.r * (2.2 - life), (1 - life) * 0.95);
    });
  }

  function drawShock(t, at, reach) {
    var p = span(t, at, at + 620);
    if (!p || p === 1) return;
    g.beginPath();
    g.arc(cx, cy, outCubic(p) * S * reach, 0, TAU);
    neon('#7dd3fc', 2.2 * (1 - p) + 0.4, (1 - p) * 0.8);
    stamp(blue, cx, cy, S * (0.35 + p * 0.5), Math.pow(1 - p, 3));
  }

  /* Logonun altındaki imza: beş renkli küçük nabız. */
  function drawSignature(t) {
    var p = outCubic(span(t, FUSE + 260, FUSE + 640));
    if (!p || !logoW || skipped) return;
    var half = logoW * 0.5, y = cy + logoW * 0.16, x;
    g.beginPath();
    for (x = -half * p; x <= half * p; x += 2) {
      g.lineTo(cx + x, y + beat(x / (half * 0.42)) * logoW * 0.045);
    }
    if (!rainbow || rainbow.w !== half) {
      rainbow = { w: half, p: g.createLinearGradient(cx - half, 0, cx + half, 0) };
      HUES.forEach(function (c, n) { rainbow.p.addColorStop(n / 4, c); });
    }
    neon(rainbow.p, 2.2, 1 - span(t, OPEN, OPEN + 260));
  }

  function drawStars(t) {
    var warp = 1 + 0.12 * outCubic(span(t, BURST, BURST + 700)) + 0.5 * Math.pow(span(t, OPEN - 150, END), 2);
    g.fillStyle = '#bfdbfe';
    stars.forEach(function (s) {
      var k = 1 + (warp - 1) * s.z * 2 + t * 0.00001 * s.z;
      g.globalAlpha = span(t, 0, 500) * s.z * (0.35 + 0.25 * Math.sin(t * 0.004 + s.p));
      var r = s.z * 1.8;
      g.fillRect(cx + s.x * W * 1.1 * k, cy + s.y * H * 1.1 * k, r, r);
    });
  }

  /* ---------- kare ---------- */
  function draw(t) {
    var iris = inOut(span(t, OPEN, END - 60));
    var hole = iris * Math.sqrt(cx * cx + cy * cy) * 1.06;

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    g.globalCompositeOperation = 'lighter';
    drawStars(t);
    drawGrid(t);
    drawPulse(t);
    drawShock(t, BURST, 0.75);
    drawSparks(t, BURST, 0.8);
    drawPillars(t);
    drawShock(t, FUSE, 1.1);
    drawSparks(t, FUSE, 1.15);
    drawSignature(t);

    if (hole > 0) {
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(cx, cy, hole, 0, TAU);
      g.fill();
      /* İrisin kenarı: beş rengin tamamı. */
      g.globalCompositeOperation = 'source-over';
      var edge = g.createLinearGradient(cx - hole, cy - hole, cx + hole, cy + hole);
      HUES.forEach(function (c, n) { edge.addColorStop(n / 4, c); });
      neon(edge, 3.4, 1 - Math.pow(iris, 6));
    }
    placeLogos(t, hole);
  }

  /* ---------- sayfanın sahneye girişi ---------- */
  function enter(sel, from, delay, step, rate) {
    from.opacity = 0;
    /* Şart: tek kare offset'siz verilirse tarayıcı onu BİTİŞ karesi sayar. */
    from.offset = 0;
    d.querySelectorAll(sel).forEach(function (el, n) {
      if (!el.animate) return;
      el.animate([from], {
        duration: 480, delay: delay + n * step, fill: 'backwards', easing: 'cubic-bezier(.16,1,.3,1)'
      }).playbackRate = rate;
    });
  }

  var t0 = 0, opened = false, skipped = false, over = false, rate = 1;

  function open() {
    opened = true;
    box.style.pointerEvents = 'none';
    skipBtn.style.opacity = 0;
    if (meta) meta.setAttribute('content', metaWas);
    if (!skipped) { measure(); if (fly) navLogo.style.visibility = 'hidden'; }
    enter('.hero-content > *', { translate: '0 34px' }, 140, 52, rate);
    enter('.deck-card', { translate: '0 90px', scale: '.6', rotate: '-14deg' }, 120, 100, rate);
  }

  function finish() {
    if (over) return;
    over = true;
    if (navLogo) navLogo.style.visibility = '';
    if (meta && !opened) meta.setAttribute('content', metaWas);
    box.remove();
    w.removeEventListener('resize', fit);
    ['keydown', 'wheel', 'touchmove'].forEach(function (n) { w.removeEventListener(n, skip); });
  }

  function skip(e) {
    if (opened || over) return;
    /* Tab ile "Geç" düğmesine ulaşılabilsin; kısayollar bozulmasın. */
    if (e && e.type === 'keydown' && (/^(Tab|Shift|Control|Alt|Meta)$/.test(e.key) || e.metaKey || e.ctrlKey)) return;
    skipped = true;
    rate = 1.6;
    if (ghost) ghost.style.visibility = lit.style.visibility = 'hidden';
    t0 = w.performance.now() - OPEN / rate;
  }

  function frame(now) {
    if (over) return;
    if (!t0) t0 = now;
    var t = Math.max(0, (now - t0) * rate);
    if (t >= END) { finish(); return; }
    try {
      if (t >= OPEN && !opened) open();
      draw(t);
    } catch (e) { finish(); return; }
    w.requestAnimationFrame(frame);
  }

  makeLogos();
  fit();
  draw(0);
  box.style.background = 'none';
  if (meta) meta.setAttribute('content', '#050914');
  box.addEventListener('click', skip);
  w.addEventListener('resize', fit);
  ['keydown', 'wheel', 'touchmove'].forEach(function (n) { w.addEventListener(n, skip, { passive: true }); });
  /* Yazı tipi geç inerse logo ölçüsü tazelensin. */
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (!over && !opened) measure(); });
  w.requestAnimationFrame(frame);
})(window, document);
