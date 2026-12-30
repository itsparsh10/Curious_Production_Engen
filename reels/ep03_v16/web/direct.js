// =====================================================================================
//  Director: camera choices by story beat, per format, from the measured competitor system + camera
//  psychology (bible/08_CAMERA.md, bible/09 section 3, camera_recipes.json -> recipes.js).
//    beatShot('hook', t0, t1, lt => ({ set, actors, on: 'pip', ... }), { tr })   one shot, recipe applied
//    DIRECT('shock', { on: 'pip' })  -> SCENE options fragment (cam + style + fx), for hand-built shots
//    OPENING({...})                  -> the first shots of an episode, built the competitor's way per format
//  Beats: hook premise_reveal rule_setup day_card escalation joke reaction shock threat power sad
//         realization triumph chase dialogue insert transformation cta loop  (+ hook_word hook_proof hook_face)
//  Options DIRECT reads (besides the usual SCENE options):
//    on: id | [idA, idB] (two-shot) · with: id (second speaker: two-shot) · single: true (one speaker on a two-shot beat)
//    size · angle 'eye'|'high'|'low' · angleK
//    side · dx · dy · z · dof · push · settle · dutch · punchOn · otsOf/otsSide (OTS) · hands (POV)
//    game: true|false (default: true on the game sets; in-game establishing shots use the recipe's angle_game)
//    day: n (day_card: writes the DAY n title over this first shot of the new place, captions hidden meanwhile)
//    recipe: {...} overrides any recipe field
//  Psychology in one line each (see 08_CAMERA.md for sources):
//    CU/ECU = emotion and decisions (used sparingly, ~6-18 % of shots); MS/WS = jokes and action read on the
//    whole body; low angle = power, threat, triumph; high angle = smallness and in-game overviews; push-in =
//    rising attention / realisation; pull-out = reveal of context or loneliness; punch-ins land on the stressed word.
// =====================================================================================
const _SIZES = ['ECU', 'CU', 'MCU', 'MS', 'MWS', 'WS', 'EWS'];
const GAME_SETS = ['patchPark', 'obby', 'lava', 'tycoon', 'hatchArena', 'voidServer', 'skyIsland'];
// DIRECT(beat, o) -> { cam, style, fx, tr, pov?, ots?, ui? } SCENE options for the beat in the episode's format
function DIRECT(beat, o = {}) {
  const R = (typeof RECIPES !== 'undefined' && RECIPES[beat]) || null;
  if (!R) throw new Error('no camera recipe for beat ' + beat);
  const r = Object.assign({}, R[FORMAT === 'long' ? 'long' : 'short'], o.recipe || {});
  const game = o.game ?? (typeof o.set === 'string' && GAME_SETS.includes(o.set));
  const out = { _beat: beat, _recipe: r };
  let two = Array.isArray(o.on) ? o.on : (o.with !== undefined && o.on !== undefined ? [o.on, o.with] : null);
  // two speakers in the shot: two-shot beats (dialogue) frame both unless a size or single: true is given
  if (!two && r.two_shot && !o.size && !o.single && o.on !== undefined && Array.isArray(o.actors) && o.actors.length === 2) {
    const other = o.actors.find(a => a.id !== o.on); if (other) two = [o.on, other.id];
  }
  // two-shot beats (dialogue): the recipe size is the two-shot, 'single' is the size for one speaker
  let size = o.size || (!two && r.single ? r.single : r.size);
  if (o.angleK === undefined && r.angle_k !== undefined) o = Object.assign({}, o, { angleK: r.angle_k });
  if (size === 'insert') size = o.on !== undefined ? 'CU' : null;
  if (size === 'OTS') { size = 'MCU'; if (o.otsOf) out.ots = { id: o.otsOf, side: o.otsSide || -1 }; }
  if (size === 'POV') { size = null; out.pov = { hands: o.hands || null, id: o.on }; }
  if (size === 'two') size = 'MS';
  const ang = o.angle || (game && r.angle_game) || r.angle;
  if (o.cam) out.cam = o.cam;
  else if (two && size) {
    out.cam = { on: two, size: _SIZES.includes(size) && _SIZES.indexOf(size) >= 2 ? size : 'MS', dx: o.dx, dy: o.dy, z: o.z, lock: o.lock, dof: o.dof ?? 0 };
    if (ang === 'low' || ang === 'high') out.cam.angle = ang, out.cam.angleK = o.angleK;
  } else if (size && o.on !== undefined) {
    out.cam = { on: o.on, size, side: o.side, dx: o.dx, dy: o.dy, z: o.z, lock: o.lock, also: o.also, dof: o.dof ?? (/CU|MCU/.test(size) ? 6 : 0) };
    if (ang === 'low' || ang === 'high') out.cam.angle = ang, out.cam.angleK = o.angleK;
  }
  out.style = { push: o.push ?? r.push, pushMax: o.pushMax ?? r.push_max, settle: o.settle ?? r.settle, punchOn: o.punchOn || r.punch_on, punchMag: r.punch_mag, impactMag: r.impact || 0 };
  const dutch = (o.dutch ?? r.dutch) || 0;
  if (dutch) out.style.roll = dutch * Math.PI / 180;
  out.fx = { autoPunch: false };
  if (r.shake) out.fx.shake = r.shake * W, out.fx.shakeT0 = o.shakeT0 ?? 0;
  // day title written over the first shot of the new place (no separate card frame); captions wait for it
  if (o.level !== undefined && typeof UI !== 'undefined' && UI.levelPatch) {
    const lc = Object.assign({ level: o.level, of: 5 }, o.levelO || {}), len = lc.dur ?? UI.levelPatchDur;
    out.ui = (ctx, lt, t) => { if (o.ui) o.ui(ctx, lt, t); UI.levelPatch(ctx, lt, lc); };
    out._dayLen = lc.hideCaps ? len : 0;      // the patch sits in the corner above the faces: captions keep running
  } else if (o.day !== undefined && typeof UI !== 'undefined' && UI.dayCard) {
    const dc = Object.assign({ day: o.day, dots: 5, today: o.day }, o.dayO || {}), len = UI.dayCardLen ? UI.dayCardLen(dc) : 1.1;
    out.ui = (ctx, lt, t) => { if (o.ui) o.ui(ctx, lt, t); UI.dayCard(ctx, lt, dc); };
    out._dayLen = len;
  }
  out.tr = r.transition_out || 'cut';
  return out;
}
// one shot with the beat's recipe; the options function returns the usual SCENE options (+ on, size...)
function beatShot(beat, t0, t1, fn, so = {}) {
  const build = (lt, t) => {
    const u = typeof fn === 'function' ? fn(lt, t) : fn;
    const d = DIRECT(beat, u);
    const m = Object.assign({}, d, u);
    m.style = Object.assign({}, d.style, u.style || {});
    m.fx = Object.assign({}, d.fx, u.fx || {});
    if (!u.cam && d.cam) m.cam = d.cam;
    if (d.ui) m.ui = d.ui;
    if (d._dayLen && m.fx.capHide === undefined) m.fx.capHide = lt < d._dayLen;
    return m;
  };
  const tr = so.tr ?? (DIRECT(beat, {}).tr || 'cut');
  return shot(t0, t1, scene(build), Object.assign({ tr, beat }, so));
}

// =====================================================================================
//  OPENING: the competitor's first seconds, per format (bible/09 section 3 "Opening", 08_CAMERA (a) 8)
//  SHORT (9:16): 3-4 cuts in 3 s.
//    1 hero   MS/WS of the hero mid-action, push 7-12 %/s                          0 -> word (~0.8 s)
//    2 word   smash cut on the stressed premise word to an MCU/ECU face, punch       word -> proof (~1.1-1.5 s)
//    3 proof  POV or insert that proves the premise (game UI, a screen)              proof -> face
//    4 face   a face in CU/MCU (the reaction), by 1.7 s if shot 2 was not a face     face -> t1
//    whip out of the hook into the story (the only whip besides the loop)
//  LONG (16:9): one held MS cold open pushing 1.2-1.9x over the question (or a spin reveal into the next shot),
//    then the teaser / flash-forward shots the episode adds itself.
//  OPENING({ t0 = 0, t1, word, proof, face, hero, wordShot, proofShot, faceShot, zoom, spin, tr })
//    hero / wordShot / proofShot / faceShot: SCENE options or lt => options (set, actors, on, size, ...); the beats
//    hook / hook_word / hook_proof / hook_face supply the camera. Times default to the measured medians:
//    word t0 + .8, proof word + .55 (1.1-1.5 s), face proof + .75. Returns [shot, ...]; warns when the timing
//    breaks the rules (first cut later than 1.4 s, no face by 1.7 s, fewer than 3 cuts in 3 s).
//    Long: { t0, t1, hero, zoom 1.6 (1.2-1.9), spin false } -> [one shot] with push = ln(zoom) / duration.
// =====================================================================================
function OPENING(spec = {}) {
  const t0 = spec.t0 ?? 0;
  if (FORMAT === 'long') {
    const t1 = spec.t1 ?? t0 + 4, zoom = clamp(spec.zoom ?? 1.6, 1.2, 1.9), dur = Math.max(.5, t1 - t0);
    const push = Math.log(zoom) / dur;
    return [beatShot('hook', t0, t1, (lt, t) => Object.assign({ push, pushMax: zoom }, _op_opts(spec.hero, lt, t)), { tr: spec.tr ?? (spec.spin ? 'smear' : 'cut') })];
  }
  const word = spec.word ?? t0 + .8, proof = spec.proof ?? clamp(word + .55, t0 + 1.1, t0 + 1.5), face = spec.face ?? proof + .75;
  const t1 = spec.t1 ?? face + .9;
  const out = [beatShot('hook', t0, word, (lt, t) => _op_opts(spec.hero, lt, t), { tr: 'cut' })];
  const hasProof = spec.proofShot !== undefined, hasFace = spec.faceShot !== undefined;
  out.push(beatShot('hook_word', word, hasProof ? proof : (hasFace ? face : t1), (lt, t) => _op_opts(spec.wordShot || spec.hero, lt, t), { tr: 'cut' }));
  if (hasProof) out.push(beatShot('hook_proof', proof, hasFace ? face : t1, (lt, t) => _op_opts(spec.proofShot, lt, t), { tr: 'cut' }));
  if (hasFace) out.push(beatShot('hook_face', face, t1, (lt, t) => _op_opts(spec.faceShot, lt, t), { tr: 'cut' }));
  out[out.length - 1].tr = spec.tr ?? 'whip';
  const cuts = out.filter(s => s.start > t0 && s.start < t0 + 3).length;
  const firstFace = Math.min(word, hasFace ? face : Infinity) - t0;
  if (word - t0 > 1.4) console.log(`OPENING: first cut at ${(word - t0).toFixed(2)} s (reference 0.33-1.4 s, median 0.82)`);
  if (firstFace > 1.7) console.log(`OPENING: first face at ${firstFace.toFixed(2)} s (reference: a CU/MCU face by 1.7 s)`);
  if (cuts < 2) console.log(`OPENING: ${cuts + 1} shots in the first 3 s (reference 3-4)`);
  return out;
}
const _op_opts = (x, lt, t) => Object.assign({}, typeof x === 'function' ? x(lt, t) : (x || {}));
