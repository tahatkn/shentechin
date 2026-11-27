/* ShenCode — derleme ve doğrulama yardımcıları.

   Tarayıcı tarafındaki hesap assets/js/src/code.js içinde. Buradaki
   `analyse()` AYNI kuralları Node'da uygular; check.mjs ikisini rastgele
   cevap dizileriyle karşılaştırır, böylece kahraman ataması iki yerde
   sessizce ayrışamaz. */

import {
  PILLARS, PILLAR_KEYS, FACETS, QUESTIONS, FACET_ACTIONS, LOOPS, LINKS,
  FLAGS, HEROES, BODY, REFS, BASIS
} from '../content-shencode.mjs';

export const MAX = 10;
export const FLAT_SPREAD = 15;

/* ---------- tarayıcıya giden soru bankası ---------- */

export function compileBank() {
  const anchors = [];
  const anchorText = {};
  QUESTIONS.forEach((q, i) => {
    if (typeof q.a === 'string') anchors.push(q.a);
    else { anchors.push(null); anchorText[i] = q.a; }
  });
  const core = QUESTIONS.map((q, i) => (q.k ? i : -1)).filter((i) => i >= 0);
  return {
    id: 'shencode',
    reverse: QUESTIONS.map((q, i) => (q.r ? i : -1)).filter((i) => i >= 0),
    quick: core,
    modes: { full: core, deep: QUESTIONS.map((_, i) => i) },
    anchors,
    anchorText,
    groups: QUESTIONS.map((q) => q.p),
    facets: QUESTIONS.map((q) => q.f),
    groupNames: {
      en: Object.fromEntries(PILLAR_KEYS.map((k) => [k, PILLARS[k].en.name])),
      tr: Object.fromEntries(PILLAR_KEYS.map((k) => [k, PILLARS[k].tr.name]))
    },
    q: { en: QUESTIONS.map((q) => q.en), tr: QUESTIONS.map((q) => q.tr) }
  };
}

export const BANK = compileBank();

export function bankFile() {
  return `/* ShenTechin MED — ShenCode soru bankası.
   ÜRETİLEN DOSYA. Elle düzenlemeyin; kaynağı tools/content-shencode.mjs.
   Yeniden üretmek için: node tools/build.mjs */
window.QUIZ_DATA=${JSON.stringify(BANK)};
`;
}

/* ---------- tarayıcıya giden rapor metni ---------- */

export function textPayload(lang, ui, testUrl, testName, heroUrl = () => null) {
  return {
    pillars: Object.fromEntries(PILLAR_KEYS.map((k) => {
      const p = PILLARS[k];
      return [k, {
        ...p[lang], icon: p.icon,
        tests: p.tests.map((id) => ({ id, url: testUrl(id), name: testName(id) }))
      }];
    })),
    facets: Object.fromEntries(Object.entries(FACETS).map(([k, v]) => [k, { p: v.p, name: v[lang] }])),
    actions: Object.fromEntries(Object.entries(FACET_ACTIONS).map(([k, v]) => [k, v[lang]])),
    loops: LOOPS.map((l) => ({ id: l.id, kind: l.kind, from: l.from, to: l.to, when: l.when, refs: l.refs, ...l[lang] })),
    links: LINKS,
    flags: FLAGS.map((f) => ({ q: f.q, at: f.at, n: f.need, t: f[lang] })),
    heroes: HEROES.map((h) => ({
      id: h.id, strong: h.strong || null, weak: h.weak || null,
      level: h.level === undefined ? null : h.level, emblem: h.emblem, url: heroUrl(h.id), ...h[lang]
    })),
    body: BODY[lang],
    refs: REFS.map((r) => ({ p: r.pmid, t: r[lang] })),
    basis: BASIS[lang],
    ui
  };
}

/* ---------- puanlama ve atama (code.js'in birebir eşi) ---------- */

const scoreOf = (qi, v) => (BANK.reverse.includes(qi) ? MAX + 1 - v : v);
const norm = (sum, n) => Math.round(((sum - n) / (n * (MAX - 1))) * 100);

export function analyse(pairs) {
  const ps = {}, pn = {}, fs = {}, fn = {};
  let all = 0;
  for (const [qi, v] of pairs) {
    const s = scoreOf(qi, v);
    const p = BANK.groups[qi], f = BANK.facets[qi];
    ps[p] = (ps[p] || 0) + s; pn[p] = (pn[p] || 0) + 1;
    fs[f] = (fs[f] || 0) + s; fn[f] = (fn[f] || 0) + 1;
    all += s;
  }
  const pillars = {}, facets = {};
  for (const k of PILLAR_KEYS) pillars[k] = pn[k] ? norm(ps[k], pn[k]) : 0;
  for (const k of Object.keys(fs)) facets[k] = norm(fs[k], fn[k]);
  const total = norm(all, pairs.length);
  return { pillars, facets, total, hero: pickHero(pillars) };
}

export function pickHero(pillars) {
  let strong = PILLAR_KEYS[0], weak = PILLAR_KEYS[0];
  for (const k of PILLAR_KEYS) {
    if (pillars[k] > pillars[strong]) strong = k;
    if (pillars[k] < pillars[weak]) weak = k;
  }
  const spread = pillars[strong] - pillars[weak];
  if (spread < FLAT_SPREAD) {
    const mean = PILLAR_KEYS.reduce((a, k) => a + pillars[k], 0) / PILLAR_KEYS.length;
    const flat = HEROES.filter((h) => h.level !== undefined).sort((a, b) => b.level - a.level);
    return flat.find((h) => mean >= h.level).id;
  }
  return HEROES.find((h) => h.strong === strong && h.weak === weak).id;
}

/* Kod: beş sütun, her biri 0–9. Sıra PILLAR_KEYS. */
export function codeOf(pillars) {
  return PILLAR_KEYS.map((k) => Math.min(9, Math.floor(pillars[k] / 10))).join('');
}
