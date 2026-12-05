/* The app icons for the site's installable parts (assets/app/): the notes badge on forest
   green, square, so iPhones, Android and computers can each round or crop it their own way.
     node tools/make_app_icons.mjs   (Playwright and Chromium, as the tests use) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const logo = fs.readFileSync(path.join(ROOT, 'assets/logo/option-f-notes-badge-icon.svg'), 'utf8');
const OUT = path.join(ROOT, 'assets/app');

// The badge is 64% of the logo's box; fill this much of the icon with it.
const SIZES = [['icon-512.png', 512, 0.9], ['icon-192.png', 192, 0.9], ['icon-maskable-512.png', 512, 0.72], ['apple-touch-icon.png', 180, 0.9]];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, fill] of SIZES) {
  const box = (size * fill) / 0.64;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px;background:#2F4A3A;position:relative;overflow:hidden">
    <div style="position:absolute;left:${(size - box) / 2}px;top:${(size - box) / 2}px;width:${box}px;height:${box}px;line-height:0">${logo.replace('<svg ', `<svg width="${box}" height="${box}" `)}</div></body>`);
  await page.screenshot({ path: path.join(OUT, name), omitBackground: false });
  console.log('wrote', name);
}
await browser.close();
