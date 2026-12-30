// Dress layer QA (V12 Phase 2, mistakes.txt M30). Run from an episode folder after compile:  node dress_qa.js
// Renders the engine's own frames at 10 fps and reads window.__DRESSLOG (web/dress.js) to measure:
//   GRAPHIC_SHARE   shots that carry a dress graphic (symbol, SFX word or counter) on at least one sampled frame
//                   target >= 0.90 (the competitor puts a graphic on almost every shot)            WARN below
//   FACE_COVER      SFX words placed over a face box                                                FAIL above 0
//   SYMBOLS / WORDS counts, for the report
// Writes audio/dress_qa.json. Exit 1 on FAIL.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['400 40px "Lilita One"', '900 40px Montserrat', '400 40px "Luckiest Guy"']) { try { await document.fonts.load(f); } catch (e) {} } });
  if (errs.length) { console.log('page errors:', errs.join('\n')); process.exit(1); }
  const R = await page.evaluate(() => {
    if (!window.DRESS) return { off: true };
    const n = Math.round(DUR * FPS), step = Math.round(FPS / 10), per = {};
    let words = 0, symbols = 0, counter = 0, faceHits = 0, frames = 0;
    for (let f = 0; f < n; f += step) {
      renderFrame(f); const L = (window.__DRESSLOG || {})[f]; if (!L) continue;
      frames++; const i = shotIndex(f / FPS); per[i] = per[i] || 0;
      if (L.symbols + L.words + L.counter > 0) per[i]++;
      words += L.words; symbols += L.symbols; counter += L.counter; faceHits += L.faceHits;
    }
    const shots = _SH.length, carried = Object.values(per).filter(v => v > 0).length;
    return { shots, carried, share: carried / shots, frames, words, symbols, counter, faceHits, items: { symbols: DRESS_ENGINE.items().syms.length, words: DRESS_ENGINE.items().words.length, counter: !!DRESS_ENGINE.items().counter } };
  });
  await browser.close();
  if (R.off) { console.log('DRESS off (window.DRESS null): nothing to check'); fs.writeFileSync('audio/dress_qa.json', JSON.stringify({ status: 'OFF' }) + '\n'); return; }
  const checks = {
    GRAPHIC_SHARE: { status: R.share >= .9 ? 'PASS' : 'WARN', value: +R.share.toFixed(3), detail: `${R.carried} of ${R.shots} shots carry a dress graphic (target >= 0.90)` },
    FACE_COVER: { status: R.faceHits ? 'FAIL' : 'PASS', value: R.faceHits, detail: `${R.faceHits} sampled frames with an SFX word over a face` },
    ITEMS: { status: 'INFO', value: R.items, detail: `${R.items.symbols} emotion symbols, ${R.items.words} SFX words, counter ${R.items.counter ? 'on' : 'off'}` },
    DRAWN: { status: (R.items.symbols && !R.symbols) || (R.items.words && !R.words) ? 'FAIL' : 'PASS', value: { symbols: R.symbols, words: R.words, counter: R.counter },
             detail: `sampled frames drawing a symbol ${R.symbols}, an SFX word ${R.words}, the counter ${R.counter} (planned items must be drawn)` },
  };
  const status = Object.values(checks).some(c => c.status === 'FAIL') ? 'FAIL' : 'PASS';
  fs.writeFileSync('audio/dress_qa.json', JSON.stringify({ status, checks, sampled_frames: R.frames }, null, 1) + '\n');
  for (const [k, c] of Object.entries(checks)) console.log(`${c.status.padEnd(5)} ${k.padEnd(14)} ${c.detail}`);
  console.log(`dress QA: ${status}`);
  process.exit(status === 'FAIL' ? 1 : 0);
})();
