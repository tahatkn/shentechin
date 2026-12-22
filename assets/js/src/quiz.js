/* ShenTechin MED — test motoru.

   Puanlama kuralı (değişmedi): `reverse` listesindeki sorular 11 - cevap
   olarak çevrilir, toplam 0-100 aralığına normalize edilir.

   Bu sürümde eklenenler:
   - Her sorunun kendi ölçek uçları (data.anchors) — "1 = hiç / 10 = çok"
     her soruya uymuyordu.
   - Yön duyarlı geçiş animasyonu ve isteğe bağlı otomatik ilerleme.
   - İlerleme çubuğu artık cevaplanan soruyu gösteriyor; ilk soruda %10 dolu
     görünmüyor.
   - Cevaplar sonuç sayfasına da taşınıyor (kırılım ekranı için).
   - Ekran okuyucu için canlı bölge duyurusu.
   - ShenCode (ana test): 25 soruluk temel ve 100 soruluk derin sürüm
     (data.modes), test öncesi isteğe bağlı profil adımı (boy, kilo,
     bel, yaş, sigara, kronotip — yalnızca localStorage) ve ayrı sonuç
     sayfası.
*/
(function (w, d) {
  'use strict';

  var T = w.T || {};
  var TYPES = ['sleep', 'skin', 'diet', 'stress', 'heart', 'focus', 'fitness', 'immunity', 'tech', 'shencode'];
  var PROFILE_KEY = 'stq:profile';
  var MAX = 10;
  /* Soru başına saniye — 25 soruluk sürümde "yaklaşık 6 dakika" derken
     dayandığımız sayı bu. Metinleri değiştirirseniz bunu da değiştirin. */
  var SEC_PER_Q = 14;

  var state = {
    type: 'sleep', mode: 'full',
    indices: [], answers: [], pos: 0, data: null,
    dir: 1, auto: true,
    /* advancing: otomatik ilerleme zamanlayıcısı kurulu; busy: bölüm arası
       ekranı açık; breaks: hangi alanın arası gösterildi. */
    advancing: false, busy: false, breaks: {},
    /* t0: ilk sorunun gösterildiği an — cevaplama hızını rapora taşır */
    t0: 0
  };
  var CODE = '123456789a';
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KBD_KEY = 'stq:kbd-seen';

  var el = {};

  function fmt(key, vars) {
    var s = T[key] || key;
    Object.keys(vars || {}).forEach(function (k) {
      s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
    });
    return s;
  }

  var progressKey = function () { return 'stq:progress:' + state.type + ':' + state.mode; };

  /* ---------- veri ---------- */

  function loadData(type, done, fail) {
    var s = d.createElement('script');
    s.src = '/assets/js/data/' + type + '.js';
    s.onload = function () { done(w.QUIZ_DATA); };
    s.onerror = fail;
    d.head.appendChild(s);
  }

  function showFatal() {
    var c = d.querySelector('.quiz-shell');
    if (!c) return;
    c.textContent = '';
    var box = d.createElement('div');
    box.className = 'result-empty';
    var h = d.createElement('h1');
    h.textContent = T.quiz_error_title || 'This test could not be loaded';
    var p = d.createElement('p');
    p.textContent = T.quiz_error_desc || '';
    var a = d.createElement('a');
    a.className = 'btn btn--primary';
    a.href = w.HOME_URL || '/';
    a.textContent = T.quiz_error_btn || 'Back';
    box.append(h, p, a);
    c.appendChild(box);
  }

  /* ---------- puanlama ---------- */

  function isReverse(qi) { return state.data.reverse.indexOf(qi) !== -1; }
  function scoreOf(qi, v) { return isReverse(qi) ? (MAX + 1 - v) : v; }

  function percent() {
    var n = state.indices.length, raw = 0;
    for (var i = 0; i < n; i++) raw += scoreOf(state.indices[i], state.answers[i]);
    return Math.round(((raw - n) / (n * MAX - n)) * 100);
  }

  /* ---------- kayıt ---------- */

  function save() {
    try {
      w.localStorage.setItem(progressKey(), JSON.stringify({
        answers: state.answers, pos: state.pos, v: 2
      }));
    } catch (e) {}
    flashSaved();
  }

  var savedTimer = null;
  function flashSaved() {
    if (!el.saved) return;
    el.saved.classList.add('is-on');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () { el.saved.classList.remove('is-on'); }, 1400);
  }

  function clearSaved() {
    try { w.localStorage.removeItem(progressKey()); } catch (e) {}
  }

  function readSaved() {
    try {
      var raw = w.localStorage.getItem(progressKey());
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || !Array.isArray(p.answers) || p.answers.length !== state.indices.length) return null;
      if (!p.answers.some(function (a) { return a !== null; })) return null;
      return p;
    } catch (e) { return null; }
  }

  /* ---------- metinler ---------- */

  function lang() { return d.documentElement.lang === 'tr' ? 'tr' : 'en'; }

  function questionText(i) {
    var list = state.data.q[lang()] || state.data.q.en;
    return list[state.indices[i]];
  }

  /* Sorunun ölçek uçları: önce soruya özel metin, yoksa adlandırılmış çift. */
  function anchorsFor(i) {
    var qi = state.indices[i];
    var custom = state.data.anchorText && state.data.anchorText[qi];
    if (custom) {
      var c = custom[lang()] || custom.en;
      return { low: c.low, high: c.high };
    }
    var key = (state.data.anchors && state.data.anchors[qi]) || 'freq';
    return { low: T['scale_' + key + '_low'] || '1', high: T['scale_' + key + '_high'] || '10' };
  }

  /* ---------- çizim ---------- */

  function render() {
    var chosen = state.answers[state.pos];
    var a = anchorsFor(state.pos);
    var n = state.indices.length;

    el.inner.classList.remove('is-back');
    /* animasyonu yeniden tetikle */
    void el.inner.offsetWidth;
    if (state.dir < 0) el.inner.classList.add('is-back');

    el.index.textContent = fmt('quiz_question', {}) + ' ' + (state.pos + 1) + ' / ' + n;
    el.question.textContent = questionText(state.pos);
    el.low.textContent = a.low;
    el.high.textContent = a.high;

    el.scale.innerHTML = '';
    for (var v = 1; v <= MAX; v++) {
      var b = d.createElement('button');
      b.type = 'button';
      b.className = 'scale-btn';
      b.textContent = String(v);
      b.style.setProperty('--i', String(v));
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(chosen === v));
      b.setAttribute('aria-label', v + ' / ' + MAX + (v === 1 ? ' — ' + a.low : v === MAX ? ' — ' + a.high : ''));
      b.tabIndex = (chosen === v || (chosen === null && v === 1)) ? 0 : -1;
      b.dataset.value = String(v);
      el.scale.appendChild(b);
    }

    state.advancing = false;
    updateProgress();
    updateButtons();
    updateHint();
    announce();
  }

  /* Klavye ipucu yalnızca ilk soruda ve yalnızca bir kez. Dokunmatik
     cihazlarda CSS zaten gizler. */
  function updateHint() {
    if (!el.hint) return;
    var seen = false;
    try { seen = w.localStorage.getItem(KBD_KEY) === '1'; } catch (e) {}
    el.hint.hidden = seen || state.pos !== 0;
  }

  /* Canlı şekil: her alanın şimdiye kadarki ortalaması bir eksene.
     Puanlanmış değer kullanılır, böylece "dışarı" her zaman "iyi" demek. */
  function domainKeys() { return Object.keys(state.data.groupNames.en); }

  function updateShape() {
    if (!el.shape || !state.data.groupNames) return;
    var keys = domainKeys(), sum = {}, cnt = {};
    state.answers.forEach(function (v, i) {
      if (v === null) return;
      var qi = state.indices[i], g = state.data.groups[qi];
      sum[g] = (sum[g] || 0) + scoreOf(qi, v);
      cnt[g] = (cnt[g] || 0) + 1;
    });
    var d0 = keys.map(function (k, i) {
      var r = cnt[k] ? 3 + (sum[k] / cnt[k] - 1) / 9 * 17 : 2;
      var a = (-90 + i * 72) * Math.PI / 180;
      return (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1);
    }).join('') + 'Z';
    el.shape.setAttribute('d', d0);
  }

  function announce() {
    if (!el.live) return;
    el.live.textContent = fmt('quiz_announce', {
      n: state.pos + 1, total: state.indices.length, text: questionText(state.pos)
    });
  }

  function answeredCount() {
    return state.answers.filter(function (a) { return a !== null; }).length;
  }

  function updateProgress() {
    var n = state.indices.length;
    var done = answeredCount();

    el.count.textContent = fmt('quiz_answered', { done: done, total: n });
    el.fill.style.width = (done / n) * 100 + '%';
    el.seen.style.width = ((state.pos + 1) / n) * 100 + '%';

    updateShape();
    el.track.setAttribute('aria-valuenow', String(done));
    el.track.setAttribute('aria-valuemax', String(n));

    var left = n - done;
    if (el.time) {
      el.time.textContent = left === 0 ? ''
        : left * SEC_PER_Q < 45 ? (T.quiz_left_short || '')
        : fmt('quiz_left_min', { n: Math.max(1, Math.round(left * SEC_PER_Q / 60)) });
    }
  }

  function updateButtons() {
    var answered = state.answers[state.pos] !== null;
    var last = state.pos === state.indices.length - 1;
    el.next.disabled = !answered;
    /* Düğme ancak işe yaradığında görünür: cevap var ve otomatik
       ilerleme onu zaten yapmak üzere değil. */
    el.next.classList.toggle('is-hidden', !answered || state.advancing);
    el.prev.disabled = state.pos === 0;
    el.nextLabel.textContent = last ? (T.quiz_finish || 'See result') : (T.quiz_next || 'Next');
  }

  /* ---------- etkileşim ---------- */

  var advanceTimer = null;

  function select(value, viaKeyboard) {
    if (state.busy) return;
    var wasEmpty = state.answers[state.pos] === null;
    /* Dokunmatik cihazda çok kısa bir titreşim: "aldım" demenin en
       sessiz yolu. Desteklemeyen tarayıcı hiçbir şey yapmaz. */
    if (!viaKeyboard && w.navigator.vibrate && w.matchMedia('(pointer: coarse)').matches) {
      try { w.navigator.vibrate(8); } catch (e) {}
    }
    state.answers[state.pos] = value;

    el.scale.querySelectorAll('.scale-btn').forEach(function (b) {
      var on = Number(b.dataset.value) === value;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });

    /* Otomatik ilerleme yalnızca ilk kez cevaplanan sorularda çalışır;
       geri dönüp cevabını düzelten kullanıcıyı ileri fırlatmaz. */
    clearTimeout(advanceTimer);
    state.advancing = state.auto && wasEmpty;
    if (state.advancing) {
      advanceTimer = setTimeout(function () { advance(); }, viaKeyboard ? 220 : 340);
    }

    save();
    updateProgress();
    updateButtons();
    if (wasEmpty) pulse();
  }

  /* Her yeni cevapta ilerleme çizgisinin dolu kısmından bir nabız geçer. */
  function pulse() {
    if (reduced || !el.track.animate) return;
    var box = el.track.parentNode, p = d.createElement('i');
    var end = el.track.offsetWidth * answeredCount() / state.indices.length;
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = 'position:absolute;left:-60px;top:' + (el.track.offsetTop + el.track.offsetHeight / 2 - 9) +
      'px;width:120px;height:18px;pointer-events:none;background:var(--tone,var(--brand));' +
      '-webkit-mask:var(--pulse-mask) center/100% 100% no-repeat;mask:var(--pulse-mask) center/100% 100% no-repeat';
    box.style.position = 'relative';
    box.appendChild(p);
    p.animate([
      { transform: 'translateX(' + Math.max(0, end - 220) + 'px)', opacity: 0 }, { opacity: 1, offset: 0.35 },
      { transform: 'translateX(' + end + 'px)', opacity: 0 }
    ], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = function () { p.remove(); };
  }

  function go(delta) {
    var next = state.pos + delta;
    if (state.busy || next < 0 || next >= state.indices.length) return;
    if (delta > 0) {
      try { w.localStorage.setItem(KBD_KEY, '1'); } catch (e) {}
    }
    var move = function () {
      state.dir = delta;
      state.pos = next;
      save();
      render();
      if (delta < 0 || !state.auto) el.question.focus();
    };
    if (delta > 0) sectionBreak(state.pos, next, move); else move();
  }

  /* Bir alandan diğerine ileri geçerken bir saniyelik ara ekran:
     "✓ Süre ve düzen tamam → Sıradaki: Uykuya dalma". Her alan için
     yalnızca bir kez; geri-ileri gezinirken tekrar çıkmaz. */
  function sectionBreak(from, to, done) {
    var g = state.data.groups, names = state.data.groupNames;
    var a = g[state.indices[from]], b = g[state.indices[to]];
    if (!el.brk || !names || a === b || state.breaks[a]) { done(); return; }
    state.breaks[a] = 1;
    names = names[lang()] || names.en;
    var keys = domainKeys();
    el.brk.querySelector('.qbreak__done').textContent = fmt('quiz_section_done', { name: names[a] });
    el.brk.querySelector('.qbreak__next').textContent = fmt('quiz_section_next', { name: names[b] });
    var dots = el.brk.querySelector('.qbreak__dots');
    dots.textContent = '';
    keys.forEach(function (k, i) {
      var dot = d.createElement('i');
      if (i <= keys.indexOf(a)) dot.className = 'is-on';
      dots.appendChild(dot);
    });
    state.busy = true;
    el.inner.hidden = true;
    el.brk.hidden = false;
    if (el.live) el.live.textContent = el.brk.textContent;
    setTimeout(function () {
      el.brk.hidden = true;
      el.inner.hidden = false;
      state.busy = false;
      done();
    }, reduced ? 700 : 1150);
  }

  function advance() {
    if (state.answers[state.pos] === null) return;
    if (state.pos === state.indices.length - 1) finish();
    else go(1);
  }

  function finishCode() {
    var answers = state.indices.map(function (qi, i) { return [qi, state.answers[i]]; });
    try {
      w.localStorage.setItem('stq:code', JSON.stringify({
        v: 1, mode: state.mode, at: Date.now(), answers: answers,
        secs: state.t0 ? Math.round((Date.now() - state.t0) / 1000) : 0
      }));
    } catch (e) {}
    clearSaved();
    w.location.href = (w.CODE_RESULT_URL || '/shencode/result/');
  }

  function finish() {
    if (state.type === 'shencode') { finishCode(); return; }
    var pct = percent();
    var answers = state.indices.map(function (qi, i) { return [qi, state.answers[i]]; });
    var at = Date.now();
    try {
      w.localStorage.setItem('stq:result', JSON.stringify({
        v: 2, type: state.type, mode: state.mode, percent: pct,
        count: state.indices.length, at: at, answers: answers
      }));
      /* geçmiş — en fazla 12 kayıt */
      var hk = 'stq:history:' + state.type;
      var hist = [];
      try { hist = JSON.parse(w.localStorage.getItem(hk)) || []; } catch (e) {}
      /* r: cevapların kodlu dizisi — sonuç ekranı bir sonraki denemede
         alan alan karşılaştırma yapabilsin diye. Paylaşım bağlantısındaki
         kodlamanın aynısı. */
      hist.push({
        at: at, percent: pct, mode: state.mode,
        r: state.answers.map(function (v) { return CODE[v - 1]; }).join('')
      });
      w.localStorage.setItem(hk, JSON.stringify(hist.slice(-12)));
    } catch (e) {}

    clearSaved();
    w.location.href = (w.RESULT_URL || '/result.html');
  }

  function wire() {
    el.scale.addEventListener('click', function (e) {
      var btn = e.target.closest('.scale-btn');
      if (btn) select(Number(btn.dataset.value), false);
    });

    el.scale.addEventListener('keydown', function (e) {
      var btns = Array.prototype.slice.call(el.scale.querySelectorAll('.scale-btn'));
      var idx = btns.indexOf(d.activeElement);
      if (idx === -1) return;
      var to = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(idx + 1, btns.length - 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(idx - 1, 0);
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = btns.length - 1;
      if (to === null) return;
      e.preventDefault();
      btns[to].focus();
      select(Number(btns[to].dataset.value), true);
    });

    /* 1-9 ve 0 (=10) ile hızlı cevaplama; ok tuşlarıyla sorular arası gezinme */
    d.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (el.main.hidden || state.busy) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        select(e.key === '0' ? 10 : Number(e.key), true);
      } else if (e.key === 'Enter' && !el.next.disabled) {
        e.preventDefault();
        clearTimeout(advanceTimer);
        advance();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        go(-1);
      }
    });

    el.next.addEventListener('click', function () { clearTimeout(advanceTimer); advance(); });
    el.prev.addEventListener('click', function () { clearTimeout(advanceTimer); go(-1); });

    if (el.autoBox) {
      el.autoBox.addEventListener('change', function () {
        state.auto = el.autoBox.checked;
        updateButtons();
        try { w.localStorage.setItem('stq:auto', state.auto ? '1' : '0'); } catch (e) {}
      });
    }
  }

  /* ---------- başlangıç ---------- */

  function start(resume) {
    if (resume) {
      state.answers = resume.answers;
      state.pos = Math.min(Math.max(resume.pos | 0, 0), state.indices.length - 1);
    }
    el.resume.classList.remove('is-on');
    if (el.intake) el.intake.hidden = true;
    el.main.hidden = false;
    if (!state.t0) state.t0 = Date.now();
    render();
  }

  /* ---------- profil adımı (yalnızca ShenCode) ----------
     Boş ya da aralık dışı alanlar sessizce atılır: hiçbiri zorunlu değil.
     Aynı mantığın eşi code.js'te (sonuç sayfasında düzenleme). */

  var RANGES = { age: [12, 110], height: [120, 230], weight: [30, 300], waist: [40, 200] };

  function readProfile() {
    try { return JSON.parse(w.localStorage.getItem(PROFILE_KEY)) || null; } catch (e) { return null; }
  }

  function bmiOf(p) {
    return p && p.height && p.weight ? p.weight / Math.pow(p.height / 100, 2) : 0;
  }

  function formToProfile(form) {
    var p = { at: Date.now() };
    Object.keys(RANGES).forEach(function (k) {
      var v = parseFloat(String(form.elements[k].value).replace(',', '.'));
      if (isFinite(v) && v >= RANGES[k][0] && v <= RANGES[k][1]) p[k] = Math.round(v * 10) / 10;
    });
    ['smoke', 'chrono'].forEach(function (k) {
      var on = form.querySelector('input[name="' + k + '"]:checked');
      if (on) p[k] = on.value;
    });
    return p;
  }

  function fillForm(form, p) {
    if (!p) return;
    Object.keys(RANGES).forEach(function (k) { if (p[k]) form.elements[k].value = p[k]; });
    ['smoke', 'chrono'].forEach(function (k) {
      var r = p[k] && form.querySelector('input[name="' + k + '"][value="' + p[k] + '"]');
      if (r) r.checked = true;
    });
  }

  function liveBmi(form) {
    var out = form.querySelector('[data-bmi]');
    if (!out) return;
    var b = bmiOf(formToProfile(form));
    out.textContent = b ? fmt('intake_bmi', { n: b.toFixed(1).replace('.', lang() === 'tr' ? ',' : '.') }) : '';
  }

  function showIntake(then) {
    var stage = el.intake, form = stage.querySelector('form');
    fillForm(form, readProfile());
    liveBmi(form);
    el.main.hidden = true;
    stage.hidden = false;
    form.addEventListener('input', function () { liveBmi(form); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      try { w.localStorage.setItem(PROFILE_KEY, JSON.stringify(formToProfile(form))); } catch (x) {}
      then();
    });
    stage.querySelector('[data-intake-skip]').addEventListener('click', function () {
      /* Atlandıysa bir daha sorma; sonuç sayfasından eklenebilir. */
      var p = readProfile() || { at: Date.now(), skipped: true };
      try { w.localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (x) {}
      then();
    });
    var first = form.querySelector('input');
    if (first) first.focus();
  }

  function boot() {
    var params = new w.URLSearchParams(w.location.search);
    var t = params.get('type');
    state.type = TYPES.indexOf(t) === -1 ? 'sleep' : t;
    /* Varsayılan 25 soruluk tam sürüm; kısa sürüm ancak açıkça istenirse. */
    state.mode = params.get('mode') === 'quick' ? 'quick' : 'full';
    if (state.type === 'shencode') state.mode = params.get('mode') === 'deep' ? 'deep' : 'full';

    try { state.auto = w.localStorage.getItem('stq:auto') !== '0'; } catch (e) {}
    /* Testin rengi bütün ekrana: ilerleme, soru numarası, ölçek. */
    d.body.setAttribute('data-tone', state.type);

    el.main = d.querySelector('.quiz-main');
    el.inner = d.querySelector('.qcard__inner');
    el.index = d.querySelector('.qcard__index');
    el.question = d.getElementById('question-text');
    el.scale = d.querySelector('.scale');
    el.low = d.querySelector('[data-scale-low]');
    el.high = d.querySelector('[data-scale-high]');
    el.count = d.querySelector('.progress__count');
    el.time = d.querySelector('.progress__left-time');
    el.track = d.querySelector('.progress__track');
    el.fill = d.querySelector('.progress__fill');
    el.seen = d.querySelector('.progress__seen');
    el.next = d.querySelector('.next-btn');
    el.nextLabel = d.querySelector('.next-label');
    el.prev = d.querySelector('.prev-btn');
    el.resume = d.querySelector('.resume');
    el.saved = d.querySelector('.quiz-saved');
    el.live = d.querySelector('[data-live]');
    el.autoBox = d.querySelector('[data-auto]');
    el.mode = d.querySelector('.progress__mode');
    el.hint = d.querySelector('.scale-hint');
    el.brk = d.querySelector('.qbreak');
    el.shape = d.querySelector('.shape__poly');
    el.intake = d.querySelector('.intake-stage');

    if (!el.question || !el.scale) return;
    if (el.autoBox) el.autoBox.checked = state.auto;

    loadData(state.type, function (data) {
      if (!data || data.id !== state.type) { showFatal(); return; }
      state.data = data;
      state.indices = data.modes && data.modes[state.mode]
        ? data.modes[state.mode].slice()
        : state.mode === 'quick'
          ? data.quick.slice()
          : data.q.en.map(function (_, i) { return i; });
      state.answers = state.indices.map(function () { return null; });
      var modeKey = state.type === 'shencode' ? (state.mode === 'deep' ? 'deep' : 'core') : state.mode;
      if (el.mode && T['quiz_mode_' + modeKey]) el.mode.textContent = T['quiz_mode_' + modeKey];
      if (el.track) el.track.setAttribute('aria-valuemax', String(state.indices.length));

      wire();

      var saved = readSaved();
      if (saved) {
        el.resume.classList.add('is-on');
        el.main.hidden = true;
        el.resume.querySelector('[data-resume-yes]').addEventListener('click', function () { start(saved); });
        el.resume.querySelector('[data-resume-no]').addEventListener('click', function () { clearSaved(); start(null); });
      } else if (state.type === 'shencode' && el.intake && !readProfile()) {
        showIntake(function () { start(null); });
      } else {
        start(null);
      }
    }, showFatal);
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
