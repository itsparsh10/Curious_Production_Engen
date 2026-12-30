// Motion board: plays clips frame by frame so a director can read the movement, not guess it.
//   node tools/motionboard.js out.png [walk,run,idle,carry,jump,wave] [character] [short|long]
// v10.1: loads physics.js (the physical clips live there; motion.js alone has no walk / run / jump) and takes the
// format, so a long-form board uses the long-form units instead of assuming a short.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const E = path.resolve(__dirname, '..');
  const [out = 'motion.png', list = 'walk,run,jump,carry,typing,wave', who = 'pip', format = 'short'] = process.argv.slice(2);
  if (!['short', 'long'].includes(format)) { console.log('format must be short or long'); process.exit(1); }
  const src = ['web/core.js', '../cast/cast.js', 'web/palette.js', 'web/motion.js', 'web/physics.js', 'web/acting.js'].map(f => `<script src="file://${encodeURI(path.join(E, f))}"></script>`).join('');
  const hp = path.join(E, `_board_${process.pid}.html`);
  fs.writeFileSync(hp, `<!doctype html><canvas id="c"></canvas><script>const EPISODE={format:${JSON.stringify(format)}};const WORDS=[];const AMP=[];</script>${src}`);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); const p = await b.newPage();
  let err = 0; p.on('pageerror', e => { console.log('[err]', e.message); err++; });
  await p.goto('file://' + hp);
  const d = await p.evaluate(({ clips, who }) => {
    const n = 9, cw = 250, ch = 400, s = 105, c = document.getElementById('c'); c.width = cw * n; c.height = ch * clips.length;
    const x = c.getContext('2d'); x.fillStyle = '#FFF1D6'; x.fillRect(0, 0, c.width, c.height);
    clips.forEach((name, r) => {
      for (let i = 0; i < n; i++) {
        const lt = i * ({ walk: .07, run: .045, jump: .12, wave: .06, idle: .45 }[name] || .06) + .2 * (name !== 'jump' && name !== 'carry');
        const fy = r * ch + ch - 40, travel = name === 'walk' || name === 'run';
        // travel clips walk in place on the board: the actor starts one cell to the left of its cell and walks over
        const a = ACT.make(who, { x: i * cw + cw / 2 - (travel ? 80 : 0), y: fy, s, do: [[0, name, travel ? { to: i * cw + cw / 2 + 80, dur: 1.2 } : {}]], gesture: false });
        const e = ACT.eval(a, lt, lt); CP.draw(x, e.opts);
        x.fillStyle = '#333'; x.font = '18px sans-serif'; x.fillText(`${name} ${lt.toFixed(2)}s`, i * cw + 10, r * ch + 20);
      }
    });
    return c.toDataURL('image/png');
  }, { clips: list.split(','), who });
  fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); await b.close(); fs.unlinkSync(hp);
  if (err) process.exit(1);
})();
