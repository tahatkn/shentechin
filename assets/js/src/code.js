/* ShenTechin MED — ShenCode sonuç ekranı.

   Kaynaklar: soru bankası (assets/js/data/shencode.js) ve dil başına
   rapor metni (assets/js/results/shencode.<dil>.js). İkisi de derleme
   zamanında tools/content-shencode.mjs'ten üretilir.

   Kahraman ataması tools/lib/shencode.mjs → analyse() ile BİREBİR
   aynıdır; check.mjs ikisini rastgele cevaplarla karşılaştırır.

   Güvenlik: adres çubuğundaki cevaplar kullanıcı girdisidir; yalnızca
   1–10 aralığında sayıya çevrilir. Ekrandaki metinlerin hepsi derleme
   zamanı sabitlerinden gelir ve textContent ile yazılır. Profil (boy,
   kilo…) yalnızca localStorage'da durur ve paylaşım bağlantısına ya da
   paylaşım kartına hiçbir zaman girmez. */
(function (w, d) {
  'use strict';

  var T = w.T || {};
  var MAX = 10;
  var CODE = '123456789a';
  var KEYS = ['rest', 'move', 'fuel', 'mind', 'bond'];
  var HEX = { rest: '#4f46e5', move: '#ea580c', fuel: '#16a34a', mind: '#0891b2', bond: '#db2777' };
  var FLAT_HEX = {
    'summit-keeper': ['#f59e0b', '#b45309'], equilibrist: ['#0ea5e9', '#6366f1'],
    pathfinder: ['#14b8a6', '#0369a1'], spark: ['#f59e0b', '#e11d48'], phoenix: ['#e11d48', '#7c3aed']
  };
  var FLAT_SPREAD = 15;
  var NS = 'http://www.w3.org/2000/svg';
  var PROFILE_KEY = 'stq:profile';
  var RANGES = { age: [12, 110], height: [120, 230], weight: [30, 300], waist: [40, 200] };
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function lang() { return d.documentElement.lang === 'tr' ? 'tr' : 'en'; }
  function $(id) { return d.getElementById(id); }
  function fmt(key, vars) {
    var s = T[key] || '';
    Object.keys(vars || {}).forEach(function (k) {
      s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
    });
    return s;
  }
  function dec(n, digits) {
    var s = n.toFixed(digits);
    return lang() === 'tr' ? s.replace('.', ',') : s;
  }
  function el(tag, cls, text) {
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function svg(tag, attrs, parent) {
    var n = d.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(w.localStorage.getItem(key));
      w.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
    return null;
  }
  function bandOf(p) { return p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low'; }
  function hide(id) { var n = $(id); if (n) n.hidden = true; }

  /* ---------------------------------------------------------
     1. SONUÇ — önce adres çubuğu (#c=f.<25> / #c=d.<100>), sonra kayıt
     --------------------------------------------------------- */

  function decodeHash() {
    var m = /[#&]c=([fd])\.([1-9a]+)/.exec(w.location.hash || '');
    if (!m) return null;
    var vals = [];
    for (var i = 0; i < m[2].length; i++) {
      var v = CODE.indexOf(m[2][i]) + 1;
      if (v < 1 || v > MAX) return null;
      vals.push(v);
    }
    var mode = m[1] === 'd' ? 'deep' : 'full';
    if ((mode === 'full' && vals.length !== 25) || (mode === 'deep' && vals.length !== 100)) return null;
    return { mode: mode, raw: vals, shared: true };
  }

  function readStored() {
    var r = store('stq:code');
    if (!r || !Array.isArray(r.answers) || !r.answers.length) return null;
    var ok = r.answers.every(function (p) {
      return Array.isArray(p) && p[1] >= 1 && p[1] <= MAX && p[0] >= 0 && p[0] < 100;
    });
    return ok ? r : null;
  }

  function encodeHash(result) {
    return '#c=' + (result.mode === 'deep' ? 'd' : 'f') + '.' +
      result.answers.map(function (p) { return CODE[p[1] - 1]; }).join('');
  }

  /* ---------------------------------------------------------
     2. PUANLAMA VE ATAMA — lib/shencode.mjs'in eşi
     --------------------------------------------------------- */

  function analyse(data, texts, pairs) {
    var ps = {}, pn = {}, fs = {}, fn = {}, all = 0;
    var norm = function (sum, n) { return Math.round(((sum - n) / (n * (MAX - 1))) * 100); };
    pairs.forEach(function (p) {
      var qi = p[0];
      var s = data.reverse.indexOf(qi) !== -1 ? MAX + 1 - p[1] : p[1];
      var g = data.groups[qi], f = data.facets[qi];
      ps[g] = (ps[g] || 0) + s; pn[g] = (pn[g] || 0) + 1;
      fs[f] = (fs[f] || 0) + s; fn[f] = (fn[f] || 0) + 1;
      all += s;
    });
    var pillars = {}, facets = {}, fcount = {};
    KEYS.forEach(function (k) { pillars[k] = pn[k] ? norm(ps[k], pn[k]) : 0; });
    Object.keys(fs).forEach(function (k) { facets[k] = norm(fs[k], fn[k]); fcount[k] = fn[k]; });
    return {
      pillars: pillars, facets: facets, fcount: fcount,
      total: norm(all, pairs.length), hero: pickHero(pillars, texts.heroes)
    };
  }

  function pickHero(pillars, heroes) {
    var strong = KEYS[0], weak = KEYS[0];
    KEYS.forEach(function (k) {
      if (pillars[k] > pillars[strong]) strong = k;
      if (pillars[k] < pillars[weak]) weak = k;
    });
    var spread = pillars[strong] - pillars[weak];
    if (spread < FLAT_SPREAD) {
      var mean = KEYS.reduce(function (a, k) { return a + pillars[k]; }, 0) / KEYS.length;
      var flat = heroes.filter(function (h) { return h.level !== null; })
        .sort(function (a, b) { return b.level - a.level; });
      for (var i = 0; i < flat.length; i++) if (mean >= flat[i].level) return flat[i];
    }
    for (var j = 0; j < heroes.length; j++) {
      if (heroes[j].strong === strong && heroes[j].weak === weak) return heroes[j];
    }
    return heroes[0];
  }

  function codeOf(pillars) {
    return KEYS.map(function (k) { return Math.min(9, Math.floor(pillars[k] / 10)); }).join('');
  }

  function coloursOf(h) { return h.strong ? [HEX[h.strong], HEX[h.weak]] : FLAT_HEX[h.id]; }

  /* ---------------------------------------------------------
     3. MADALYON — tools/shencode-art.mjs → medal() ile aynı çizim
     --------------------------------------------------------- */

  var gidSeq = 0;
  function medal(h, size) {
    var c = coloursOf(h), gid = 'cm' + (++gidSeq);
    var s = svg('svg', { viewBox: '0 0 120 120', width: size, height: size, class: 'medal', 'aria-hidden': 'true' });
    var defs = svg('defs', {}, s);
    var lg = svg('linearGradient', { id: gid, x2: 1, y2: 1 }, defs);
    svg('stop', { 'stop-color': c[0] }, lg);
    svg('stop', { offset: 1, 'stop-color': c[1] }, lg);
    svg('circle', { class: 'medal__halo', cx: 60, cy: 60, r: 55, stroke: 'url(#' + gid + ')' }, s);
    svg('circle', { cx: 60, cy: 60, r: 45, fill: 'url(#' + gid + ')' }, s);
    svg('circle', { class: 'medal__ring', cx: 60, cy: 60, r: 45 }, s);
    svg('path', { class: 'medal__gloss', d: 'M27 48a36 36 0 0 1 58-22' }, s);
    svg('path', { class: 'medal__em', transform: 'translate(36 36)', d: h.emblem }, s);
    KEYS.forEach(function (k, i) {
      var a = (-90 + i * 72) * Math.PI / 180;
      var role = k === h.strong ? 'strong' : k === h.weak ? 'weak' : 'rest';
      var t = svg('circle', {
        class: 'medal__tick medal__tick--' + role,
        cx: (60 + Math.cos(a) * 55).toFixed(1), cy: (60 + Math.sin(a) * 55).toFixed(1),
        r: role === 'rest' ? 2.2 : 4
      }, s);
      if (role === 'strong') t.setAttribute('fill', HEX[k]);
      if (role === 'weak') t.setAttribute('stroke', HEX[k]);
    });
    return s;
  }

  /* ---------------------------------------------------------
     4. EKRAN
     --------------------------------------------------------- */

  function renderReveal(res, texts, result) {
    var h = res.hero, c = coloursOf(h);
    var card = $('reveal');
    card.style.setProperty('--ca', c[0]);
    card.style.setProperty('--cb', c[1]);
    var host = $('hero-medal');
    host.textContent = '';
    host.appendChild(medal(h, 168));
    $('hero-name').textContent = h.name;
    $('hero-tag').textContent = h.tagline;
    d.title = h.name + ' — ShenCode';

    var digits = $('code-digits');
    digits.textContent = '';
    var code = codeOf(res.pillars);
    digits.setAttribute('aria-label', (T.sc_code_label || '') + ' ' + code.split('').join(' '));
    code.split('').forEach(function (ch, i) {
      var k = KEYS[i];
      var s = el('span', 'codebar__digit');
      s.style.setProperty('--c', HEX[k]);
      s.style.setProperty('--i', String(i));
      s.title = texts.pillars[k].name + ': ' + res.pillars[k];
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch;
      digits.appendChild(s);
    });
    $('code-total').textContent = String(res.total);
    $('code-mode').textContent = T[result.mode === 'deep' ? 'sc_mode_deep' : 'sc_mode_full'] || '';
    if (!reduced) card.classList.add('is-in');
  }

  function renderWhy(res, texts) {
    var h = res.hero, P = res.pillars;
    var strong = KEYS[0], weak = KEYS[0];
    KEYS.forEach(function (k) { if (P[k] > P[strong]) strong = k; if (P[k] < P[weak]) weak = k; });
    var gap = P[strong] - P[weak];
    var avg = Math.round(KEYS.reduce(function (a, k) { return a + P[k]; }, 0) / KEYS.length);
    $('why-text').textContent = h.strong
      ? fmt('sc_why_pair', { strong: texts.pillars[strong].name, s: P[strong], weak: texts.pillars[weak].name, w: P[weak], gap: gap })
      : fmt('sc_why_flat', { gap: gap, avg: avg });
    $('hero-desc').textContent = h.desc;
    [['hero-powers', h.powers], ['hero-watch', h.watch]].forEach(function (pair) {
      var ul = $(pair[0]);
      ul.textContent = '';
      pair[1].forEach(function (t) { ul.appendChild(el('li', '', t)); });
    });
    $('hero-quest').textContent = h.quest;
    pentagon(res, texts);
  }

  function pentagon(res, texts) {
    var host = $('penta');
    var R = 78;
    var pt = function (i, r) {
      var a = (-90 + i * 72) * Math.PI / 180;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    var path = function (vals) {
      return vals.map(function (v, i) {
        var p = pt(i, 8 + (v / 100) * (R - 8));
        return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      }).join('') + 'Z';
    };
    var s = svg('svg', { viewBox: '-130 -112 260 232', class: 'penta penta--result', role: 'img',
      'aria-label': KEYS.map(function (k) { return texts.pillars[k].name + ' ' + res.pillars[k]; }).join(', ') });
    [100, 66, 33].forEach(function (f) {
      svg('path', { class: 'penta__grid', d: path(KEYS.map(function () { return f; })) }, s);
    });
    KEYS.forEach(function (k, i) {
      var p = pt(i, R);
      svg('line', { class: 'penta__axis', x1: 0, y1: 0, x2: p[0].toFixed(1), y2: p[1].toFixed(1) }, s);
    });
    var poly = svg('path', { class: 'penta__poly', d: path(KEYS.map(function (k) { return res.pillars[k]; })) }, s);
    poly.style.setProperty('--ca', coloursOf(res.hero)[0]);
    KEYS.forEach(function (k, i) {
      var p = pt(i, 8 + (res.pillars[k] / 100) * (R - 8));
      svg('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 4.5, fill: HEX[k], class: 'penta__dot' }, s);
      var q = pt(i, R + 20);
      var t = svg('text', { class: 'penta__label', x: q[0].toFixed(1), y: (q[1] - 2).toFixed(1) }, s);
      t.textContent = texts.pillars[k].name;
      var v = svg('text', { class: 'penta__val', x: q[0].toFixed(1), y: (q[1] + 12).toFixed(1), fill: HEX[k] }, s);
      v.textContent = String(res.pillars[k]);
    });
    host.textContent = '';
    host.appendChild(s);
  }

  function bar(pct, colour) {
    var b = el('div', 'pbar');
    var f = el('i');
    f.style.background = colour;
    b.appendChild(f);
    if (reduced) f.style.width = pct + '%';
    else setTimeout(function () { f.style.width = pct + '%'; }, 200);
    return b;
  }

  function renderPillars(res, texts, result) {
    var host = $('pillars');
    host.textContent = '';
    var deep = result.mode === 'deep';
    var order = KEYS.slice().sort(function (a, b) { return res.pillars[a] - res.pillars[b]; });
    order.forEach(function (k) {
      var p = texts.pillars[k], v = res.pillars[k], band = bandOf(v);
      var card = el('article', 'pillar');
      card.style.setProperty('--c', HEX[k]);
      card.setAttribute('data-band', band);

      var top = el('div', 'pillar__top');
      var ic = svg('svg', { class: 'icon pillar__icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
      svg('use', { href: '#i-' + p.icon }, ic);
      var name = el('div', 'pillar__name');
      name.append(el('strong', '', p.name), el('span', '', p.what));
      var val = el('span', 'pillar__val tnum', String(v));
      var chip = el('span', 'pillar__band', T['sc_band_' + band] || '');
      top.append(ic, name, chip, val);
      card.append(top, bar(v, HEX[k]));
      card.appendChild(el('p', 'pillar__text', band === 'good' ? p.high : band === 'mid' ? p.mid : p.low));

      var fwrap = el('div', 'facets');
      Object.keys(texts.facets).filter(function (f) { return texts.facets[f].p === k; }).forEach(function (f) {
        if (res.facets[f] === undefined) return;
        var row = el('div', 'facet');
        row.append(el('span', 'facet__name', texts.facets[f].name), bar(res.facets[f], HEX[k]),
          el('span', 'facet__val tnum', String(res.facets[f])));
        fwrap.appendChild(row);
      });
      if (deep) card.appendChild(fwrap);

      var foot = el('div', 'pillar__foot');
      var why = el('details', 'pillar__why');
      why.append(el('summary', '', T.sc_why_matters || ''), el('p', '', p.why));
      foot.appendChild(why);
      p.tests.forEach(function (tst) {
        var a = el('a', 'pillar__test', fmt('sc_pillar_test', { name: tst.name }));
        a.href = (w.QUIZ_URL || '/quiz/') + '?type=' + tst.id + '&mode=full';
        foot.appendChild(a);
      });
      card.appendChild(foot);
      host.appendChild(card);
    });
    if (!deep) {
      var cta = $('deep-cta');
      if (cta && !result.shared) cta.hidden = false;
    }
  }

  /* Kaldıraç: bir sütunun potansiyele uzaklığı × (1 + diğer sütunlara
     etkisi × onların uzaklığı). En yüksek skor kazanır. */
  function lever(res, texts) {
    var P = res.pillars, L = texts.links;
    var best = null;
    KEYS.forEach(function (k) {
      var gap = 100 - P[k];
      var spread = 0;
      Object.keys(L[k]).forEach(function (q) { spread += L[k][q] * (100 - P[q]) / 100; });
      var score = gap * (1 + spread);
      if (!best || score > best.score) best = { key: k, score: score };
    });
    var targets = Object.keys(L[best.key])
      .filter(function (q) { return P[q] < 75; })
      .sort(function (a, b) { return L[best.key][b] * (100 - P[b]) - L[best.key][a] * (100 - P[a]); })
      .slice(0, 2);
    return { key: best.key, targets: targets };
  }

  function node(x, y, k, texts, P, big) {
    var g = svg('g', { class: 'lnode' + (big ? ' lnode--big' : '') });
    svg('circle', { cx: x, cy: y, r: big ? 30 : 22, fill: HEX[k] }, g);
    var t = svg('text', { x: x, y: y + 5, class: 'lnode__val' }, g);
    t.textContent = String(P[k]);
    var n = svg('text', { x: x, y: y + (big ? 48 : 38), class: 'lnode__name' }, g);
    n.textContent = texts.pillars[k].name;
    return g;
  }

  function renderLever(res, texts) {
    var lv = lever(res, texts);
    res.lever = lv.key;
    var host = $('lever');
    host.textContent = '';
    var P = res.pillars;
    var s = svg('svg', { viewBox: '0 0 300 150', class: 'lever__svg', 'aria-hidden': 'true' });
    var defs = svg('defs', {}, s);
    var mk = svg('marker', { id: 'lv-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    svg('path', { d: 'M0 0L10 5L0 10Z', class: 'lever__head' }, mk);
    var pos = [[220, 36], [220, 112]];
    lv.targets.forEach(function (q, i) {
      svg('path', { class: 'lever__arrow', d: 'M92 ' + (lv.targets.length > 1 ? 74 : 74) + 'C140 74 150 ' + pos[i][1] + ' 192 ' + pos[i][1], 'marker-end': 'url(#lv-arrow)' }, s);
    });
    s.appendChild(node(60, 74, lv.key, texts, P, true));
    lv.targets.forEach(function (q, i) { s.appendChild(node(pos[i][0], pos[i][1], q, texts, P, false)); });
    var text = el('p', 'lever__text');
    text.textContent = lv.targets.length === 2
      ? fmt('sc_lever_text', { pillar: texts.pillars[lv.key].name, a: texts.pillars[lv.targets[0]].name, b: texts.pillars[lv.targets[1]].name })
      : fmt('sc_lever_solo', { pillar: texts.pillars[lv.key].name });
    host.append(s, text);
  }

  function loopActive(loop, res) {
    return Object.keys(loop.when).every(function (k) {
      var v = res.pillars[k] !== undefined ? res.pillars[k] : res.facets[k];
      if (v === undefined) return false;
      var op = loop.when[k][0], at = loop.when[k][1];
      return op === '<' ? v < at : v >= at;
    });
  }

  function renderLoops(res, texts) {
    var host = $('loops');
    host.textContent = '';
    var on = texts.loops.filter(function (l) { return loopActive(l, res); });
    var neg = on.filter(function (l) { return l.kind === 'loop'; });
    var refs = {};
    texts.refs.forEach(function (r) { refs[r.p] = r.t; });
    if (!neg.length) host.appendChild(el('p', 'loops__none', T.sc_loops_none || ''));
    on.sort(function (a, b) { return a.kind === b.kind ? 0 : a.kind === 'loop' ? -1 : 1; }).forEach(function (l) {
      var card = el('article', 'loop loop--' + l.kind);
      var vis = el('div', 'loop__vis');
      var s = svg('svg', { viewBox: '0 0 120 44', 'aria-hidden': 'true' });
      svg('circle', { cx: 22, cy: 22, r: 16, fill: HEX[l.from] }, s);
      svg('circle', { cx: 98, cy: 22, r: 16, fill: HEX[l.to] }, s);
      if (l.kind === 'loop') {
        svg('path', { class: 'loop__arc', d: 'M38 16C56 4 64 4 82 16' }, s);
        svg('path', { class: 'loop__arc', d: 'M82 28C64 40 56 40 38 28' }, s);
      } else {
        svg('path', { class: 'loop__arc', d: 'M40 22H80' }, s);
      }
      vis.appendChild(s);
      var body = el('div', 'loop__body');
      var tag = el('span', 'loop__tag', T[l.kind === 'loop' ? 'sc_loop_loop' : 'sc_loop_boost'] || '');
      body.append(tag, el('h3', '', l.title), el('p', '', l.text));
      var src = el('p', 'loop__src');
      l.refs.forEach(function (id, i) {
        var a = el('a', '', (refs[id] || '').split('.')[0] + (refs[id] ? ' ' + (refs[id].match(/(\d{4})$/) || ['', ''])[1] : ''));
        a.href = 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        if (i) src.appendChild(d.createTextNode(' · '));
        src.appendChild(a);
      });
      body.appendChild(src);
      card.append(vis, body);
      host.appendChild(card);
    });
  }

  function renderPlan(res, texts, profile) {
    var host = $('code-plan');
    host.textContent = '';
    var facets = Object.keys(res.facets).map(function (f) {
      var p = texts.facets[f].p;
      return { f: f, p: p, v: res.facets[f], w: res.facets[f] - (p === res.lever ? 12 : 0) };
    }).sort(function (a, b) { return a.w - b.w; });
    var pick = facets.filter(function (x) { return x.v < 75; });
    if (pick.length < 3) pick = facets;
    pick = pick.slice(0, 4);

    var items = [];
    if (profile && profile.smoke === 'now') {
      items.push({ special: true, do: T.sc_plan_smoke || '', why: texts.body.smoke_now });
    }
    pick.forEach(function (x) {
      var a = texts.actions[x.f];
      if (a) items.push({ do: a.do, why: a.why, f: x.f, p: x.p, v: x.v });
    });

    items.forEach(function (it, i) {
      var li = el('li', 'plan__item');
      li.setAttribute('data-band', it.special ? 'low' : bandOf(it.v));
      if (it.p) li.style.setProperty('--c', HEX[it.p]);
      var body = el('div', 'plan__body');
      body.append(el('h3', 'plan__do', it.do), el('p', 'plan__why', it.why));
      if (!it.special) {
        var from = el('p', 'plan__from');
        var chip = el('span', 'plan__chip', String(it.v));
        chip.style.background = HEX[it.p];
        from.append(chip, el('span', '', texts.facets[it.f].name + ' · ' + texts.pillars[it.p].name));
        body.appendChild(from);
      }
      li.append(el('span', 'plan__rank', String(i + 1)), body);
      host.appendChild(li);
    });
  }

  function renderFlags(data, texts, pairs) {
    var by = {};
    pairs.forEach(function (p) { by[p[0]] = data.reverse.indexOf(p[0]) !== -1 ? MAX + 1 - p[1] : p[1]; });
    var hits = texts.flags.filter(function (f) {
      var asked = f.q.filter(function (q) { return by[q] !== undefined; });
      if (asked.length < f.n) return false;
      return asked.filter(function (q) { return by[q] <= f.at; }).length >= f.n;
    });
    var host = $('code-flags');
    host.textContent = '';
    if (!hits.length) { hide('code-flags-panel'); return; }
    hits.forEach(function (f) {
      var li = el('li', 'flag');
      var m = el('span', 'flag__mark', '!');
      m.setAttribute('aria-hidden', 'true');
      li.append(m, el('p', '', f.t));
      host.appendChild(li);
    });
    $('code-flags-panel').hidden = false;
  }

  /* ---------- beden ve bağlam ---------- */

  function gauge(value, min, max, stops, label, shown) {
    var box = el('div', 'gauge');
    var head = el('div', 'gauge__head');
    head.append(el('span', 'gauge__label', label), el('strong', 'gauge__val tnum', shown));
    var track = el('div', 'gauge__track');
    stops.forEach(function (s) {
      var seg = el('i', 'gauge__seg gauge__seg--' + s[2]);
      seg.style.left = ((s[0] - min) / (max - min) * 100) + '%';
      seg.style.width = ((s[1] - s[0]) / (max - min) * 100) + '%';
      track.appendChild(seg);
    });
    var pin = el('b', 'gauge__pin');
    pin.style.left = Math.max(0, Math.min(100, (value - min) / (max - min) * 100)) + '%';
    track.appendChild(pin);
    box.append(head, track);
    return box;
  }

  function renderBody(res, texts, profile) {
    var host = $('body');
    host.textContent = '';
    var B = texts.body;
    var notes = [];
    var p = profile || {};
    var bmi = p.height && p.weight ? p.weight / Math.pow(p.height / 100, 2) : 0;

    if (bmi) {
      host.appendChild(gauge(bmi, 15, 40, [[15, 18.5, 'warn'], [18.5, 25, 'ok'], [25, 30, 'warn'], [30, 40, 'low']],
        B.bmi_title, dec(bmi, 1)));
      notes.push(bmi < 18.5 ? B.bmi_under : bmi < 25 ? B.bmi_ok : bmi < 30 ? B.bmi_over : B.bmi_obese);
    }
    if (p.height && p.waist) {
      var r = p.waist / p.height;
      host.appendChild(gauge(r, 0.35, 0.75, [[0.35, 0.5, 'ok'], [0.5, 0.75, 'warn']], B.whtr_title, dec(r, 2)));
      notes.push(r < 0.5 ? B.whtr_ok : B.whtr_high);
    } else if (bmi) {
      notes.push(B.whtr_missing);
    }
    if (bmi) notes.push(B.bmi_note);
    if (p.smoke === 'now') notes.unshift(B.smoke_now);
    if (p.smoke === 'past') notes.push(B.smoke_past);
    if (p.age && p.age < 18) notes.unshift(B.age_young);
    if (p.age && p.age >= 45 && res.facets.strength !== undefined && res.facets.strength < 70) notes.push(B.age_strength);
    if (p.chrono) notes.push(B['chrono_' + p.chrono]);

    if (!bmi) host.appendChild(el('p', 'body__empty', T.sc_body_empty || ''));
    var ul = el('ul', 'body__notes');
    notes.forEach(function (n) { if (n) ul.appendChild(el('li', '', n)); });
    if (ul.childNodes.length) host.appendChild(ul);
  }

  function wireBodyForm(rerender) {
    var form = $('body-form');
    if (!form) return;
    var p = store(PROFILE_KEY) || {};
    Object.keys(RANGES).forEach(function (k) { if (p[k]) form.elements[k].value = p[k]; });
    ['smoke', 'chrono'].forEach(function (k) {
      var r = p[k] && form.querySelector('input[name="' + k + '"][value="' + p[k] + '"]');
      if (r) r.checked = true;
    });
    var live = function () {
      var out = form.querySelector('[data-bmi]');
      var h = parseFloat(form.elements.height.value), wt = parseFloat(form.elements.weight.value);
      out.textContent = h > 0 && wt > 0 ? fmt('intake_bmi', { n: dec(wt / Math.pow(h / 100, 2), 1) }) : '';
    };
    live();
    form.addEventListener('input', live);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var np = { at: Date.now() };
      Object.keys(RANGES).forEach(function (k) {
        var v = parseFloat(String(form.elements[k].value).replace(',', '.'));
        if (isFinite(v) && v >= RANGES[k][0] && v <= RANGES[k][1]) np[k] = Math.round(v * 10) / 10;
      });
      ['smoke', 'chrono'].forEach(function (k) {
        var on = form.querySelector('input[name="' + k + '"]:checked');
        if (on) np[k] = on.value;
      });
      store(PROFILE_KEY, np);
      rerender(np);
      var det = $('body-edit');
      if (det) det.open = false;
    });
  }

  /* ---------- sonraki testler ---------- */

  function renderNext(res, texts) {
    var host = $('nexts');
    host.textContent = '';
    var seen = {};
    KEYS.slice().sort(function (a, b) { return res.pillars[a] - res.pillars[b]; }).slice(0, 3).forEach(function (k) {
      texts.pillars[k].tests.forEach(function (tst) {
        if (seen[tst.id]) return;
        seen[tst.id] = 1;
        var a = el('a', 'next');
        a.href = (w.QUIZ_URL || '/quiz/') + '?type=' + tst.id + '&mode=full';
        a.style.setProperty('--c', HEX[k]);
        var dot = el('span', 'next__dot', String(res.pillars[k]));
        var txt = el('span', 'next__txt');
        txt.append(el('strong', '', tst.name), el('small', '', texts.pillars[k].name));
        a.append(dot, txt);
        host.appendChild(a);
      });
    });
  }

  /* ---------- cevap kalitesi ---------- */

  function renderQuality(result, pairs) {
    var notes = [];
    if (!result.shared && result.secs && pairs.length) {
      var per = result.secs / pairs.length;
      if (per < 3) notes.push(fmt('sc_quality_fast', { n: dec(per, 1) }));
    }
    var freq = {};
    pairs.forEach(function (p) { freq[p[1]] = (freq[p[1]] || 0) + 1; });
    var top = Math.max.apply(null, Object.keys(freq).map(function (k) { return freq[k]; }));
    if (top / pairs.length >= 0.8) notes.push(T.sc_quality_flat || '');
    if (!notes.length) return;
    $('quality').textContent = notes.join(' ');
    $('quality-panel').hidden = false;
  }

  /* ---------- geçmiş ---------- */

  function logHistory(result, res) {
    if (result.shared || result.logged) return null;
    var hist = store('stq:history:shencode') || [];
    var prev = hist.length ? hist[hist.length - 1] : null;
    hist.push({ at: result.at, mode: result.mode, hero: res.hero.id, code: codeOf(res.pillars), total: res.total, p: res.pillars });
    store('stq:history:shencode', hist.slice(-12));
    result.logged = true;
    return prev;
  }

  function renderHistory(prev, texts) {
    var line = $('code-history');
    if (!line || !prev) return;
    var h = texts.heroes.filter(function (x) { return x.id === prev.hero; })[0];
    if (!h) return;
    line.textContent = fmt('sc_history', {
      hero: h.name, code: prev.code,
      date: new Date(prev.at).toLocaleDateString(lang() === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' })
    });
    line.hidden = false;
  }

  function shortDate(at) {
    return new Date(at).toLocaleDateString(lang() === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
  }
  function heroName(texts, id) {
    var h = texts.heroes.filter(function (x) { return x.id === id; })[0];
    return h ? h.name : '';
  }

  /* ---------- ilerleme zaman çizelgesi ----------
     Geçmişteki her ShenCode, beş sütun çizgisi olarak. Eski kayıtlarda
     sütun puanı yok (yalnızca kod); onlar için hane×10+5 kullanılır. */

  function pillarsOf(e) {
    if (e.p) return e.p;
    var o = {};
    KEYS.forEach(function (k, i) { o[k] = Number(String(e.code || '')[i] || 0) * 10 + 5; });
    return o;
  }

  function renderProgress(texts) {
    var panel = $('prog-panel'), host = $('prog');
    if (!panel || !host) return;
    var hist = (store('stq:history:shencode') || []).slice(-8);
    panel.hidden = false;
    host.textContent = '';
    if (hist.length < 2) { host.appendChild(el('p', 'prog__one', T.sc_prog_one || '')); return; }

    var n = hist.length, W = 560, H = 210, L = 30, R = 16, TOP = 12, B = 30;
    var x = function (i) { return L + i * (W - L - R) / (n - 1); };
    var y = function (v) { return TOP + (1 - v / 100) * (H - TOP - B); };
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'prog__chart', role: 'img',
      'aria-label': fmt('sc_prog_since', { date: shortDate(hist[0].at) }) });
    [0, 50, 100].forEach(function (v) {
      svg('line', { class: 'prog__grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }, s);
      svg('text', { class: 'prog__axis', x: L - 8, y: y(v) + 4 }, s).textContent = String(v);
    });
    hist.forEach(function (e, i) {
      svg('text', { class: 'prog__date', x: x(i), y: H - 8 }, s).textContent = shortDate(e.at);
    });
    KEYS.forEach(function (k) {
      var pts = hist.map(function (e, i) { return x(i).toFixed(1) + ',' + y(pillarsOf(e)[k]).toFixed(1); });
      svg('polyline', { class: 'prog__line', points: pts.join(' '), stroke: HEX[k] }, s);
      hist.forEach(function (e, i) {
        svg('circle', { cx: x(i).toFixed(1), cy: y(pillarsOf(e)[k]).toFixed(1), r: i === n - 1 ? 4.5 : 3, fill: HEX[k] }, s);
      });
    });
    host.appendChild(s);

    var first = pillarsOf(hist[0]), last = pillarsOf(hist[n - 1]);
    var row = el('div', 'prog__deltas');
    KEYS.forEach(function (k) {
      var dv = last[k] - first[k];
      var chip = el('span', 'prog__d');
      chip.style.setProperty('--c', HEX[k]);
      chip.setAttribute('data-dir', dv > 2 ? 'up' : dv < -2 ? 'down' : 'same');
      chip.append(el('i'), el('span', '', texts.pillars[k].name), el('b', 'tnum', (dv > 0 ? '+' : '') + dv));
      row.appendChild(chip);
    });
    host.appendChild(row);
    var meta = fmt('sc_prog_since', { date: shortDate(hist[0].at) });
    if (hist[0].hero !== hist[n - 1].hero) {
      meta += ' · ' + fmt('sc_prog_hero', { from: heroName(texts, hist[0].hero), to: heroName(texts, hist[n - 1].hero) });
    }
    host.appendChild(el('p', 'prog__meta', meta));
  }

  /* ---------- ShenCode ↔ alt testler ----------
     Bu tarayıcıda çözülmüş alt testlerin son puanı, karşılık gelen
     sütunun yanına konur. Fark 12 puanı aşarsa olası yöntemsel nedenler
     sıralanır: soru sayısı, aradaki süre, sütunu en çok aşağı çeken alt
     boyut. Hiçbiri sağlık iddiası değil; ölçümün nasıl yapıldığı. */

  var GAP = 12;

  function renderConsistency(res, texts, result) {
    var panel = $('cons-panel'), host = $('cons'), map = w.CONS_TESTS || {};
    if (!panel || !host) return;
    var rows = [];
    Object.keys(map).forEach(function (id) {
      var h = store('stq:history:' + id);
      var e = h && h.length ? h[h.length - 1] : null;
      if (e && typeof e.percent === 'number') rows.push({ m: map[id], t: e.percent, at: e.at, n: e.mode === 'quick' ? 10 : 25 });
    });
    if (!rows.length) return;
    panel.hidden = false;
    host.textContent = '';
    rows.forEach(function (r) {
      var k = r.m.p, pv = res.pillars[k], gap = Math.abs(r.t - pv), pn = texts.pillars[k].name;
      var li = el('li', 'cons__row' + (gap >= GAP ? ' is-gap' : ''));
      li.style.setProperty('--c', HEX[k]);
      var head = el('div', 'cons__head');
      head.append(el('strong', '', r.m.n), el('span', 'cons__chip', gap >= GAP ? fmt('sc_cons_gap', { n: gap }) : (T.sc_cons_ok || '')));
      var bars = el('div', 'cons__bars');
      [['ShenCode · ' + pn, pv], [r.m.n, r.t]].forEach(function (b, i) {
        var line = el('div', 'cons__bar' + (i ? ' cons__bar--test' : ''));
        var track = el('span', 'cons__track'), fill = el('i');
        fill.style.width = b[1] + '%';
        track.appendChild(fill);
        line.append(el('span', 'cons__label', b[0]), track, el('b', 'tnum', String(b[1])));
        bars.appendChild(line);
      });
      var vars = { test: r.m.n, t: r.t, pillar: pn, p: pv };
      var why = [fmt(gap >= GAP ? 'sc_cons_differ' : 'sc_cons_agree', vars)];
      if (gap >= GAP) {
        var days = Math.round(Math.abs((result.at || Date.now()) - r.at) / 864e5);
        if (days >= 14) why.push(fmt('sc_cons_why_time', { n: days }));
        if (result.mode !== 'deep') {
          why.push(fmt('sc_cons_why_core', { pillar: pn, test: r.m.n, n: r.n }));
        } else {
          var low = Object.keys(res.facets).filter(function (f) { return texts.facets[f].p === k; })
            .sort(function (a, b) { return res.facets[a] - res.facets[b]; })[0];
          if (low && pv < r.t) why.push(fmt('sc_cons_why_facet', { pillar: pn, facet: texts.facets[low].name, f: res.facets[low], test: r.m.n }));
        }
        if (why.length === 1) {
          why.push(fmt('sc_cons_why_scope', { pillar: pn, facets: Object.keys(texts.facets)
            .filter(function (f) { return texts.facets[f].p === k; })
            .map(function (f) { return texts.facets[f].name.toLowerCase(); }).join(', ') }));
        }
      }
      li.append(head, bars, el('p', 'cons__text', why.join(' ')));
      host.appendChild(li);
    });
  }

  /* ---------- 14 günlük görev kartı ----------
     Kahramanın ilk görevi; kahraman değişirse kart sıfırlanır. Yazdır
     düğmesi yalnızca kartı basar (result.css → .print-card). */

  function renderQuest(res) {
    var panel = $('quest-panel'), grid = $('quest-grid');
    if (!panel || !grid) return;
    var key = 'stq:quest';
    var st = store(key);
    if (!st || st.hero !== res.hero.id || !Array.isArray(st.days)) {
      st = { hero: res.hero.id, at: Date.now(), days: [] };
      store(key, st);
    }
    panel.hidden = false;
    var m = $('quest-medal');
    m.textContent = '';
    m.appendChild(medal(res.hero, 56));
    $('quest-hero').textContent = res.hero.name;
    $('quest-step').textContent = res.hero.quest;

    function paint() {
      var first = d.querySelector('#code-plan .plan__do');
      $('quest-plan').textContent = first ? fmt('sc_quest_plan', { step: first.textContent }) : '';
      var today = Math.floor((Date.now() - st.at) / 864e5);
      grid.textContent = '';
      for (var i = 0; i < 14; i++) {
        var b = el('button', 'tracker__day' + (i === today ? ' is-today' : ''), String(i + 1));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(!!st.days[i]));
        b.setAttribute('aria-label', fmt('res_track_day', { n: i + 1 }));
        b.setAttribute('data-i', String(i));
        grid.appendChild(b);
      }
      var done = st.days.filter(Boolean).length;
      $('quest-count').textContent = fmt('res_track_count', { n: done });
      $('quest-since').textContent = fmt('sc_quest_started', { date: shortDate(st.at) });
      $('quest-done').hidden = done < 14;
    }

    grid.addEventListener('click', function (e) {
      var b = e.target.closest('.tracker__day');
      if (!b) return;
      var i = Number(b.getAttribute('data-i'));
      st.days[i] = !st.days[i];
      store(key, st);
      paint();
      var again = grid.querySelector('[data-i="' + i + '"]');
      if (again) again.focus();
    });
    $('quest-reset').addEventListener('click', function () {
      st = { hero: res.hero.id, at: Date.now(), days: [] };
      store(key, st);
      paint();
    });
    $('quest-print').addEventListener('click', function () {
      var root = d.documentElement;
      var off = function () { root.classList.remove('print-card'); w.removeEventListener('afterprint', off); };
      root.classList.add('print-card');
      w.addEventListener('afterprint', off);
      w.print();
    });
    paint();
    return paint;
  }

  /* ---------- paylaşım kartı (1080×1350) ---------- */

  function drawCard(res, texts, preview, done) {
    var cv = $('code-card');
    if (!cv || !cv.getContext) return done && done(null);
    var W = 1080, H = 1350, c = cv.getContext('2d');
    var col = coloursOf(res.hero);
    var family = '"Plus Jakarta Sans", system-ui, sans-serif';
    c.clearRect(0, 0, W, H);
    var bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b1220'); bg.addColorStop(1, '#111c33');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var glow = c.createRadialGradient(W / 2, 460, 40, W / 2, 460, 520);
    glow.addColorStop(0, col[0] + '66'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow; c.fillRect(0, 0, W, H);

    /* madalyon */
    var cx = W / 2, cy = 440, R = 210;
    var g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    c.fillStyle = g;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 6;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = g; c.globalAlpha = 0.4; c.lineWidth = 4;
    c.beginPath(); c.arc(cx, cy, R + 48, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;
    KEYS.forEach(function (k, i) {
      var a = (-90 + i * 72) * Math.PI / 180;
      var x = cx + Math.cos(a) * (R + 48), y = cy + Math.sin(a) * (R + 48);
      c.beginPath(); c.arc(x, y, k === res.hero.strong || k === res.hero.weak ? 16 : 9, 0, Math.PI * 2);
      if (k === res.hero.weak) { c.strokeStyle = HEX[k]; c.lineWidth = 7; c.fillStyle = '#0b1220'; c.fill(); c.stroke(); }
      else { c.fillStyle = k === res.hero.strong ? HEX[k] : 'rgba(255,255,255,.5)'; c.fill(); }
    });
    if (w.Path2D) {
      var sc = 5.2;
      c.save();
      c.translate(cx - 24 * sc, cy - 24 * sc);
      c.scale(sc, sc);
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round';
      c.stroke(new w.Path2D(res.hero.emblem));
      c.restore();
    }

    c.textAlign = 'center'; c.textBaseline = 'middle';
    var line = function (t, weight, size, fill, y) {
      c.fillStyle = fill; c.font = weight + ' ' + size + 'px ' + family; c.fillText(t, W / 2, y);
    };
    line('SHENCODE', 800, 30, 'rgba(255,255,255,.7)', 92);
    line(res.hero.name, 800, 84, '#ffffff', 810);
    line(res.hero.tagline, 600, 34, 'rgba(255,255,255,.72)', 880);

    /* kod hanelerini sütun renkleriyle */
    var code = codeOf(res.pillars).split('');
    var bw = 132, gap = 18, x0 = W / 2 - (bw * 5 + gap * 4) / 2;
    code.forEach(function (ch, i) {
      var x = x0 + i * (bw + gap);
      c.fillStyle = 'rgba(255,255,255,.06)';
      c.beginPath();
      if (c.roundRect) c.roundRect(x, 960, bw, 150, 26); else c.rect(x, 960, bw, 150);
      c.fill();
      c.fillStyle = HEX[KEYS[i]];
      c.fillRect(x + 30, 1090, bw - 60, 6);
      c.fillStyle = '#ffffff'; c.font = '800 84px ' + family; c.fillText(ch, x + bw / 2, 1030);
      c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '700 22px ' + family;
      c.fillText(texts.pillars[KEYS[i]].name, x + bw / 2, 1140);
    });
    line('shentechin.com', 700, 30, 'rgba(255,255,255,.5)', 1265);

    if (preview) { cv.classList.add('is-drawn'); return done && done(null); }
    cv.toBlob(function (b) { done(b); }, 'image/png');
  }

  function wireShare(result, res, texts) {
    /* Bağlantı kahramanın kendi sayfasına gider (önizlemede onun görseli
       görünür); oradaki satır içi betik #c=... ekini sonuç ekranına taşır. */
    var url = w.location.origin + (res.hero.url || w.location.pathname) + encodeHash(result);
    var text = fmt('sc_share_text', { hero: res.hero.name, code: codeOf(res.pillars) });
    d.querySelectorAll('[data-cshare]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.getAttribute('data-cshare');
        if (kind === 'native' && w.navigator.share) {
          w.navigator.share({ title: 'ShenCode', text: text, url: url }).catch(function () {});
        } else if (kind === 'x') {
          w.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url), '_blank', 'noopener');
        } else if (kind === 'whatsapp') {
          w.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), '_blank', 'noopener');
        } else if (kind === 'copy') {
          var label = btn.querySelector('[data-copy-label]');
          var orig = label.textContent;
          var ok = function () { label.textContent = T.res_copied || 'Copied'; setTimeout(function () { label.textContent = orig; }, 1800); };
          if (w.navigator.clipboard) w.navigator.clipboard.writeText(url).then(ok).catch(function () {});
        } else if (kind === 'image') {
          drawCard(res, texts, false, function (blob) {
            if (!blob) return;
            var u = URL.createObjectURL(blob);
            var a = d.createElement('a');
            a.href = u; a.download = 'shencode-' + res.hero.id + '.png';
            d.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
          });
        }
      });
    });
    var nat = d.querySelector('[data-cshare="native"]');
    if (nat && w.navigator.share) nat.hidden = false;
    var pr = $('code-print');
    if (pr) pr.addEventListener('click', function () { w.print(); });
  }

  /* ---------------------------------------------------------
     5. AKIŞ
     --------------------------------------------------------- */

  function loadScript(src, done, fail) {
    var s = d.createElement('script');
    s.src = src; s.onload = done; s.onerror = fail;
    d.head.appendChild(s);
  }

  function showEmpty() {
    var wrap = d.querySelector('.cres');
    if (!wrap) return;
    wrap.textContent = '';
    var box = el('div', 'result-empty');
    var a = el('a', 'btn btn--primary', T.sc_empty_btn || '');
    a.href = (w.QUIZ_URL || '/quiz/') + '?type=shencode&mode=full';
    box.append(el('h1', '', T.sc_empty_title || ''), el('p', '', T.sc_empty_desc || ''), a);
    wrap.appendChild(box);
  }

  function boot() {
    var shared = decodeHash();
    var result = shared || readStored();
    if (!result) { showEmpty(); return; }

    loadScript('/assets/js/data/shencode.js', function () {
      var data = w.QUIZ_DATA;
      loadScript('/assets/js/results/shencode.' + lang() + '.js', function () {
        var texts = w.CODE_TEXT;
        if (!data || data.id !== 'shencode' || !texts) { showEmpty(); return; }

        var pairs;
        if (shared) {
          var idx = data.modes[result.mode];
          pairs = idx.map(function (qi, i) { return [qi, result.raw[i]]; });
          result.answers = pairs;
        } else {
          pairs = result.answers;
        }

        var res = analyse(data, texts, pairs);
        var profile = shared ? null : store(PROFILE_KEY);

        renderReveal(res, texts, result);
        renderWhy(res, texts);
        renderPillars(res, texts, result);
        renderLever(res, texts);
        renderLoops(res, texts);
        renderPlan(res, texts, profile);
        renderFlags(data, texts, pairs);
        renderNext(res, texts);
        renderQuality(result, pairs);

        if (shared) {
          $('code-shared').hidden = false;
          hide('body-panel');
          hide('quality-panel');
        } else {
          renderBody(res, texts, profile);
          var repaintQuest = renderQuest(res);
          wireBodyForm(function (np) {
            renderBody(res, texts, np);
            renderPlan(res, texts, np);
            if (repaintQuest) repaintQuest();
          });
          var prev = logHistory(result, res);
          /* Ana sayfa ve alt test raporları için özet: kahraman ve kod. */
          result.hero = res.hero.id;
          result.code = codeOf(res.pillars);
          result.pillars = res.pillars;
          result.total = res.total;
          result.emblem = res.hero.emblem;
          result.colours = coloursOf(res.hero);
          result.strong = res.hero.strong;
          result.weak = res.hero.weak;
          store('stq:code', result);
          renderHistory(prev, texts);
          renderProgress(texts);
          renderConsistency(res, texts, result);
          var rt = $('code-retake');
          if (rt) rt.href = (w.QUIZ_URL || '/quiz/') + '?type=shencode&mode=' + result.mode;
        }

        wireShare(result, res, texts);
        var draw = function () { drawCard(res, texts, true); };
        if (d.fonts && d.fonts.ready) d.fonts.ready.then(draw); else draw();
        d.documentElement.classList.add('code-ready');
      }, showEmpty);
    }, showEmpty);
  }

  /* check.mjs bu iki işlevi lib/shencode.mjs ile karşılaştırır. */
  w.ST_CODE = { analyse: analyse, codeOf: codeOf };

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
