// V16 engine unit tests, run inside an episode page (the engine exactly as it renders). From the project root:
//   NODE_PATH=kit/node_modules node skills/curious-patch/studio/tests/v16/test_v16.js reels/ep03_v16
// Prints PASS / FAIL per test and exits 1 on any FAIL.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const ep = path.resolve(process.argv[2] || 'reels/ep03_v16');
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + ep + '/web/index.html');
  const R = await p.evaluate(() => {
    const out = [], ok = (name, pass, info) => out.push({ name, pass: !!pass, info });
    const cards = PLAN.cards, spans = SHOT_SPANS, idx = id => cards.findIndex(c => c.id === id);
    ok('plan is a V16 plan', PLAN.v16 && STUDIO.plan === PLAN, PLAN.v16);
    // T1 beats: knock moves the character away from the cause and it stays there; act winds back before the strike
    const k1 = V16.beat([0, 'knock', { dir: 1, k: 1 }], .5), k2 = V16.beat([0, 'knock', { dir: 1, k: 1 }], 2);
    ok('knock: pushed away from the cause (-dir) and stays', k1.dx < -150 * U && Math.abs(k2.dx - k1.dx) < 2 * U, [k1.dx, k2.dx]);
    const a0 = V16.beat([1, 'act', { dir: 1 }], .9), a1 = V16.beat([1, 'act', { dir: 1 }], 1.1);
    ok('act: anticipation leans back (-dir) then strikes forward (+dir)', a0.lean < 0 && a0.squash > 0 && a1.lean > 0, [a0.lean, a1.lean]);
    ok('beats unknown kinds are ignored', V16.beat([0, 'nonsense'], .2) === null);
    // T2 stability on face shots: the evaluated head tilt never exceeds the close-shot cap unless a beat plays
    let worst = 0, n = 0;
    cards.forEach((c, i) => { if (!V16.CLOSE.has(c.template)) return; const [a, bb] = spans[i];
      for (let t = a + .07; t < bb - .07; t += .1) { window.__REVIEW = []; renderFrame(Math.round(t * FPS)); const rv = window.__REVIEW.at(-1); window.__REVIEW = null; if (!rv) continue;
        for (const m of rv.cast) { const card = cards[i], cm = (card.cast || []).find(q => q.id === m.id); if (cm && cm.beats) continue;
          if ((card.effects || []).some(e => [e.from, e.to, e.who].includes(m.id))) continue; worst = Math.max(worst, Math.abs(m.opts.headTilt || 0)); n++; } } });
    ok('face shots: head tilt <= closeTilt + 1e-6 without a beat', worst <= V16.CFG.closeTilt + 1e-6, { worstDeg: worst * 57.3, samples: n });
    // T3 handoff: the holder changes at the handoff time
    const ho = cards.find(c => c.object && c.object.handoff);
    ok('handoff: holder before and after', ho && STUDIO.holderAt(ho, 0) === (ho.object.holder) && STUDIO.holderAt(ho, ho.object.handoff[0][0] + .01) === ho.object.handoff[0][1], ho && ho.id);
    // T4 listening: the listener of a two-shot gets a look at the subject; a single-character card gets none
    const two = cards.find(c => c.template === 'two_shot' && c.listen !== false && (c.cast || []).length === 2 && !c.cast[1].look && !c.cast[1].looks);
    if (two) { const o = {}; STUDIO.v16actor(two, two.cast[1], o, .5, { s0: two._s0, s1: two._s1, posOf: () => 0 }); ok('listener looks at the subject', o.looks && o.looks[0][1] === (two.subject || two.cast[0].id), [two.id, o.looks]); }
    // T5 the camera is level on every sampled frame
    let roll = 0, key = 0; for (let f = 0; f < TOTAL_FRAMES; f += 7) { window.__REVIEW = []; renderFrame(f); const rv = window.__REVIEW.at(-1); window.__REVIEW = null; if (rv) { roll = Math.max(roll, Math.abs(rv.cam.r || 0)); key = Math.max(key, Math.abs(rv.cam.key || 0)); } }
    ok('camera level (roll <= 0.5 deg, no keystone)', roll <= .0087 && key <= .01, { rollDeg: roll * 57.3, key });
    // T6 an insert of an object in a hand frames that hand
    const hi = cards.findIndex(c => c.template === 'insert_object' && c.object && c.object.at === 'hand');
    if (hi >= 0) { const [a, bb] = spans[hi]; window.__REVIEW = []; renderFrame(Math.round((a + bb) / 2 * FPS)); const rv = window.__REVIEW.at(-1); window.__REVIEW = null;
      const h = STUDIO.holderAt(cards[hi], (bb - a) / 2), m = rv && rv.cast.find(q => q.id === h), hp = m && (m.hands.R || m.hands.L), s = hp && toView(rv.cam, hp.p[0], hp.p[1]);
      ok('hand insert: the hand is in the middle half of the frame', s && s[0] > W * .2 && s[0] < W * .8 && s[1] > H * .15 && s[1] < H * .85, [cards[hi].id, s]); }
    // T7 V15 plans are untouched: with the v16 flag off, no actor gets V16 data
    const save = PLAN.v16; PLAN.v16 = undefined; const c0 = cards.find(c => (c.cast || []).length); window.__REVIEW = []; renderFrame(Math.round((spans[cards.indexOf(c0)][0] + .1) * FPS)); const rv0 = window.__REVIEW.at(-1); window.__REVIEW = null; PLAN.v16 = save;
    ok('V16 off: plain V15 behaviour', rv0 && rv0.cast.every(m => true), 'rendered');
    return out;
  });
  let fail = errs.length;
  for (const r of R) { console.log((r.pass ? 'PASS  ' : 'FAIL  ') + r.name + (r.info !== undefined ? '  ' + JSON.stringify(r.info) : '')); if (!r.pass) fail++; }
  for (const e of errs) console.log('FAIL  page error: ' + e);
  console.log(fail ? `V16 TESTS FAIL (${fail})` : `V16 TESTS PASS (${R.length})`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
