(function (d) {
'use strict';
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
