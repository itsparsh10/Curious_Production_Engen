// Curious Patch Sheet & Solo Renderer (v4)
// Usage:
//   node render.js                      -> renders all public sheets + out/solo/*.png
//   node render.js 01_family_lineup     -> renders specific sheet(s) only
//   node render.js --solo               -> renders out/solo/*.png only
//   node render.js 06_face_closeup_qa   -> renders the new giant face/beard QA sheet
// (Set NODE_PATH to your kit/node_modules if playwright lives there)

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const args = process.argv.slice(2);
  const soloOnly = args.includes('--solo');
  const requestedSheets = args.filter(a => !a.startsWith('--'));

  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });

  let hasError = false;
  page.on('pageerror', err => { console.error('[pageerror]', err.message); hasError = true; });
  page.on('console', msg => {
    if (msg.type() === 'error') { console.error('[console.error]', msg.text()); hasError = true; }
    else console.log('[page]', msg.text());
  });

  const htmlPath = path.join(__dirname, 'sheet.html');
  if (!fs.existsSync(htmlPath)) {
    console.error('Missing sheet.html next to render.js. Place sheet.html in the same folder.');
    await browser.close();
    process.exit(1);
  }

  await page.goto('file://' + htmlPath, { waitUntil: 'networkidle' });

  // Wait cleanly for Google Fonts (graceful if offline)
  await page.evaluate(async () => {
    const fonts = [
      '900 40px Montserrat',
      '400 40px "Lilita One"',
      '600 40px Fredoka',
      '700 40px Fredoka',
      '400 40px "Luckiest Guy"',
    ];
    await Promise.allSettled(fonts.map(f => document.fonts.load(f)));
    await document.fonts.ready;
  });

  const outDir = path.join(__dirname, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  if (!soloOnly) {
    const allPublic = await page.evaluate(() => Object.keys(SHEETS).filter(n => !n.startsWith('_')));
    const names = requestedSheets.length ? requestedSheets : allPublic;

    for (const name of names) {
      const exists = await page.evaluate(n => typeof SHEETS[n] === 'function', name);
      if (!exists) {
        console.warn(`[skip] unknown sheet: ${name}`);
        continue;
      }
      const dataUrl = await page.evaluate(n => {
        const cv = document.getElementById('c');
        SHEETS[n](cv);
        return cv.toDataURL('image/png');
      }, name);
      const outPath = path.join(outDir, name + '.png');
      fs.writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
      console.log('wrote', path.relative(__dirname, outPath));
    }
  }

  // Export transparent single-character PNGs (when running full render or --solo)
  if (soloOnly || requestedSheets.length === 0) {
    const soloDir = path.join(outDir, 'solo');
    fs.mkdirSync(soloDir, { recursive: true });
    const ids = await page.evaluate(() => ORDER);
    for (const id of ids) {
      const dataUrl = await page.evaluate(charId => {
        const cv = document.getElementById('c');
        soloDraw(cv, charId);
        return cv.toDataURL('image/png');
      }, id);
      fs.writeFileSync(path.join(soloDir, id + '.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
    }
    console.log('wrote out/solo/*.png (' + ids.length + ' characters)');
  }

  await browser.close();
  if (hasError) process.exit(1);
})();
