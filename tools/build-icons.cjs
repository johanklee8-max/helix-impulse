// Renders favicon, Apple touch icon and the home page preview image from the SVG logo files.
// Needs a local server in the repo root:  python3 -m http.server 8769   then:  node tools/build-icons.cjs
const { chromium } = require('playwright');
const { join } = require('node:path');

const BG = '#071018';
const page = (w, h, body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
  ${extra}</style></head><body>${body}</body></html>`;

const JOBS = [
  // Rounded dark tile with the mark (works on light and dark browser tabs)
  ['favicon.png', 192, 192, page(192, 192,
    '<div class="t"><img src="http://localhost:8769/assets/logo-mark.svg"></div>',
    `.t{width:192px;height:192px;border-radius:42px;background:${BG};display:grid;place-items:center}.t img{height:160px}`)],
  ['apple-touch-icon.png', 180, 180, page(180, 180,
    '<div class="t"><img src="http://localhost:8769/assets/logo-mark.svg"></div>',
    `.t{width:180px;height:180px;background:${BG};display:grid;place-items:center}.t img{height:146px}`)],
  // Social preview for the home page: full stacked logo, centred
  ['og-image.png', 1200, 630, page(1200, 630,
    '<div class="t"><img src="http://localhost:8769/assets/logo-dark.svg"></div>',
    `.t{width:1200px;height:630px;background:radial-gradient(700px 420px at 50% 40%, rgba(85,201,249,.10), transparent 70%), ${BG};display:grid;place-items:center}.t img{height:430px}`)],
];

(async () => {
  const browser = await chromium.launch();
  for (const [file, w, h, html] of JOBS) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(__dirname, '..', 'assets', file), omitBackground: true });
    console.log('written', file);
    await p.close();
  }
  await browser.close();
})();
