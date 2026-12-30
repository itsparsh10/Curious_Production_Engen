// Scene reviewer: reads every shot the way a director checks a cut, and reports what is wrong with the staging.
// Run from a reel folder:  node review.js            (table + stills/review.json)
// Per shot, sampled at the start, middle and end:
//   OVERLAP  two characters' silhouettes intersect (% of the smaller one)
//   CUT-OFF  a face leaves the frame
//   CAPTION  the caption band covers eyes or mouth
//   EYE-JUMP the main face moves more than a quarter of the frame across a hard cut (the eye has to hunt)
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  page.on('pageerror', e => console.log('[err]', e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '700 40px Fredoka']) await document.fonts.load(f); });
  const landscape=await page.evaluate(()=>FORMAT==="long");
  const res = await page.evaluate(() => {
    const K = .25, w = Math.round(W * K), h = Math.round(H * K);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true });
    const mask = (cam, opts) => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const c = tmp.getContext('2d');
      applyCam(c, cam, 1); CP.draw(c, opts);
      x.drawImage(tmp, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 128 ? 1 : 0;
      return m;
    };
    const look = (t) => {
      window.__REVIEW = []; renderFrame(Math.round(t * FPS)); const r = window.__REVIEW[window.__REVIEW.length - 1]; window.__REVIEW = null; return r;
    };
    const face = (cam, a) => { const [fx, fy] = toView(cam, a.headX, a.headY); return { x: fx, y: fy, w: a.headW * (cam.z || 1) }; };
    const out = []; let prev = null;
    SHOT_SPANS.forEach(([a, b], i) => {
      const ts = [a + Math.min(.1, (b - a) / 3), (a + b) / 2, b - Math.min(.1, (b - a) / 3)];
      const issues = {}; let first = null, last = null;
      const note = (k, v) => { issues[k] = Math.max(issues[k] || 0, v); };
      for (const t of ts) {
        const r = look(t); if (!r || !r.cast.length) continue; r.cast=r.cast.filter(c=>c.onSet!==false);
        const ms = r.cast.map(c => mask(r.cam, c.opts));
        for (let p = 0; p < ms.length; p++) for (let q = p + 1; q < ms.length; q++) {
          let both = 0, na = 0, nb = 0;
          for (let k = 0; k < ms[p].length; k++) { na += ms[p][k]; nb += ms[q][k]; both += ms[p][k] & ms[q][k]; }
          const pct = 100 * both / Math.max(1, Math.min(na, nb));
          if (pct > .8) note(`OVERLAP ${r.cast[p].id}+${r.cast[q].id}`, +pct.toFixed(1));
        }
        const capY = (r.fx.capY ?? HOUSE.capY * H), capH = HOUSE.capSize * U * .9;
        for (const c of r.cast) {
          const f = face(r.cam, c.anchor);
          if(f.x+f.w*.5<0 || f.x-f.w*.5>W || f.y+f.w*.5<0 || f.y-f.w*.5>H)continue;
          if (f.x - f.w * .4 < 0 || f.x + f.w * .4 > W || f.y - f.w * .35 < 0 || f.y + f.w * .45 > H) note(`CUT-OFF ${c.id}`, 1);
          if (!r.fx.capHide && f.y - f.w * .1 < capY + capH / 2 && f.y + f.w * .4 > capY - capH / 2 && Math.abs(f.x - (r.fx.capX ?? CX)) < W * .3) note(`CAPTION ${c.id}`, 1);
        }
        const m = r.cast.map(c=>face(r.cam,c.anchor)).filter(f=>f.x>=0&&f.x<W&&f.y>=0&&f.y<H).sort((p,q)=>q.w-p.w)[0];
        if(!m)continue;
        if (first === null) first = m; last = m;
      }
      // STILL: nothing moves between two frames 0.4 s apart (a frozen frame reads as the end of the video)
      if (b - a > .7) {
        const grab = t => { renderFrame(Math.round(t * FPS)); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(document.getElementById('c'), 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
        const p = grab((a + b) / 2 - .2), q = grab((a + b) / 2 + .2); let s = 0;
        for (let k = 0; k < p.length; k += 4) s += Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]);
        if (s / (w * h * 3) < 1.2) note('STILL', +(s / (w * h * 3)).toFixed(2));
      }
      // blueprint row: what is said, who is in frame and how big the main face is at the middle of the shot
      const mid = look((a + b) / 2); if(mid)mid.cast=mid.cast.filter(c=>c.onSet!==false);
      const row = { words: WORDS.filter(wd => wd.s >= a - .02 && wd.s < b - .02).map(wd => wd.w).join(' '), cast: mid && mid.cast.map(c => `${c.id} (${typeof c.opts.face === 'string' ? c.opts.face : 'custom'})`).join(', '), facePct: mid && mid.cast.length ? Math.round(100 * face(mid.cam, mid.cast[0].anchor).w / W) : 0 };
      if (prev && first) { const d = Math.hypot(first.x - prev.x, first.y - prev.y) / H; if (d > .25) note('EYE-JUMP', +d.toFixed(2)); }
      prev = last;
      out.push(Object.assign({ shot: i, t0: +a.toFixed(2), dur: +(b - a).toFixed(2), issues }, row));
    });
    return out;
  });
  fs.mkdirSync('stills', { recursive: true });
  fs.writeFileSync('stills/review.json', JSON.stringify(res, null, 1));
  let n = 0;
  for (const r of res) { const k = Object.entries(r.issues); if (k.length) { n++; console.log(`shot ${String(r.shot).padStart(2)} @${r.t0}s  ` + k.map(([a, b]) => `${a} ${b}`).join(' | ')); } }
  console.log(`${res.length} shots, ${n} with issues`);
  // design checks (insights/02_hook.md, 03_retention.md). Thresholds are house rules taken from the study.
  const face0 = await page.evaluate(() => { window.__REVIEW = []; renderFrame(0); const r = window.__REVIEW.at(-1); window.__REVIEW = null; return r && r.cast.length ? r.cast[0].anchor.headW * (r.cam.z || 1) / W : 0; });
  const durs = res.map(r => r.dur).sort((p, q) => p - q), med = durs[durs.length >> 1], cuts3 = res.filter(r => r.t0 > 0 && r.t0 < 3).length;
  const design = landscape ? [
    ['cuts in first 3 s (>= 1)',cuts3,cuts3>=1],
    ['median shot, s (<= 2.3)',med,med<=2.3],
    ['longest shot, s (<= 9)',durs.at(-1),durs.at(-1)<=9]
  ] : [
    ['face in frame 0, % of width (>= 22)', Math.round(face0 * 100), face0 >= .22],
    ['cuts in the first 3 s (>= 3)', cuts3, cuts3 >= 3],
    ['median shot, s (<= 1.4)', med, med <= 1.4],
    ['longest shot, s (<= 3.0)', durs.at(-1), durs.at(-1) <= 3],
  ];
  for (const [k, v, ok] of design) console.log(`${ok ? 'PASS' : 'FAIL'}  ${k}: ${v}`);
  const md = ['# Shot blueprint (written by tools/review.js, do not edit by hand)', '', '| # | start s | length s | words | in frame | face % of width | issues |', '|---|---|---|---|---|---|---|',
    ...res.map(r => `| ${r.shot} | ${r.t0} | ${r.dur} | ${r.words || ''} | ${r.cast || ''} | ${r.facePct || ''} | ${Object.keys(r.issues).join(', ')} |`), '',
    ...design.map(([k, v, ok]) => `- ${ok ? 'PASS' : 'FAIL'}: ${k}: ${v}`)].join('\n');
  const bp = require('path').resolve(process.cwd(), 'review');
  fs.mkdirSync(bp, { recursive: true }); fs.writeFileSync(`${bp}/${require('path').basename(process.cwd())}.md`, md + '\n');
  await browser.close();
})();
