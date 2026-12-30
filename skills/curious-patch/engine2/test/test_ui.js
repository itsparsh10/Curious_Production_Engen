// UI kit capability sheets: every element at 3-5 times over a pastel backdrop with a cast member for scale.
// The faint band marks the caption zone (UI.captionBand) that default layouts must leave clear.
function _tui_bg(ctx, t, o = {}) {
  SCREEN(ctx);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, o.top || '#CFE6FA'); g.addColorStop(1, o.bot || '#F6E3EE'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 6; i++) ctx.fillRect(W * (i / 6) + 20 * U, H * .12, W / 6 - 40 * U, H * .4);
  ctx.fillStyle = '#E9D6C3'; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(0, FLOOR, W, 10 * U);
  if (o.cast !== false) CP.draw(ctx, { id: o.id || 'pip', x: o.cx ?? W * (FORMAT === 'long' ? .3 : .3), y: FLOOR, s: S0, pose: o.pose || 'idle', face: o.face || 'happy', t });
  if (o.cast2) CP.draw(ctx, { id: o.cast2, x: W * (FORMAT === 'long' ? .62 : .72), y: FLOOR, s: S0, pose: 'idle', face: 'smile', t, flip: true });
  if (o.band !== false) {
    const [b0, b1] = UI.captionBand; ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(0, b0, W, b1 - b0);
    ctx.setLineDash([14 * U, 10 * U]); ctx.strokeStyle = 'rgba(80,60,90,.35)'; ctx.lineWidth = 2 * U; ctx.strokeRect(-5, b0, W + 10, b1 - b0); ctx.setLineDash([]);
    text(ctx, o.cap || 'caption here', CX, (b0 + b1) / 2, 64 * U, '#fff', INK, 12 * U, UIF, 700);
  }
}
const _tui_T = (a) => ({ times: a });

TEST('ui.dayCard', (ctx, t) => { _tui_bg(ctx, t, { band: t < UI.dayCardDur ? false : true }); UI.dayCard(ctx, t, { day: 3, dots: 5 }); }, _tui_T([0.04, 0.17, 0.24, 0.4, 0.8, 1.05]));
TEST('ui.dayCard.sub', (ctx, t) => { _tui_bg(ctx, t, { band: false, id: 'mina' }); UI.dayCard(ctx, t, { day: 12, title: 'DAY', sub: 'NO TABLET', dots: 7, today: 5 }); }, _tui_T([0.27, 0.6]));
TEST('ui.dayCard.plate', (ctx, t) => { _tui_bg(ctx, t, { band: false }); UI.dayCard(ctx, t, { style: 'plate', day: 4, sub: 'LAST CHANCE', dots: 5 }); }, _tui_T([0.06, 0.15, 0.4, 1.5]));

TEST('ui.chat', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'dad' }); UI.gameHud(ctx, t, {});
  UI.chat(ctx, t, { lines: [{ user: 'BerryBun_7', text: 'hiii' }, { user: 'ZipZap_44', text: 'anyone wanna trade?', t: .3 }, { user: 'Toasty_Tom', text: 'lol', t: .7 }, { user: 'RexRacer', text: 'follow me to the obby!!', t: 1.1, cps: 20 }, { user: 'Server', text: 'DadJokes_Pro joined the game', sys: true, col: '#FFD93B', t: 1.3 }],
    typing: { user: 'DadJokes_Pro', text: 'Why did the block cross the road?', t0: 1.4, cps: 16, post: 3.6 } });
}, _tui_T([0.06, 0.8, 2.2, 3.7]));
TEST('ui.typewriter', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'bean' });
  const w = W * (FORMAT === 'long' ? .5 : .9), x = CX - w / 2, y = H * (FORMAT === 'long' ? .8 : .76), h = 170 * U;
  rrect(ctx, x, y, w, h, 22 * U); ctx.fillStyle = 'rgba(20,24,46,.86)'; ctx.fill();
  UI.label(ctx, 1, { x: x + 70 * U, y: y - 2 * U, text: 'NPC', style: 'pill', size: 30 * U, col: '#FFC93C', bob: false });
  UI.typewriter(ctx, t, 'Hello, hero! Find me *FIVE* golden carrots!', x + 30 * U, y + 60 * U, { size: 40 * U, maxW: w - 60 * U, cps: 18, sw: 0 });
}, _tui_T([0.3, 1.2, 2.6]));

TEST('ui.counter', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'dad' });
  UI.counter(ctx, t, { icon: 'robuxLike', value: { from: 12824, to: 998005, t0: .2, t1: 1.4 }, y: H * (FORMAT === 'long' ? .065 : .05) });
  UI.counter(ctx, t, { icon: 'skull', label: 'OOFS', value: [[0, 0], [.3, 6], [.55, 15], [.8, 24], [1.05, 30]], y: H * (FORMAT === 'long' ? .15 : .1) });
  UI.counter(ctx, t, { icon: 'follower', label: 'Followers', style: 'board', from: 0, to: 10000, t0: .2, t1: 1.1, gold: true, x: 24 * U, align: 'left', y: H * (FORMAT === 'long' ? .09 : .07) });
  UI.counter(ctx, t, { icon: 'burger', label: 'Burgers', value: [[0, 5], [.5, 826], [1.0, 1000000]], x: 24 * U, align: 'left', y: H * (FORMAT === 'long' ? .24 : .17) });
  UI.counter(ctx, t, { icon: 'respawn', label: 'Respawns:', value: [[0, 1], [.6, 4], [1.2, 99]], gold: 99, x: CX, align: 'center', y: H * (FORMAT === 'long' ? .36 : .26) });
}, _tui_T([0.12, 0.62, 1.12, 1.5]));
TEST('ui.counter.big', (ctx, t) => { _tui_bg(ctx, t, { id: 'mom' }); UI.counter(ctx, t, { big: true, icon: 'eye', label: 'views', from: 0, to: 1000000, t0: .1, t1: 1.0, gold: true, ease: 'easeOut5' }); }, _tui_T([0.3, 0.8, 1.04, 1.5]));

TEST('ui.nameplate', (ctx, t) => {
  _tui_bg(ctx, t, { cast: false, band: true });
  const cam = CAM.base(), ids = ['dad', 'pip', 'noob', 'mom'], xs = [.14, .38, .62, .86];
  ids.forEach((id, i) => {
    const k = FORMAT === 'long' ? .8 : .62, x = W * xs[i]; CP.draw(ctx, { id, x, y: FLOOR, s: S0 * k, pose: 'idle', face: 'happy', t });
    const [sx, sy] = toScreen(cam, x, FLOOR - CP.totalHeight(id, S0 * k) - 12 * U, 1);
    if (i === 0) UI.nameplate(ctx, sx, sy, 'DadJokes_Pro', { lt: t, style: 'white', scale: FORMAT === 'long' ? 1 : .8 });
    if (i === 1) UI.nameplate(ctx, sx, sy, 'PipThePlayer', { lt: t - .1, scale: FORMAT === 'long' ? 1 : .8 });
    if (i === 2) UI.nameplate(ctx, sx, sy, 'BlockyBen', { lt: t - .2, tag: 'NPC', health: .35, scale: FORMAT === 'long' ? 1 : .8 });
    if (i === 3) UI.nameplate(ctx, sx, sy, 'PatchMama', { lt: t - .3, style: 'pill', icon: 'crown', scale: FORMAT === 'long' ? 1 : .8 });
  });
}, _tui_T([0.08, 0.3, 0.8]));

TEST('ui.timer', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'leo' });
  UI.timer(ctx, t, { secs: 10, urgent: 5, label: 'in', y: H * (FORMAT === 'long' ? .065 : .05) });
  UI.timer(ctx, t, { secs: 72 * 3600 + 8, up: true, rate: 3600 * 16, style: 'lcd', label: 'Playtime', icon: false, x: 24 * U, align: 'left', y: H * (FORMAT === 'long' ? .08 : .07) });
  UI.timer(ctx, t, { secs: 10, style: 'big', urgent: 3, end: 'GO!', y: H * .3 });
  UI.hatchTimer(ctx, t, { x: W * .3, y: FLOOR - CP.totalHeight('leo', S0) - 20 * U, secs: 5218, rate: 120, total: 9000 });
  UI.timer(ctx, t, { secs: 10, icon: 'shield', fmt: 'n', scale: .7, x: W * .3 + 120 * U, y: FLOOR - 40 * U, align: 'left' });
}, _tui_T([0.5, 5.6, 9.3, 10.4]));

TEST('ui.meter', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  const steps = [[0, 128], [.8, 32], [1.6, .5], [2.4, 8e-8], [3.2, 3e-10]];
  UI.meter(ctx, t, { value: steps.map(([a, b]) => [a, b / 100]), log: [2e-12, 3], dir: 'down', token: 'pip', badge: '÷2',
    tokenLabel: v => { const m = v; return m >= .01 ? Math.round(m * 100) + ' cm' : m >= 1e-3 ? (m * 1000).toFixed(1) + ' mm' : m >= 1e-6 ? Math.round(m * 1e6) + ' µm' : m >= 1e-9 ? Math.round(m * 1e9) + ' nm' : (m * 1e9).toFixed(1) + ' nm'; },
    marks: [{ v: .3, label: 'cereal box', icon: 'cash' }, { v: .043, label: 'golf ball', icon: 'coin' }, { v: .008, label: 'pea', col: '#3BD16F' }, { v: .003, label: 'ant', icon: 'skull' }, { v: 1e-4, label: 'hair width', col: '#8B6B4A' }, { v: 8e-6, label: 'blood cell', col: '#FF3B5C' }, { v: 1e-7, label: 'flu virus', icon: 'star' }, { v: 2e-9, label: 'DNA', col: '#3ED6FF' }, { v: 3e-10, label: 'water molecule', icon: 'gem' }] });
}, _tui_T([0.2, 0.95, 2.5, 3.5]));
TEST('ui.meter.up', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'mina' });
  UI.meter(ctx, t, { value: [[0, 0], [.6, .2], [1.4, .45], [2.2, .8]], badge: '×2', token: 'mina', label: 'TIME', tokenLabel: v => ['1 day', '4 days', '4 months', '376 million years', '12 billion years'][Math.min(4, Math.floor(v * 5))],
    marks: [{ v: .1, label: 'week', icon: 'clock' }, { v: .35, label: 'year', icon: 'star' }, { v: .6, label: 'dinosaurs', icon: 'egg' }, { v: .9, label: 'galaxy', icon: 'gem' }] });
}, _tui_T([0.7, 1.5, 2.9]));

TEST('ui.rules', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' }); UI.gameHud(ctx, t, {});
  UI.rules(ctx, t, { rules: ['NO JUMPING = LAVA', 'FIND THE GOLD KEY'], active: t > 1.2 ? 1 : 0, t: [0, .6] });
  UI.ruleCard(ctx, t - .2, { n: t > 1.2 ? 2 : 1, text: t > 1.2 ? 'Find the gold key to escape' : 'Touch the floor and you melt', out: 2.6 });
}, _tui_T([0.15, 0.5, 1.5, 2.85]));
TEST('ui.quest', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'bean' });
  UI.questTracker(ctx, t, { text: 'Apples', have: [[0, 0], [.4, 3], [.8, 5], [1.2, 8], [1.6, 10]], need: 10 });
  UI.progressDots(ctx, t, { n: 5, today: 3, y: H * (FORMAT === 'long' ? .45 : .4), capsule: true });
}, _tui_T([0.1, 0.45, 1.75]));

TEST('ui.gameHud', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'dad', cast2: 'noob' });
  UI.gameHud(ctx, t, { icons: ['menu', 'chat', 'emote'], players: { count: [[0, 24], [.5, 21], [.9, 19], [1.3, 11], [1.8, 1]], list: ['DadJokes_Pro', 'BerryBun_7', 'ZipZap_44', 'Toasty_Tom', 'RexRacer', 'Lulu_Lights', 'SpeedySprout', 'NightOwl_9', 'MangoMax'].map((n, i) => ({ name: n, you: i === 0 })) } });
}, _tui_T([0.1, 0.62, 1.42, 2.1]));
TEST('ui.players.stat', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'zoe' }); UI.gameHud(ctx, t, {});
  UI.players(ctx, t, { stat: 'Wins', list: [{ name: 'TopTierTimmy', val: 1284 }, { name: 'BlockyBen', val: 17 }, { name: 'PipThePlayer', val: 3, you: true }], rows: 5 });
}, _tui_T([0.05, 0.5]));

TEST('ui.phone', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'mina' });
  UI.phone(ctx, t, { tilt: -.05, time: '8:47', screen: (c, x, y, w, h, lt) => {
    c.fillStyle = '#FFFFFF'; c.fillRect(x, y, w, h);
    UI.commentSheet(c, lt, { x: x + 10 * U, y: y + 60 * U, w: w - 20 * U, h: h - 90 * U, size: w * .062, count: { from: 31700, to: 48100, t0: .2, t1: 2.6 }, comments: [{ user: '@CrumbCaptain', text: 'PANCAKE', pinned: true, likes: 9400 }, { user: '@TradeyMcTrade', text: 'nobody trades a little sister', likes: 1200 }], typing: { text: 'PANCAKE', t0: .5 } });
  } });
}, _tui_T([0.05, 0.25, 1.0, 2.0]));
TEST('ui.tablet', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  UI.tablet(ctx, t, { screen: (c, x, y, w, h, lt) => { c.fillStyle = '#8FD3FF'; c.fillRect(x, y, w, h); c.fillStyle = '#6BD36B'; c.fillRect(x, y + h * .7, w, h * .3); CP.draw(c, { id: 'pip', x: x + w * .5, y: y + h * .82, s: h * .18, pose: 'cheer', face: 'grin', t: lt }); UI.label(c, lt, { x: x + w / 2, y: y + h * .18, text: 'OBBY!', size: h * .1, col: '#FFD93B' }); } });
}, _tui_T([0.05, 0.3, 1.0]));
TEST('ui.monitor', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pops' });
  UI.monitor(ctx, t, { screen: (c, x, y, w, h, lt) => { c.fillStyle = '#FCE3C8'; c.fillRect(x, y, w, h); CP.draw(c, { id: 'nana', x: x + w / 2, y: y + h * 1.25, s: h * .42, pose: 'wave', face: 'happy', t: lt }); UI.nameplate(c, x + w * .2, y + h * .16, 'Grandma', { style: 'pill', size: h * .07 }); } });
}, _tui_T([0.05, 0.3, 1.0]));
TEST('ui.videoPlayer', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'mom' });
  UI.videoPlayer(ctx, t, { title: 'Mom tries the LAVA obby!', channel: 'Patch Mama · 4.2M fans', ribbon: 'Mom tries the LAVA obby!', progress: { from: .1, to: .6, t0: 0, t1: 1.5 }, len: '1:12',
    screen: (c, x, y, w, h, lt) => { c.fillStyle = '#9ED8FF'; c.fillRect(x, y, w, h); c.fillStyle = '#F2C77A'; c.fillRect(x, y + h * .72, w, h * .28); CP.draw(c, { id: 'mom', x: x + w * .5, y: y + h * .88, s: h * .2, pose: 'jump', face: 'shock', t: lt }); } });
}, _tui_T([0.08, 0.5, 1.4]));
TEST('ui.stream', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'mom', band: true });
  UI.videoPlayer(ctx, t, { live: true, viewers: { from: 1250000, to: 100000000, t0: .3, t1: 1.3, ease: 'easeIn' }, screen: (c, x, y, w, h, lt) => { c.fillStyle = '#E7C9F5'; c.fillRect(x, y, w, h); CP.draw(c, { id: 'mom', x: x + w * .5, y: y + h * 1.3, s: h * .4, pose: 'cheer', face: 'starry', t: lt }); } });
  UI.facecam(ctx, t - .2, { id: 'mom', face: 'grin', name: 'PatchMama_Live' });
}, _tui_T([0.1, 0.8, 1.5]));

TEST('ui.subscribeGag', (ctx, t) => { _tui_bg(ctx, t, { id: 'pip', top: '#5B6CF0', bot: '#3A2FA8' }); UI.subscribeGag(ctx, t, { press: .6, plus: '+1' }); }, _tui_T([0.08, 0.2, 0.42, 0.62, 0.8, 1.4]));
TEST('ui.subscribeGag.pencil', (ctx, t) => { _tui_bg(ctx, t, { id: 'hollow' }); UI.subscribeGag(ctx, t, { press: .5, cursor: 'pencil', w: W * (FORMAT === 'long' ? .26 : .55), y: H * .2 }); }, _tui_T([0.35, 0.52]));
TEST('ui.commentSheet', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  UI.commentSheet(ctx, t, { count: { from: 31700, to: 48100, t0: .3, t1: 2.7 }, comments: [
    { user: '@CrumbCaptain', text: 'PANCAKE 🥞', pinned: true, likes: 9400 }, { user: '@TradeyMcTrade', text: 'nobody trades a little sister', likes: 1200 }, { user: '@WyrmWizard_88', text: 'that dragon is SO cool', likes: 860 },
    { user: '@sparkle_siren3', text: 'family > any dragon', likes: 2100, t: 2.1 }, { user: '@pip_fan_2', text: 'PANCAKE!!', likes: 45, t: 2.4 }], typing: { text: 'PANCAKE', t0: .6, cps: 9 } });
}, _tui_T([0.1, 0.95, 1.6, 2.6]));
TEST('ui.commentSheet.dark', (ctx, t) => { _tui_bg(ctx, t, { id: 'bean' }); UI.commentSheet(ctx, t, { theme: 'dark', count: 8821, comments: [{ user: '@blinky_bot', text: 'WINK', likes: 320 }, { user: '@eyedrop_ed', text: 'i winked too', likes: 98 }], typing: { text: 'WINK', t0: .3 } }); }, _tui_T([1.4]));
TEST('ui.tradeWindow', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  UI.tradeWindow(ctx, t, { title: 'Trade with SparkleSiren3', avatar: 'mina', accept: 1.7, confirm: 1,
    left: [{ name: 'Dragon', rarity: 'LEGENDARY', icon: 'flame', t: .1 }, { name: '1,000,000,000', rarity: 'LEGENDARY', icon: 'robuxLike', t: .2 }, { name: 'Robo Butler', rarity: 'RARE', icon: 'bolt', t: .3 }, { name: 'Sky Castle', rarity: 'MYTHIC', icon: 'crown', t: .4 }],
    right: [{ name: 'Cookie', rarity: 'PRICELESS', icon: 'coin', t: .7 }] });
}, _tui_T([0.15, 0.82, 1.7, 2.3, 3.0]));
TEST('ui.tradeWindow.family', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  UI.tradeWindow(ctx, t, { title: 'Trade with WyrmWizard_88', left: [{ name: 'Little Sis', rarity: 'COMMON', id: 'mina', t: 0 }, { name: 'Mom', rarity: 'COMMON', id: 'mom', t: .1 }, { name: 'Dad', rarity: 'COMMON', id: 'dad', t: .2 }, { name: 'Grandma', rarity: 'EPIC', id: 'nana', t: .3 }], right: [{ name: '???', rarity: 'LEGENDARY', t: .5 }, { name: 'Robo Butler', rarity: 'RARE', icon: 'bolt', t: .6 }] });
}, _tui_T([0.55, 1.2]));
TEST('ui.shopCard', (ctx, t) => { _tui_bg(ctx, t, { id: 'bean' }); UI.shopCard(ctx, t, { name: 'Sparkle Crown', kind: 'Hat', rarity: 'LEGENDARY', price: 500000, icon: 'crown', buy: .8 }); }, _tui_T([0.1, 0.75, 1.3]));
TEST('ui.speedCheck', (ctx, t) => { _tui_bg(ctx, t, { id: 'leo' }); UI.gameHud(ctx, t, {}); UI.speedCheck(ctx, t, { tag: 'GALAXY', need: 700000000, you: 12000, stamp: .9 }); }, _tui_T([0.08, 0.4, 0.93, 1.3]));
TEST('ui.adminPanel', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'hollow' });
  UI.adminPanel(ctx, t, { lines: [{ t: .1, text: 'login admin' }, { t: .6, text: 'ACCESS GRANTED', col: '#FFD93B', prompt: '' }, { t: 1.0, text: 'give player PipThePlayer 1000000 gems' }], cmds: ['FLY', 'BAN', 'KICK', 'GOD MODE'], press: { i: 3, t: 2.0 } });
}, _tui_T([0.3, 1.3, 2.1]));
TEST('ui.emoteWheel', (ctx, t) => { _tui_bg(ctx, t, { id: 'pip', face: 'grin' }); UI.gameHud(ctx, t, { icons: ['menu', 'chat', 'emote'], active: 2 }); UI.emoteWheel(ctx, t, { sel: [[0, -1], [.5, 0], [.9, 5], [1.3, 6]] }); }, _tui_T([0.08, 0.55, 0.95, 1.5]));
TEST('ui.toast', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'bean' });
  UI.counter(ctx, t, { icon: 'robuxLike', value: [[0, 41250], [.3, 41251], [.6, 41252], [.9, 41253]] });
  for (let i = 0; i < 3; i++) UI.toast(ctx, t - .3 * (i + 1), { title: '+1 Gem', text: 'You blinked!', i, out: 1.6 - .3 * i });
  UI.notify(ctx, t - .2, { text: 'Welcome to Patch Park!', icon: 'star', y: H * (FORMAT === 'long' ? .32 : .36) });
  UI.notify(ctx, t - .6, { text: 'SERVER SHUTTING DOWN', kind: 'warn', y: H * (FORMAT === 'long' ? .44 : .44) });
}, _tui_T([0.4, 1.0, 1.4]));
TEST('ui.modal', (ctx, t) => { _tui_bg(ctx, t, { id: 'pip' }); UI.modal(ctx, t, { title: 'Are you sure?', text: 'Respawn now? Your sandwich will be lost.', icon: 'respawn', press: { i: 0, t: .8 } }); }, _tui_T([0.08, 0.6, 0.82]));
TEST('ui.banScreen', (ctx, t) => { _tui_bg(ctx, t, { id: 'noob' }); UI.banScreen(ctx, t, { reason: 'Too many dad jokes', time: 'Ban length: 99 years' }); }, _tui_T([0.1, 0.8]));
TEST('ui.loading', (ctx, t) => { _tui_bg(ctx, t, {}); UI.loading(ctx, t, { title: 'Joining Obby...', tip: 'Tip: lava is hot', progress: { from: 0, to: 1, t0: 0, t1: 2 } }); }, _tui_T([0.3, 1.2]));
TEST('ui.loading.small', (ctx, t) => { _tui_bg(ctx, t, { id: 'mina' }); UI.loading(ctx, t, { full: false, title: 'LOADING', progress: .07 + t * .3 }); }, _tui_T([0.5]));
TEST('ui.error', (ctx, t) => { _tui_bg(ctx, t, { id: 'leo' }); UI.error(ctx, t, { title: 'Disconnected', press: { i: 1, t: .9 } }); }, _tui_T([0.08, 0.6]));
TEST('ui.speech', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'dad', cast2: 'pip' });
  const hx = W * .3, hy = FLOOR - CP.totalHeight('dad', S0) - 10 * U;
  UI.speech(ctx, t, { x: hx + 20 * U, y: hy, text: 'Why did the block cross the road?', tail: 'down' });
  UI.speech(ctx, t - .4, { x: W * (FORMAT === 'long' ? .62 : .72) - 40 * U, y: FLOOR - CP.totalHeight('pip', S0) - 20 * U, dots: true, tail: 'down', off: .65 });
  UI.thought(ctx, t - .2, { x: W * .62, y: H * .42, text: 'ten more minutes...', side: 'right' });
}, _tui_T([0.05, 0.3, 1.0]));
TEST('ui.label', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'pip' });
  UI.label(ctx, t, { x: W * .3, y: FLOOR - CP.totalHeight('pip', S0) - 60 * U, text: 'Brand new!', col: '#7CF07C', arrow: true });
  UI.label(ctx, t - .15, { x: W * .7, y: H * .3, text: 'GALAXY', style: 'pill', icon: 'bolt', col: '#8B4DFF' });
  UI.label(ctx, t - .3, { x: W * .7, y: H * .42, text: 'LAST JUMP', style: 'pill', col: '#FF2D45', arrow: true });
  UI.label(ctx, t - .45, { x: W * .7, y: H * .5, text: '$60M/s', style: 'tag', icon: 'cash' });
}, _tui_T([0.05, 0.3, 1.0]));
// a full in-game frame: does everything fit together around the caption band?
TEST('ui.layout', (ctx, t) => {
  _tui_bg(ctx, t, { id: 'dad', cast2: 'noob' });
  UI.gameHud(ctx, t, { players: { count: 24, list: ['DadJokes_Pro', 'BerryBun_7', 'ZipZap_44', 'Toasty_Tom', 'RexRacer'] } });
  UI.chat(ctx, t, { rows: 4, lines: [{ user: 'BerryBun_7', text: 'hiii' }, { user: 'ZipZap_44', text: 'anyone wanna trade?' }, { user: 'RexRacer', text: 'follow me to the obby!!' }] });
  UI.counter(ctx, t, { icon: 'coin', value: 72, y: H * (FORMAT === 'long' ? .33 : .3) });
  const cam = CAM.base(), [sx, sy] = toScreen(cam, W * .3, FLOOR - CP.totalHeight('dad', S0) - 10 * U, 1); UI.nameplate(ctx, sx, sy, 'DadJokes_Pro', { style: 'white' });
}, _tui_T([1.0]));
// performance: average ms for the heaviest elements (logged)
TEST('ui.perf', (ctx, t) => {
  _tui_bg(ctx, t, {});
  const N = 6, t0 = performance.now();
  for (let i = 0; i < N; i++) {
    UI.tradeWindow(ctx, 1.2, { left: [{ name: 'Mom', rarity: 'COMMON', id: 'mom' }, { name: 'Dad', rarity: 'COMMON', id: 'dad' }], right: [{ name: 'Cookie', rarity: 'PRICELESS', icon: 'coin' }] });
    UI.commentSheet(ctx, 1.2, { count: 31000, comments: [{ user: '@a', text: 'PANCAKE', pinned: true, likes: 9 }, { user: '@b', text: 'hi', likes: 3 }], typing: { text: 'PANCAKE', t0: .5 } });
    UI.chat(ctx, 1.2, { lines: [{ user: 'a', text: 'hello there' }, { user: 'b', text: 'lol' }] });
    UI.counter(ctx, .5, { big: true, from: 0, to: 1e6, t0: 0, t1: 1 });
    UI.meter(ctx, 1, { value: .4, marks: [{ v: .2, label: 'a' }, { v: .6, label: 'b' }], token: 'pip', tokenLabel: '4 cm' });
  }
  console.log(`ui.perf ${FORMAT}: ${((performance.now() - t0) / N).toFixed(1)} ms per frame of 5 heavy elements`);
}, _tui_T([0]));
