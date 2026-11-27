/* ShenTechin MED — rapor eklentileri (sonuç sayfası).

   result.js raporu çizdikten sonra window.ST_RESULT'a veriyi yazar ve
   'st:result' olayını atar. Bu dosya üzerine dört şey ekler:

   1. Alan radarı — beş alanın tek bakışta şekli.
   2. Önceki denemeyle karşılaştırma — radarda kesikli çizgi, her alanın
      yanında puan farkı. Geçmiş yalnızca bu tarayıcıda (localStorage).
   3. 14 günlük kart — plandan tek bir adım seçilir, her gün işaretlenir,
      tek başına yazdırılabilir.
   4. Nefes molası — yalnızca stres raporunda; eylem planındaki
      "dörtte al, altıda ver" protokolünün aynısı (kaynaklar sayfada).

   5. Kalıp cümlesi — puanı en çok hangi alanın çektiği, hangisinin taşıdığı.
   6. Kişisel bağlam — ShenCode profil adımında girilen boy/kilo/bel/yaş/
      sigara/kronotip varsa, bu teste ilgili olan notlar (metinler
      ShenCode rapor dosyasından, yalnızca gerektiğinde yüklenir).
   7. ShenCode köprüsü — kişinin kahramanı ve bu alana denk gelen sütun
      puanı; yoksa ana teste davet.

   Hiçbir şey ağa gitmez. Adres çubuğundan gelen veri result.js'te
   doğrulanmıştır; burada da metinler yalnızca textContent ile yazılır. */
(function (w, d) {
  'use strict';

  var T = w.T || {};
  var MAX = 10;
  var CODE = '123456789a';
  var NS = 'http://www.w3.org/2000/svg';
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fmt(key, vars) {
    var s = T[key] || '';
    Object.keys(vars || {}).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  function lang() { return d.documentElement.lang === 'tr' ? 'tr' : 'en'; }
  function $(id) { return d.getElementById(id); }
  function node(tag, attrs, parent) {
    var n = d.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function scoreOf(data, qi, v) { return data.reverse.indexOf(qi) !== -1 ? MAX + 1 - v : v; }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(w.localStorage.getItem(key));
      w.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }

  /* Alan başına 0–100, toplam puanla aynı formül. */
  function domainPct(data, pairs) {
    var sum = {}, n = {}, out = {};
    pairs.forEach(function (p) {
      var g = data.groups[p[0]];
      sum[g] = (sum[g] || 0) + scoreOf(data, p[0], p[1]);
      n[g] = (n[g] || 0) + 1;
    });
    Object.keys(sum).forEach(function (g) {
      out[g] = Math.round(((sum[g] - n[g]) / (n[g] * (MAX - 1))) * 100);
    });
    return out;
  }

  /* Bu sonuçtan önceki, cevap dizisi kayıtlı son deneme. */
  function previous(data, result) {
    if (!result.at) return null;
    var hist = store('stq:history:' + result.type) || [];
    var prev = null;
    hist.forEach(function (h) { if (h && h.r && h.at < result.at - 500) prev = h; });
    if (!prev) return null;
    var idx = prev.mode === 'quick' ? data.quick : data.q.en.map(function (_, i) { return i; });
    if (idx.length !== prev.r.length) return null;
    var pairs = [];
    for (var i = 0; i < idx.length; i++) {
      var v = CODE.indexOf(prev.r[i]) + 1;
      if (v < 1) return null;
      pairs.push([idx[i], v]);
    }
    return { at: prev.at, pct: domainPct(data, pairs) };
  }

  /* ---------- 1–2. RADAR VE KARŞILAŞTIRMA ---------- */

  function radar(data, now, prev) {
    var host = $('radar');
    if (!host) return;
    var keys = Object.keys(data.groupNames.en).filter(function (k) { return now[k] !== undefined; });
    if (keys.length < 3) return;
    var n = keys.length, R = 84;

    var pt = function (i, r) {
      var a = (-90 + i * (360 / n)) * Math.PI / 180;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    var shape = function (vals) {
      return vals.map(function (v, i) {
        var p = pt(i, 6 + (v / 100) * (R - 6));
        return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      }).join('') + 'Z';
    };

    var svg = node('svg', { viewBox: '-116 -110 232 222', class: 'radar__svg', role: 'img',
      'aria-label': T.res_radar_title || '' });
    [100, 66, 33].forEach(function (f) {
      node('path', { class: 'radar__grid', d: shape(keys.map(function () { return f; })) }, svg);
    });
    keys.forEach(function (k, i) {
      var p = pt(i, R), q = pt(i, R + 15);
      node('line', { class: 'radar__axis', x1: 0, y1: 0, x2: p[0].toFixed(1), y2: p[1].toFixed(1) }, svg);
      node('circle', { class: 'radar__badge', cx: q[0].toFixed(1), cy: q[1].toFixed(1), r: 9 }, svg);
      var t = node('text', { class: 'radar__num', x: q[0].toFixed(1), y: (q[1] + 3.6).toFixed(1) }, svg);
      t.textContent = String(i + 1);
    });

    if (prev) {
      node('path', { class: 'radar__prev', d: shape(keys.map(function (k) { return prev.pct[k] || 0; })) }, svg);
    }
    var g = node('g', { class: 'radar__now' }, svg);
    node('path', { class: 'radar__area', d: shape(keys.map(function (k) { return now[k]; })) }, g);
    keys.forEach(function (k, i) {
      var p = pt(i, 6 + (now[k] / 100) * (R - 6));
      node('circle', { class: 'radar__dot', cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 3.2 }, g);
    });

    host.textContent = '';
    host.appendChild(svg);

    if (prev) {
      var cap = d.createElement('figcaption');
      cap.className = 'radar__legend';
      var a = d.createElement('span');
      a.className = 'is-now';
      a.textContent = T.res_radar_now || '';
      var b = d.createElement('span');
      b.className = 'is-prev';
      b.textContent = (T.res_radar_prev || '') + ' · ' + new Date(prev.at)
        .toLocaleDateString(lang() === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
      cap.append(a, b);
      host.appendChild(cap);
    }
    host.hidden = false;

    /* Satırlara radarla aynı numara ve (varsa) önceki denemeye göre fark. */
    keys.forEach(function (k, i) {
      var row = d.querySelector('.theme-row[data-key="' + k + '"]');
      if (!row) return;
      var name = row.querySelector('.theme-row__name');
      var badge = d.createElement('span');
      badge.className = 'theme-row__n';
      badge.textContent = String(i + 1);
      name.insertBefore(badge, name.firstChild);
      if (prev && prev.pct[k] !== undefined) {
        var diff = now[k] - prev.pct[k];
        var delta = d.createElement('span');
        delta.className = 'theme-row__delta is-' + (diff > 0 ? 'up' : diff < 0 ? 'down' : 'same');
        delta.textContent = (diff > 0 ? '+' : diff < 0 ? '−' : '±') + Math.abs(diff);
        row.querySelector('.theme-row__val').appendChild(delta);
      }
    });
  }

  /* ---------- 3. 14 GÜNLÜK KART ---------- */

  function tracker(texts, result) {
    var box = $('tracker'), plan = $('plan');
    if (!box || !plan || !texts || !texts.actions) return;
    var items = Array.prototype.slice.call(plan.querySelectorAll('.plan__item'));
    if (!items.length) return;

    var key = 'stq:track:' + result.type;
    var st = store(key);
    if (!st || !texts.actions[st.q] || !Array.isArray(st.days)) {
      st = { q: Number(items[0].getAttribute('data-q')), days: [], at: Date.now() };
    }
    var grid = $('tracker-grid');

    function paint() {
      var a = texts.actions[st.q];
      $('tracker-step').textContent = a ? a.do : '';
      items.forEach(function (li) {
        var on = Number(li.getAttribute('data-q')) === st.q;
        li.classList.toggle('is-picked', on);
        var b = li.querySelector('.plan__pick');
        if (b) {
          b.setAttribute('aria-pressed', String(on));
          b.textContent = on ? (T.res_track_picked || '') : (T.res_track_pick || '');
        }
      });
      var today = Math.floor((Date.now() - st.at) / 864e5);
      grid.textContent = '';
      for (var i = 0; i < 14; i++) {
        var b = d.createElement('button');
        b.type = 'button';
        b.className = 'tracker__day' + (i === today ? ' is-today' : '');
        b.setAttribute('aria-pressed', String(!!st.days[i]));
        b.setAttribute('aria-label', fmt('res_track_day', { n: i + 1 }));
        b.setAttribute('data-i', String(i));
        b.textContent = String(i + 1);
        grid.appendChild(b);
      }
      $('tracker-count').textContent = fmt('res_track_count', {
        n: st.days.filter(Boolean).length
      });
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

    items.forEach(function (li) {
      var btn = d.createElement('button');
      btn.type = 'button';
      btn.className = 'plan__pick no-print';
      btn.addEventListener('click', function () {
        var q = Number(li.getAttribute('data-q'));
        if (q === st.q) return;
        st = { q: q, days: [], at: Date.now() };
        store(key, st);
        paint();
        box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
      });
      li.querySelector('.plan__body').appendChild(btn);
    });

    $('tracker-print').addEventListener('click', function () {
      var root = d.documentElement;
      var off = function () { root.classList.remove('print-card'); w.removeEventListener('afterprint', off); };
      root.classList.add('print-card');
      w.addEventListener('afterprint', off);
      w.print();
      setTimeout(off, 1000);
    });

    box.hidden = false;
    paint();
  }

  /* ---------- 4. NEFES MOLASI ---------- */

  function breath(result) {
    var panel = $('breath-panel');
    if (!panel || result.type !== 'stress') return;
    var btn = $('breath-btn'), label = $('breath-label');
    var stage = panel.querySelector('.breath');
    var timer = null, left = 0;

    function stop(msg) {
      clearTimeout(timer);
      timer = null;
      stage.classList.remove('is-in', 'is-out', 'is-on');
      btn.textContent = T.res_breath_start || '';
      label.textContent = msg || '';
    }
    function phase(inhale) {
      stage.classList.toggle('is-in', inhale);
      stage.classList.toggle('is-out', !inhale);
      label.textContent = (inhale ? T.res_breath_in : T.res_breath_out) + ' · ' +
        fmt('res_breath_left', { n: left });
    }
    function cycle() {
      if (left <= 0) { stop(T.res_breath_done); return; }
      phase(true);
      timer = setTimeout(function () {
        phase(false);
        left -= 1;
        timer = setTimeout(cycle, 6000);
      }, 4000);
    }

    btn.addEventListener('click', function () {
      if (timer) { stop(''); return; }
      left = 12;
      stage.classList.add('is-on');
      btn.textContent = T.res_breath_stop || '';
      cycle();
    });
    panel.hidden = false;
  }

  /* ---------- 5. KALIP CÜMLESİ ---------- */

  function pattern(data, now, pairs) {
    var host = $('pattern');
    if (!host) return;
    var names = data.groupNames[lang()] || data.groupNames.en;
    var keys = Object.keys(now);
    if (keys.length < 2) return;
    keys.sort(function (a, b) { return now[a] - now[b]; });
    var weak = keys[0], strong = keys[keys.length - 1];
    var parts = [];
    if (now[strong] - now[weak] >= 10) {
      parts.push(fmt('res_pattern', { weak: names[weak], w: now[weak], strong: names[strong], s: now[strong] }));
    }
    /* Düz cevap: cevapların %80'i aynı sayıysa profil yanıltıcı olabilir. */
    var freq = {}, top = 0;
    pairs.forEach(function (p) { freq[p[1]] = (freq[p[1]] || 0) + 1; top = Math.max(top, freq[p[1]]); });
    if (top / pairs.length >= 0.8) parts.push(T.res_quality_flat || '');
    if (!parts.length) return;
    host.textContent = parts.join(' ');
    host.hidden = false;
  }

  /* ---------- 6. KİŞİSEL BAĞLAM ---------- */

  var PROFILE_NOTES = {
    sleep: ['chrono', 'smoke'], diet: ['bmi', 'whtr'], fitness: ['bmi', 'whtr', 'age', 'smoke'],
    heart: ['bmi', 'whtr', 'smoke'], stress: ['chrono'], focus: ['chrono'], tech: ['chrono'],
    immunity: ['smoke'], skin: ['smoke']
  };

  function profileNotes(result) {
    var panel = $('profile-panel'), list = $('profile-notes');
    var p = store('stq:profile');
    var want = PROFILE_NOTES[result.type] || [];
    if (!panel || !p || p.skipped && !p.height || !want.length) return;
    var go = function () {
      var B = w.CODE_TEXT && w.CODE_TEXT.body;
      if (!B) return;
      var bmi = p.height && p.weight ? p.weight / Math.pow(p.height / 100, 2) : 0;
      var out = [];
      var num = function (v, n) { var s = v.toFixed(n); return lang() === 'tr' ? s.replace('.', ',') : s; };
      want.forEach(function (k) {
        if (k === 'bmi' && bmi) {
          out.push(B.bmi_title + ' ' + num(bmi, 1) + ' — ' +
            (bmi < 18.5 ? B.bmi_under : bmi < 25 ? B.bmi_ok : bmi < 30 ? B.bmi_over : B.bmi_obese));
        }
        if (k === 'whtr' && p.height && p.waist) {
          var r = p.waist / p.height;
          out.push(B.whtr_title + ' ' + num(r, 2) + ' — ' + (r < 0.5 ? B.whtr_ok : B.whtr_high));
        }
        if (k === 'age' && p.age >= 45) out.push(B.age_strength);
        if (k === 'smoke' && p.smoke === 'now') out.push(B.smoke_now);
        if (k === 'chrono' && p.chrono) out.push(B['chrono_' + p.chrono]);
      });
      if (!out.length) return;
      list.textContent = '';
      out.forEach(function (t) { var li = d.createElement('li'); li.textContent = t; list.appendChild(li); });
      panel.hidden = false;
    };
    withCodeText(go);
  }

  /* ---------- 7. SHENCODE KÖPRÜSÜ ---------- */


  function withCodeText(fn) {
    if (w.CODE_TEXT) { fn(w.CODE_TEXT); return; }
    var s = d.createElement('script');
    s.src = '/assets/js/results/shencode.' + lang() + '.js';
    s.onload = function () { if (w.CODE_TEXT) fn(w.CODE_TEXT); };
    d.head.appendChild(s);
  }

  function codeBridge(result) {
    var box = $('code-cta');
    var r = store('stq:code');
    if (!box || !r || !r.hero || !r.pillars) return;
    withCodeText(function (C) {
      var h = C.heroes.filter(function (x) { return x.id === r.hero; })[0];
      if (!h) return;
      var pillar = (w.PILLAR_OF || {})[result.type];
      var pv = pillar ? r.pillars[pillar] : undefined;
      var text = fmt('res_code_has', { hero: h.name, n: pv !== undefined ? pv : '–' });
      /* Çapraz tutarlılık: sütun bu testten belirgin biçimde ayrışıyorsa söyle. */
      if (pv !== undefined && typeof result.percent === 'number' && result.type !== 'skin' && result.type !== 'immunity' &&
          Math.abs(pv - result.percent) >= 12) {
        text += ' ' + fmt('res_code_gap', {
          n: Math.abs(pv - result.percent),
          dir: T[pv < result.percent ? 'res_code_lower' : 'res_code_higher'] || ''
        });
      }
      $('code-cta-text').textContent = text;
      var btn = $('code-cta-btn');
      btn.setAttribute('href', w.CODE_URL || '/shencode/result/');
      btn.firstChild.textContent = (T.res_code_open || '') + ' ';
      box.classList.add('is-mine');
    });
  }

  /* ---------- BAŞLAT ---------- */

  var ran = false;
  function run() {
    var x = w.ST_RESULT;
    if (ran || !x || !x.data) return;
    ran = true;
    var pairs = x.pairs || [];
    if (pairs.length && x.data.groupNames) {
      var now = domainPct(x.data, pairs);
      radar(x.data, now, x.shared ? null : previous(x.data, x.result));
      pattern(x.data, now, pairs);
      if (!x.shared) tracker(x.texts, x.result);
    }
    breath(x.result);
    if (!x.shared) {
      profileNotes(x.result);
      codeBridge(x.result);
    }
  }

  d.addEventListener('st:result', run);
  run();
})(window, document);
