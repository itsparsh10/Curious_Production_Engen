// Prints the shot spans of an episode folder (run from it): [[t0, t1], ...] + duration, using the folder's own web/ copy.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); const p = await b.newPage();
  await p.goto('file://' + process.cwd() + '/web/index.html');
  const r = await p.evaluate(() => ({ spans: SHOT_SPANS, dur: DUR, fps: FPS, cards: (window.STUDIO_CARDS || []).map(c => c.id) }));
  console.log(JSON.stringify(r)); await b.close();
})();
