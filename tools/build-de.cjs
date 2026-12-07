// Builds the German pages from their English sources:
//   de/index.html          from index.html          (German text in its DE dictionary)
//   de/teaching-guide.html from teaching-guide.html (German text in the hidden data-lang="de" spans)
// Run after every change to either page:  node tools/build-de.cjs
const { chromium } = require('playwright');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

(async () => {
const root = join(__dirname, '..');
const source = readFileSync(join(root, 'index.html'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
const { html, missing } = await page.evaluate((src) => {
  const BASE = 'https://www.heliximpulse.com/';
  const doc = new DOMParser().parseFromString(src, 'text/html');

  // German dictionary from the inline script
  const code = [...doc.scripts].map(s => s.textContent).find(c => c.includes('const DE = {'));
  const start = code.indexOf('const DE = {');
  const end = code.indexOf('\n    };', start) + '\n    };'.length;
  const DE = new Function(code.slice(start, end) + '\nreturn DE;')();

  // Texts
  const missing = [];
  doc.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (k in DE) el.innerHTML = DE[k]; else missing.push(k);
  });
  const ARIA = { 'Language': 'Sprache', 'Main': 'Hauptmenü', 'Menu': 'Menü', 'Play video': 'Video abspielen' };
  doc.querySelectorAll('[aria-label]').forEach(el => {
    const v = el.getAttribute('aria-label');
    el.setAttribute('aria-label', ARIA[v] || v.replace(/ on (LinkedIn|Instagram)$/, ' auf $1'));
  });

  // Head
  doc.documentElement.lang = 'de';
  doc.title = DE['meta.title'];
  const meta = (sel, val) => doc.querySelector(sel).setAttribute('content', val);
  meta('meta[name="description"]', DE['meta.desc']);
  meta('meta[property="og:title"]', DE['meta.title']);
  meta('meta[property="og:description"]', DE['meta.desc']);
  meta('meta[property="og:url"]', BASE + 'de');
  doc.querySelector('link[rel="canonical"]').href = BASE + 'de';
  doc.querySelector('script[data-lang-redirect]').remove();

  // Paths: root-absolute, so the page works at /de and /de/ alike (Vercel serves /de)
  const fix = (v) => /^(https?:|mailto:|#|\/|data:)/.test(v) ? v : (/^teaching-guide\.html/.test(v) ? '/de/' : '/') + v;
  doc.querySelectorAll('[src], [href], [poster]').forEach(el => {
    for (const a of ['src', 'href', 'poster']) if (el.hasAttribute(a)) el.setAttribute(a, fix(el.getAttribute(a)));
  });
  doc.querySelectorAll('style').forEach(st => { st.textContent = st.textContent.replace(/url\("assets\//g, 'url("/assets/'); });

  // Language switch shows German as active
  doc.querySelectorAll('.locale button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === 'de')));

  // Structured data in German
  const ld = doc.querySelector('script[type="application/ld+json"]');
  const data = JSON.parse(ld.textContent);
  const metaByName = {};
  doc.querySelectorAll('.person').forEach(p => {
    metaByName[p.querySelector('.person-name').textContent.replace(/^Dr\. /, '')] = p.querySelector('.person-meta').textContent.trim();
  });
  const text = (h) => { const d = doc.createElement('div'); d.innerHTML = h; return d.textContent.trim(); };
  for (const g of data['@graph']) {
    if (g['@type'] === 'Organization') g.founder.forEach(f => { if (metaByName[f.name]) f.description = metaByName[f.name]; });
    if (g['@type'] === 'Service') { g.description = text(DE['ab.p1']) + ' ' + text(DE['ab.p2']); g.serviceType = 'Marketing-Unternehmenssimulation'; }
    if (g['@type'] === 'FAQPage') {
      g.inLanguage = 'de';
      g.mainEntity.forEach((q, i) => { q.name = text(DE['faq.q' + (i + 1)]); q.acceptedAnswer.text = text(DE['faq.a' + (i + 1)]); });
    }
  }
  ld.textContent = '\n' + JSON.stringify(data, null, 1).replace(/<\//g, '<\\/') + '\n  ';

  return { html: '<!doctype html>\n' + doc.documentElement.outerHTML + '\n', missing };
}, source);

// German teaching guide
const guideSrc = readFileSync(join(root, 'teaching-guide.html'), 'utf8');
const guide = await page.evaluate((src) => {
  const BASE = 'https://www.heliximpulse.com/';
  const URL = BASE + 'de/teaching-guide.html';
  const TITLE = 'Lehrhandbuch – Helix Impulse';
  const DESC = 'So setzen Sie ein Planspiel (Unternehmenssimulation) in der Lehre ein: erfahrungsbasiertes Lernen, Kursformate vom 90-Minuten-Seminar bis zur Intensivwoche, Teamgrößen und Raumaufbau.';
  const doc = new DOMParser().parseFromString(src, 'text/html');
  doc.querySelectorAll('[data-lang="en"]').forEach(el => el.remove());
  doc.querySelectorAll('[data-lang="de"]').forEach(el => el.replaceWith(...el.childNodes));
  const ARIA = { 'Language': 'Sprache', 'Main': 'Hauptmenü', 'Menu': 'Menü', 'Play video': 'Video abspielen' };
  doc.querySelectorAll('[aria-label]').forEach(el => {
    const v = el.getAttribute('aria-label');
    el.setAttribute('aria-label', ARIA[v] || v.replace(/ on (LinkedIn|Instagram)$/, ' auf $1'));
  });
  doc.documentElement.lang = 'de';
  doc.title = TITLE;
  const meta = (sel, val) => doc.querySelector(sel).setAttribute('content', val);
  meta('meta[name="description"]', DESC);
  meta('meta[property="og:title"]', TITLE);
  meta('meta[property="og:description"]', DESC);
  meta('meta[property="og:url"]', URL);
  meta('meta[property="og:image"]', BASE + 'assets/og-teaching-guide-de.png');
  doc.querySelector('link[rel="canonical"]').href = URL;
  doc.querySelector('script[data-lang-redirect]').remove();
  // Root-absolute paths; ./ (home) and teaching-guide.html (this page) point to the German versions
  const fix = (v) => /^(https?:|mailto:|#|\/|data:)/.test(v) ? v : /^\.\//.test(v) ? '/de' + v.slice(1).replace(/^\/(?=#|$)/, '') : (/^teaching-guide\.html/.test(v) ? '/de/' : '/') + v;
  doc.querySelectorAll('[src], [href], [poster]').forEach(el => {
    for (const a of ['src', 'href', 'poster']) if (el.hasAttribute(a)) el.setAttribute(a, fix(el.getAttribute(a)));
  });
  const ld = doc.querySelector('script[type="application/ld+json"]');
  const data = JSON.parse(ld.textContent);
  Object.assign(data, { headline: 'Lehren mit einem Planspiel – ein Handbuch für Lehrende', description: DESC, url: URL, inLanguage: 'de',
    about: ['Planspiel', 'Unternehmenssimulation', 'Erfahrungsbasiertes Lernen', 'Marketing-Lehre'] });
  ld.textContent = '\n' + JSON.stringify(data, null, 1).replace(/<\//g, '<\\/') + '\n  ';
  const left = [...doc.body.querySelectorAll('*')].filter(e => !['SCRIPT', 'STYLE'].includes(e.tagName) && /Teaching guide|Read more|Show less/.test(e.childNodes.length === 1 ? e.textContent : '')).length;
  return { html: '<!doctype html>\n' + doc.documentElement.outerHTML + '\n', left };
}, guideSrc);
await browser.close();

mkdirSync(join(root, 'de'), { recursive: true });
writeFileSync(join(root, 'de', 'index.html'), html);
console.log('de/index.html written' + (missing.length ? ' – no German text for: ' + missing.join(', ') : ''));
writeFileSync(join(root, 'de', 'teaching-guide.html'), guide.html);
console.log('de/teaching-guide.html written' + (guide.left ? ' – English text left in ' + guide.left + ' elements' : ''));
})();
