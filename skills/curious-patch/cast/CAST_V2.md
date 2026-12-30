# Curious Patch: Cast v2

This folder holds the new cast, designed from a frame-by-frame study of the 13 competitor Shorts in `refrence_videos/`. It is separate from the old engine (`engine/web/rig.js`), so nothing that already renders changes. To use it in episodes, wire `cast.js` into `engine/web/` as the next step.

## Files

| File | What it is |
| --- | --- |
| `cast.js` | The rig. `CP.draw(ctx, {id, x, y, s, pose, face, t})` and `CP.drawDog(...)`. Canvas 2D, no dependencies. |
| `sheets.js`, `sheet.html`, `render.js` | Sheet layouts and the Playwright renderer. |
| `out/00_competitor_vs_ours.png` | Each competitor character cropped from the real frames next to ours, with the outfit colour swap. |
| `out/01_family_lineup.png` | The family lineup, 4K. |
| `out/02_friends_world.png` | Friends, rivals, h0llow and the noob crowd, 4K. |
| `out/03_model_NN_<id>.png` | One model sheet per character: hero pose, 12 expressions, 5 poses, palette, identity notes. |
| `out/04_expressions.png` | All 17 faces on the five main characters. |
| `out/06_face_closeup_qa.png` | Face close-ups for checking eyes, brows, mouths, hair and skin. |
| `out/05_color_psychology.png` | The colour rules and the research behind them. |
| `out/solo/<id>.png` | Transparent single-character PNGs. |
| `../analysis/tools/` | The OpenCV tools: `find_faces.py` (finds close-ups), `palette.py` (k-means colour scrape), `map_board.py` (board 00). |
| `../analysis/palette/palette.jpg` | The measured competitor palettes. |

## v5 construction (faces, hair, palette: still current; body superseded by v7 below)

v5 keeps the approved v4 colours, clothing, emblems, props and API, and rebuilds the face and body construction from competitor measurements (`.work/v5/notes.md`). `u` is the head width. v4 was overwritten with no backup; its code exists only in the chat where it was pasted. v2 and v3 backups are in `.work/cast_v2_backup/` and `.work/cast_v3_backup/`.

**Body.** One blocky build for everyone. Kids are the same blocks scaled down overall with `BUILD[build].k`, not squashed: the competitor's sister measures a 1.03u square torso. Only the baby is stubby. Arms hang behind the torso unless a pose sets `front: true`.

| Build | k (overall scale) | torso w | torso h | arm w | leg h | Measured from |
| --- | --- | --- | --- | --- | --- | --- |
| adult | 1 | 1 | 1 | .48 | .96 | |
| dad | 1.04 | 1.06 | 1.06 | .48 | .94 | v10, torso 1.09 x 1.14u, legs 0.95u |
| mom | 1 | 1 | .98 | .46 | .94 | v12/f_040, torso 1.04u, legs 0.98u |
| elder | .98 | .98 | .94 | .45 | .82 | |
| kid | .94 | 1.06 | 1 | .50 | .94 | v01/f_020, torso 1.10 x 1.09u, legs 1.03u |
| small | .82 | 1.02 | .95 | .48 | .86 | v03/f_093, sister head 0.82 of adult |
| baby | .62 | .88 | .70 | .42 | .42 | v03/f_093, baby head 0.59 of adult |

**Face.** No ears and no noses, as in the competitor.
- Head: rounded square, corner radius 0.27u. The competitor's chin corners measure 0.25 to 0.3u (v10/f_110, v01/f_020).
- Kid eyes: white with a thick dark ring, radius 0.135u, centres at ±0.19u.
- Adult eyes: solid dark ovals, 0.064u x 0.104u radii, with a big upper catchlight.
- Brows: thick rounded strokes.
- Mouths: wide D shape with a white teeth band and a tongue.

**Skin.** The audience is mostly India (37 %), the US (20 %) and the Philippines (7 %), so nobody has Roblox-white skin. Pip, Mina, Bean, Mom and Zoe share the warm peach `#EFC6A7` (shade `#D49E7D`). Dad is a deeper tan `#DDA880`, Nana `#EEC8AC`, Pops `#E4BC9B`, Ms. Bloom honey `#CD9469` and Leo brown `#A66C49`.

**Hair.** A helmet wider than the head, with side flaps, drippy U-lobe bangs and lighter wavy texture strokes. Pip's bowl flaps hang to about 0.66 of head height, past the eye line, as in v01/f_020.

**Dad.** No beard. He has a low, softly domed flat-top (hairline about 0.21 of head height, one forelock scallop, sideburn flaps to half the face) and a plump two-lobe moustache. His face matches v10/f_110: grin about 0.6u wide, blush at ±0.35u, brows 0.26u long. Pops keeps a white moustache and goatee.

## v7 build (current body)
Rebuilt against the client's reference frames `.work/v7/ref/L6_427.png` (Dad CU) and `L5_81.png` (Dad MS with hammer), plus
v12 f_112 / f_040 for Mom. Faces, hair shapes, palette, skin tones, HEAD_R 0.27, Mom's size, the API and every pose are kept.
Board: `.work/v7/char_before_now.jpg` (REFERENCE | BEFORE v6 | NOW), lineup `.work/v7/char_lineup_now.png`, every pose on
Pip, Mom and Dad `.work/v7/char_poses_now.jpg`. Dev sheets: `_ref` (and its parts `_ref_dadcu`, `_ref_dadms`, `_ref_mom_ms`,
`_ref_mom_cheeks`, `_ref_lineup`), `_poses`, `_brows`.

| Measured on the reference (OpenCV masks, `u` = head width) | value | v7 code |
| --- | --- | --- |
| sleeve width (inside outline + one line) | 172/321 px CU, 125/234 px MS = 0.55u | `BUILD.aw`: adult .52, dad .54, mom .49, kid .53, small .51, elder .49, baby .44 |
| hand = one skin block, same width, flush, straight cuff | hand 125-126 px = sleeve 125 px | `armWithHand()`: skin block w x 0.77w drawn over the sleeve end |
| hand height / arm width | 93-94 / 125 = 0.76 | `ARM.hand` .77 |
| corner radius | ~0.15 arm width | `ARM.r` .15 (sleeve, hand, legs) |
| arm length vs torso | arm 1.10u = torso 1.10u, top ~0.05u above the torso top | `geo()`: top 0.04u above torso, end 0.06u below the hem (`ARM.lift`, `ARM.extra`) |
| rest A angle | 0.1-0.24 rad | idle 0.12 (cast and motion `_P0`) |
| line width | 11 px / 332 px, 7 px / 241 px | `lw` = 0.03u (was 0.026u) |
| outline colour | #7CBCEB -> #33466B, #EDC9A9 -> #60453C, #624835 -> #341E1C, #415373 -> #242348 | `inkOf(fill)`: L = clamp(0.55 L, .13, .31), S .2-.4, hue nudged to the shadow side |
| fill | sleeve L .72 top -> .66 low, flat; streak +0.33 alpha white | `body()`: ramp +.025 / -.045 L, no side band; `gloss()` alpha .35 |

- **Arms.** One rounded sleeve block, then one skin block exactly as wide, on the same axis, its straight top edge the cuff line
  (outlined in the skin's own ink, as in L6_427). Dad's short polo sleeves: the skin block is forearm + hand (52 % of the arm),
  still one flush block; his watch is a flush band on that block. Foreshortening (`sL`/`sR`) shortens the sleeve, never the hand.
  A wrist turn (`wL`/`wR`) rotates the hand block at the cuff. Soft elbows (`jointLimb`) keep the same flush hand, and the elbow cap
  is drawn under the hand. `hold.under: true` puts a prop between the body and the hand so the hand grips it.
- **Outlines.** `inkOf()` on arms, hands, legs, shoes (the shoe part of a leg is re-stroked in the shoe's ink), torso and every
  panel/seam/button on it, head skin, hair, hair accessories, Button the dog. Face features (eyes, brows, mouth, moustache,
  goatee), emblems and glasses stay near-black `INK`.
- **Gloss.** Arms: a cap bar at the top, one long streak 0.1w x 60 % of the sleeve, a thin one beside it. Legs: the two streaks.
  Torso: a long thin streak near the left edge plus a hairline one. Hand: one small soft spot. Head: one soft cheek streak
  (L6_427). Hair: near-flat ramp, tinted outline, the v5 wave strokes unchanged.
- **Brow fix.** The `down` and `worried` brow rotations had swapped signs (angry showed raised inner ends, worried/sad/cry showed
  lowered ones). Fixed in `drawFace`; `_brows` is the regression sheet. Nothing else in the face code changed.
- **Motion (engine2/web/motion.js).** Rigid style keeps wrist turns. Acting layers in `ACT.eval`: emotion beats (`ACT.EMOTE`,
  body roll ~7 deg, head ~14 deg, snap-in with overshoot, side alternates per face change), sentence beats (`ACT._beat`: one
  held gesture + tilt + lean per sentence or 1.7 s, from the speaking ranges; `talk` uses the same), shock hands to the cheeks
  for 1.4 s on idle actors (`spec.react: false` opts out), idle weight shift. Lip sync `ACT.mouthAt(spec, t, face)`: 10 Hz,
  never the same shape twice in a row while voiced, face-aware sets (`ACT.MOUTHS`). New clip `shock`; `cheeks` stands the
  hands upright on the cheeks (v12 f_040). Opt-outs per actor: `emote: false`, `gesture: false`, `react: false`.
- **Backup** of the v6 body: `.work/v7/before/cast.js`, `.work/v7/before/engine_web/motion.js`.

## Rebuild

```bash
# from the repo root
for f in refrence_videos/*.mp4; do ...; done          # frames: see analysis/tools/find_faces.py header (2 fps into .work/frames/vNN)
cd skills/curious-patch/cast && NODE_PATH=../../../kit/node_modules node render.js
cd ../../.. && kit/.venv/bin/python skills/curious-patch/analysis/tools/map_board.py .work/frames skills/curious-patch/cast
```

## What the competitor does, measured

- **Body:** blocky Roblox build. The head is a rounded square about as wide as the torso, roughly 1/3 of total height. Arms and legs are plain rectangles.
- **Line:** (v5 note, from the shorts) a thick, warm near-black outline (about 4 to 5 px at 720p), with flat fills and one darker cel shade on the right side of each block. The long-form frames Sparsh picked (L5/L6) use tinted outlines instead; v7 follows those.
- **Faces:** big glossy eyes with two white highlights, pink blush on every character, and brows that do most of the acting. Effects include tears that pool or stream, anger marks, sweat drops, and star or heart eyes.
- **Colour:** each character has one saturated outfit colour (k-means on the frames): hero red `#E5503E`, mom lavender `#C09BD6`, sister pink `#E489C3`, dad sky blue `#84C8D6`, friend green `#4ACB5C`, teacher teal `#3EC39D`. Backgrounds are cream and pastel, so the characters stand out.

## Our cast: same roles, new look

| Ours | Competitor role | Their colour | Our colour | What changed |
| --- | --- | --- | --- | --- |
| Pip | hero kid | red + white bolt | cobalt `#2F6BFF` + gold patch | ginger hair with a cowlick, freckles, navy pants |
| Mina | little sister | pink hoodie | sunshine `#FFC62E` | strawberry emblem, berry bobbles, pink leggings |
| Bean | baby | baby blue | mint `#3EE0B4` | sun badge, pacifier |
| Mom | mom | lavender + pearls | coral `#FF5E7E` | auburn bun, gold scrunchie, heart locket, duck slippers |
| Dad | dad | sky-blue polo, moustache | kelly green `#22C46E` | dark flat-top, moustache (no beard), gold watch, striped socks |
| Nana | grandma | rose cardigan, grey bun | lilac `#B794FF` | silver curls, gold glasses, flower brooch |
| Pops | grandpa | mustard cardigan | teal `#14B8A6` | bald with tufts, orange flat cap, goatee, bow tie |
| Button | family dog | golden beagle | cream + caramel patch | cobalt collar with a star tag |
| Leo | best friend | green hoodie, blue cap | tangerine `#FF8A1F` | grape LVL cap, lime headphones |
| Ms. Bloom | teacher | teal cardigan, red glasses, bun | grape `#8B4DFF` | black bob, sunshine glasses, apple brooch |
| Zoe | UnicornQueen7 | pink hair, rainbow tee | magenta `#FF3DA5` | aqua space buns, star jacket |
| h0llow | none (new) | none | night `#2E2B4A` | faceless hood, glowing eyes, glitch print |
| Noob | noob crowd | yellow/blue/green | same | Roblox's own default look, kept on purpose |

## Colour rules (why it hooks kids)

1. **Bright figure, soft ground.** Characters use 70 to 90 % saturation and 85 to 100 % brightness. Rooms stay pastel at 10 to 35 % saturation.
2. **Complementary pairs in two-shots.** Pair Pip (cobalt) with Mina (sunshine) or Leo (tangerine), and Mom (coral) with Dad (green).
3. **Warm for energy, cool for trust.** Warm colours go on the attention-grabbers. The hero is cobalt, with a gold patch on his chest as the focal point.
4. **Baby-schema faces.** Big head, big low-set eyes, blush, no nose. These cues read as cute within a split second ([Glocker et al. 2009](https://www.med.upenn.edu/csa/assets/user-content/documents/BabySchemainInfantFacesInducesCutenessPerceptionandMotivationforCaretakinginAdults.pdf)).
5. **Saturated, not neon.** Children prefer saturated colours to greyish ones ([Imaging.org 2003](https://www.imaging.org/common/uploaded%20files/pdfs/Papers/2003/PICS-0-287/8555.pdf)), but appeal drops past a certain range ([Chen et al. 2023, Frontiers in Psychology](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1205213/text)). Keep large areas a step under full neon.
6. **Tinted ink.** Body outlines are a dark shade of their own fill (`inkOf`, v7); face features use the warm near-black `#2A1F24`.

Research findings above are paraphrased from the linked sources.

## API

```js
CP.draw(ctx, { id: 'pip', x, y, s: 200, pose: 'wave', face: 'grin', t });
// poses: idle wave cheer point shrug hips think run hug jump sit cross  (or {aL aR eL eR wL wR sL sR lL lR kL kR front overHead sit})
// hold: { hand: 'R', draw: (ctx, armW, u, lw) => ..., front, under, follow }   CP.inkOf(fill) -> tinted outline colour
// faces: happy grin laugh shock sad cry angry smug love starry sleepy wink worried scheme dizzy blank smile
CP.draw(ctx, { look: Object.assign({}, CP.CAST.pip, { shirt: '#FF3B5C' }), ... });   // one-off outfit
CP.drawDog(ctx, { x, y, s: 200, face: 'happy', t });
```

## v8: arms, eyes and tears
- **Arm hinge.** The arm turns about the torso's top corner (`CP.shoulder`), so arm and chest do not overlap
  when hanging or swinging out. Raised high it hinges on the outer corner; reaching across the body, on the centre.
- **Sleeves.** Every character, Dad included, wears a long sleeve that stops at a straight cuff before the hand block.
- **Eyelids.** `face.lid` `'sad'` (outer corner down) or `'angry'` (inner corner down); `lidK` sets how far.
- **Tears.** `tears: 'well'` (brimming, one slow tear) or `'stream'` (both cheeks). Wet catchlights, a water line in
  the eye, a rim on the lower lid, drops that form, run and fall. Animated from `t`. Faces: `sad`, `cry`, `sob`.
- **No stickers by default.** `angry` no longer draws the vein mark; `sweat` is one small drop on the temple.
