// Render a frame range of a prepared build to PNGs (v10.2, motion review):  node frames.js <out dir> <f0> <f1> [step]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [out, a, b, st] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  let errs = 0; page.on('pageerror', e => { console.log('[err]', e.message); errs++; });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka', '900 40px Montserrat', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  let n = 0;
  for (let f = +a; f <= +b; f += +(st || 1)) {
    const d = await page.evaluate(f => { renderFrame(f); return document.querySelector('canvas').toDataURL('image/png'); }, f);
    fs.writeFileSync(path.join(out, 'f' + String(f).padStart(5, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64')); n++;
  }
  console.log(n, 'frames ->', out, 'errors', errs);
  await browser.close(); process.exit(errs ? 1 : 0);
})();
