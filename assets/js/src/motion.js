/* ShenTechin MED — sitenin hareket katmanı (her sayfada).

   Tek dil: ölçüm. Çizgiler çizilir, ışık imleci izler, kartlar derinlik
   kazanır; hiçbir şey zıplamaz. Kurallar:
   - İçerik bu dosya olmadan da eksiksizdir; burada yalnızca hareket var.
   - İlk ekranda zaten görünen hiçbir şey gizlenip yeniden oynatılmaz.
   - "Hareketi azalt" tercihinde dosya hiçbir şey yapmadan çıkar.

   1 sahneler   ekrana girince bir kez: diyagram, beşgen, çubuk, başlık nabzı
   2 ışık       kartta imleci izleyen ışık ve hafif eğim (yalnızca fare)
   3 derinlik   kahraman destesi, yörünge ve madalyon imlece göre döner
   4 geçiş      tıklanan kartın çizimi yeni sayfadaki yerine uçar
   5 yörünge    ShenCode tanıtımında örnek profil biçim değiştirir */
(function (w, d) {
  'use strict';

  if (w.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in w) || !d.body.animate) return;

  var OUT = 'cubic-bezier(.16,1,.3,1)';
  var fine = w.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function all(sel, el) { return Array.prototype.slice.call((el || d).querySelectorAll(sel)); }
  function inOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; }

  function run(ms, step, done) {
    var t0 = 0;
    w.requestAnimationFrame(function f(now) {
      t0 = t0 || now;
      var p = Math.min(1, (now - t0) / ms);
      step(p);
      if (p < 1) w.requestAnimationFrame(f); else if (done) done();
    });
  }

  function play(el, from, ms, delay) {
    from.offset = 0;
    return el.animate([from], { duration: ms, delay: delay || 0, easing: OUT, fill: 'backwards' });
  }

  /* ---------- 1. SAHNELER ----------
     arm: öğe ekranın dışındayken başlangıç durumuna alır, geri alma
     işlevini döndürür. play: ekrana girince oynatır. İlk bakışta zaten
     görünen öğeye dokunulmaz. */
  var waiting = [];

  var io = new w.IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var el = e.target, s = el.stScene;
      var seen = e.intersectionRatio;
      if (!s.undo) {
        if (e.isIntersecting) {
          /* Ucundan görünüyorsa gizleme; iyice görününce ışık, duran
             çizginin üstünden geçsin. */
          if (s.again && seen < 0.6) return;
          io.unobserve(el);
          if (s.again) setTimeout(function () { s.again(el); }, 450);
          return;
        }
        s.undo = s.arm(el) || function () {};
        waiting.push(s);
        return;
      }
      if (seen < 0.3 && e.intersectionRect.height < w.innerHeight * 0.4) return;
      release(s, true);
    });
  }, { threshold: [0, 0.3, 0.6] });

  function release(s, animate) {
    var i = waiting.indexOf(s);
    if (i < 0) return;
    waiting.splice(i, 1);
    io.unobserve(s.el);
    s.undo();
    if (animate) s.play(s.el);
  }

  function hide(list, prop, value) {
    list.forEach(function (x) { x.style[prop] = value; });
    return function () { list.forEach(function (x) { x.style[prop] = ''; }); };
  }

  /* Diyagram: çizgi, ucundaki ışıkla birlikte çizilir. */
  function lines(svg) {
    return all('path.dg-line--1, path.dg-line--2', svg).filter(function (p) {
      return !p.matches('.dg-line--dash, .dg-line--ghost, .dg-beat');
    });
  }
  function late(svg) { return all('.dg-line--dash:not(line), .dg-gap, .dg-label', svg); }

  function trace(path, ms, delay, keep) {
    var len = path.getTotalLength();
    var ns = 'http://www.w3.org/2000/svg';
    var colour = w.getComputedStyle(path).stroke;
    var head = [10, 4].map(function (r, i) {
      var c = d.createElementNS(ns, 'circle');
      c.setAttribute('r', r);
      c.style.fill = colour;
      c.style.opacity = i ? 1 : 0.22;
      path.parentNode.appendChild(c);
      return c;
    });
    var put = function (p) {
      var q = path.getPointAtLength(len * p);
      head.forEach(function (c) { c.setAttribute('cx', q.x); c.setAttribute('cy', q.y); });
      if (keep) return;
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len * (1 - p);
    };
    put(0);
    setTimeout(function () {
      run(ms, function (p) { put(inOut(p)); }, function () {
        if (!keep) path.style.strokeDasharray = path.style.strokeDashoffset = '';
        head.forEach(function (c) {
          c.animate([{ opacity: 0 }], { duration: 500, fill: 'forwards' }).onfinish = function () { c.remove(); };
        });
      });
    }, delay);
  }

  function pulse(host) {
    var line = d.createElement('i');
    line.setAttribute('aria-hidden', 'true');
    line.style.cssText = 'position:absolute;left:0;bottom:-26px;width:160px;height:16px;pointer-events:none;opacity:0;' +
      'background:var(--accent-gradient);-webkit-mask:var(--pulse-mask) center/100% 100% no-repeat;mask:var(--pulse-mask) center/100% 100% no-repeat';
    host.style.position = 'relative';
    host.appendChild(line);
    var x = Math.max(0, host.offsetWidth - 160);
    line.animate([
      { transform: 'none', opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 },
      { transform: 'translateX(' + x + 'px)', opacity: 0 }
    ], { duration: 1500, easing: 'cubic-bezier(.45,0,.3,1)' }).onfinish = function () { line.remove(); };
  }

  var SCENES = [
    { sel: '.figure .diagram',
      arm: function (s) {
        var L = lines(s), undo = [hide(late(s), 'opacity', 0), hide(all('.dg-band', s), 'opacity', 0)];
        L.forEach(function (p) { p.style.strokeDasharray = p.style.strokeDashoffset = p.getTotalLength(); });
        return function () {
          undo.forEach(function (f) { f(); });
          L.forEach(function (p) { p.style.strokeDasharray = p.style.strokeDashoffset = ''; });
        };
      },
      again: function (s) { lines(s).forEach(function (p, i) { trace(p, 1700, i * 260, true); }); },
      play: function (s) {
        lines(s).forEach(function (p, i) { trace(p, 1700, i * 260); });
        all('.dg-band', s).forEach(function (b, i) {
          b.style.transformBox = 'fill-box';
          b.style.transformOrigin = '0 50%';
          play(b, { transform: 'scaleX(0)' }, 620, i * 190);
        });
        late(s).forEach(function (x, i) { play(x, { opacity: 0 }, 700, x.matches('.dg-label') ? 260 + i * 190 : 1300); });
      } },
    { sel: '.penta:not(.code-orbit__penta), .radar__svg',
      arm: function (s) { return hide(all('.penta__poly, .radar__now, .penta circle', s), 'transform', 'scale(0)'); },
      play: function (s) {
        all('.penta__poly, .radar__now', s).forEach(function (p) { play(p, { transform: 'scale(0) rotate(-50deg)' }, 1100); });
        /* Radarın noktaları zaten .radar__now grubunun içinde. */
        all('.penta circle', s).forEach(function (c, i) { play(c, { transform: 'scale(0) rotate(-50deg)' }, 1100, 60 + i * 45); });
      } },
    { sel: '.pbar, .theme-row__bar',
      arm: function (b) { return b.firstElementChild && hide([b.firstElementChild], 'visibility', 'hidden'); },
      play: function (b) {
        var f = b.firstElementChild, row = b.closest('.facet');
        if (!f) return;
        f.style.transformOrigin = '0 50%';
        play(f, { transform: 'scaleX(0)' }, 1000, row ? all('.facet', row.parentNode).indexOf(row) * 80 : 80);
      } },
    { sel: '.section-head, .code-sec__head', arm: function () {}, play: pulse }
  ];

  function scan() {
    SCENES.forEach(function (def) {
      all(def.sel).forEach(function (el) {
        if (el.stScene) return;
        el.stScene = { el: el, arm: def.arm, play: def.play, again: def.again };
        io.observe(el);
      });
    });
  }
  scan();
  /* Rapor sayfaları içeriği sonradan çizer; eklenenler de sahneye girsin. */
  if (d.querySelector('#radar, #penta')) {
    var due = 0;
    new w.MutationObserver(function () {
      if (!due) due = w.requestAnimationFrame(function () { due = 0; scan(); });
    }).observe(d.getElementById('main'), { childList: true, subtree: true });
  }
  w.addEventListener('beforeprint', function () { waiting.slice().forEach(function (s) { release(s); }); });

  /* .reveal animasyonu bitince sınıf kalkar: ileri dolgulu animasyon
     kartın üzerine gelme hareketini eziyordu. */
  d.addEventListener('animationend', function (e) {
    if (e.animationName === 'fadeUp' && e.target.classList.contains('is-in')) e.target.classList.remove('reveal', 'is-in');
  });

  /* ---------- 2. IŞIK ---------- */
  function lit(card) {
    var stop = card.querySelector('.medal stop');
    var tint = stop ? stop.getAttribute('stop-color') : 'var(--tone,var(--c,var(--brand)))';
    var glow = d.createElement('i');
    glow.setAttribute('aria-hidden', 'true');
    glow.style.cssText = 'position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s;' +
      'background:radial-gradient(300px circle at var(--mx) var(--my),color-mix(in srgb,' + tint + ' 20%,transparent),transparent 72%)';
    if (w.getComputedStyle(card).position === 'static') card.style.position = 'relative';
    card.appendChild(glow);
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      glow.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      glow.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      glow.style.opacity = 1;
      /* Geniş kart daha az eğilir; kenarı hep aynı miktarda oynar. */
      var k = Math.min(5, 1500 / r.width);
      card.style.transform = 'perspective(900px) translateY(-4px) rotateX(' + ((0.5 - y) * k).toFixed(2) +
        'deg) rotateY(' + ((x - 0.5) * k).toFixed(2) + 'deg)';
    });
    card.addEventListener('pointerleave', function () {
      glow.style.opacity = 0;
      card.style.transform = '';
    });
  }

  if (fine) {
    d.addEventListener('pointerover', function (e) {
      var c = e.target.closest && e.target.closest('.tcard, .hcard, .pcard, .post, .feature, .hp-pillar');
      if (c && !c.stLit) { c.stLit = 1; lit(c); }
    });
  }

  /* ---------- 3. DERİNLİK ----------
     Sahne imlece doğru döner; öndeki katman arkadakinden fazla kayar. */
  function depth(host, stage, layers, deg) {
    if (!host || !stage) return;
    var tx = 0, ty = 0, x = 0, y = 0, on = false;
    function tick() {
      x += (tx - x) * 0.09; y += (ty - y) * 0.09;
      stage.style.transform = 'perspective(1000px) rotateX(' + (-y * deg).toFixed(2) + 'deg) rotateY(' + (x * deg).toFixed(2) + 'deg)';
      layers.forEach(function (l) { l[0].style.translate = (x * l[1]).toFixed(1) + 'px ' + (y * l[1]).toFixed(1) + 'px'; });
      on = Math.abs(tx - x) + Math.abs(ty - y) > 0.002;
      if (on) w.requestAnimationFrame(tick);
      else if (!tx && !ty) { stage.style.transform = ''; layers.forEach(function (l) { l[0].style.translate = ''; }); }
    }
    function aim(a, b) { tx = a; ty = b; if (!on) { on = true; w.requestAnimationFrame(tick); } }
    host.addEventListener('pointermove', function (e) {
      var r = host.getBoundingClientRect();
      aim((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    });
    host.addEventListener('pointerleave', function () { aim(0, 0); });
  }

  if (fine) {
    depth(d.querySelector('.hero'), d.querySelector('.hero-deck'),
      all('.deck-card').map(function (c, i) { return [c, i === 2 ? 20 : -9]; }), 7);
    depth(d.querySelector('.code-hero'), d.querySelector('.code-orbit'),
      all('.code-orbit__medal').map(function (m) { return [m, 14]; }), 9);
    depth(d.querySelector('.hp-hero'), d.querySelector('.hp-hero__medal'), [], 16);
  }

  /* ---------- 4. GEÇİŞ ----------
     Adlar hedef sayfada hero.css ve doc.css'te sabittir. Aynı ad bir
     sayfada iki kez geçerse tarayıcı geçişi iptal eder; önce temizlenir. */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var card = a && a.closest('.hcard, .hmini, .tcard');
    if (!card) return;
    var art = card.querySelector('.medal, .tcard__art .ill');
    if (!art) return;
    all('.hp-hero__medal, .st-fly').forEach(function (x) { x.style.viewTransitionName = 'none'; });
    art.classList.add('st-fly');
    art.style.viewTransitionName = art.matches('.medal') ? 'hero-medal' : 'test-art';
  });

  /* ---------- 5. YÖRÜNGE ----------
     Örnek profil, galeriden üç kahramanın şekline bürünüp başa döner ve
     durur. Şekil madalyondaki güçlü/zayıf işaretlerinden kurulur. */
  (function orbit() {
    var box = d.querySelector('.code-orbit');
    var svg = box && box.querySelector('.penta');
    var cards = all('.hcard:not([data-strong="flat"])');
    if (!svg || cards.length < 20) return;
    var poly = svg.querySelector('.penta__poly'), dots = all('circle', svg);
    var slot = box.querySelector('.code-orbit__medal');
    var cap = box.parentNode.querySelector('figcaption');
    var home = { v: dots.map(function (c) { return (Math.hypot(+c.getAttribute('cx'), +c.getAttribute('cy')) - 8) / 72 * 100; }),
      m: slot.firstElementChild, t: cap.innerHTML };
    var lead = cap.textContent.split(' · ')[0];
    var list = [6, 11, 18].map(function (n) {
      var c = cards[n], m = c.querySelector('.medal').cloneNode(true);
      /* Kopyanın gradyanı kendi kimliğini taşısın. */
      var g = m.querySelector('linearGradient'), id = g.id;
      m.innerHTML = m.innerHTML.split(id).join(id + '-o');
      m.setAttribute('width', 96); m.setAttribute('height', 96);
      return { m: m, t: lead + ' · ' + c.querySelector('.hcard__name').textContent,
        v: all('.medal__tick', m).map(function (k, i) {
          return k.matches('.medal__tick--strong') ? 86 : k.matches('.medal__tick--weak') ? 30 : 55 + (i % 2 ? 6 : -4);
        }) };
    }).concat(home);
    var now = home, visible = false, hold = false;

    function shape(v) {
      var pts = v.map(function (x, i) {
        var a = (-90 + i * 72) * Math.PI / 180, r = 8 + x / 100 * 72;
        return [(Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1)];
      });
      poly.setAttribute('d', 'M' + pts.map(function (p) { return p.join(' '); }).join('L') + 'Z');
      dots.forEach(function (c, i) { c.setAttribute('cx', pts[i][0]); c.setAttribute('cy', pts[i][1]); });
    }
    function next() {
      if (!list.length) return;
      if (!visible || hold || d.hidden) { setTimeout(next, 600); return; }
      var a = now.v, b = list.shift(), old = now.m;
      now = b;
      run(1100, function (p) { p = inOut(p); shape(a.map(function (x, i) { return x + (b.v[i] - x) * p; })); });
      old.animate([{ transform: 'scale(.6) rotate(60deg)', opacity: 0 }], { duration: 380, easing: 'ease-in' }).onfinish = function () {
        slot.replaceChild(b.m, old);
        play(b.m, { transform: 'scale(.6) rotate(-60deg)', opacity: 0 }, 700);
        cap.innerHTML = '';
        if (b === home) cap.innerHTML = home.t; else cap.textContent = b.t;
        play(cap, { opacity: 0 }, 500);
      };
      setTimeout(next, 3400);
    }
    new w.IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(box);
    box.addEventListener('pointerenter', function () { hold = true; });
    box.addEventListener('pointerleave', function () { hold = false; });
    setTimeout(next, 2600);
  })();
})(window, document);
