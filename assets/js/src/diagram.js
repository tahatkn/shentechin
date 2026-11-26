/* ShenTechin MED — etkileşimli makale diyagramı (uyku evreleri).

   Kalkış 07:00'de sabit, yatış saati kaydırıcıyla gecikir. Uyku yapısı
   yatışla başladığı için eğri sağa kayar ve 07:00'de kesilir: kaybolan,
   gecenin REM ağırlıklı sonudur (makale metnindeki iddianın görseli).
   JavaScript yoksa kaydırıcı gizli kalır, diyagram durağan çizimdir. */
(function (d) {
  'use strict';

  /* 23:00 → 07:00 = 480 dakika, viewBox'ta 96 → 466 = 370 birim */
  var UNIT_PER_MIN = 370 / 480;

  function hhmm(min) {
    var t = (23 * 60 + min) % 1440;
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(Math.floor(t / 60)) + ':' + p(t % 60);
  }

  d.querySelectorAll('[data-hypno]').forEach(function (fig) {
    var ctl = fig.querySelector('.hy-control');
    var range = fig.querySelector('input[type="range"]');
    var shift = fig.querySelector('.hy-shift');
    var late = fig.querySelector('.hy-late');
    var out = fig.querySelector('[data-hy-out]');
    var note = fig.querySelector('[data-hy-note]');
    if (!ctl || !range || !shift || !late) return;

    var update = function () {
      var m = Number(range.value);
      var dx = (m * UNIT_PER_MIN).toFixed(1);
      shift.setAttribute('transform', 'translate(' + dx + ' 0)');
      late.setAttribute('width', dx);
      out.textContent = hhmm(m);
      fig.classList.toggle('is-shifted', m > 0);
      note.textContent = note.getAttribute(m > 0 ? 'data-cut' : 'data-idle');
    };

    range.addEventListener('input', update);
    ctl.hidden = false;
    update();
  });
})(document);
