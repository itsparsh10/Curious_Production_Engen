// Capability test sheets for the engine modules (Playwright, run with NODE_PATH=kit/node_modules).
//   node engine2/tools/test.js <filter> [--format short|long] [--t 0,0.5,1]
//     <filter>  substring of test names, e.g. "sets." or "fx.fire" or "all"
//     --mods a,b   extra modules to load (default: core, cast, motion, cam + the module named by the
//                  filter prefix, e.g. 'fx.fire' loads fx.js and test_fx.js). 'all' loads everything.
// Every module registers its own tests in engine2/test/test_<module>.js:
//   TEST('sets.livingRoom', (ctx, t) => { ...draw one full frame... }, { times: [0, 1.2], format: 'both' })
// Writes engine2/test/out/<name>@<t>_<format>.jpg and one labelled contact sheet per filter:
//   engine2/test/out/_sheet_<filter>_<format>.jpg
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ORDER = ['core.js', 'CAST', 'palette.js', 'motion.js', 'physics.js', 'acting.js', 'cam.js', 'light.js', 'sets_base.js', 'sets_home.js', 'sets_world.js', 'fx.js', 'props.js', 'creatures.js', 'ui.js', 'comp.js'];
const ALWAYS = ['core', 'CAST', 'palette', 'motion', 'physics', 'acting', 'cam'];
const GROUP = { sets: ['sets_base', 'sets_home', 'sets_world'], sets_home: ['sets_base', 'sets_home'], sets_world: ['sets_base', 'sets_world'] };
(async () => {
  const args = process.argv.slice(2);
  const filter = args.find(a => !a.startsWith('--')) || 'all';
  const fi = args.indexOf('--format'), format = fi >= 0 ? args[fi + 1] : 'short';
  const ti = args.indexOf('--t'), tOverride = ti >= 0 ? args[ti + 1].split(',').map(Number) : null;
  const mi = args.indexOf('--mods'), extra = mi >= 0 ? args[mi + 1].split(',') : [];
  const prefix = filter.split('.')[0];
  const want = new Set(filter === 'all' ? ORDER.map(f => f.replace('.js', '')) : [...ALWAYS, prefix, ...(GROUP[prefix] || []), ...extra.flatMap(m => [m, ...(GROUP[m] || [])])]);
  const web = path.join(ROOT, 'web'), test = path.join(ROOT, 'test');
  fs.mkdirSync(path.join(test, 'out'), { recursive: true });
  const scripts = [];
  for (const f of ORDER) {
    if (f === 'CAST') { scripts.push('../../cast/cast.js'); continue; }
    if (want.has(f.replace('.js', '')) && fs.existsSync(path.join(web, f))) scripts.push('../web/' + f);
    if (f === 'sets_world.js') for (const x of fs.readdirSync(web).filter(x => /^sets_.*\.js$/.test(x) && !ORDER.includes(x)).sort())
      if (filter === 'all' || want.has(x.replace('.js', ''))) { if (!scripts.includes('../web/sets_base.js')) scripts.push('../web/sets_base.js'); scripts.push('../web/' + x); }
  }
  for (const f of fs.readdirSync(test).filter(f => /^test_.*\.js$/.test(f)).sort()) if (filter === 'all' || want.has(f.slice(5, -3))) scripts.push(f);
  const fonts = '../../assets/fonts';
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Montserrat;font-weight:100 900;src:url(${fonts}/Montserrat.ttf)}
@font-face{font-family:"Lilita One";font-weight:400;src:url(${fonts}/LilitaOne.ttf)}
@font-face{font-family:Fredoka;font-weight:300 700;src:url(${fonts}/Fredoka.ttf)}
@font-face{font-family:"Luckiest Guy";font-weight:400;src:url(${fonts}/LuckiestGuy.ttf)}
body{margin:0;background:#000}</style></head><body><canvas id="c"></canvas>
<script>const EPISODE={format:${JSON.stringify(format)}};const WORDS=[];const AMP=[];
const TESTS=[];function TEST(name,fn,o={}){TESTS.push({name,fn,times:o.times||[0],format:o.format||'both'});}</script>
${scripts.map(s => `<script src="${s}"></script>`).join('\n')}
<script>
window.listTests=()=>TESTS.filter(t=>t.format==='both'||t.format===FORMAT).map(t=>({name:t.name,times:t.times}));
const cv=document.getElementById('c');cv.width=W;cv.height=H;const cx=cv.getContext('2d');
window.renderTest=(name,t)=>{const T=TESTS.find(x=>x.name===name);cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=1;cx.filter='none';
cx.globalCompositeOperation='source-over';cx.fillStyle='#fff';cx.fillRect(0,0,W,H);cx.save();T.fn(cx,t);cx.restore();return cv.toDataURL('image/jpeg',.9);};
</script></body></html>`;
  const page_ = path.join(test, `_run_${process.pid}.html`);
  fs.writeFileSync(page_, html);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  let errors = 0;
  page.on('pageerror', e => { console.log('[pageerror]', e.message); errors++; });
  page.on('console', m => { if (m.type() === 'error') { console.log('[console.error]', m.text()); errors++; } else console.log('[page]', m.text()); });
  await page.goto('file://' + page_);
  await page.evaluate(async () => { for (const f of ['900 40px Montserrat', '800 40px Montserrat', '400 40px "Lilita One"', '600 40px Fredoka', '700 40px Fredoka', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  const list = (await page.evaluate(() => listTests())).filter(t => filter === 'all' || t.name.includes(filter));
  const made = [];
  for (const T of list) {
    for (const t of tOverride || T.times) {
      let d;
      try { d = await page.evaluate(([n, tt]) => renderTest(n, tt), [T.name, t]); }
      catch (e) { console.log('[fail]', T.name, t, e.message.split('\n')[0]); errors++; continue; }
      const f = path.join(test, 'out', `${T.name}@${t}_${format}.jpg`);
      fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
      made.push({ f, label: `${T.name} @${t}s` });
    }
  }
  // contact sheet
  if (made.length) {
    const sheet = await page.evaluate(async items => {
      const port = H > W, tw = port ? 270 : 480, th = port ? 480 : 270, cols = port ? 6 : 4, lab = 34;
      const rows = Math.ceil(items.length / cols);
      const c = document.createElement('canvas'); c.width = cols * tw; c.height = rows * (th + lab);
      const x = c.getContext('2d'); x.fillStyle = '#1b1b22'; x.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < items.length; i++) {
        const img = new Image(); img.src = 'file://' + items[i].f; await img.decode();
        const cx0 = (i % cols) * tw, cy0 = Math.floor(i / cols) * (th + lab);
        x.drawImage(img, cx0, cy0 + lab, tw, th);
        x.fillStyle = '#ffd34d'; x.font = '700 17px Fredoka'; x.textBaseline = 'middle'; x.fillText(items[i].label, cx0 + 6, cy0 + lab / 2);
      }
      return c.toDataURL('image/jpeg', .88);
    }, made);
    const sf = path.join(test, 'out', `_sheet_${filter.replace(/[^a-z0-9]+/gi, '_')}_${format}.jpg`);
    fs.writeFileSync(sf, Buffer.from(sheet.split(',')[1], 'base64'));
    console.log('sheet:', sf);
  }
  console.log(`${made.length} frames, ${errors} errors`);
  await browser.close();
  try { fs.unlinkSync(page_); } catch (e) { }
  process.exit(errors ? 1 : 0);
})();
