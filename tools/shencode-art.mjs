/* ShenCode görselleri — kahraman madalyonu ve beşgen.

   Madalyon: güçlü sütunun renginden zayıf sütunun rengine giden bir
   disk, ortada kahramanın amblemi, çevrede beş sütunun işareti (güçlü
   olan dolu, zayıf olan halka). Aynı çizim tarayıcıda code.js içinde
   de yapılır (sonuç ekranı ve paylaşım kartı); renkler PILLAR_HEX'te
   tek yerde. */

import { PILLAR_KEYS } from './content-shencode.mjs';

export const PILLAR_HEX = {
  rest: '#4f46e5', move: '#ea580c', fuel: '#16a34a', mind: '#0891b2', bond: '#db2777'
};

/* Düz profiller için kendi renk çiftleri. */
export const FLAT_HEX = {
  'summit-keeper': ['#f59e0b', '#b45309'],
  equilibrist: ['#0ea5e9', '#6366f1'],
  pathfinder: ['#14b8a6', '#0369a1'],
  spark: ['#f59e0b', '#e11d48'],
  phoenix: ['#e11d48', '#7c3aed']
};

export function heroColours(h) {
  if (h.strong) return [PILLAR_HEX[h.strong], PILLAR_HEX[h.weak]];
  return FLAT_HEX[h.id];
}

/* size yalnızca width/height özniteliği; çizim 120'lik kutuda. */
export function medal(h, { size = 120, label = '', cls = '' } = {}) {
  const [a, b] = heroColours(h);
  const gid = `mg-${h.id}`;
  const ticks = PILLAR_KEYS.map((k, i) => {
    const ang = (-90 + i * 72) * Math.PI / 180;
    const x = (60 + Math.cos(ang) * 55).toFixed(1);
    const y = (60 + Math.sin(ang) * 55).toFixed(1);
    const role = k === h.strong ? 'strong' : k === h.weak ? 'weak' : 'rest';
    const r = role === 'rest' ? 2.2 : 4;
    const paint = role === 'strong' ? ` fill="${PILLAR_HEX[k]}"` : role === 'weak' ? ` stroke="${PILLAR_HEX[k]}"` : '';
    return `<circle class="medal__tick medal__tick--${role}" cx="${x}" cy="${y}" r="${r}"${paint}/>`;
  }).join('');
  return `<svg class="medal${cls ? ' ' + cls : ''}" viewBox="0 0 120 120" width="${size}" height="${size}"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}>
<defs><linearGradient id="${gid}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<circle class="medal__halo" cx="60" cy="60" r="55" stroke="url(#${gid})"/><circle cx="60" cy="60" r="45" fill="url(#${gid})"/><circle class="medal__ring" cx="60" cy="60" r="45"/><path class="medal__gloss" d="M27 48a36 36 0 0 1 58-22"/><path class="medal__em" transform="translate(36 36)" d="${h.emblem}"/>
${ticks}
</svg>`;
}

/* Beşgen (radar) — values: {rest: 0–100, ...}. Tanıtım sayfasındaki
   örnek profil için; sonuç ekranındakini code.js çizer. */
export function pentagon(values, { size = 220, cls = '', labels = null } = {}) {
  const R = 80;
  const pt = (i, r) => {
    const a = (-90 + i * 72) * Math.PI / 180;
    return [(Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1)];
  };
  const ring = (f) => 'M' + PILLAR_KEYS.map((_, i) => pt(i, R * f).join(' ')).join('L') + 'Z';
  const poly = 'M' + PILLAR_KEYS.map((k, i) => pt(i, 8 + (values[k] / 100) * (R - 8)).join(' ')).join('L') + 'Z';
  const dots = PILLAR_KEYS.map((k, i) => {
    const [x, y] = pt(i, 8 + (values[k] / 100) * (R - 8));
    return `<circle cx="${x}" cy="${y}" r="4" fill="${PILLAR_HEX[k]}"/>`;
  }).join('');
  /* labels: {rest: 'Dinlenme', ...} — köşelere ad + değer yazılır;
     görünüm kutusu yazılara yer açmak için genişler. */
  const text = labels ? PILLAR_KEYS.map((k, i) => {
    const [x, y] = pt(i, R + 20).map(Number);
    return `<text class="penta__label" x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}">${labels[k]}</text><text class="penta__val" x="${x.toFixed(1)}" y="${(y + 12).toFixed(1)}" fill="${PILLAR_HEX[k]}">${values[k]}</text>`;
  }).join('') : '';
  const box = labels ? '-130 -112 260 232' : '-100 -100 200 200';
  const h = labels ? Math.round(size * 232 / 260) : size;
  return `<svg class="penta${cls ? ' ' + cls : ''}" viewBox="${box}" width="${size}" height="${h}" aria-hidden="true">
<path class="penta__grid" d="${ring(1)}${ring(0.66)}${ring(0.33)}"/>
<path class="penta__poly" d="${poly}"/>${dots}${text}
</svg>`;
}
