/* Sayfa başına sosyal paylaşım görseli üretir.

     node tools/og.mjs

   İSTEĞE BAĞLI bir adımdır: build.mjs bu görselleri ÜRETMEZ, yalnızca
   diskte varsa kullanır (yoksa varsayılan görsele düşer). Böylece sitenin
   derlenmesi ImageMagick kurulu olmayan bir makinede de çalışır.

   Çıktı: assets/og/<anahtar>-<dil>.png  (1200x630, PNG8, ~10-20 KB)
   Gereksinim: ImageMagick 7 (`magick`). Yazı tipi tools/fonts/ içinde. */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { UI, t } from './i18n.mjs';
import { LANGS } from './lib/routes.mjs';
import { TESTS } from './content-tests.mjs';
import { ARTICLES } from './content-articles.mjs';
import { HEROES, PILLARS, PILLAR_KEYS, LANDING } from './content-shencode.mjs';
import { medal, heroColours, PILLAR_HEX } from './shencode-art.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/og');
const BOLD = path.join(ROOT, 'tools/fonts/PlusJakartaSans-Bold.ttf');
const MED = path.join(ROOT, 'tools/fonts/PlusJakartaSans-Medium.ttf');

/* Kategori tonları — core.css'teki koyu tema değerleriyle aynı aile */
const TONE = {
  sleep: '#7dd3fc', skin: '#f9a8d4', diet: '#86efac', stress: '#fcd34d',
  heart: '#fca5a5', focus: '#d8b4fe', fitness: '#fdba74', immunity: '#bef264',
  tech: '#a5b4fc', brand: '#7aa2f7'
};

function has(cmd) {
  try { execFileSync('command', ['-v', cmd], { shell: true, stdio: 'ignore' }); return true; }
  catch { return false; }
}

if (!has('magick')) {
  console.error('ImageMagick (magick) bulunamadı — OG görselleri atlandı.');
  console.error('Kurulum:  brew install imagemagick');
  process.exit(0);
}
for (const f of [BOLD, MED]) {
  if (!fs.existsSync(f)) { console.error(`Yazı tipi eksik: ${f}`); process.exit(1); }
}

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stq-og-'));

function textFile(name, value) {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, value);
  return p;
}

/* caption: kendisine geçilmiş bir pointsize varsa onu kullanır, kutuya
   sığdırmaya çalışmaz. Bu yüzden puntoyu başlık uzunluğuna göre biz veriyoruz. */
function titleSize(s) {
  const n = s.length;
  if (n <= 20) return 78;
  if (n <= 34) return 66;
  if (n <= 52) return 56;
  if (n <= 74) return 47;
  return 40;
}

function render({ key, lang, eyebrow, title, tone }) {
  const accent = TONE[tone] || TONE.brand;
  const out = path.join(OUT, `${key}-${lang}.png`);

  const titleFile = textFile('t.txt', title);
  const eyebrowFile = textFile('e.txt', eyebrow);

  const args = [
    /* Zemin düz renk: yumuşak gradyan 8-bit palete indirildiğinde bantlanır
       ve PNG'yi gereksiz büyütür. Derinliği çizgi katmanı veriyor. */
    '-size', '1200x630', 'xc:#0d1526',
    '-fill', '#111c33', '-draw', 'rectangle 0,0 1200,4',

    /* sağda tonun yumuşak halkası */
    '-fill', 'none', '-stroke', accent, '-strokewidth', '3',
    '-draw', 'stroke-opacity 0.30 circle 1010,300 1010,60',
    '-draw', 'stroke-opacity 0.18 circle 1010,300 1010,10',
    '-draw', 'stroke-opacity 0.45 arc 830,120 1190,480 -90,110',
    '-stroke', 'none',

    /* marka */
    '-font', BOLD, '-fill', '#ffffff', '-pointsize', '30',
    '-gravity', 'NorthWest', '-annotate', '+80+70', 'ShenTechin',
    '-font', MED, '-fill', accent, '-pointsize', '22',
    '-annotate', '+263+78', 'MED',

    /* üst etiket */
    '-font', MED, '-fill', accent, '-pointsize', '26',
    '-annotate', '+80+196', `@${eyebrowFile}`,

    /* başlık — kutuya sığdırılarak sarılır */
    '(', '-background', 'none', '-fill', '#ffffff', '-font', BOLD,
    '-pointsize', String(titleSize(title)),
    '-size', '830x250', '-gravity', 'NorthWest', `caption:@${titleFile}`, ')',
    '-gravity', 'NorthWest', '-geometry', '+80+250', '-composite',

    /* alt çizgi + adres */
    '-fill', accent, '-draw', 'fill-opacity 0.9 rectangle 80,540 140,545',
    '-font', MED, '-fill', '#93a4c0', '-pointsize', '24',
    '-gravity', 'NorthWest', '-annotate', '+80+568', 'shentechin.com',

    '-strip', '-colors', '64', '-define', 'png:compression-level=9', `PNG8:${out}`
  ];

  execFileSync('magick', args);
  return out;
}

/* ---------------- üretilecek görseller ---------------- */

const jobs = [];
for (const lang of LANGS) {
  jobs.push({
    key: 'home', lang, tone: 'brand',
    eyebrow: t(lang, 'trust_1') + ' · ' + t(lang, 'trust_3'),
    title: t(lang, 'hero_title').replace(/<br>/g, ' ')
  });
  jobs.push({
    key: 'about', lang, tone: 'brand',
    eyebrow: t(lang, 'nav_about'),
    title: t(lang, 'about_hero_title')
  });
  jobs.push({
    key: 'insights', lang, tone: 'focus',
    eyebrow: t(lang, 'nav_insights'),
    title: t(lang, 'blog_hero_title')
  });
  for (const test of TESTS) {
    jobs.push({
      key: `test-${test.id}`, lang, tone: test.id,
      eyebrow: t(lang, 'test_meta_len'),
      title: test[lang].name
    });
  }
  for (const a of ARTICLES) {
    jobs.push({
      key: `art-${a.slug}`, lang, tone: a.tone,
      eyebrow: t(lang, a.badgeKey),
      title: a[lang].title
    });
  }
}

let total = 0;
for (const job of jobs) {
  const file = render(job);
  total += fs.statSync(file).size;
}

/* ---------------- ShenCode: kahraman görselleri (Chrome) ----------------
   Madalyonun degradesi ve amblemi ImageMagick'in SVG çizicisinde bozuk
   çıkıyor; bu yüzden bu görseller makinedeki Chrome ile (headless)
   HTML'den çekilip ImageMagick ile PNG8'e indiriliyor. Chrome yoksa
   bu adım atlanır ve sayfalar varsayılan görsele düşer. */

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].find((p) => fs.existsSync(p));

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function ogHtml(body, [ca, cb]) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: J; font-weight: 700; src: url('file://${BOLD}'); }
@font-face { font-family: J; font-weight: 500; src: url('file://${MED}'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
/* Düz zemin: geniş yumuşak geçişler PNG8 paletinde halka halka bantlanıyor
   ve renkleri madalyondan çalıyordu. Derinliği iki düz daire veriyor. */
body { font-family: J, sans-serif; color: #fff; background: #0b1220; }
.glow { position: absolute; border-radius: 50%; }
.medal { display: block; color: rgba(255,255,255,.35); overflow: visible; }
.medal__halo { fill: none; stroke-width: 1.5; opacity: .5; }
.medal__ring { fill: none; stroke: #fff; stroke-opacity: .22; stroke-width: 1.5; }
.medal__gloss { fill: none; stroke: #fff; stroke-opacity: .28; stroke-width: 3; stroke-linecap: round; }
.medal__em { fill: none; stroke: #fff; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.medal__tick { stroke-width: 2; }
.medal__tick--rest { fill: currentColor; }
.medal__tick--weak { fill: #0b1220; }
.brand { position: absolute; left: 80px; top: 62px; font-weight: 700; font-size: 30px; }
.brand b { font-weight: 500; font-size: 20px; color: #a5b4fc; margin-left: 8px; }
.url { position: absolute; left: 80px; bottom: 56px; font-weight: 500; font-size: 24px; color: #93a4c0; }
.eyebrow { font-weight: 500; font-size: 24px; letter-spacing: .14em; text-transform: uppercase; color: #c4b5fd; margin-bottom: 18px; }
h1 { font-weight: 700; letter-spacing: -.035em; line-height: 1; }
.tag { font-weight: 500; font-size: 32px; color: #cbd5e1; margin-top: 18px; line-height: 1.25; }
.chips { display: flex; gap: 12px; margin-top: 30px; }
.chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 99px; font-size: 22px; font-weight: 700; background: rgba(255,255,255,.08); color: #e2e8f0; }
.chip i { width: 12px; height: 12px; border-radius: 50%; background: var(--c); }
.chip--weak i { background: transparent; box-shadow: inset 0 0 0 3px var(--c); }
</style></head><body><span class="glow" style="left:20px;top:65px;width:500px;height:500px;background:${ca};opacity:.13"></span><span class="glow" style="right:-160px;top:-200px;width:520px;height:520px;background:${cb};opacity:.09"></span>${body}</body></html>`;
}

function heroOg(h, lang) {
  const x = h[lang];
  const L = LANDING[lang];
  const pn = (k) => PILLARS[k][lang].name;
  const chips = h.strong
    ? `<span class="chip" style="--c:${PILLAR_HEX[h.strong]}"><i></i>${esc(L.chip_strong)}: ${esc(pn(h.strong))}</span><span class="chip chip--weak" style="--c:${PILLAR_HEX[h.weak]}"><i></i>${esc(L.chip_weak)}: ${esc(pn(h.weak))}</span>`
    : `<span class="chip" style="--c:#a78bfa"><i></i>${esc(h.level ? L.chip_flat.replace('{n}', h.level) : L.chip_flat_low)}</span>`;
  const size = x.name.length > 16 ? 76 : 92;
  return ogHtml(`<div class="brand">ShenTechin<b>MED</b></div>
<div style="position:absolute;left:70px;top:135px">${medal(h, { size: 360 })}</div>
<div style="position:absolute;left:500px;right:70px;top:170px">
<div class="eyebrow">${esc(t(lang, 'hp_kicker'))}</div>
<h1 style="font-size:${size}px">${esc(x.name)}</h1>
<p class="tag">${esc(x.tagline)}</p>
<div class="chips">${chips}</div>
</div>
<div class="url">shentechin.com · ShenCode</div>`, heroColours(h));
}

function landingOg(lang) {
  const L = LANDING[lang];
  const pick = ['storm-runner', 'full-battery', 'garden-sage', 'library-monk', 'bonfire'].map((id) => HEROES.find((h) => h.id === id));
  const medals = pick.map((h, i) => `<div style="position:absolute;left:${640 + (i % 3) * 170 - (i > 2 ? -85 : 0)}px;top:${i > 2 ? 330 : 150}px">${medal(h, { size: 150 })}</div>`).join('');
  return ogHtml(`<div class="brand">ShenTechin<b>MED</b></div>
<div style="position:absolute;left:80px;top:180px;width:560px">
<div class="eyebrow">${esc(L.kicker)}</div>
<h1 style="font-size:112px">ShenCode</h1>
<p class="tag" style="font-size:26px">${esc(PILLAR_KEYS.map((k) => PILLARS[k][lang].name).join(' · '))}</p>
<p class="tag" style="font-size:26px;color:#94a3b8">${esc(L.meta_core)} · ${esc(L.heroes_title)}</p>
</div>${medals}
<div class="url">shentechin.com</div>`, ['#6d28d9', '#db2777']);
}

function shoot(html, out) {
  const dir = fs.mkdtempSync(path.join(tmp, 'c-'));
  const file = path.join(dir, 'p.html');
  const raw = path.join(dir, 'raw.png');
  fs.writeFileSync(file, html);
  return new Promise((resolve, reject) => {
    const child = spawn(CHROME, ['--headless=old', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--force-device-scale-factor=1', '--force-color-profile=srgb', '--allow-file-access-from-files',
      `--user-data-dir=${path.join(dir, 'prof')}`, `--screenshot=${raw}`, '--window-size=1200,630',
      '--virtual-time-budget=3000', `file://${file}`], { stdio: 'ignore' });
    let last = -1, stable = 0;
    const finish = (err) => {
      clearInterval(poll); clearTimeout(cap);
      try { child.kill('SIGKILL'); } catch { /* bitti */ }
      if (err) return reject(err);
      execFileSync('magick', [raw, '-strip', '+dither', '-colors', '160', '-define', 'png:compression-level=9', `PNG8:${out}`]);
      resolve(out);
    };
    const poll = setInterval(() => {
      const size = fs.existsSync(raw) ? fs.statSync(raw).size : 0;
      if (size > 0 && size === last) { if (++stable >= 3) finish(); } else stable = 0;
      last = size;
    }, 250);
    const cap = setTimeout(() => finish(new Error('Chrome zaman aşımı')), 30000);
  });
}

let codeCount = 0;
if (!CHROME) {
  console.error('Chrome bulunamadı — ShenCode OG görselleri atlandı.');
} else {
  const codeJobs = [];
  for (const lang of LANGS) {
    codeJobs.push([landingOg(lang), path.join(OUT, `shencode-${lang}.png`)]);
    for (const h of HEROES) codeJobs.push([heroOg(h, lang), path.join(OUT, `hero-${h.id}-${lang}.png`)]);
  }
  const queue = codeJobs.slice();
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const [html, out] = queue.shift();
      await shoot(html, out);
      total += fs.statSync(out).size;
      codeCount++;
    }
  }));
}

/* Varsayılan görseli de küçült (166 KB → ~30 KB) */
const def = path.join(ROOT, 'assets/img/og-default.png');
if (fs.existsSync(def)) {
  const before = fs.statSync(def).size;
  execFileSync('magick', [def, '-strip', '-resize', '1200x630!', '-colors', '160',
    '-define', 'png:compression-level=9', `PNG8:${def}`]);
  console.log(`og-default.png: ${(before / 1024).toFixed(0)} KB → ${(fs.statSync(def).size / 1024).toFixed(0)} KB`);
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${jobs.length + codeCount} OG görseli üretildi, ortalama ${(total / (jobs.length + codeCount) / 1024).toFixed(0)} KB.`);
console.log('Şimdi `node tools/build.mjs` çalıştırın: sayfalar bu görselleri kullanmaya başlar.');
