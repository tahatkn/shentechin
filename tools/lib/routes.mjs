/* Site haritası: her sayfanın iki dildeki kalıcı adresi tek yerde durur.
   Bağlantılar kök-mutlak (/about/) üretilir; böylece sayfa hangi klasörde
   olursa olsun "../../" hesabı yapmak gerekmez ve dil değiştirici doğrudan
   karşılık gelen adrese bağlanabilir.

   İngilizce adresler ESKİ HÂLİYLE KALIR (zaten dizinlenmiş durumdalar).
   Türkçe taraf /tr/ altında ve Türkçe slug'larla yayınlanır. */

import { HEROES } from '../content-shencode.mjs';

export const SITE = 'https://shentechin.com';
export const LANGS = ['en', 'tr'];

/* Test kimliği → Türkçe slug */
export const TEST_TR_SLUG = {
  sleep: 'uyku',
  skin: 'cilt',
  diet: 'beslenme',
  stress: 'stres',
  heart: 'kalp',
  focus: 'odaklanma',
  fitness: 'kondisyon',
  immunity: 'bagisiklik',
  tech: 'dijital-denge'
};

/* Makale slug'ı → Türkçe slug */
export const ARTICLE_TR_SLUG = {
  'chronic-stress-and-the-body': 'kronik-stres-ve-beden',
  'why-calorie-counting-fails': 'kalori-saymak-neden-yetmez',
  'sleep-cycles-explained': 'uyku-evreleri',
  'heart-rate-variability': 'kalp-hizi-degiskenligi'
};

/* ShenCode kahramanı → Türkçe slug (adından: "Herkesin Limanı" →
   herkesin-limani). İngilizce slug kahramanın kimliği. */
const TR_FOLD = { ı: 'i', İ: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };
export const HERO_TR_SLUG = Object.fromEntries(HEROES.map((h) => [h.id,
  h.tr.name.replace(/İ/g, 'i').toLowerCase().replace(/[ıİşğüöçâîû]/g, (c) => TR_FOLD[c])
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')]));

/* Sabit sayfalar — 2026-11-26'dan beri hepsi dizin adresi (/about/).
   ".html" uzantısı çalışıyordu ama arama sonuçlarında ve paylaşılan
   bağlantılarda özensiz duruyordu. Eski adresler LEGACY'de: o dosyalar
   yerinde kalır ve yeni adrese yönlendirir (sorgu ve # korunur, çünkü
   paylaşılmış sonuç bağlantıları cevapları # içinde taşıyor). */
const STATIC = {
  home: { en: '', tr: 'tr/' },
  shencode: { en: 'shencode/', tr: 'tr/shencode/' },
  codeResult: { en: 'shencode/result/', tr: 'tr/shencode/sonuc/' },
  about: { en: 'about/', tr: 'tr/hakkinda/' },
  insights: { en: 'insights/', tr: 'tr/yazilar/' },
  quiz: { en: 'quiz/', tr: 'tr/test/' },
  result: { en: 'result/', tr: 'tr/sonuc/' },
  privacy: { en: 'privacy/', tr: 'tr/gizlilik/' },
  terms: { en: 'terms/', tr: 'tr/kullanim-kosullari/' },
  disclaimer: { en: 'disclaimer/', tr: 'tr/tibbi-uyari/' },
  notfound: { en: '404.html', tr: 'tr/404.html' }
};

/* Eski adres → [rota, dil]. build.mjs bunlara yönlendirme sayfası yazar. */
export const LEGACY = {
  'about.html': ['about', 'en'], 'tr/hakkinda.html': ['about', 'tr'],
  'insights.html': ['insights', 'en'], 'tr/yazilar.html': ['insights', 'tr'],
  'quiz.html': ['quiz', 'en'], 'tr/test.html': ['quiz', 'tr'],
  'result.html': ['result', 'en'], 'tr/sonuc.html': ['result', 'tr'],
  'privacy.html': ['privacy', 'en'], 'tr/gizlilik.html': ['privacy', 'tr'],
  'terms.html': ['terms', 'en'], 'tr/kullanim-kosullari.html': ['terms', 'tr'],
  'disclaimer.html': ['disclaimer', 'en'], 'tr/tibbi-uyari.html': ['disclaimer', 'tr']
};

/* Arama motorundan gizlenen (noindex + robots) sayfalar. */
export const HIDDEN_KINDS = ['quiz', 'result', 'codeResult', 'notfound'];

/* Bir rotanın verilen dildeki yolu (site kökünden, baştaki / olmadan). */
export function routePath(kind, lang, slug) {
  if (kind === 'test') {
    return lang === 'tr' ? `tr/testler/${TEST_TR_SLUG[slug]}/` : `tests/${slug}/`;
  }
  if (kind === 'article') {
    return lang === 'tr' ? `tr/yazilar/${ARTICLE_TR_SLUG[slug]}/` : `insights/${slug}/`;
  }
  if (kind === 'hero') {
    if (!HERO_TR_SLUG[slug]) throw new Error(`Bilinmeyen kahraman: ${slug}`);
    return lang === 'tr' ? `tr/shencode/${HERO_TR_SLUG[slug]}/` : `shencode/${slug}/`;
  }
  const r = STATIC[kind];
  if (!r) throw new Error(`Bilinmeyen rota: ${kind}`);
  return r[lang];
}

/* Sayfa içinde kullanılacak kök-mutlak bağlantı. */
export function url(kind, lang, slug) {
  return '/' + routePath(kind, lang, slug);
}

/* Diske yazılacak dosya yolu (dizin adresleri index.html alır). */
export function filePath(kind, lang, slug) {
  const p = routePath(kind, lang, slug);
  return p === '' || p.endsWith('/') ? `${p}index.html` : p;
}

/* Mutlak (canonical) adres. */
export function absUrl(kind, lang, slug) {
  return SITE + url(kind, lang, slug);
}

export const STATIC_KINDS = Object.keys(STATIC);
