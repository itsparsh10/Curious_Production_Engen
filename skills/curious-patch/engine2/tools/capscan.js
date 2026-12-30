// V11 capability scan: loads every Engine 2 module in index.html order (no episode, no shots) and lists what each
// namespace really exports at runtime. Reads nothing from an episode and changes no engine file.
//   NODE_PATH=../../../kit/node_modules node tools/capscan.js [out.json]      (run from engine2/)
// Writes capabilities/api_index.json by default: { namespace: { key: { type, arity, head } } }.
// tools/capabilities.py joins this with the curated registry, test coverage and episode usage.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const E2 = path.resolve(__dirname, '..');
const CP = path.resolve(E2, '..');
const out = process.argv[2] || path.join(CP, 'capabilities', 'api_index.json');
const NS = ['CP', 'ACT', 'ACT.CLIPS', 'PHYS', 'CAM', 'CAMDIR', 'LIGHT', 'SETS', 'SETKIT', 'WORLDKIT', 'CROWD', 'FX', 'TRANS',
  'PROPS', 'PROP', 'CREATURE', 'CREATURE.TYPES', 'UI', 'RECIPES', 'LOOK', 'CP.POSES', 'CP.FACES', 'CP.CAST', 'FRAMING', 'EASE'];
const GLOBALS = ['BLOCK', 'SCENE', 'OPENING', 'DIRECT', 'beatShot', 'scene', 'shot', 'WORD_IN', 'FIT', 'LINE', 'at', 'applyCam', 'toScreen', 'toView',
  'layer', 'panel', 'text', 'kf', 'spring', 'jiggle', 'rng', 'noise1', 'fbm1', 'SPOTS'];
(async () => {
  const html = fs.readFileSync(path.join(E2, 'web', 'index.html'), 'utf8');
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1])
    .filter(s => !['episode.js', 'words.js', 'amp.js', 'lines.js', 'shots.js', 'comp.js'].includes(s));
  const extra = fs.readdirSync(path.join(E2, 'web')).filter(f => /^sets_.*\.js$/.test(f) && !order.includes(f)).sort();
  const at = order.indexOf('sets_world.js'); order.splice(at + 1, 0, ...extra);
  const src = s => s === 'cast.js' ? path.join(CP, 'cast', 'cast.js') : path.join(E2, 'web', s);
  const page_ = path.join(E2, 'test', `_capscan_${process.pid}.html`);
  fs.writeFileSync(page_, `<!doctype html><html><head><meta charset="utf-8"></head><body><canvas id="c"></canvas>
<script>const EPISODE={format:'short'};const WORDS=[];const VO_DUR=0;const SPEAKERS={};const AMP=[];const LINES=[];</script>
${order.map(s => `<script src="file://${src(s)}"></script>`).join('\n')}
</body></html>`);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + page_);
  const res = await page.evaluate(([NS, GLOBALS]) => {
    // top-level const/let (CAM, PHYS, PROPS, FRAMING ...) are not on window: resolve the root with eval
    const get = p => { const [r, ...rest] = p.split('.'); let o; try { o = eval(r); } catch (e) { o = undefined; }
      return rest.reduce((a, k) => (a == null ? undefined : a[k]), o); };
    const desc = v => {
      const type = Array.isArray(v) ? 'array' : typeof v;
      const d = { type };
      if (type === 'function') { d.arity = v.length; d.head = String(v).split('\n')[0].slice(0, 160); }
      else if (type === 'object' && v) d.keys = Object.keys(v).slice(0, 40);
      else if (type !== 'undefined') d.value = JSON.stringify(v).slice(0, 80);
      return d;
    };
    const ns = {};
    for (const n of NS) {
      const o = get(n);
      if (o == null) { ns[n] = null; continue; }
      ns[n] = {};
      for (const k of Object.keys(o).sort()) ns[n][k] = desc(o[k]);
    }
    const g = {};
    for (const k of GLOBALS) { let v; try { v = eval(k); } catch (e) { v = undefined; } g[k] = desc(v); }
    return { ns, globals: g };
  }, [NS, GLOBALS]);
  await browser.close();
  try { fs.unlinkSync(page_); } catch (e) { }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ engine: 'engine2', modules: order, load_errors: errors, ...res }, null, 1));
  const n = Object.values(res.ns).reduce((a, o) => a + (o ? Object.keys(o).length : 0), 0);
  console.log(`${n} namespace members, ${Object.keys(res.globals).length} globals checked, ${errors.length} load errors -> ${out}`);
  if (errors.length) console.log(errors.join('\n'));
})();
