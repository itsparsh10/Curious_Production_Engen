# Patch Studio engine v2
> **V11 note.** Start from `../SKILL.md`. Before building anything new, check `../capabilities/CAPABILITIES.md` (`tools/capabilities.py find <words>`). External recordings: `tools/voice_ingest.py` then `make.sh <episode> external` (no TTS). Protected files: `../LOCK.json`.

A 2D canvas engine for Curious Patch episodes in both formats: shorts (1080×1920) and long-form (1920×1080). Every frame is a pure function of time, so shots render in parallel.

- Rules learned from the reference videos: `../bible/07_FILM_GRAMMAR.md`
- Module contract: `CONTRACT.md`
- Working example: `reels/ep02_lava_room/` (`web/shots.js` uses every engine)

## Make an episode
```bash
R=reels/<name>; mkdir -p $R/web
# 1. script.json: lines as strings (narrator) or {"who": "mom", "text": "...", "pause": .3}
# 2. web/episode.js: const EPISODE = { format: 'short'|'long', speakerColors: {...}, rewind: { at, dur: 1 } }
bash skills/curious-patch/engine2/make.sh $R kokoro      # or: make.sh $R path/to/voice.mp3
# 3. write web/shots.js against the word timings (at('word', n), LINE(i)), then:
bash skills/curious-patch/engine2/make.sh $R             # renders, mixes, muxes and runs the QA gate
NODE_PATH=kit/node_modules node skills/curious-patch/engine2/tools/render.js stills 1,2.5,4   # from $R: quick stills (or: stills shots = one per shot)
```
v10.1: make.sh is staged (prepare, validate-input, voice, align, direct, compile, storyboard, preview, review, render,
mix, validate, deliver) and writes `$R/status.json`; `STAGE=<stage>` stops after a stage; a failed QA stops the build
unless `QA_SOFT=1`. See ../SKILL.md.

## What each engine provides

| Engine | File | Main calls |
| --- | --- | --- |
| A. Character | `../cast/cast.js` (rig), `web/motion.js` | `ACT.make(id, {x, y, do: [[t, clip, opts]], look, faces, speaks, hold})`, `ACT.draw` / `drawAll`. See the clip list below. |
| B. Environment | `web/sets_base.js`, `sets_home.js`, `sets_world.js` | Home and school sets: `livingRoom`, `kitchen`, `bedroom`, `backyard`, `street`, `schoolExterior`, `classroom`, `hallway`. Game sets: `patchPark`, `obby`, `lava`, `tycoon`, `hatchArena`, `voidServer`, `skyIsland`. Crowds: `CROWD.draw`. Buildings: `WORLDKIT.building`. Options: `time`, `blockify`, `damage`, `mess`, `break`, `glitch`, `level`, `freeze`, `sky` (giant face). `SPOTS(name)` gives the stand and sit points. V13: `sets_vault.js` `SETS.eggVault` (secret treasure room: round vault door, four spotlit spool pedestals with nameplates and eggs, `alarm` 0..1 beacon, `door` 0..1; spots `center`, `ped0..3`, `pedTop`). |
| C. Camera | `web/cam.js` | Framing per format by head width and eye line (`FRAMING`): `CAM.frame(anchor, 'ECU'…'EWS', {side, angle})`, two-shot `frame2(a, b, {size})`, `rect`. Moves (all scale about the eye line, headroom kept at peak zoom): `push(cam, lt, rate, max)`, `settle`, `punch`, `impact`, `dolly`, `track`, `roll`, `shake`. Angles: `angle('high'\|'low')` = keystone (`CAM.keystone`, `warp`) + parallax tilt + placement; `toView` = world to final screen after the keystone. Depth: `dof` and `blurAt`. Also `POV` and over-the-shoulder (`SCENE {ots}`). |
| D. Lighting | `web/light.js` | Looks: `LIGHT.grade(ctx, 'morning'\|'afternoon'\|'evening'\|'night'\|'warm'\|'danger'\|'sad'\|'mystery'\|'hype')`, `gradeMix`, `emotion`. Lights: `screenGlow`, `pool`, `spot`, `godRays`. Shadows and edges: `contact`, `castShadow`, `rim`, `halo`, `reflect`, `backdrop`. Effects: `lightning`, `colorPulse`, `dayCycle`. |
| E. Motion graphics | `web/fx.js` | Particles: `FX.emit`. Effects: `confetti`, `sparks`, `smoke`, `poof`, `dust`, `fire`, `water`, `ice`, `explosion`. Rewards: `coins`, `reward`. Overlays: `symbol`, `speedLines`, `impactFrame`, `trail`, `word`. Character effects: `shatter`, `respawnBeam`. Others: `rings`, `sunburst`, `morph`, `rewind`, `splitScreen`. Transitions: `TRANS.*`. V13: `shield` (hex forcefield bubble, hit ripples, pop), `beam` (laser / energy beam), `cracks` (spreading glowing cracks), `motes` (ambient sparkles / dust so held frames keep moving). Props (`web/props.js`): `PROP.egg` (rarity, tape, dent, crack, red, beep, wobble, open + inside), `PROP.starNote`, `PROP.tongs`. |
| UI | `web/ui.js` | `UI.dayCard`, `chat`, `counter`, `nameplate`, `timer`, `meter`, `rules`, `gameHud`, `players`, `phone`, `videoPlayer`, `subscribeGag`, `commentSheet`, `tradeWindow`, `speedCheck`, `adminPanel`, `speech`, `label`, and more. V13: `rarityTag` (loot-drop badge COMMON..MYTHIC with stars and shine), `alarm` (pulsing red edges + hazard banner). |
| F. Production | `web/stage.js`, `web/comp.js`, `tools/` | Stage and compositor: `SCENE` (house recipe), shots, transitions, house push and punch on words, captions (meaning colours, face avoidance), rewind loop, cues. Tools: `tts.py` (Kokoro, a voice per speaker), `align.py` (word timings and lip-sync loudness), `audio.py` (43 SFX, mood-based music), `render.js` (parallel segments), `make.sh` (mux at −14 LUFS), `qa.py` (re-runs the OpenCV study on the render and compares it with the reference norms). |

**Formats never mix:** short = 9:16 = 1080x1920 (`EPISODE.format: 'short'`), long = 16:9 = 1920x1080 (`'long'`). `make.sh` prints the format and size first and stops on a picture of the other size; `qa.py` fails on it.

**Camera by story beat (the default way to shoot):** add `beat: 'hook'` (or `shock`, `joke`, `threat`, `power`, `sad`, `realization`, `triumph`, `chase`, `dialogue`, `day_card`, `transformation`, `cta`, ...) to a `scene({...})` with `on: 'pip'` (or `on: ['mom', 'pip']` for a two-shot), or use `beatShot(beat, t0, t1, lt => ({...}))`. `web/direct.js` then applies the measured recipe for the episode's format from `camera_recipes.json` (`bible/08_CAMERA.md` section f): shot size, angle (high on game sets for establishing shots, low for power / threat / triumph), push rate, settle (entries only), punch-ins on keyword words, impact zoom, shake, and the transition out (cut; whip only out of the hook and on the loop; poof for transformations; never flash). A `cam` given in the scene still wins. `day: 3` on a `day_card` writes the DAY title over that first shot of the new place. After editing `camera_recipes.json` run `python3 tools/recipes_js.py`.

**Opening:** `...OPENING({ t0: 0, word: at('NEVER'), hero, wordShot, proofShot, faceShot })` at the top of `SHOTS` builds the competitor's first 3 s for shorts (hero MS pushing 10 %/s, smash cut to a face on the premise word, POV/insert proof, reaction face, whip into the story); in long-form `OPENING({ t0, t1, hero, zoom: 1.6 })` is one held MS cold open pushing 1.2-1.9x.

**Light on the cast:** `light` and `mood` grade the set fully but light the characters only mildly (`LIGHT.CAST`: at most a 15 % tint, warm or cool, plus a rim). `castLight: 'graded'` on a scene restores the old full-frame grade.

**Motion style:** `EPISODE.motion = 'rigid'` (default) moves limbs like the reference: only from the shoulder and hip, hands are separate rounded blocks, hands reach the face by lifting the whole arm, and the arm draws over the face. `'soft'` adds elbow and knee bends.

**Look:** sets follow `ART_DIRECTION.md` (our Patchwork world), not the competitor's palette.

Character clips (v10.1: one version of each clip):
- `web/physics.js` (the physical layer, world-space feet and hands, planted-foot solve in cast.js): walk, run, jump (ceiling, soft surfaces), hop (one foot, soft supports), teeter, pickup, toss, lift (two hands), slip (on a visible loose object), explain, scratch, lookAround, doubleTake. Helpers: `PHYS.gait`, `jumpPlan`, `hopPlan`, `hopSink`, `slipObject`, `settle` (feet persist across clips), `ACT.timeline(spec)` (every contact / release / impact / land / step event), `ACT.stateAt`, `ACT.clipStart`.
- `web/motion.js`: idle, turn, fall, sit, stand, talk, wave, cheer, point, shrug, facepalm, cheeks, think, cross, hips, carry, reach (IK to a point), typing, hug, cry, scared, dance, victory, recoil, tremble, hold, stare, present, shake, nod.
- Props (`web/stage.js`, drawn with `web/props.js`): `props: [{ id, draw, w, at, grip | grips, grab: { by, clip, hand }, release: { into | to }, container }]` in a `scene`. See SKILL.md "Physical acting".
- Acceptance: `test/motion_suite/` (T1-T10) with `tools/suite.sh`, `trace.js`, `motion_qa.py`, `suite_sheets.py`, `suite_cues.py`, `suite_deliver.py`, `ui_counter_test.js`.

On top of the clips, every character also gets blinks, eye tracking, a 3/4 head turn, lip sync, personality, and blending with secondary motion.

Test sheets for every module: `NODE_PATH=../../../kit/node_modules node tools/test.js <module>. --format short|long`. Run this from `engine2/`; the output goes to `test/out/`.

## New environments
You have permission to create a completely new environment whenever the script needs a place that no existing set covers. Re-dress an existing set first (`time`, `mess`, `blockify`, `damage`, props) when that is enough.

To build one:
1. Write `SETS.<name> = (ctx, cam, t, o) => ({ floor, spots, fg })` in a new file `web/sets_<name>.js`. Declare `var SETS = window.SETS = window.SETS || {};` at the top, and add its `<script>` tag to `web/index.html` after `sets_world.js` (make.sh copies every `sets_*.js` file).
2. **Build interiors from the `SETKIT` helpers** in `sets_base.js`:
   - structure: `wall`, `floor`, `plane`, `window`, `door`, `win`
   - furniture: `sofa`, `table`, `chair`, `bed`, `desk`, `shelf`, `counter`, `fridge`, `stove`, `lockers`, `rug`
   - decoration: `lamp`, `plant`, `poster`, `frame`
   - effects: `mess`, `damageWall`, `damageFloor`, `morph`
   - outdoors: `house`, `building`, `tree`, `cloud`, `sun`, `moon`, `stars`, `skyFill`, `streetLamp`, `fence`, `car`, `bus`
3. **Build game worlds from `WORLDKIT`** in `sets_world.js`: `building`, `blockTree`, `cloud`, `island`, `block`, `pad`, `studs`, `egg`, `truss`, `sky`, plus `CROWD.draw` for people.
4. **Follow `CONTRACT.md`:**
   - Depth layers: sky at p .1–.3, back wall at .7–.85, floor at 1, a blurred foreground at 1.3–1.8.
   - Use `CAM.blurAt` for off-focus layers, `o.time` for the sky and lamps, and spots sized for characters at `S0`.
   - Use the house palette and ink outlines.
5. **Test it** in `test/test_sets_<name>.js` in both formats (`node tools/test.js sets_<name>. --format short|long`). Compare the sheet with the reference frames in `.work/study/<ID>/sheet_*.jpg` before using it in an episode.


## Scene review
`node tools/review.js` (run in a reel folder) checks every shot for characters overlapping, faces leaving the
frame, captions across a face and large eye-line jumps at cuts. It should report `0 with issues` before a render.
