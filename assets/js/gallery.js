(function (w, d) {
'use strict';
var mine = null;
try { mine = JSON.parse(w.localStorage.getItem('stq:code')); } catch (e) {}
var tag = d.querySelector('[data-hero-mine]');
if (tag && mine && mine.hero === tag.getAttribute('data-hero-mine')) tag.hidden = false;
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
var card = mine && mine.hero && d.getElementById('hero-' + mine.hero);
if (card) card.classList.add('is-mine');
})(window, document);
