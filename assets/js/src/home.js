/* ShenTechin MED — ana sayfa: kişisel sağlık haritası.

   Dokuz değerlendirmenin her biri bir kare. Tamamlanan karenin rengi
   dolar ve son puanı yazılır. Veri yalnızca bu tarayıcıdaki geçmişten
   (localStorage, stq:history:<test>) okunur; hiçbir şey gönderilmez.
   Henüz hiç değerlendirme yapılmadıysa bölüm gizli kalır. */
(function (w, d) {
  'use strict';

  var T = w.T || {};
  var KEYS = ['rest', 'move', 'fuel', 'mind', 'bond'];
  var HEX = { rest: '#4f46e5', move: '#ea580c', fuel: '#16a34a', mind: '#0891b2', bond: '#db2777' };

  /* ShenCode sonucu varsa kahraman destesinin öndeki kartı kişinin kendi
     kahramanına döner ve birincil düğme rapora gider. Madalyon yeniden
     çizilmez; var olan SVG'nin rengi, amblemi ve işaretleri güncellenir. */
  /* Kahraman adları ayrı dosyada (ShenCode rapor metni); yalnızca kayıtlı
     bir sonuç varsa yüklenir — ilk ziyarette sayfaya hiçbir şey eklemez. */
  (function personalise() {
    var r = null;
    try { r = JSON.parse(w.localStorage.getItem('stq:code')); } catch (e) {}
    var front = d.querySelector('[data-deck-front]');
    if (!r || !r.hero || !r.emblem || !r.colours || !front) return;
    var s = d.createElement('script');
    s.src = '/assets/js/results/shencode.' + (d.documentElement.lang === 'tr' ? 'tr' : 'en') + '.js';
    s.onload = function () {
      var h = ((w.CODE_TEXT || {}).heroes || []).filter(function (x) { return x.id === r.hero; })[0];
      if (!h) return;
      var stops = front.querySelectorAll('stop');
      if (stops.length === 2) {
        stops[0].setAttribute('stop-color', r.colours[0]);
        stops[1].setAttribute('stop-color', r.colours[1]);
      }
      var path = front.querySelector('.medal__em');
      if (path) path.setAttribute('d', r.emblem);
      front.querySelectorAll('.medal__tick').forEach(function (c, i) {
        var k = KEYS[i];
        var role = k === r.strong ? 'strong' : k === r.weak ? 'weak' : 'rest';
        c.setAttribute('class', 'medal__tick medal__tick--' + role);
        c.setAttribute('r', role === 'rest' ? '2.2' : '4');
        c.setAttribute('class', 'medal__tick medal__tick--' + role);
        if (role === 'strong') c.setAttribute('fill', HEX[k]); else c.removeAttribute('fill');
        if (role === 'weak') c.setAttribute('stroke', HEX[k]); else c.removeAttribute('stroke');
      });
      front.querySelector('[data-deck-kicker]').textContent = T.hero_code_yours || '';
      front.querySelector('[data-deck-name]').textContent = h.name;
      front.querySelector('[data-deck-tag]').textContent = h.tagline;
      var digits = front.querySelectorAll('[data-deck-code] span');
      String(r.code || '').split('').forEach(function (ch, i) { if (digits[i]) digits[i].textContent = ch; });
      front.classList.add('is-mine');
      var btn = d.querySelector('[data-code-start]');
      if (btn && w.CODE_URL) {
        btn.setAttribute('href', w.CODE_URL);
        btn.firstChild.textContent = (T.hero_code_resume || '') + ' ';
      }
    };
    d.head.appendChild(s);
  })();

  var map = d.getElementById('health-map');
  if (!map) return;

  var fmt;
  try {
    fmt = new Intl.NumberFormat(d.documentElement.lang === 'tr' ? 'tr-TR' : 'en-GB',
      { style: 'percent', maximumFractionDigits: 0 });
  } catch (e) {
    fmt = { format: function (v) { return Math.round(v * 100) + '%'; } };
  }

  var done = 0;
  map.querySelectorAll('[data-map]').forEach(function (tile) {
    var hist = [];
    try { hist = JSON.parse(w.localStorage.getItem('stq:history:' + tile.getAttribute('data-map'))) || []; } catch (e) {}
    var last = hist.filter(function (h) { return h && typeof h.percent === 'number'; }).pop();
    if (!last) return;
    done += 1;
    tile.classList.add('is-done');
    tile.style.setProperty('--fill', Math.max(0, Math.min(100, last.percent)) + '%');
    tile.querySelector('[data-map-score]').textContent = fmt.format(last.percent / 100);
  });

  if (!done) return;
  map.querySelector('[data-map-count]').textContent = (T.home_map_count || '').replace('{n}', done);
  map.hidden = false;
})(window, document);
