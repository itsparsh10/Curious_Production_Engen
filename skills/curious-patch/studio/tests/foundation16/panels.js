const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const source = fs.readFileSync(process.argv[2], 'utf8');
function load(dress) {
  const state = {DRESS:dress, W:1080, H:1920, CX:540, U:1, FPS:30, FORMAT:'short',
    _SH:[{start:0,end:3}], EP:{}, UI:{dayCard(ctx,t,o){ctx.push(o.y)}}};
  state.window = state;
  vm.runInNewContext(source, state);
  return state;
}
const off = load(null);
assert.equal(off.DRESS_PANELS, undefined);
assert.equal(off.DRESS_EXTREME.rage.mouth, 'teeth');
const s = load({days:[{t:0,day:1}],reframes:{every:.75}});
assert.equal(s.DRESS_REFRAMES().length,2);
const rows = [];
const face = y => ({box:{x0:400,x1:670,y0:y-15,y1:y+15}});
assert.equal(s.DRESS_PANELS(rows,0,[face(.17*1920)]).hits,0);
assert.equal(rows[0],.30*1920);
assert.equal(s.DRESS_PANELS(rows,.5,[.17,.30,.72].map(k=>face(k*1920))).hits,1);
assert.equal(s.DRESS_PANELS(rows,2,[]).n,0);
for (const every of [0,-1,1e-15]) assert.throws(()=>load({reframes:{every}}).DRESS_REFRAMES(),/one frame/);
console.log('PASS disabled layer, extreme faces, reframes, day placement, unavoidable overlap, expiry and bad intervals');
