// UI_CLIPPING test for the counters (v10.1). Run from any prepared episode folder of the wanted format:
//   node ui_counter_test.js <out.json> <sheet.jpg>
// Draws UI.counter (pill and big card) for values 0, 1, 9, 10, 99, 100, 250, 1000, 25000 and 1000000, every
// alignment, and the entrance, bump (the value changes) and exit phases, each alone on a transparent canvas, then
// measures the drawn pixels: they must stay inside the frame with a margin (no clipping at the edges, the v9 ep02
// card was cut at 20.06-21.10 s), and the digits must stay inside the card / pill.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [out = 'ui_counter.json', sheet = 'ui_counter.jpg'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  let errs = 0; page.on('pageerror', e => { console.log('[err]', e.message); errs++; });
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka', '900 40px Montserrat', '400 40px "Luckiest Guy"']) await document.fonts.load(f); });
  const res = await page.evaluate(() => {
    const values = [0, 1, 9, 10, 99, 100, 250, 1000, 25000, 1000000];
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
    const K = 4, tw = Math.round(W / K), th = Math.round(H / K);
    const cases = [];
    // pill: at the top right, the top left, centred; big: centred, right and left requests (the v9 bug was a right one)
    const kinds = [
      { kind: 'pill', align: 'right', x: W - 60 * U }, { kind: 'pill', align: 'left', x: 60 * U }, { kind: 'pill', align: 'center', x: CX },
      { kind: 'big', align: 'right', x: W - 60 * U }, { kind: 'big', align: 'left', x: 60 * U }, { kind: 'big', align: 'center', x: CX },
    ];
    // phases: entrance (t 0.08 of a .22 s pop), roll (the value changes at t .6), landed bump (+.1 s), exit (out at 2)
    const phases = [['enter', .08], ['roll', .62], ['bump', .72], ['hold', 1.4], ['exit', 2.06]];
    for (const k of kinds) for (const v of values) for (const [ph, lt] of phases) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
      const o = { icon: 'coin', value: [[0, Math.floor(v / 2)], [.6, Math.floor(v / 2)], [.68, v]], x: k.x, y: k.kind === 'big' ? H * .2 : 230 * U, align: k.align, big: k.kind === 'big', gold: v >= 250 ? true : false, out: 2.0 };
      UI.counter(x, lt, o);
      const d = x.getImageData(0, 0, W, H).data;
      let x0 = W, x1 = -1, y0 = H, y1 = -1;
      for (let yy = 0; yy < H; yy += 2) for (let xx = 0; xx < W; xx += 2) { if (d[(yy * W + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
      // the digits vs the box: the rolled string width and the card / pill inner width
      const str = fmt(v), S = (typeof _ui_S !== 'undefined' ? _ui_S : U);
      let inner = null, txt = null;
      if (k.kind === 'big') { const w = W * (FORMAT === 'long' ? .4 : .8), h = w * .24; inner = w - h * .9; txt = _ui_rollW(x, str, h * .5); }
      const drawn = x1 >= 0;
      const m = 8 * U, clipped = drawn && (x0 < m || x1 > W - m || y0 < m || y1 > H - m);
      cases.push({ kind: k.kind, align: k.align, value: v, phase: ph, drawn, box: drawn ? [x0, y0, x1, y1] : null, clipped, text_px: txt && Math.round(txt), inner_px: inner && Math.round(inner), text_fits: txt == null || txt <= inner });
    }
    // contact sheet: the hold phase of every kind x value (worst case visible), 6 columns x 10 rows
    const sc = document.createElement('canvas'), cols = kinds.length; sc.width = tw * cols; sc.height = th * values.length;
    const sx = sc.getContext('2d'); sx.fillStyle = '#3A3550'; sx.fillRect(0, 0, sc.width, sc.height);
    kinds.forEach((k, ci) => values.forEach((v, ri) => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = '#6E7FA8'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#FF3355'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);
      UI.counter(x, .72, { icon: 'coin', value: [[0, 0], [.6, 0], [.68, v]], x: k.x, y: k.kind === 'big' ? H * .2 : 230 * U, align: k.align, big: k.kind === 'big', gold: v >= 250 });
      sx.drawImage(c, ci * tw, ri * th, tw, th); sx.fillStyle = '#fff'; sx.font = '20px sans-serif'; sx.fillText(`${k.kind} ${k.align} ${v}`, ci * tw + 8, ri * th + 24);
    }));
    return { format: FORMAT, w: W, h: H, cases, sheet: sc.toDataURL('image/jpeg', .85) };
  });
  fs.writeFileSync(sheet, Buffer.from(res.sheet.split(',')[1], 'base64'));
  delete res.sheet;
  const bad = res.cases.filter(c => c.clipped || !c.text_fits);
  res.summary = { cases: res.cases.length, clipped: res.cases.filter(c => c.clipped).length, text_overflow: res.cases.filter(c => !c.text_fits).length, status: bad.length ? 'FAIL' : 'PASS' };
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res.summary), bad.slice(0, 8).map(c => `${c.kind}/${c.align}/${c.value}/${c.phase} box ${c.box} fits ${c.text_fits}`).join('\n'));
  await browser.close(); process.exit(errs ? 1 : 0);
})();
