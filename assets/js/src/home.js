/* ShenTechin MED — ana sayfa: kişisel sağlık haritası.

   Dokuz değerlendirmenin her biri bir kare. Tamamlanan karenin rengi
   dolar ve son puanı yazılır. Veri yalnızca bu tarayıcıdaki geçmişten
   (localStorage, stq:history:<test>) okunur; hiçbir şey gönderilmez.
   Henüz hiç değerlendirme yapılmadıysa bölüm gizli kalır. */
(function (w, d) {
  'use strict';

  var T = w.T || {};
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
