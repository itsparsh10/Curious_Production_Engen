// Still renderer (v10.2). Run from a prepared build whose shots.js defines window.CASES = [{ id, label, group, t }]:
//   node stills.js <out dir> [--only <group>]
// Writes <id>.png (full frame, the engine's own pixels) per case and cases.json. Used for the environment gallery,
// the bedroom states, the camera views and the character acting sheets (test/env_gallery).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const oi = process.argv.indexOf('--only'), only = oi > 0 ? process.argv[oi + 1] : null;
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  let errs = 0; page.on('pageerror', e => { console.log('[err]', e.message); errs++; });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka', '900 40px Montserrat', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  const cases = (await page.evaluate(() => window.CASES || [])).filter(c => !only || c.group === only);
  for (const c of cases) {
    const d = await page.evaluate(t => { renderFrame(Math.round(t * FPS)); return document.querySelector('canvas').toDataURL('image/png'); }, c.t);
    fs.writeFileSync(path.join(out, c.id + '.png'), Buffer.from(d.split(',')[1], 'base64'));
  }
  fs.writeFileSync(path.join(out, 'cases.json'), JSON.stringify(cases, null, 1));
  console.log(cases.length, 'stills ->', out, 'errors', errs);
  await browser.close(); process.exit(errs ? 1 : 0);
})();
