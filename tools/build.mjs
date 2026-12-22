/* Bütün HTML sayfalarını üretir.  Çalıştırma:  node tools/build.mjs

   Her sayfa iki dilde ayrı ayrı yazılır:
     İngilizce  →  /            (eski adresler korunur)
     Türkçe     →  /tr/         (Türkçe slug'larla)

   İçerik kaynakları: content-tests, content-articles, content-legal,
   content-results, i18n. Ortak iskelet: shell.mjs. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { page, icon, expand } from './shell.mjs';
import { t, UI, RUNTIME_KEYS } from './i18n.mjs';
import { SITE, LANGS, url, absUrl, filePath, TEST_TR_SLUG, ARTICLE_TR_SLUG, LEGACY, HIDDEN_KINDS } from './lib/routes.mjs';
import { minifyHtml, minifyJs } from './lib/minify.mjs';
import { TESTS } from './content-tests.mjs';
import { ARTICLES } from './content-articles.mjs';
import { LEGAL } from './content-legal.mjs';
import { RESULT_TEXTS } from './content-results.mjs';
import { ILLUSTRATIONS, bandChart, DIAGRAMS, sampleScale } from './illustrations.mjs';
import { sampleQuestion, QUESTIONS, TEST_IDS, dataFile } from './lib/questions.mjs';
import { SCIENCE } from './content-science.mjs';
import { serviceWorker, manifest } from './sw.mjs';
import { PILLARS, PILLAR_KEYS, FACETS, HEROES, REFS as CODE_REFS, BASIS as CODE_BASIS, LANDING } from './content-shencode.mjs';
import { bankFile, textPayload } from './lib/shencode.mjs';
import { medal, pentagon, PILLAR_HEX, heroColours } from './shencode-art.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const written = [];

function write(rel, content) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  written.push(rel);
}

function writePage(rel, html) { write(rel, minifyHtml(html)); }

/* ---------------------------------------------------------------
   Yardımcılar
   --------------------------------------------------------------- */

const byId = Object.fromEntries(TESTS.map((x) => [x.id, x]));
const heroById = Object.fromEntries(HEROES.map((h) => [h.id, h]));

/* Sayfaya gömülecek çalışma zamanı sözlüğü ve adresler. */
function runtime(lang, keys, extra = {}) {
  const dict = Object.fromEntries(keys.map((k) => [k, expand(t(lang, k), lang)]));
  const globals = {
    T: dict,
    HOME_URL: url('home', lang),
    QUIZ_URL: url('quiz', lang),
    RESULT_URL: url('result', lang),
    ...extra
  };
  return minifyJs(
    Object.entries(globals)
      .map(([k, v]) => `window.${k}=${JSON.stringify(v)};`)
      .join('')
  );
}

/* OG görseli yalnızca gerçekten üretilmişse kullanılır; yoksa varsayılana
   düşer (bkz. node tools/og.mjs). */
function ogFor(key, lang) {
  const rel = `assets/og/${key}-${lang}.png`;
  return fs.existsSync(path.join(ROOT, rel)) ? `${SITE}/${rel}` : `${SITE}/assets/img/og-default.png`;
}

const dateLabel = (iso, lang) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB',
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function wordCount(html) {
  return html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
}

/* Makale gövdesine başlık kimlikleri, içindekiler listesi ve diyagram ekler. */
function prepareArticle(article, lang) {
  const raw = article[lang].body;
  const headings = [];
  let n = 0;

  let body = raw.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, text) => {
    n += 1;
    const id = `s-${n}`;
    headings.push({ id, text: text.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${text}</h2>`;
  });

  const diagram = DIAGRAMS[article.slug];
  if (diagram) {
    const at = body.indexOf('<h2 id="s-1">');
    const svg = diagram(lang);
    body = at === -1 ? body + svg : body.slice(0, at) + svg + body.slice(at);
  }

  const words = wordCount(raw);
  const minutes = Math.max(2, Math.round(words / (lang === 'tr' ? 180 : 210)));

  return { body, headings, minutes, words };
}

/* ---------------------------------------------------------------
   ANA SAYFA
   --------------------------------------------------------------- */

const GROUPS = [
  { key: 'rest', ids: ['sleep', 'stress', 'immunity'] },
  { key: 'body', ids: ['diet', 'fitness', 'heart'] },
  { key: 'mind', ids: ['focus', 'tech', 'skin'] }
];

function testCard(id, lang) {
  const test = byId[id];
  return `<article class="tcard reveal" data-tone="${id}">
<div class="tcard__art">${ILLUSTRATIONS[id]}</div>
<div class="tcard__body">
<span class="tcard__meta">${icon('clock')} ${t(lang, 'card_meta')}</span>
<h4><a href="${url('test', lang, id)}" data-card-name>${test[lang].name}</a></h4>
<p class="tcard__desc">${t(lang, `card_${id}_desc`)}</p>
<div class="tcard__actions">
<a class="tcard__start" href="${url('quiz', lang)}?type=${id}&amp;mode=full" data-start-link>${t(lang, 'btn_start')}</a>
<a class="tcard__more" href="${url('test', lang, id)}">${t(lang, 'btn_details')}</a>
</div>
</div>
</article>`;
}

function homeMain(lang) {
  const groups = GROUPS.map((g) => `<section class="group">
<div class="group__head">
<h3>${t(lang, `group_${g.key}`)}</h3>
<p>${t(lang, `group_${g.key}_desc`)}</p>
</div>
<div class="grid">
${g.ids.map((id) => testCard(id, lang)).join('\n')}
</div>
</section>`).join('\n');

  const chips = ['sleep', 'stress', 'focus', 'fitness', 'diet', 'tech', 'immunity', 'skin', 'heart']
    .map((id) => `<button type="button" class="finder-chip" data-test="${id}" aria-pressed="false">${t(lang, `finder_${id}`)}</button>`)
    .join('\n');

  const deck = ['night-alchemist', 'storm-runner', 'bonfire'].map((id, i) => {
    const h = heroById[id];
    if (i < 2) return `<div class="deck-card deck-card--${i}"><div class="deck-card__medal">${medal(h, { size: 112 })}</div><strong class="deck-card__name">${h[lang].name}</strong></div>`;
    return `<div class="deck-card deck-card--${i}" data-deck-front>
<div class="deck-card__medal" data-deck-medal>${medal(h, { size: 112 })}</div>
<span class="deck-card__kicker" data-deck-kicker>${t(lang, 'hero_code_sample')}</span>
<strong class="deck-card__name" data-deck-name>${h[lang].name}</strong>
<span class="deck-card__tag" data-deck-tag>${h[lang].tagline}</span>
${i === 2 ? `<div class="deck-card__code" data-deck-code>${'36578'.split('').map((d, j) => `<span style="--c:${PILLAR_HEX[PILLAR_KEYS[j]]}">${d}</span>`).join('')}</div>` : ''}
</div>`;
  }).join('\n');

  return `<header class="hero">
<div class="hero-grid">
<div class="hero-content">
<span class="doctor-badge">${icon('stethoscope')} ${t(lang, 'hero_badge')}</span>
<span class="hero-kicker">${icon('sparkles')} ${t(lang, 'hero_code_kicker')} · ${t(lang, 'hero_code_meta')}</span>
<h1>${t(lang, 'hero_title')}</h1>
<p class="hero-lede">${t(lang, 'hero_desc')}</p>
<div class="hero-actions">
<a href="${url('quiz', lang)}?type=shencode&amp;mode=full" class="btn btn--primary btn--lg" data-code-start>${t(lang, 'hero_btn')} ${icon('arrow-right')}</a>
<a href="${url('shencode', lang)}#heroes" class="btn btn--ghost btn--lg">${t(lang, 'hero_btn2')}</a>
</div>
<div class="hero-trust">
<span>${icon('check')} ${t(lang, 'trust_1')}</span>
<span>${icon('lock')} ${t(lang, 'trust_2')}</span>
<span>${icon('clock')} ${t(lang, 'trust_3')}</span>
</div>
</div>
<div class="hero-visual"><div class="hero-deck" aria-hidden="true">${deck}</div></div>
</div>
</header>

<main id="main">
<section class="section section--tight">
<div class="wrap">
<div class="finder reveal">
<div class="finder__head">
<h2>${t(lang, 'finder_title')}</h2>
<p>${t(lang, 'finder_desc')}</p>
</div>
<div class="finder__chips">
${chips}
</div>
<div class="finder__answer">
<p>${t(lang, 'finder_result')}</p>
<a class="btn btn--primary btn--sm" href="#" data-finder-slot></a>
</div>
</div>
</div>
</section>

<section class="section section--tight health-map" id="health-map" hidden>
<div class="wrap">
<div class="health-map__head">
<div>
<h2>${t(lang, 'home_map_title')}</h2>
<p>${t(lang, 'home_map_desc')}</p>
</div>
<span class="health-map__count tnum" data-map-count></span>
</div>
<div class="health-map__grid">
${GROUPS.flatMap((g) => g.ids).map((id) => `<a class="health-map__tile" data-tone="${id}" data-map="${id}" href="${url('test', lang, id)}">
<span class="health-map__icon">${icon(byId[id].icon)}</span>
<span class="health-map__name">${byId[id][lang].name}</span>
<span class="health-map__score tnum" data-map-score>${t(lang, 'home_map_todo')}</span>
<span class="health-map__bar"><i></i></span>
</a>`).join('\n')}
</div>
</div>
</section>

<section class="section" id="tests">
<div class="wrap">
<div class="section-head">
<h2>${t(lang, 'home_tests_title')}</h2>
<p>${t(lang, 'home_tests_desc')}</p>
</div>
${groups}
</div>
</section>

<p class="home-note">${t(lang, 'home_note')}</p>
</main>`;
}

/* ---------------------------------------------------------------
   SHENCODE — tanıtım sayfası, galeri, profil adımı ve sonuç sayfası
   --------------------------------------------------------------- */

const pillarName = (k, lang) => PILLARS[k][lang].name;

function heroCard(h, lang) {
  const L = LANDING[lang];
  const chips = h.strong
    ? `<span class="hchip" style="--c:${PILLAR_HEX[h.strong]}"><i></i>${L.chip_strong}: ${pillarName(h.strong, lang)}</span>
<span class="hchip hchip--weak" style="--c:${PILLAR_HEX[h.weak]}"><i></i>${L.chip_weak}: ${pillarName(h.weak, lang)}</span>`
    : `<span class="hchip hchip--flat">${h.level ? L.chip_flat.replace('{n}', h.level) : L.chip_flat_low}</span>`;
  return `<article class="hcard reveal" id="hero-${h.id}" data-strong="${h.strong || 'flat'}">
<div class="hcard__medal">${medal(h, { size: 104 })}</div>
<h3 class="hcard__name">${h[lang].name}</h3>
<p class="hcard__tag">${h[lang].tagline}</p>
<div class="hcard__chips">${chips}</div>
<a class="hcard__link" href="${url('hero', lang, h.id)}">${t(lang, 'hp_read')} ${icon('arrow-right')}</a>
</article>`;
}

/* ---------- Kahraman sayfası (/shencode/<kimlik>/) ----------
   Her kahramanın kendi dizinlenebilir sayfası: kim olduğu, onu neyin
   belirlediği, tipik profil şekli, iki sütunun anlamı, akraba
   kahramanlar. Sonuç paylaşımı da bu adrese yapılır (#c=... eki
   sonuç ekranına yönlendirir), böylece bağlantı önizlemesi kahramanın
   kendi görselini gösterir. */

const FLAT_LEVELS = HEROES.filter((h) => !h.strong).map((h) => h.level).sort((a, b) => b - a);

function flatRange(h, lang) {
  const i = FLAT_LEVELS.indexOf(h.level);
  if (i === 0) return t(lang, 'hp_range_top').replace('{a}', h.level);
  if (h.level === 0) return t(lang, 'hp_range_low').replace('{b}', FLAT_LEVELS[i - 1]);
  return t(lang, 'hp_range_mid').replace('{a}', h.level).replace('{b}', FLAT_LEVELS[i - 1] - 1);
}

function sampleShape(h) {
  if (!h.strong) {
    const base = Math.max(18, Math.min(88, h.level + 7));
    return Object.fromEntries(PILLAR_KEYS.map((k, i) => [k, base + [3, -2, 4, -4, 1][i]]));
  }
  return Object.fromEntries(PILLAR_KEYS.map((k, i) => [k, k === h.strong ? 84 : k === h.weak ? 32 : 56 + (i % 2 ? 4 : -3)]));
}

function miniHero(h, lang, note = '') {
  return `<a class="hmini" href="${url('hero', lang, h.id)}">
${medal(h, { size: 64 })}
<span><strong>${h[lang].name}</strong><small>${note || h[lang].tagline}</small></span>
</a>`;
}

function heroPageMain(h, lang) {
  const L = LANDING[lang];
  const x = h[lang];
  const fill = (k, vars) => Object.entries(vars).reduce((a, [n, v]) => a.replaceAll(`{${n}}`, v), t(lang, k));
  const start = `${url('quiz', lang)}?type=shencode&amp;mode=full`;
  const chips = h.strong
    ? `<span class="hchip" style="--c:${PILLAR_HEX[h.strong]}"><i></i>${L.chip_strong}: ${pillarName(h.strong, lang)}</span>
<span class="hchip hchip--weak" style="--c:${PILLAR_HEX[h.weak]}"><i></i>${L.chip_weak}: ${pillarName(h.weak, lang)}</span>`
    : `<span class="hchip hchip--flat">${h.level ? L.chip_flat.replace('{n}', h.level) : L.chip_flat_low}</span>`;

  const shape = h.strong
    ? fill('hp_shape_pair', { name: x.name, strong: pillarName(h.strong, lang), weak: pillarName(h.weak, lang) })
    : fill('hp_shape_flat', { name: x.name, range: flatRange(h, lang) });

  const pillarBox = (k, role) => {
    const p = PILLARS[k][lang];
    const tests = PILLARS[k].tests.map((id) => `<a href="${url('test', lang, id)}">${byId[id][lang].name}</a>`).join(' · ');
    return `<article class="hp-pillar hp-pillar--${role}" style="--c:${PILLAR_HEX[k]}">
<span class="hp-pillar__icon">${icon(PILLARS[k].icon)}</span>
<span class="hp-pillar__role">${t(lang, role === 'strong' ? 'hp_strong' : 'hp_weak')}</span>
<h3>${p.name}</h3>
<p class="hp-pillar__what">${p.what}</p>
<p>${role === 'strong' ? p.high : p.low}</p>
<p class="hp-pillar__tests">${icon('arrow-right')} ${fill('hp_tests', { p: p.name })}: ${tests}</p>
</article>`;
  };

  let related = '';
  if (h.strong) {
    const mirror = HEROES.find((o) => o.strong === h.weak && o.weak === h.strong);
    const sameStrong = HEROES.filter((o) => o.strong === h.strong && o.id !== h.id);
    const sameWeak = HEROES.filter((o) => o.weak === h.weak && o.id !== h.id);
    related = `${mirror ? `<div class="hp-rel"><h3>${t(lang, 'hp_mirror')}</h3><p>${t(lang, 'hp_mirror_desc')}</p><div class="hp-rel__list">${miniHero(mirror, lang)}</div></div>` : ''}
<div class="hp-rel"><h3>${fill('hp_same_strong', { p: pillarName(h.strong, lang) })}</h3><div class="hp-rel__list">${sameStrong.map((o) => miniHero(o, lang, `${L.chip_weak}: ${pillarName(o.weak, lang)}`)).join('')}</div></div>
<div class="hp-rel"><h3>${fill('hp_same_weak', { p: pillarName(h.weak, lang) })}</h3><div class="hp-rel__list">${sameWeak.map((o) => miniHero(o, lang, `${L.chip_strong}: ${pillarName(o.strong, lang)}`)).join('')}</div></div>`;
  } else {
    related = `<div class="hp-rel"><h3>${t(lang, 'hp_flat_others')}</h3><div class="hp-rel__list">${HEROES.filter((o) => !o.strong && o.id !== h.id).map((o) => miniHero(o, lang)).join('')}</div></div>`;
  }

  const [ca, cb] = heroColours(h);
  return `<header class="hp-hero" style="--ca:${ca};--cb:${cb}">
<div class="wrap hp-hero__inner">
<div class="hp-hero__medal">${medal(h, { size: 220, label: x.name })}</div>
<div class="hp-hero__copy">
<nav class="hp-crumb" aria-label="breadcrumb"><a href="${url('shencode', lang)}">ShenCode</a><span aria-hidden="true">/</span><a href="${url('shencode', lang)}#heroes">${t(lang, 'hp_all')}</a></nav>
<span class="hero-kicker">${icon('sparkles')} ${t(lang, 'hp_kicker')}</span>
<h1>${x.name}</h1>
<p class="hp-hero__tag">${x.tagline}</p>
<div class="hcard__chips">${chips}</div>
<p class="hp-mine" data-hero-mine="${h.id}" hidden>${icon('check')} ${t(lang, 'hp_mine')} <a href="${url('codeResult', lang)}">${t(lang, 'res_code_open')}</a></p>
</div>
</div>
</header>

<main id="main" class="code-page hero-page" style="--ca:${ca};--cb:${cb}">
<section class="code-sec">
<div class="wrap hp-grid">
<div class="hp-main">
<h2 class="code-sec__title">${fill('hp_who', { name: x.name })}</h2>
<p class="hp-lede">${x.desc}</p>
<div class="traits">
<div class="traits__col"><h3>${icon('sparkles')} ${t(lang, 'sc_powers')}</h3><ul>${x.powers.map((v) => `<li>${v}</li>`).join('')}</ul></div>
<div class="traits__col traits__col--watch"><h3>${icon('alert-triangle')} ${t(lang, 'sc_watch')}</h3><ul>${x.watch.map((v) => `<li>${v}</li>`).join('')}</ul></div>
</div>
<div class="quest"><span class="quest__icon">${icon('target')}</span><div><strong>${t(lang, 'sc_quest')}</strong><p>${x.quest}</p></div></div>
</div>
<aside class="hp-side">
<h2 class="hp-side__title">${t(lang, 'hp_shape')}</h2>
<figure class="hp-shape">
${pentagon(sampleShape(h), { size: 280, cls: 'hp-shape__penta', labels: Object.fromEntries(PILLAR_KEYS.map((k) => [k, pillarName(k, lang)])) })}
<figcaption>${t(lang, 'hp_sample')}</figcaption>
</figure>
<p class="hp-shape__text">${shape}</p>
</aside>
</div>
</section>

${h.strong ? `<section class="code-sec">
<div class="wrap hp-pillars">
${pillarBox(h.strong, 'strong')}
${pillarBox(h.weak, 'weak')}
</div>
</section>` : ''}

<section class="code-sec code-sec--heroes">
<div class="wrap hp-related">
${related}
<div class="callout callout--warn"><p>${t(lang, 'hp_note')} ${t(lang, 'test_warn')}</p></div>
</div>
</section>

<section class="code-final">
<div class="wrap">
<h2>${t(lang, 'hp_cta_title')}</h2>
<p>${L.final_desc}</p>
<a class="btn btn--primary btn--lg" href="${start}">${L.btn_core} ${icon('arrow-right')}</a>
</div>
</section>
</main>`;
}

function codeLandingMain(lang) {
  const L = LANDING[lang];
  const sample = { rest: 42, move: 84, fuel: 66, mind: 58, bond: 74 };
  const start = `${url('quiz', lang)}?type=shencode&amp;mode=full`;
  const deep = `${url('quiz', lang)}?type=shencode&amp;mode=deep`;

  const pillars = PILLAR_KEYS.map((k, i) => {
    const p = PILLARS[k][lang];
    const facets = Object.values(FACETS).filter((f) => f.p === k).map((f) => `<li>${f[lang]}</li>`).join('');
    return `<article class="pcard reveal" style="--c:${PILLAR_HEX[k]}">
<span class="pcard__n">0${i + 1}</span>
<span class="pcard__icon">${icon(PILLARS[k].icon)}</span>
<h3>${p.name}</h3>
<p class="pcard__what">${p.what}</p>
<ul class="pcard__facets">${facets}</ul>
</article>`;
  }).join('\n');

  const filters = [`<button type="button" class="hfilter" data-filter="all" aria-pressed="true">${L.filter_all}</button>`,
    ...PILLAR_KEYS.map((k) => `<button type="button" class="hfilter" data-filter="${k}" aria-pressed="false" style="--c:${PILLAR_HEX[k]}"><i></i>${pillarName(k, lang)}</button>`),
    `<button type="button" class="hfilter" data-filter="flat" aria-pressed="false">${L.filter_flat}</button>`].join('');

  return `<header class="code-hero">
<div class="code-hero__inner">
<div class="code-hero__copy">
<span class="hero-kicker">${icon('sparkles')} ${L.kicker}</span>
<h1 class="code-hero__title">Shen<span>Code</span></h1>
<p class="lede">${L.lede}</p>
<div class="code-hero__actions">
<a class="btn btn--primary btn--lg" href="${start}">${L.btn_core} ${icon('arrow-right')}</a>
<a class="btn btn--ghost btn--lg" href="${deep}">${L.btn_deep}</a>
</div>
<p class="code-hero__meta">${icon('clock')} ${L.meta_core} · ${L.meta_deep} &nbsp; ${icon('lock')} ${t(lang, 'trust_2')}</p>
</div>
<figure class="code-hero__art" aria-hidden="true">
<div class="code-orbit">
${pentagon(sample, { size: 300, cls: 'code-orbit__penta' })}
${PILLAR_KEYS.map((k, i) => `<span class="code-orbit__node" style="--i:${i};--c:${PILLAR_HEX[k]}">${icon(PILLARS[k].icon)}<b>${pillarName(k, lang)}</b></span>`).join('')}
<div class="code-orbit__medal">${medal(heroById['storm-runner'], { size: 96 })}</div>
</div>
<figcaption>${L.sample} · ${heroById['storm-runner'][lang].name} · <span class="tnum">48675</span></figcaption>
</figure>
</div>
</header>

<main id="main" class="code-page">
<section class="code-sec">
<div class="wrap">
<h2 class="code-sec__title">${L.how_title}</h2>
<ol class="steps">
${L.steps.map((st, i) => `<li class="step reveal"><span class="step__n">${i + 1}</span><h3>${st.t}</h3><p>${st.d}</p></li>`).join('\n')}
</ol>
</div>
</section>

<section class="code-sec" id="pillars">
<div class="wrap">
<div class="code-sec__head"><h2 class="code-sec__title">${L.pillars_title}</h2><p>${L.pillars_desc}</p></div>
<div class="pgrid">
${pillars}
</div>
</div>
</section>

<section class="code-sec code-sec--heroes" id="heroes">
<div class="wrap">
<div class="code-sec__head"><h2 class="code-sec__title">${L.heroes_title}</h2><p>${L.heroes_desc}</p></div>
<div class="hfilters" role="group" aria-label="${L.filter_label}">${filters}</div>
<div class="hgrid" data-hgrid>
${HEROES.map((h) => heroCard(h, lang)).join('\n')}
</div>
</div>
</section>

<section class="code-sec">
<div class="wrap code-split">
<div>
<h2 class="code-sec__title">${L.report_title}</h2>
<ul class="rlist">
${L.report.map((r) => `<li class="reveal">${icon('check')}<div><strong>${r.t}</strong><span>${r.d}</span></div></li>`).join('\n')}
</ul>
</div>
<div>
<h2 class="code-sec__title">${L.compare_title}</h2>
<table class="ctable">
<thead><tr>${L.compare_head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${L.compare_rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('\n')}
</tbody>
</table>
<div class="ctable__actions">
<a class="btn btn--primary" href="${start}">${L.btn_core}</a>
<a class="btn btn--ghost" href="${deep}">${L.btn_deep}</a>
</div>
</div>
</div>
</section>

<section class="code-sec">
<div class="wrap code-narrow">
<h2 class="code-sec__title">${L.faq_title}</h2>
${L.faq.map((f) => `<div class="faq-item"><h3>${f.q}</h3><p>${f.a}</p></div>`).join('\n')}
</div>
</section>

<section class="code-sec">
<div class="wrap code-narrow">
<h2 class="code-sec__title">${L.science_title}</h2>
<p>${L.science_desc}</p>
<ul class="basis">
${CODE_BASIS[lang].map((b) => `<li class="basis__item">${b}</li>`).join('\n')}
</ul>
<ol class="refs">
${CODE_REFS.map((r) => `<li><a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">${r[lang]}</a><span class="ref__id">PMID ${r.pmid}</span></li>`).join('\n')}
</ol>
<div class="callout callout--warn"><p>${t(lang, 'test_warn')}</p></div>
</div>
</section>

<section class="code-final">
<div class="wrap">
<h2>${L.final_title}</h2>
<p>${L.final_desc}</p>
<a class="btn btn--primary btn--lg" href="${start}">${L.btn_core} ${icon('arrow-right')}</a>
</div>
</section>
</main>`;
}

/* Test öncesi profil adımı — yalnızca type=shencode iken görünür. */
function intakeForm(lang, { submit, skip = true, id = 'intake' } = {}) {
  const field = (name, label, unit, min, max, hint = '') => `<label class="ifield">
<span class="ifield__label">${label}</span>
<span class="ifield__box"><input type="number" inputmode="decimal" name="${name}" min="${min}" max="${max}" step="any" autocomplete="off"><span class="ifield__unit">${unit}</span></span>
${hint ? `<span class="ifield__hint">${hint}</span>` : ''}
</label>`;
  const seg = (name, label, opts) => `<fieldset class="iseg">
<legend>${label}</legend>
<div class="iseg__opts">${opts.map(([v, txt]) => `<label><input type="radio" name="${name}" value="${v}"><span>${txt}</span></label>`).join('')}</div>
</fieldset>`;
  return `<form class="intake" id="${id}" novalidate>
<div class="intake__grid">
${field('age', t(lang, 'intake_age'), t(lang, 'intake_unit_yr'), 12, 110)}
${field('height', t(lang, 'intake_height'), t(lang, 'intake_unit_cm'), 120, 230)}
${field('weight', t(lang, 'intake_weight'), t(lang, 'intake_unit_kg'), 30, 300)}
${field('waist', t(lang, 'intake_waist'), t(lang, 'intake_unit_cm'), 40, 200, t(lang, 'intake_waist_hint'))}
</div>
${seg('smoke', t(lang, 'intake_smoke'), [['never', t(lang, 'intake_smoke_never')], ['past', t(lang, 'intake_smoke_past')], ['now', t(lang, 'intake_smoke_now')]])}
${seg('chrono', t(lang, 'intake_chrono'), [['morning', t(lang, 'intake_chrono_morning')], ['neither', t(lang, 'intake_chrono_neither')], ['evening', t(lang, 'intake_chrono_evening')]])}
<p class="intake__bmi tnum" data-bmi aria-live="polite"></p>
<div class="intake__actions">
<button type="submit" class="btn btn--primary">${submit} ${icon('arrow-right')}</button>
${skip ? `<button type="button" class="btn btn--quiet" data-intake-skip>${t(lang, 'intake_skip')}</button>` : ''}
</div>
<p class="intake__note">${icon('lock')} ${t(lang, 'intake_saved')}</p>
</form>`;
}

function intakeStage(lang) {
  return `<section class="intake-stage" hidden>
<div class="intake-stage__head">
<span class="intake-stage__icon">${icon('user-round')}</span>
<div>
<h1>${t(lang, 'intake_title')}</h1>
<p>${t(lang, 'intake_desc')}</p>
</div>
</div>
${intakeForm(lang, { submit: t(lang, 'intake_go') })}
</section>`;
}

/* Sonuç sayfası: iskelet. Bütün içerik code.js ile, verilerden. */
function codeResultMain(lang) {
  /* code.js sütun ikonlarını çalışma anında çiziyor; sprite'a girsinler. */
  const spriteKeep = `<svg hidden aria-hidden="true">${PILLAR_KEYS.map((k) => icon(PILLARS[k].icon)).join('')}</svg>`;
  return `<main id="main" class="cres">
${spriteKeep}
<div class="shared-note" id="code-shared" hidden>
${icon('info')} <span>${t(lang, 'sc_shared_note')}</span>
<a class="btn btn--primary btn--sm" href="${url('quiz', lang)}?type=shencode&amp;mode=full">${t(lang, 'sc_shared_cta')}</a>
</div>

<section class="reveal-card" id="reveal">
<div class="reveal-card__bg" aria-hidden="true"></div>
<div class="reveal-card__inner">
<div class="reveal-card__medal" id="hero-medal"></div>
<div class="reveal-card__copy">
<span class="reveal-card__kicker">${t(lang, 'sc_your_hero')}</span>
<h1 id="hero-name">${t(lang, 'sc_analyzing')}</h1>
<p class="reveal-card__tag" id="hero-tag"></p>
<div class="codebar">
<div class="codebar__digits" id="code-digits" aria-describedby="code-hint"></div>
<div class="codebar__meta">
<span class="codebar__label">${t(lang, 'sc_code_label')}</span>
<span class="codebar__hint" id="code-hint">${t(lang, 'sc_code_hint')}</span>
</div>
<div class="codebar__total"><span class="tnum" id="code-total">–</span><small>${t(lang, 'sc_total')}</small></div>
</div>
<p class="reveal-card__mode" id="code-mode"></p>
</div>
</div>
</section>

<div class="cres-grid">
<div class="cres-main">

<section class="panel cpanel" id="why-panel">
<h2>${t(lang, 'sc_why_title')}</h2>
<div class="why">
<figure class="why__penta" id="penta"></figure>
<div class="why__text">
<p id="why-text"></p>
<p class="why__desc" id="hero-desc"></p>
</div>
</div>
<div class="traits">
<div class="traits__col"><h3>${icon('sparkles')} ${t(lang, 'sc_powers')}</h3><ul id="hero-powers"></ul></div>
<div class="traits__col traits__col--watch"><h3>${icon('alert-triangle')} ${t(lang, 'sc_watch')}</h3><ul id="hero-watch"></ul></div>
</div>
<div class="quest"><span class="quest__icon">${icon('target')}</span><div><strong>${t(lang, 'sc_quest')}</strong><p id="hero-quest"></p></div></div>
</section>

<section class="panel cpanel" id="pillars-panel">
<h2>${t(lang, 'sc_pillars_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_pillars_desc')}</p>
<div class="pillars" id="pillars"></div>
<div class="deep-cta" id="deep-cta" hidden>
<div><strong>${t(lang, 'sc_deep_cta')}</strong><span>${t(lang, 'sc_deep_meta')}</span></div>
<a class="btn btn--primary btn--sm" href="${url('quiz', lang)}?type=shencode&amp;mode=deep">${t(lang, 'sc_deep_cta')} ${icon('arrow-right')}</a>
</div>
</section>

<section class="panel cpanel no-print" id="prog-panel" hidden>
<h2>${icon('trending-up')} ${t(lang, 'sc_prog_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_prog_desc')}</p>
<div class="prog" id="prog"></div>
</section>

<section class="panel cpanel" id="cons-panel" hidden>
<h2>${icon('refresh')} ${t(lang, 'sc_cons_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_cons_desc')}</p>
<ul class="cons" id="cons"></ul>
<p class="cons__tip">${icon('info')} ${t(lang, 'sc_cons_tip')}</p>
</section>

<section class="panel cpanel" id="lever-panel">
<h2>${icon('trending-up')} ${t(lang, 'sc_lever_title')}</h2>
<div class="lever" id="lever"></div>
</section>

<section class="panel cpanel" id="loops-panel">
<h2>${t(lang, 'sc_loops_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_loops_desc')}</p>
<div class="loops" id="loops"></div>
</section>

<section class="panel cpanel panel--plan">
<h2>${icon('list-checks')} ${t(lang, 'sc_plan_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_plan_desc')}</p>
<ol class="plan" id="code-plan"></ol>
</section>

<section class="panel cpanel" id="quest-panel" hidden>
<h2>${icon('calendar')} ${t(lang, 'sc_quest_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_quest_desc')}</p>
<div class="tracker qcard" id="quest-card">
<div class="qcard__head"><span class="qcard__medal" id="quest-medal"></span><div><span class="qcard__brand">ShenCode · ${lang === 'tr' ? '14 gün' : '14 days'}</span><strong id="quest-hero"></strong></div></div>
<p class="tracker__step"><span>${t(lang, 'sc_quest_label')}</span> <strong id="quest-step"></strong></p>
<p class="qcard__plan" id="quest-plan"></p>
<div class="tracker__grid" id="quest-grid"></div>
<p class="qcard__done" id="quest-done" hidden>${icon('check')} ${t(lang, 'sc_quest_done')}</p>
<div class="tracker__foot">
<span><span class="tracker__count tnum" id="quest-count"></span> <span class="qcard__since" id="quest-since"></span></span>
<span class="qcard__btns no-print">
<button type="button" class="btn btn--quiet btn--sm" id="quest-reset">${icon('refresh')} ${t(lang, 'sc_quest_reset')}</button>
<button type="button" class="btn btn--quiet btn--sm" id="quest-print">${icon('printer')} ${t(lang, 'res_track_print')}</button>
</span>
</div>
</div>
</section>

<section class="panel panel--flag" id="code-flags-panel" hidden>
<h2>${icon('alert-triangle')} ${t(lang, 'sc_flags_title')}</h2>
<p>${t(lang, 'sc_flags_desc')}</p>
<ul class="flags" id="code-flags"></ul>
</section>
</div>

<aside class="cres-side">
<section class="panel cpanel" id="body-panel">
<h2>${icon('user-round')} ${t(lang, 'sc_body_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_body_desc')}</p>
<div class="body" id="body"></div>
<details class="body-edit no-print" id="body-edit">
<summary>${t(lang, 'sc_body_edit')}</summary>
${intakeForm(lang, { submit: t(lang, 'sc_body_save'), skip: false, id: 'body-form' })}
</details>
</section>

<section class="panel cpanel no-print" id="share-panel">
<h2>${icon('share')} ${t(lang, 'sc_share_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_share_desc')}</p>
<canvas id="code-card" class="code-card" width="1080" height="1350" role="img" aria-label="${t(lang, 'sc_share_title')}"></canvas>
<div class="share-row">
<button type="button" class="share-btn share-btn--native" data-cshare="native" hidden>${icon('share')} ${t(lang, 'res_native')}</button>
<button type="button" class="share-btn share-btn--x" data-cshare="x">${icon('x-brand')} ${t(lang, 'res_x')}</button>
<button type="button" class="share-btn share-btn--wa" data-cshare="whatsapp">${icon('whatsapp')} ${t(lang, 'res_whatsapp')}</button>
<button type="button" class="share-btn share-btn--ghost" data-cshare="copy">${icon('link')} <span data-copy-label>${t(lang, 'res_copy')}</span></button>
<button type="button" class="share-btn share-btn--ghost" data-cshare="image">${icon('image')} ${t(lang, 'res_image')}</button>
</div>
</section>

<section class="panel cpanel" id="next-panel">
<h2>${t(lang, 'sc_next_title')}</h2>
<p class="cpanel__desc">${t(lang, 'sc_next_desc')}</p>
<div class="nexts" id="nexts"></div>
</section>

<section class="panel cpanel" id="quality-panel" hidden>
<p class="quality" id="quality"></p>
</section>

<section class="panel cpanel no-print">
<p class="history-line" id="code-history" hidden></p>
<div class="link-row">
<a id="code-retake" href="${url('quiz', lang)}?type=shencode&amp;mode=full">${icon('refresh')} ${t(lang, 'sc_retake')}</a>
<a href="${url('shencode', lang)}#heroes">${icon('sparkles')} ${t(lang, 'sc_gallery')}</a>
<button type="button" id="code-print">${icon('printer')} ${t(lang, 'sc_print')}</button>
</div>
</section>

<section class="panel panel--evidence">
<h2>${icon('book-open')} ${t(lang, 'sc_refs_title')}</h2>
<h3 class="refs__title">${t(lang, 'sc_basis_title')}</h3>
<ul class="basis">${CODE_BASIS[lang].map((b) => `<li class="basis__item">${b}</li>`).join('')}</ul>
<details class="refs-more">
<summary>${t(lang, 'sc_refs_show').replace('{n}', CODE_REFS.length)}</summary>
<ol class="refs">
${CODE_REFS.map((r) => `<li><a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">${r[lang]}</a><span class="ref__id">PMID ${r.pmid}</span></li>`).join('\n')}
</ol>
</details>
<div class="med-note"><span class="med-note__icon">${icon('alert-triangle')}</span><span>${t(lang, 'sc_disclaimer')}</span></div>
</section>
</aside>
</div>
</main>`;
}

/* ---------------------------------------------------------------
   HAKKIMIZDA
   --------------------------------------------------------------- */

function aboutMain(lang) {
  const bands = ['low', 'mid', 'good'].map((b) => {
    const range = b === 'low' ? '0–49' : b === 'mid' ? '50–79' : '80–100';
    return `<li data-band="${b}">
<span class="band-list__name">${t(lang, `band_${b}_name`)}</span>
<span class="band-list__range">${range}</span>
<span class="band-list__desc">${t(lang, `band_${b}_about`)}</span>
</li>`;
  }).join('\n');

  return `<header class="doc-hero">
<div class="doc-hero__inner">
<h1>${t(lang, 'about_hero_title')}</h1>
<p class="lede">${t(lang, 'about_hero_desc')}</p>
</div>
</header>

<div class="stats-bar">
<div class="stat-item">${icon('stethoscope')} <span>${t(lang, 'stat_1')}</span></div>
<div class="stat-item">${icon('check')} <span>${t(lang, 'stat_2')}</span></div>
<div class="stat-item">${icon('shield-check')} <span>${t(lang, 'stat_3')}</span></div>
</div>

<main id="main">
<div class="about-grid">
<div>
<div class="info-block reveal">
<div class="info-block__icon">${icon('target')}</div>
<h2>${t(lang, 'mission_title')}</h2>
<p>${t(lang, 'mission_desc')}</p>
</div>
<div class="info-block reveal">
<div class="info-block__icon">${icon('lock')}</div>
<h2>${t(lang, 'privacy_title')}</h2>
<p>${t(lang, 'privacy_desc')}</p>
</div>
<div class="info-block reveal">
<div class="info-block__icon">${icon('book-open')}</div>
<h2>${t(lang, 'evidence_title')}</h2>
<p>${t(lang, 'evidence_desc')}</p>
</div>
<div class="info-block reveal">
<div class="info-block__icon">${icon('alert-triangle')}</div>
<h2>${t(lang, 'honest_title')}</h2>
<p>${t(lang, 'honest_desc')}</p>
</div>
${bandChart(lang)}
</div>
<aside class="method-card">
<span class="eyebrow">${t(lang, 'method_title')}</span>
<h3>${t(lang, 'method_name')}</h3>
<p>${t(lang, 'method_desc')}</p>
<h3 class="mt-6">${t(lang, 'bands_title')}</h3>
<ul class="band-list">
${bands}
</ul>
</aside>
</div>
</main>`;
}

/* ---------------------------------------------------------------
   YAZILAR (LİSTE)
   --------------------------------------------------------------- */

function insightsMain(lang) {
  const feat = ARTICLES.find((a) => a.featured);
  const rest = ARTICLES.filter((a) => !a.featured);

  const cards = rest.map((a) => `<article class="post reveal" data-tone="${a.tone}">
<div class="post__art">${ILLUSTRATIONS[a.tone]}</div>
<div class="post__body">
<span class="badge">${t(lang, a.badgeKey)}</span>
<h3><a href="${url('article', lang, a.slug)}">${a[lang].title}</a></h3>
<p class="post__excerpt">${a[lang].desc}</p>
<div class="post-foot">
<span>${dateLabel(a.date, lang)}</span>
<span class="read-link">${t(lang, 'blog_read')} ${icon('arrow-right')}</span>
</div>
</div>
</article>`).join('\n');

  return `<header class="blog-hero">
<div class="wrap">
<h1>${t(lang, 'blog_hero_title')}</h1>
<p>${t(lang, 'blog_hero_desc')}</p>
</div>
</header>

<main id="main">
<div class="blog-wrap">
<article class="feature reveal" data-tone="${feat.tone}">
<div class="feature__art">${ILLUSTRATIONS[feat.tone]}</div>
<div class="feature__body">
<span class="badge">${t(lang, feat.badgeKey)}</span>
<h2><a href="${url('article', lang, feat.slug)}">${feat[lang].title}</a></h2>
<p>${feat[lang].desc}</p>
<div class="post-foot">
<span class="author"><span class="author__avatar">${icon('user-round')}</span> ${t(lang, 'blog_author')}</span>
<a href="${url('article', lang, feat.slug)}" class="read-link">${t(lang, 'blog_read_full')} ${icon('arrow-right')}</a>
</div>
</div>
</article>
<div class="post-grid">
${cards}
</div>
</div>
</main>`;
}

/* ---------------------------------------------------------------
   MAKALE
   --------------------------------------------------------------- */

function articleMain(article, lang, prepared) {
  const idx = ARTICLES.indexOf(article);
  const next = ARTICLES[(idx + 1) % ARTICLES.length];
  const test = byId[article.relatedTest];

  const toc = prepared.headings.length >= 3
    ? `<nav class="toc" aria-label="${t(lang, 'art_toc')}">
<h2>${t(lang, 'art_toc')}</h2>
<ol>
${prepared.headings.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join('\n')}
</ol>
</nav>`
    : '';

  return `<div class="read-progress" aria-hidden="true"></div>
<header class="doc-hero" data-tone="${article.tone}">
<div class="doc-hero__inner">
<span class="badge">${t(lang, article.badgeKey)}</span>
<h1>${article[lang].title}</h1>
<div class="doc-meta">
<span>${icon('user-round')} ${t(lang, 'blog_author')}</span>
<span>${icon('calendar')} ${dateLabel(article.date, lang)}</span>
<span>${icon('check')} ${t(lang, 'art_updated').replace('{date}', dateLabel(article.modified || article.date, lang))}</span>
<span>${icon('book-open')} ${t(lang, 'art_reading_time').replace('{n}', prepared.minutes)}</span>
</div>
</div>
</header>

<main id="main">
<div class="article-layout${toc ? '' : ' article-layout--plain'}">
<article class="prose">
<p><strong>${article[lang].dek}</strong></p>
${prepared.body}

<section class="doc-section">
<h2>${t(lang, 'art_refs')}</h2>
<p class="refs__desc">${t(lang, 'art_refs_desc')}</p>
<ol class="refs">
${article.refs.map((r) => `<li><a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">${r[lang]}</a><span class="ref__id">PMID ${r.pmid}</span></li>`).join('\n')}
</ol>
</section>

<div class="callout callout--warn"><p>${t(lang, 'art_disclaimer')}</p></div>

<section class="doc-cta">
<h2>${t(lang, 'art_cta_title')}</h2>
<p>${t(lang, 'art_cta_desc')}</p>
<div class="doc-cta__actions">
<a class="btn btn--primary" href="${url('test', lang, test.id)}">${t(lang, 'art_cta_btn')} ${icon('arrow-right')}</a>
<a class="btn btn--glass" href="${url('quiz', lang)}?type=shencode&amp;mode=full">${t(lang, 'hero_btn')}</a>
</div>
</section>

<a class="next-article" href="${url('article', lang, next.slug)}">
<span class="next-article__label">${t(lang, 'art_next')}</span>
<h3>${next[lang].title}</h3>
<p>${next[lang].desc}</p>
</a>
</article>
${toc}
</div>
</main>`;
}

/* ---------------------------------------------------------------
   TEST TANITIM SAYFASI
   --------------------------------------------------------------- */

function testMain(test, lang) {
  const c = test[lang];
  const others = TESTS.filter((x) => x.id !== test.id).slice(0, 4);
  const sample = sampleQuestion(test.id, lang);
  const sci = SCIENCE[test.id];
  const low = sample.custom ? (sample.custom[lang] || sample.custom.en).low : t(lang, `scale_${sample.anchorKey}_low`);
  const high = sample.custom ? (sample.custom[lang] || sample.custom.en).high : t(lang, `scale_${sample.anchorKey}_high`);
  /* Beş ölçüm maddesi, soru bankasındaki beş alanla aynı sırada yazıldı;
     başlıkları sonuç ekranındaki alan adlarıyla birebir aynı. */
  const domainNames = Object.values(QUESTIONS[test.id].groupNames[lang]);

  return `<header class="test-hero" data-tone="${test.id}">
<div class="test-hero__art">${ILLUSTRATIONS[test.id]}</div>
<h1>${c.name}</h1>
<p class="lede">${c.lede}</p>
<div class="test-actions">
<a class="btn btn--primary" href="${url('quiz', lang)}?type=${test.id}&amp;mode=full">${t(lang, 'test_start_full')} ${icon('arrow-right')}</a>
<a class="btn btn--ghost" href="${url('quiz', lang)}?type=${test.id}&amp;mode=quick">${t(lang, 'test_start_quick')}</a>
</div>
<div class="meta-row">
<span>${icon('clock')} ${t(lang, 'test_meta_len')}</span>
<span>${icon('list-checks')} ${t(lang, 'test_meta_short')}</span>
<span>${icon('lock')} ${t(lang, 'test_meta_free')}</span>
</div>
</header>

<main id="main" data-tone="${test.id}">
<section class="doc-section">
<h2>${t(lang, 'test_measures')}</h2>
<ol class="measure-list">
${c.measures.map((m, i) => `<li><span class="measure-list__n">${String(i + 1).padStart(2, '0')}</span><div><strong>${domainNames[i] || ''}</strong><span>${m}</span></div></li>`).join('\n')}
</ol>
</section>

<section class="doc-section">
<h2>${t(lang, 'test_sample')}</h2>
${sampleScale(sample.text, low, high)}
<p class="sample-note">${t(lang, 'test_sample_note')}</p>
</section>

<section class="doc-section">
<h2>${t(lang, 'test_who')}</h2>
<p>${c.who}</p>
</section>

<section class="doc-section">
<h2>${t(lang, 'test_bands')}</h2>
${bandChart(lang)}
</section>

<section class="doc-section">
<h2>${t(lang, 'test_faq')}</h2>
${c.faq.map((f) => `<div class="faq-item"><h3>${f.q}</h3><p>${f.a}</p></div>`).join('\n')}
</section>

<section class="doc-section">
<h2>${t(lang, 'test_basis')}</h2>
<p>${t(lang, 'test_basis_desc')}</p>
<ul class="basis">
${sci.basis[lang].map((b) => `<li class="basis__item">${b}</li>`).join('\n')}
</ul>
<h3 class="refs__title">${t(lang, 'test_refs')}</h3>
<ol class="refs">
${sci.refs.map((r) => `<li><a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">${r[lang]}</a><span class="ref__id">PMID ${r.pmid}</span></li>`).join('\n')}
</ol>
</section>

<section class="doc-section">
<div class="callout callout--warn"><p>${t(lang, 'test_warn')}</p></div>
</section>

<section class="doc-section pb-10">
<h2>${t(lang, 'test_related')}</h2>
<div class="related-grid">
${others.map((o) => `<a href="${url('test', lang, o.id)}" data-tone="${o.id}">${icon(o.icon)} ${o[lang].name}</a>`).join('\n')}
</div>
</section>
</main>`;
}

/* ---------------------------------------------------------------
   TEST EKRANI
   --------------------------------------------------------------- */

/* Test ekranındaki canlı şekil: beş eksen ve iki kılavuz beşgen.
   Çokgenin kendisini quiz.js cevaplar geldikçe çizer. */
function shapeSvg(lang) {
  const pt = (i, r) => {
    const a = (-90 + i * 72) * Math.PI / 180;
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  };
  const ring = (r) => 'M' + [0, 1, 2, 3, 4].map((i) => pt(i, r)).join('L') + 'Z';
  const axes = [0, 1, 2, 3, 4].map((i) => `M0 0L${pt(i, 20)}`).join('');
  return `<svg class="shape" viewBox="-24 -24 48 48" role="img" aria-label="${t(lang, 'quiz_shape')}">
<path class="shape__grid" d="${ring(20)}${ring(10)}"/><path class="shape__axis" d="${axes}"/>
<path class="shape__poly" d=""/>
</svg>`;
}

function quizMain(lang) {
  return `<main id="main" class="quiz-shell">
<div class="quiz-top">
<a href="${url('home', lang)}" class="btn btn--quiet">${icon('arrow-left')} ${t(lang, 'quiz_back')}</a>
<span class="quiz-saved">${icon('check')} ${t(lang, 'quiz_saved')}</span>
</div>

${intakeStage(lang)}

<div class="resume">
<p>${t(lang, 'quiz_resume_text')}</p>
<button type="button" class="btn btn--primary btn--sm" data-resume-yes>${t(lang, 'quiz_resume_yes')}</button>
<button type="button" class="btn btn--quiet btn--sm" data-resume-no>${t(lang, 'quiz_resume_no')}</button>
</div>

<div class="quiz-main" hidden>
<div class="progress">
<div class="progress__meta">
<span class="progress__left">
${shapeSvg(lang)}
<span class="progress__count">…</span>
</span>
<span class="progress__right">
<span class="progress__left-time"></span>
<span class="progress__mode">${t(lang, 'quiz_mode_full')}</span>
</span>
</div>
<div class="progress__track" role="progressbar" aria-valuemin="0" aria-valuenow="0" aria-valuemax="25">
<div class="progress__seen"></div>
<div class="progress__fill"></div>
</div>
</div>

<section class="qcard">
<div class="qbreak" hidden>
<span class="qbreak__check">${icon('check')}</span>
<p class="qbreak__done"></p>
<p class="qbreak__next"></p>
<div class="qbreak__dots" aria-hidden="true"></div>
</div>
<div class="qcard__inner">
<span class="qcard__index"></span>
<h2 id="question-text" tabindex="-1">…</h2>
<div class="scale-legend">
<span data-scale-low></span>
<span data-scale-high></span>
</div>
<div class="scale" role="radiogroup" aria-labelledby="question-text"></div>
</div>
<p class="scale-hint" hidden>${t(lang, 'quiz_kbd_hint')}</p>
</section>

<div class="qfoot">
<button type="button" class="btn btn--quiet prev-btn" disabled>${icon('arrow-left')} ${t(lang, 'quiz_prev')}</button>
<label class="auto-toggle"><input type="checkbox" data-auto checked> ${t(lang, 'quiz_auto')}</label>
<button type="button" class="btn btn--primary next-btn" disabled><span class="next-label">${t(lang, 'quiz_next')}</span> ${icon('chevron-right')}</button>
</div>

<p class="quiz-note">${t(lang, 'quiz_disclaimer')}</p>
</div>

<p class="visually-hidden" role="status" aria-live="polite" data-live></p>
</main>`;
}

/* ---------------------------------------------------------------
   SONUÇ
   --------------------------------------------------------------- */

function resultMain(lang) {
  return `<main id="main" class="result-wrap">
<div class="shared-note" id="shared-note" hidden>
${icon('info')} <span>${t(lang, 'res_shared_note')}</span>
<a class="btn btn--primary btn--sm" id="again-btn" href="${url('home', lang)}">${t(lang, 'res_shared_cta')}</a>
</div>

<div class="result-grid">
<div>
<section class="panel score">
<span class="score__label" id="result-test-label"></span>
<svg class="ring" viewBox="0 0 200 200" aria-hidden="true">
<circle class="ring__track" cx="100" cy="100" r="86"></circle>
<circle class="ring__value" cx="100" cy="100" r="86"></circle>
<text class="ring__num" id="ring-num" x="100" y="96" dominant-baseline="middle">…</text>
<text class="ring__unit" x="100" y="126">${t(lang, 'res_of100')}</text>
</svg>
<h1 id="result-title">${t(lang, 'res_analyzing')}</h1>
<span class="band-chip" id="band-chip"></span>
<div class="score__text" id="result-text"></div>
<p class="pattern" id="pattern" hidden></p>
<p class="score__from" id="result-from"></p>
<div class="med-note">
<span class="med-note__icon">${icon('alert-triangle')}</span>
<span>${t(lang, 'res_disclaimer')}</span>
</div>
</section>

<section class="panel panel--plan">
<h2>${icon('list-checks')} ${t(lang, 'res_plan_title')}</h2>
<p>${t(lang, 'res_plan_desc')}</p>
<ol class="plan" id="plan"></ol>
<div class="tracker" id="tracker" hidden>
<div class="tracker__head">
<h3>${icon('calendar')} ${t(lang, 'res_track_title')}</h3>
<p>${t(lang, 'res_track_desc')}</p>
</div>
<p class="tracker__step"><span>${t(lang, 'res_track_picked')}</span> <strong id="tracker-step"></strong></p>
<div class="tracker__grid" id="tracker-grid"></div>
<div class="tracker__foot">
<span class="tracker__count tnum" id="tracker-count"></span>
<button type="button" class="btn btn--quiet btn--sm no-print" id="tracker-print">${icon('printer')} ${t(lang, 'res_track_print')}</button>
</div>
</div>
</section>

<section class="panel panel--profile" id="profile-panel" hidden>
<h2>${icon('user-round')} ${t(lang, 'res_profile_title')}</h2>
<ul class="profile-notes" id="profile-notes"></ul>
</section>

<section class="panel panel--flag" id="flags-panel" hidden>
<h2>${icon('alert-triangle')} ${t(lang, 'res_flags_title')}</h2>
<p>${t(lang, 'res_flags_desc')}</p>
<ul class="flags" id="flags"></ul>
</section>

<section class="panel panel--breath no-print" id="breath-panel" hidden>
<h2>${t(lang, 'res_breath_title')}</h2>
<p>${t(lang, 'res_breath_desc')}</p>
<div class="breath">
<div class="breath__stage" aria-hidden="true"><span class="breath__ring"></span><span class="breath__core"></span></div>
<p class="breath__label tnum" id="breath-label" aria-live="polite"></p>
<button type="button" class="btn btn--primary btn--sm" id="breath-btn">${t(lang, 'res_breath_start')}</button>
</div>
<p class="breath__src">${t(lang, 'res_breath_src')} ${['30245619', '35623448'].map((id) => {
    const r = SCIENCE.stress.refs.find((x) => x.pmid === id);
    return `<a href="https://pubmed.ncbi.nlm.nih.gov/${id}/" target="_blank" rel="noopener noreferrer">${r.en.split(' et al.')[0]} ${r.en.match(/(\d{4})$/)[1]}</a>`;
  }).join(' · ')}</p>
</section>

<section class="panel">
<h2>${t(lang, 'res_breakdown_title')}</h2>
<p>${t(lang, 'res_breakdown_desc')}</p>
<figure class="radar" id="radar" hidden></figure>
<div class="themes" id="breakdown"></div>
</section>

</div>

<div>
<section class="panel panel--code no-print" id="code-cta">
<span class="code-cta__mark" aria-hidden="true"></span>
<h2>${t(lang, 'res_code_title')}</h2>
<p id="code-cta-text">${t(lang, 'res_code_desc')}</p>
<a class="btn btn--primary btn--block" id="code-cta-btn" href="${url('quiz', lang)}?type=shencode&amp;mode=full">${t(lang, 'res_code_btn')} ${icon('arrow-right')}</a>
</section>

<section class="panel">
<h2>${t(lang, 'res_share_title')}</h2>
<p>${t(lang, 'res_share_desc')}</p>
<canvas id="share-canvas" class="share-preview" width="1080" height="1080" role="img" aria-label="${t(lang, 'res_share_title')}"></canvas>
<div class="share-row">
<button type="button" class="share-btn share-btn--native" data-share="native" hidden>${icon('share')} ${t(lang, 'res_native')}</button>
<button type="button" class="share-btn share-btn--x" data-share="x">${icon('x-brand')} ${t(lang, 'res_x')}</button>
<button type="button" class="share-btn share-btn--wa" data-share="whatsapp">${icon('whatsapp')} ${t(lang, 'res_whatsapp')}</button>
<button type="button" class="share-btn share-btn--ghost" data-share="copy">${icon('link')} <span data-copy-label>${t(lang, 'res_copy')}</span></button>
<button type="button" class="share-btn share-btn--ghost" data-share="image">${icon('image')} ${t(lang, 'res_image')}</button>
</div>
<p class="share-hint">${t(lang, 'res_image_hint')}</p>
</section>

<section class="panel">
<h2>${icon('check')} ${t(lang, 'res_best_title')}</h2>
<ul class="answers" id="best"></ul>
</section>

<section class="panel" id="history-panel" hidden>
<h2>${icon('trending-up')} ${t(lang, 'res_history_title')}</h2>
<p>${t(lang, 'res_history_desc')}</p>
<svg class="spark" id="spark" viewBox="0 0 300 54" aria-hidden="true"></svg>
<div class="history" id="history-list"></div>
<button type="button" class="btn btn--quiet btn--sm mt-4" id="history-clear">${t(lang, 'res_history_clear')}</button>
</section>

<section class="panel panel--next">
<h2>${t(lang, 'res_next_title')}</h2>
<p>${t(lang, 'res_next_desc')}</p>
<button type="button" class="btn btn--primary btn--block" id="remind-btn">${icon('bell')} ${t(lang, 'res_remind')}</button>
<p class="action-note">${t(lang, 'res_remind_note')}</p>
<div class="link-row">
<a id="retake-btn" href="${url('home', lang)}">${icon('refresh')} ${t(lang, 'res_again')}</a>
<button type="button" class="no-print" id="print-btn">${icon('printer')} ${t(lang, 'res_print')}</button>
<a href="${url('home', lang)}">${icon('arrow-left')} ${t(lang, 'res_retry')}</a>
</div>
<p class="expert-line">${icon('mail')} ${t(lang, 'res_expert_line')} <a id="mail-btn" href="mailto:info@shentechin.com">${t(lang, 'res_premium')}</a></p>
<p class="action-note">${t(lang, 'res_premium_note')}</p>
</section>

<section class="panel panel--evidence" id="evidence-panel">
<h2>${icon('book-open')} ${t(lang, 'res_basis_title')}</h2>
<p>${t(lang, 'res_basis_desc')}</p>
<ul class="basis" id="basis"></ul>
<h3 class="refs__title">${t(lang, 'res_refs_title')}</h3>
<p class="refs__desc">${t(lang, 'res_refs_desc')}</p>
<ol class="refs" id="refs"></ol>
</section>

<section class="panel">
<h2>${t(lang, 'res_read_title')}</h2>
<div class="read-next">
${ARTICLES.map((a) => `<a href="${url('article', lang, a.slug)}">${icon('book-open')} ${a[lang].title}</a>`).join('\n')}
</div>
</section>
</div>
</div>
</main>`;
}

/* ---------------------------------------------------------------
   YASAL + 404
   --------------------------------------------------------------- */

function legalMain(l, lang) {
  const c = l[lang];
  return `<header class="doc-hero">
<div class="doc-hero__inner">
<h1>${c.h1}</h1>
<div class="doc-meta"><span>${icon('clock')} ${c.updated}</span></div>
</div>
</header>
<main id="main">
<div class="article-layout article-layout--plain">
<article class="prose">${c.body}</article>
</div>
</main>`;
}

function notFoundMain(lang) {
  return `<main id="main" class="notfound">
<div class="notfound__code">404</div>
<h1>${t(lang, 'nf_title')}</h1>
<p>${t(lang, 'nf_desc')}</p>
<a class="btn btn--primary" href="${url('home', lang)}">${icon('arrow-left')} ${t(lang, 'nf_btn')}</a>
</main>`;
}

/* ---------------------------------------------------------------
   SAYFALARI YAZ
   --------------------------------------------------------------- */

for (const lang of LANGS) {
  /* --- ana sayfa --- */
  writePage(filePath('home', lang), page({
    kind: 'home', lang, active: 'tests',
    title: t(lang, 'home_doc_title'), desc: t(lang, 'home_doc_desc'),
    ogImage: ogFor('home', lang),
    css: ['home.css', 'intro.css'], main: homeMain(lang), intro: true,
    scripts: ['intro.js', 'home.js'], inlineJs: runtime(lang, RUNTIME_KEYS.home, { CODE_URL: url('codeResult', lang) }),
    breadcrumb: [{ name: 'ShenTechin MED', url: absUrl('home', lang) }]
  }));

  /* --- ShenCode tanıtım + galeri --- */
  writePage(filePath('shencode', lang), page({
    kind: 'shencode', lang, active: 'code',
    title: LANDING[lang].title, desc: LANDING[lang].desc,
    ogImage: ogFor('shencode', lang),
    css: ['code.css'], main: codeLandingMain(lang),
    scripts: ['gallery.js'],
    faq: LANDING[lang].faq,
    quiz: { name: 'ShenCode', about: LANDING[lang].kicker },
    breadcrumb: [
      { name: 'ShenTechin MED', url: absUrl('home', lang) },
      { name: 'ShenCode' }
    ]
  }));

  /* --- ShenCode kahraman sayfaları --- */
  for (const h of HEROES) {
    writePage(filePath('hero', lang, h.id), page({
      kind: 'hero', lang, slug: h.id, active: 'code',
      title: t(lang, 'hp_doc_title').replace('{name}', h[lang].name),
      desc: t(lang, 'hp_doc_desc').replaceAll('{name}', h[lang].name).replace('{tagline}', h[lang].tagline),
      ogImage: ogFor(`hero-${h.id}`, lang),
      css: ['code.css', 'hero.css'], main: heroPageMain(h, lang),
      scripts: ['gallery.js'],
      /* Paylaşılmış sonuç bağlantısı (#c=...) → sonuç ekranı. */
      inlineJs: `if(/^#c=/.test(location.hash))location.replace(${JSON.stringify(url('codeResult', lang))}+location.hash);`,
      breadcrumb: [
        { name: 'ShenTechin MED', url: absUrl('home', lang) },
        { name: 'ShenCode', url: absUrl('shencode', lang) },
        { name: h[lang].name }
      ]
    }));
  }

  /* --- ShenCode sonuç --- */
  writePage(filePath('codeResult', lang), page({
    kind: 'codeResult', lang, noindex: true, active: 'code',
    title: t(lang, 'sc_doc_title'), desc: t(lang, 'sc_doc_desc'),
    css: ['result.css', 'code-result.css', 'intake.css'], scripts: ['reveal.js', 'code.js'],
    inlineJs: runtime(lang, RUNTIME_KEYS.code, {
      CODE_PAGE_URL: url('shencode', lang),
      /* Çapraz tutarlılık: alt test → karşılık gelen sütun (+ adı). */
      CONS_TESTS: Object.fromEntries(Object.entries({ sleep: 'rest', fitness: 'move', heart: 'move', diet: 'fuel', stress: 'mind', focus: 'mind', tech: 'mind' })
        .map(([id, p]) => [id, { p, n: byId[id][lang].name }]))
    }),
    main: codeResultMain(lang)
  }));

  /* --- hakkımızda --- */
  writePage(filePath('about', lang), page({
    kind: 'about', lang, active: 'about',
    title: t(lang, 'about_doc_title'), desc: t(lang, 'about_doc_desc'),
    ogImage: ogFor('about', lang),
    css: ['doc.css'], main: aboutMain(lang),
    breadcrumb: [
      { name: 'ShenTechin MED', url: absUrl('home', lang) },
      { name: t(lang, 'nav_about') }
    ]
  }));

  /* --- yazılar listesi --- */
  writePage(filePath('insights', lang), page({
    kind: 'insights', lang, active: 'insights',
    title: t(lang, 'blog_doc_title'), desc: t(lang, 'blog_doc_desc'),
    ogImage: ogFor('insights', lang),
    css: ['blog.css'], main: insightsMain(lang),
    breadcrumb: [
      { name: 'ShenTechin MED', url: absUrl('home', lang) },
      { name: t(lang, 'nav_insights') }
    ]
  }));

  /* --- test ekranı --- */
  writePage(filePath('quiz', lang), page({
    kind: 'quiz', lang, noindex: true,
    title: t(lang, 'quiz_doc_title'), desc: t(lang, 'quiz_doc_desc'),
    css: ['quiz.css', 'intake.css'], scripts: ['quiz.js'], focus: true,
    inlineJs: runtime(lang, RUNTIME_KEYS.quiz, { CODE_RESULT_URL: url('codeResult', lang) }),
    main: quizMain(lang)
  }));

  /* --- sonuç --- */
  writePage(filePath('result', lang), page({
    kind: 'result', lang, noindex: true,
    title: t(lang, 'res_doc_title'), desc: t(lang, 'res_doc_desc'),
    css: ['result.css'], scripts: ['result.js', 'report.js'],
    inlineJs: runtime(lang, RUNTIME_KEYS.result, {
      CODE_URL: url('codeResult', lang),
      PILLAR_OF: { sleep: 'rest', fitness: 'move', heart: 'move', diet: 'fuel', stress: 'mind', focus: 'mind', tech: 'mind', immunity: 'rest', skin: 'fuel' }
    }),
    main: resultMain(lang)
  }));

  /* --- 404 --- */
  writePage(filePath('notfound', lang), page({
    kind: 'notfound', lang, noindex: true,
    title: `${t(lang, 'nf_title')} — ShenTechin MED`, desc: t(lang, 'nf_desc'),
    css: ['doc.css'], main: notFoundMain(lang)
  }));

  /* --- yasal --- */
  for (const l of LEGAL) {
    writePage(filePath(l.slug, lang), page({
      kind: l.slug, lang,
      title: l[lang].title, desc: l[lang].desc,
      css: ['doc.css'], main: legalMain(l, lang),
      breadcrumb: [
        { name: 'ShenTechin MED', url: absUrl('home', lang) },
        { name: l[lang].h1 }
      ]
    }));
  }

  /* --- test tanıtım sayfaları --- */
  for (const test of TESTS) {
    writePage(filePath('test', lang, test.id), page({
      kind: 'test', lang, slug: test.id, active: 'tests',
      title: test[lang].title, desc: test[lang].desc,
      ogImage: ogFor(`test-${test.id}`, lang),
      css: ['doc.css'], main: testMain(test, lang),
      faq: test[lang].faq,
      quiz: { name: test[lang].name, about: test[lang].name },
      breadcrumb: [
        { name: 'ShenTechin MED', url: absUrl('home', lang) },
        { name: t(lang, 'nav_tests'), url: absUrl('home', lang) },
        { name: test[lang].name }
      ]
    }));
  }

  /* --- makaleler --- */
  for (const article of ARTICLES) {
    const prepared = prepareArticle(article, lang);
    writePage(filePath('article', lang, article.slug), page({
      kind: 'article', lang, slug: article.slug, active: 'insights',
      title: `${article[lang].title} — ShenTechin MED`, desc: article[lang].desc,
      ogType: 'article', ogImage: ogFor(`art-${article.slug}`, lang),
      css: ['doc.css'], main: articleMain(article, lang, prepared),
      scripts: prepared.body.includes('data-hypno') ? ['diagram.js'] : [],
      article: {
        headline: article[lang].title,
        date: article.date,
        modified: article.modified || article.date,
        section: t(lang, article.badgeKey),
        words: prepared.words,
        citations: article.refs
      },
      breadcrumb: [
        { name: 'ShenTechin MED', url: absUrl('home', lang) },
        { name: t(lang, 'nav_insights'), url: absUrl('insights', lang) },
        { name: article[lang].title }
      ]
    }));
  }
}

/* --- eski .html adresleri: yeni adrese yönlendir ---
   GitHub Pages sunucu tarafı 301 veremiyor. canonical + anında
   location.replace (sorgu ve # korunur: paylaşılmış sonuç bağlantıları
   cevapları # içinde taşıyor) + JS'siz tarayıcı için meta refresh.
   Google sıfır saniyelik meta refresh'i kalıcı yönlendirme sayar. */
for (const [file, [kind, lang]] of Object.entries(LEGACY)) {
  const target = url(kind, lang);
  write(file, `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="UTF-8">
<title>ShenTechin MED</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${SITE}${target}">
<script>location.replace(${JSON.stringify(target)}+location.search+location.hash)</script>
<meta http-equiv="refresh" content="0; url=${target}">
</head><body><p><a href="${target}">${target}</a></p></body></html>
`);
}

/* ---------------------------------------------------------------
   SORU BANKALARI VE SONUÇ METİNLERİ

   İkisi de tarayıcıya ayrı dosya olarak gider ve ikisi de tools/
   altındaki kaynaktan üretilir. Daha önce sonuç metinleri elle
   yazılmış dosyalarda duruyordu ve content-results.mjs'e yapılan bir
   değişiklik siteye hiç ulaşmıyordu — bu döngü artık kapalı.
   --------------------------------------------------------------- */

for (const id of TEST_IDS) {
  write(`assets/js/data/${id}.js`, dataFile(id));
}
write('assets/js/data/shencode.js', bankFile());
for (const lang of LANGS) {
  write(`assets/js/results/shencode.${lang}.js`, `window.CODE_TEXT=${JSON.stringify(textPayload(lang, {},
    (id) => url('test', lang, id), (id) => byId[id][lang].name, (id) => url('hero', lang, id)))};\n`);
}

for (const lang of LANGS) {
  for (const id of TEST_IDS) {
    const band = RESULT_TEXTS[lang][id];
    const sci = SCIENCE[id];
    const payload = {
      name: band.name,
      bands: band.bands,
      basis: sci.basis[lang],
      /* p = PubMed kimliği, t = kaynak künyesi */
      refs: sci.refs.map((r) => ({ p: r.pmid, t: r[lang] })),
      domains: Object.fromEntries(
        Object.entries(sci.domains).map(([k, v]) => [k, v[lang]])
      ),
      actions: Object.fromEntries(
        Object.entries(sci.actions).map(([k, v]) => [k, v[lang]])
      ),
      /* q = soru indeksleri, at = puan eşiği, n = kaç tanesi eşiğin altında olmalı */
      flags: sci.flags.map((f) => ({ q: f.q, at: f.at, n: f.need, t: f[lang] }))
    };
    write(`assets/js/results/${id}.${lang}.js`,
      `window.RESULT_TEXT=${JSON.stringify(payload)};\n`);
  }
}

/* ---------------------------------------------------------------
   SAYFA BETİKLERİ

   Kaynak assets/js/src/ altında, açıklamalarıyla birlikte. Tarayıcıya
   giden assets/js/*.js küçültülmüş kopyadır (yorum ve girinti atılır,
   satırlar birleştirilmez — bkz. lib/minify.mjs). Elle düzenlemeyin.
   --------------------------------------------------------------- */

const SCRIPTS = ['app', 'quiz', 'result', 'report', 'home', 'intro', 'motion', 'reveal', 'diagram', 'code', 'gallery'];
for (const name of SCRIPTS) {
  write(`assets/js/${name}.js`,
    minifyJs(fs.readFileSync(path.join(ROOT, `assets/js/src/${name}.js`), 'utf8')) + '\n');
}

/* ---------------------------------------------------------------
   SITEMAP / ROBOTS / SW / MANIFEST
   --------------------------------------------------------------- */

const TODAY = '2026-08-24';

const entries = [];
for (const lang of LANGS) {
  const add = (kind, slug, priority, lastmod = TODAY) => {
    entries.push({
      loc: absUrl(kind, lang, slug),
      alt: LANGS.map((l) => ({ lang: l, href: absUrl(kind, l, slug) })),
      priority, lastmod
    });
  };
  add('home', null, lang === 'en' ? '1.0' : '0.9');
  add('shencode', null, '1.0', '2026-11-27');
  for (const h of HEROES) add('hero', h.id, '0.7', '2026-11-27');
  add('insights', null, '0.8');
  add('about', null, '0.6');
  for (const test of TESTS) add('test', test.id, '0.9');
  for (const a of ARTICLES) add('article', a.slug, '0.7', a.modified || a.date);
  for (const l of LEGAL) add(l.slug, null, '0.3');
}

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map((e) => `  <url>
    <loc>${e.loc}</loc>
${e.alt.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${a.href}"/>`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${e.alt[0].href}"/>
    <lastmod>${e.lastmod}</lastmod>
    <priority>${e.priority}</priority>
  </url>`).join('\n')}
</urlset>
`);

write('robots.txt', `User-agent: *
Allow: /
${LANGS.flatMap((l) => HIDDEN_KINDS.filter((k) => k !== 'notfound').map((k) => `Disallow: ${url(k, l)}`)).join('\n')}

Sitemap: ${SITE}/sitemap.xml
`);

write('site.webmanifest', manifest('en'));

/* Service worker sürümü: kaynak dosyaların içeriğinden türetilir, böylece
   yalnızca gerçekten bir şey değiştiğinde önbellek tazelenir. */
const stamp = [
  ...SCRIPTS.map((n) => `assets/js/${n}.js`),
  'assets/css/src/core.css', 'tools/build.mjs'
].map((f) => fs.statSync(path.join(ROOT, f)).size).join('-');

write('sw.js', serviceWorker(stamp, [
  url('home', 'en'),
  url('home', 'tr'),
  '/assets/js/app.js',
  '/assets/js/quiz.js',
  '/assets/js/result.js',
  '/assets/js/code.js',
  '/assets/fonts/pjs-latin.woff2',
  '/assets/fonts/pjs-latin-ext.woff2',
  '/favicon.svg',
  '/favicon-96x96.png',
  '/icon-192.png',
  '/site.webmanifest'
]));

/* ---------------------------------------------------------------
   ÖZET
   --------------------------------------------------------------- */

const html = written.filter((f) => f.endsWith('.html'));
console.log(`${written.length} dosya yazıldı (${html.length} HTML sayfası).`);
console.log(`  EN: ${html.filter((f) => !f.startsWith('tr/')).length}   TR: ${html.filter((f) => f.startsWith('tr/')).length}`);
const bytes = written.reduce((a, f) => a + fs.statSync(path.join(ROOT, f)).size, 0);
console.log(`  Toplam: ${(bytes / 1024).toFixed(0)} KB`);
