// Renders social preview images (1200x630) from tools/og.html.
// Needs a local server in the repo root:  python3 -m http.server 8769   then:  node tools/build-og.cjs
const { chromium } = require('playwright');
const { join } = require('node:path');

const IMAGES = [
  ['og-teaching-guide.png', 'For educators', 'Teaching guide', 'Teaching with a business simulation – formats, team sizes, classroom setup'],
  ['og-teaching-guide-de.png', 'Für Lehrende', 'Lehrhandbuch', 'Lehren mit einer Unternehmenssimulation – Formate, Teamgrößen, Raumaufbau'],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [file, tag, t, s] of IMAGES) {
    await page.goto('http://localhost:8769/tools/og.html?' + new URLSearchParams({ tag, t, s }), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const out = join(__dirname, '..', 'assets', file);
    await page.screenshot({ path: out });
    console.log('written', out);
  }
  await browser.close();
})();
