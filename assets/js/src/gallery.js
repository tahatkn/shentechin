/* ShenTechin MED — ShenCode tanıtım sayfası: kahraman galerisi süzgeci.
   Kart verisi derleme zamanında HTML'e yazıldı; burada yalnızca
   data-strong'a göre gizle/göster. Kendi kahramanınız kayıtlıysa kartı
   işaretlenir. */
(function (w, d) {
  'use strict';
  var grid = d.querySelector('[data-hgrid]');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.hcard'));
  var buttons = Array.prototype.slice.call(d.querySelectorAll('.hfilter'));

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-filter');
      buttons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      cards.forEach(function (c) {
        c.hidden = f !== 'all' && c.getAttribute('data-strong') !== f;
      });
    });
  });

  try {
    var mine = JSON.parse(w.localStorage.getItem('stq:code'));
    var card = mine && mine.hero && d.getElementById('hero-' + mine.hero);
    if (card) card.classList.add('is-mine');
  } catch (e) {}
})(window, document);
