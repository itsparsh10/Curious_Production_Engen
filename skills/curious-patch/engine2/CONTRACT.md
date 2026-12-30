# Patch Studio engine v2: module contract

Read this before you write or change any engine module. Every module is a plain browser script
(no imports, no build step) that adds globals. Load order in a reel's `web/index.html`:

`episode.js, words.js, amp.js, core.js, cast.js, motion.js, cam.js, light.js, sets_base.js, sets_home.js, sets_world.js, fx.js, ui.js, shots.js, comp.js`

## Hard rules
1. **Pure function of time.** Everything you draw depends only on the arguments (`t`, options).
   No `Math.random()`, no module-level state that changes between frames, no `Date`. Use `rng(seed)`,
   `hash1`, `noise1`, `fbm1` from core.js. Any frame must render correctly on its own, out of order.
2. **Both formats.** `W x H` is 1080x1920 (short, 9:16) or 1920x1080 (long, 16:9). Never hard-code
   1080 or 1920. Use `W`, `H`, `CX`, `CY`, and `U` (1 at both sizes) for line widths and sizes.
3. **House look.** Outlines are `INK` (#2A1F24), round joins, about `5*U` px for sets and props,
   `3-4*U` for small details. Flat fills with a soft top-to-bottom gradient (`panel()` in core.js), a light
   gloss streak on rounded objects, no hard black shadows. Pastel, low-saturation sets so the saturated
   cast stands out. Colours in `PAL` (core.js) or derived with `mixc/lighten/darken`.
4. **Performance.** A frame must render in well under 80 ms at full size. Cache nothing across frames
   that depends on `t`; cheap geometry is fine. Use `layer()` (an offscreen buffer) only for blur or masks.
5. **No competitor IP.** Our own cast (`CP`), our own set designs, our own UI. No real Roblox logos,
   no competitor usernames. Roblox-like is fine: blocky, studs, obby, lobby, avatars.
6. Every public function gets a one-line comment with its signature and options.

7. **Globals.** Each module owns one namespace and declares it so several files can extend it:
   `var SETS = window.SETS = window.SETS || {};` (same for `FX`, `LIGHT`, `UI`, `TRANS`). Private helpers
   go inside the file with a prefix (`_h_`, `_w_`, `_fx_` ...) so two files never define the same name.
   Do not edit core.js, cam.js, cast.js or another builder's file. If you need a helper, write it in yours;
   if you find a bug in a shared file, say so in your report.

## What core.js and cam.js give you
- `W, H, CX, CY, U, FPS, FORMAT, INK, INK2, PAL, TAU`, `FLOOR` (default floor line), `S0` (default character scale, 150*U)
- easing: `ease easeOut easeIn easeOut5 smooth backOut backIn elastic bounce linear`, `EASE[name]`
- `clamp lerp inv kf(t, [[t0,v0],[t1,v1,ease]]) mixv pop(t,t0,d) envl(t,t0,t1,a,r) pingpong`
- random/noise: `rng(seed)() -> [0,1)`, `hash1(n)`, `noise1(x,seed) in [-1,1]`, `fbm1`
- springs: `spring(t, x => target(x), {f, z})`, `jiggle(t, t0, f, z)`
- colour: `mixc(a,b,k) lighten(h,k) darken(h,k) rgba(h,a) hex2rgb`
- drawing: `rrect circle ellipse pathPts seg fillStroke(ctx, fill, lw, stroke) panel(ctx,x,y,w,h,col,{r,lw,flat,gloss}) text(ctx,str,x,y,size,fill,stroke,sw,font,weight,align)`
- fonts: `FONT` Montserrat (captions), `TITLE` Lilita One, `UIF` Fredoka (UI), `LUCKY` Luckiest Guy (comic words)
- `layer(ctx, {blur, alpha, tint, comp, post}, lc => {...})` offscreen buffer, `SCREEN(ctx)` resets the transform
- camera: `CAM.*`, `applyCam(ctx, cam, p)` with parallax depth `p` (0 fixed sky, .3 far, .7 back wall,
  1 subject plane, 1.3-1.8 foreground), `toScreen(cam, x, y, p)`, `CAM.blurAt(cam, p)` depth-of-field blur.
  `FRAMING[size] = { head, eye, top, arms }` per format (head width / W, eye line / H). A camera may carry `focX, focY` (zoom
  centre), `key, keyY` (keystone, applied by SCENE after the world: `CAM.warp`); `toView(cam, x, y, p)` gives the final screen
  point after the keystone, for anything drawn over the finished shot.
- **cam.tilt is not limited to -1..1.** High / low angles use tilt -2.2 / +2. A set that does its own projection must use the
  same parallax formula as `applyCam` (`tilt * H * .12 * (1 - min(p, 1.4))` and the `1 + tilt * .05 * (p - .5)` vertical scale)
  and cover the view `K.view(cam, p)` reports, so far layers never show an edge when they move.
- characters: `CP.draw(ctx, {id, x, y, s, pose, face, t, flip})` draws a cast member with feet at (x, y);
  `s` is the adult head width in px. At `s = 150*U` an adult stands about 470*U px tall. `CP.drawDog`.
  `CP.totalHeight(id, s)`, `CP.halfWidth(id, s, pose)`.

## Shots (stage.js, direct.js)
- `SCENE` draws the cast into its own layer when the shot has a `light` look or `mood`: the frame is graded, then the cast is
  laid back with `LIGHT.castLight` (at most 15 % tint). Sets and FX need nothing special; anything drawn in `world`, the set's
  `fg` and the OTS shoulder keep the full grade.
- SCENE anchors carry `halfW` (arm reach for the current pose), a `height` measured to the real drawn hair top (buns and
  pigtails included, drawn once per character and cached), and are corrected for sitting poses.
- Beat recipes are per format (`RECIPES[beat].short / .long`); `OPENING()` builds the first shots. See bible/08 section (f).

## World coordinates for sets
A set is drawn in world space. Unless the set says otherwise: the subject floor line is
`y = FLOOR = H * .82` for short and `H * .86` for long, world x runs about `-0.6 W .. 1.6 W` so the
camera can pan, and characters stand at `s = 150*U` on the floor line. A set function:

```js
SETS.livingRoom(ctx, cam, t, o)   // o: { time: 'morning'|'afternoon'|'evening'|'night', state, seed, ... }
  -> { floor, spots: { sofa: [x, y], door: [x, y], tv: [x, y], ... }, fg: ctx => { ...foreground... } }
```
The set calls `applyCam(ctx, cam, p)` itself for each depth layer it draws (sky p .1-.3, far walls .6-.8,
floor and furniture 1, foreground 1.3-1.8) and applies `CAM.blurAt(cam, p)` to layers away from focus
(use `layer()` with `blur`). The returned `fg` is drawn by the shot after the characters.
`spots` are world positions where characters stand or sit (feet point), so shots never guess.

## New environments
Creating a completely new set is allowed whenever a script needs a place no set covers. Follow README.md → "New environments", keep to the rules above, and add its tests.

## Testing
Register tests in `engine2/test/test_<module>.js`:
```js
TEST('sets.livingRoom.night', (ctx, t) => { const cam = CAM.base(); const S = SETS.livingRoom(ctx, cam, t, { time: 'night' }); applyCam(ctx, cam, 1); CP.draw(ctx, {id:'pip', x: S.spots.sofa[0], y: S.spots.sofa[1], s: 150*U, face:'grin'}); S.fg(ctx); }, { times: [0, 1], format: 'both' });
```
Run from `skills/curious-patch/engine2`:
`NODE_PATH=../../../kit/node_modules node tools/test.js sets. --format short` (and `--format long`).
It writes `test/out/<name>@<t>_<format>.jpg` and a labelled contact sheet `test/out/_sheet_<filter>_<format>.jpg`.
Look at the sheets and compare them with the competitor reference frames before you call a module done.

## Reference material
- Per-video production notes: `/.work/study/notes/S1..S8.md` (short-form) and `L1..L6.md` (long-form).
  Sections: 6 environments, 7 lighting, 8 FX, 9 UI, 10 captions.
- Contact sheets of every shot: `/.work/study/<ID>/sheet_NN.jpg`; 3 frames per shot in `keys/`.
- Source videos: listed in `/.work/study/index.txt`. Pull real frames with ffmpeg to check a detail.
- Measured norms: `/.work/study/norms.json`.
