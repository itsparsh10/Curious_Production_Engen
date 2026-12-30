# Curious Patch Visual Bible (V16)

Measured from **425 labelled competitor shots** in 8 Shorts (`studio/library/S1-S8.json`, stats in `stats.json`).
Every rule below has a number behind it. `tools/check_plan.py` enforces the starred ones (★).
Our cast, our sets and our designs stay original. We copy the method, never the art.

## 1. The one idea behind every shot

**One picture, one idea, one change.** Each shot shows a single readable thing (a face reacting, a hero object, a
screen, a place) and something visibly changes inside it within about 0.8 s. A frame where "a character stands in a
room while the voice explains" is a failed shot.

## 2. Shot vocabulary (how often the competitor uses each)

| Template | Share | Use it for |
|---|---|---|
| `ms` (waist up) | 15 % | default storytelling, dialogue |
| `full_body` | 13 % | whole-body gags: falling apart, tripping, carrying |
| `two_shot` | 12 % | two characters, cause and reaction in one frame |
| `giant_face` (head ≥ 60 % of width) | 8 % | the big reaction, the power reveal, the joke landing |
| `screen_ui` (phone, app, game screen) | 7 % | facts, numbers, notifications, trades |
| `wide_establish` | 6 % | a new place, a crowd, the DAY card |
| `mcu` (chest up) | 6 % | emotional lines |
| `insert_object` | 6 % | the hero object: the egg, the button, the melted ice cream |
| `face_cu` | 5 % | reactions, listening |
| `group` | 4 % | family reactions, the whole class staring |
| `pov_hands` (hands at the bottom corners) | 3 % | holding a tablet / phone / test paper |
| `title_card`, `showcase` | 3 %, 2 % | DAY title over a place; an item on a radial burst |
| `ots`, `transformation`, `split_screen`, `high_overview`, `low_angle`, `crowd_ews`, `chase_track` | 1-2 % each | spice: use each when its meaning fits, not as decoration |

★ Use at least 11 templates in a 55 s Short (competitor 11-16). ★ Never three of the same in a row; back-to-back
repeats on at most 25 % of cuts (competitor median 18 %). ★ Face close-ups 8-35 % of shots. ★ Inserts, screens and
showcases at least 12 % (competitor 17 %).

## 3. Camera angle

- **Eye level and front-on is the house angle** (77 % of all shots). The competitor does *not* use many angles. Its
  variety comes from **size** (giant face ↔ wide) and **subject** (face ↔ object ↔ screen), not from tilting the camera.
- **High angle (9 %)** = the game world establishing shot and "smallness". Every in-game DAY card is high.
- **POV (7 %)** = looking down at a device or a desk, the character's block hands in the bottom corners.
- **Dutch (3 %)** and **low (2 %)** are rare in the competitor. **V15 shoots everything level** (section 12): the
  engine draws no keystone and no roll; `low_angle` / `high_overview` are a lower or wider level camera.
- Rule: an angle must mean something. Never change angle "for variety".

## 4. Camera motion (measured)

- A slow **push-in on about 2 of 3 shots** (house: 4-10 % per shot). Static shots only last under 0.5 s.
- **Zoom punches land on the stressed word**: the punchline, the number, the comic word.
- **Big in-shot zooms replace cuts**: 1.8-2.5x pushes from a medium shot into a face on the turn of a line.
- Shake only on impacts (8 % of shots). Never a white flash.
- No rotated settle-ins in V15 (the frame stays level).

## 5. Backgrounds: how the competitor designs a place

**The recipe (every room they build follows it):**
1. **Back wall**: one strong flat colour + a simple pattern (stars, gingham, stripes, dots). A window with a view.
   2-4 readable wall objects that say what the room is (a scoreboard says gym, a chalkboard says class).
2. **Midground**: the room's signature furniture against the wall (bed, fridge, bleachers, lockers).
3. **Cast plane**: the characters, front-on.
4. **Front piece** ★: an object between the camera and the cast (desk, counter, bed edge, table with a cloth,
   coffee table) that hides their legs and fills the bottom 20-35 % of the frame. **60 % of competitor shots have one.**
5. **Blurred foreground** (optional): a plant, a toy chest, a fence, cropped at the frame edge.

**Rules:**
- ★ **One place per day, about 9-10 real places per Short**, roughly one new place every 6 shots. A home hub may
  return, but ★ no place holds more than 45 % of shots and ★ no run longer than 13 shots in one place.
- **Re-dress, don't rebuild**, when time passes: the same kitchen re-lit for sunset or night, coins piling up, cobwebs.
- **Readable in one frame**: big shapes, few objects, each one telling you where you are. Detail is not quality.
- **Abstract backdrops** (5 % of shots: radial bursts, swirls, dots) for reveals, rewards, giant faces and showcases.
  Gold for money and winning, purple for rare or magic, red for danger, blue for cool or speed.
- **Colour separation**: the character's identity colour must contrast with the wall behind their head
  (Pip's cobalt never on a blue wall; Mina's yellow never on a yellow wall).
- ★ A place used in an earlier episode cannot return unless it is a declared `home` set.

## 6. Character acting

- **Faces do the acting; bodies stay blocky.** Snap from one extreme face to the next with no in-between
  (shock → star eyes → smug half-lids). Use the extremes: `jawdrop`, `scream`, `rage`, `greed`, `lovestruck`,
  `starstruck`, `busted`, `smugmax`.
- **Body acting is a few big verbs**: arms up cheer, fall apart, run, recoil, point, present an object up high.
- **Emotion symbols** (22 per 100 shots): sweat, anger vein, `!`, `?`, sparkles, hearts, music notes, tears.
- **Every hero object is held up near the face** so face and object read together.

## 7. Graphics and VFX

- ★ **A graphic on at least 75 % of shots** (competitor median 80 %). Per 100 shots: UI panels 33, counters 30,
  emotion symbols 22, label tags 14, comic words 10, DAY cards 10, nameplates 10.
- **A persistent counter** carries the story number (RESPAWNS, ROBUX, EGGS STOLEN) and rolls on every gain.
- **DAY cards are written over the first shot of the new place**, never on a separate black card.
- ★ **VFX on at least 45 % of shots** (median 55 %), and **light**: sparkles 24, glow 15, rings 15, shake 8,
  sunburst 6, speed lines 5 per 100 shots. Save the full stack (confetti + sunburst + shake) for the one payoff.
- **Comic words land on the stressed word**, top third of the frame, never over a face or a caption.

## 8. Captions

- 1-2 words, Lilita One about 120 px, white with a dark stroke, one keyword coloured by meaning, at 64.5 % of the height.
- Never over a face, a hero object or UI. Inserts move the caption to 77 %. Never below 85 % (the Shorts title bar).

## 9. Structure (where shots go)

Purpose mix: escalation 25 %, setup 16 %, joke 15 %, payoff 11 %, reaction 9 %, reveal 7 %, cta 5 %, hook 5 %.
★ 3+ cuts in the first 3 s, a face by 1.7 s, five days in five places, a mid-roll subscribe gag at 54-66 %, a comment
CTA near 87 %, a rewind that lands exactly on frame 0.

## 10. EDITING (376 labelled competitor cuts, `library/cuts/`, `library/edit_stats.json`)

**The picture follows the voice.** 87 % of cuts show, right after the cut, the thing the voice is saying at that
moment ("Dad" → Dad, "Roblox" → the game screen, "one hour" → a clock). Cuts are triggered by a content word (36 %),
a sentence start (24 %), a reveal (15 %), a speaker change (9 %). Almost never by movement alone (5 %).

**Where a cut lands (★ checked):**
- On the noun / verb / number the next picture shows, often mid-sentence (only 21 % of cuts fall on a sentence start).
- ★ Never on a small word ("the", "a", "of", "your") mid-sentence.
- The picture arrives **one frame before the word** (median −1.0 frame; 48 % of cuts are early). The compiler does
  this automatically (`edit.lead`, default 1 frame): write `start` on the word itself.
- About 2 cuts per sentence and 2 words per shot. 22 % of shots carry no words (reactions and inserts in the pauses).

**What a cut does (the relation between two shots):** 94 % are hard cuts.

| Relation | Share | Next shot lasts | Use |
|---|---|---|---|
| new place | 21 % | 1.27 s | each day: a hard cut on "Day", the DAY title over the live shot |
| size in (closer, same subject) | 19 % | 0.80 s | cut into the face on the key word |
| to insert (object, screen, hand) | 14 % | 0.75 s | prove the claim; then cut **back to a face** (the most common pair) |
| size out | 11 % | 0.90 s | show the result or the room |
| same frame, new state | 8 % | 0.50 s | jump cut for a time jump or escalation (a counter, egg → pet) |
| from insert | 8 % | 0.85 s | back to the face reacting |
| reaction | 7 % | **0.45 s** | in the pause after a reveal or a number, never over new information |
| reverse (speaker ↔ listener) | 7 % | 0.93 s | dialogue, one shot per phrase |

★ New place on at most 40 % of cuts (stay 3-6 shots in a place and cut inside it). ★ Size changes on at least 15 %.
★ Inserts on 6-30 %. Same-frame cuts at most 30 %.

**Size jumps:** small 57 %, big 27 %, none 16 %. Keep the subject in the same part of the frame across the cut
(75 %), so the eye does not have to search. Big jumps are for emphasis words and day openings.

**Rhythm:**
- Median shot 0.81 s. ★ Median 0.55-1.15 s. ★ No more than 10 % of shots over 2.6 s unless something moves inside
  them (`"hold": true`: a counter rolling, a long push into a face, a chase).
- **Bursts:** lists and action are cut one shot per phrase, 0.1-0.5 s each (6 cuts in 2 s for the winning run).
  About 20 % of shots are under 0.5 s.
- **Holds are earned:** a 2-4 s shot only when the camera pushes or an action plays inside it.
- Shot A's action finishes before the cut (82 %); cut mid-action only when shot B is the result.

**Camera inside a shot (the engine does this; do not fight it):** push-in on 60 % of shots, settle-in only on 11 %
(entries), punches on 39 % of shots at a small size, with one big punch on the joke word. Shake on 11 % (impacts only).
Our EP03 measured settle-in 65 %, punch size 7.6 and shake 29 %: too much. The studio now calibrates these.

## 12. V15: flat camera, storybook rooms, silent picture, OpenCV layout
**Camera.** Measured: 86 % of competitor shots tilt 2° or less, 96 % 5° or less; 77 % are eye level and front-on.
V15 is level on every frame: no dutch, no keystone, no rotated settle (the layout gate fails any roll over 0.5°).
In V15 rooms the body shots are framed by rule: the floor line at 80-90 % of the height, the cast centred, the
room filling the frame (wide 1.0x, group 1.12x fit to the cast, full body 1.4x, two-shot 1.45x).

**Rooms (sets_v15.js).** Every V15 place is a palette plus parts, drawn in a clean storybook style: soft top light,
an ink outline, no stitches, no sheen. What makes a competitor room read, and what V15 builds in:
1. A high-key pastel wall with a quiet pattern (dots, stars, stripes) and a white trim line.
2. A band on the lower wall: white tiles in a kitchen, wainscot in a living room or class.
3. One big window with a cheerful view (sky, sun, clouds, trees, a picket fence, flowers, a doghouse).
4. 3-6 wall objects that name the room; one signature furniture piece; a front piece over the legs.
5. Light: a window glow on the wall, a darker ceiling edge, a soft shadow where wall meets floor, contact shadows.

**Colour psychology (the 60-30-10 rule).** Children's animation keeps big areas light and soft and saves strong
colour for what matters, so faces and the hero object pop. 60 % of the frame is pastel wall and floor, 30 % the
furniture in the palette's middle colours, 10 % the accents. Pick the palette by the beat's feeling
(`palettes.json` gives each palette's mood): mint and sky blue calm, butter yellow cheers, peach and coral warm,
lavender soothes, plum and gold mean a secret or treasure, red is alarm (one beat only). Measured targets (OpenCV,
1275 competitor key frames): saturation 112, brightness 192, 21 % strongly coloured pixels. The character's own
colour must contrast with the wall behind them.

**Sound.** The picture is silent: no music, no SFX, no step sounds. The deliverable carries the recorded voice only
(`"sound": "off"`, the default). `silent.mp4` is the picture alone.

**OpenCV layout gate (studio.py layout, layout_qa.py).** Every shot is rendered once complete and once with each
layer hidden; the differences are element masks. The sheet `review/layout_sheet.jpg` outlines the cast (cyan),
faces (yellow), front piece (green), props (magenta), captions (white), UI (orange) and graphics (red). FAIL:
bodies overlapping over 12 %, a face covered (by another character, the front piece, text, UI, an opaque effect or a
prop), eyes or mouth out of frame, a caption on UI or a graphic or under 85 % of the height, any camera roll.

**Scorecard (scorecard.py): 10 assessments, all must pass before the scenes go to the person.** 1 flat camera ·
2 camera motion (push 50-78 %, settle <= 15 %, shake <= 12 %) · 3 overlap · 4 faces clear · 5 text and graphics
(graphics >= 75 %, VFX >= 45 %) · 6 depth (front piece >= 45 % of room shots) · 7 colour · 8 background detail
(whole-frame edge density .04-.09; competitor .047) · 9 editing rhythm · 10 variety.

## 13. V16: acting, consequence, framing (measured: .work/v16/report, reels/ep03_v16/v16_package/compare.md)
Measured on the 8 competitor Shorts with the same OpenCV tool and the same visual labels used on our renders.
- **Pace:** 61 shots / min (39-71), median 0.81 s, 28 % of shots under 0.5 s and 6 % over 2.5 s: fewer cuts than V15
  (82 / min) but a wider spread: bursts AND earned holds.
- **Who is in the frame:** two or more characters in 34 % of shots; face close-ups 17 %; inserts / screens 15 %.
  A theft, a power and a reaction are shown with both characters in one frame.
- **Acting:** a visible body action in 60 % of shots, an expression change inside the shot in 54 %, two or more in
  16 %, an extreme face in 19 %, star / symbol eyes in only 4 %, unmotivated tilt in 0 %. A listener reacts in 34 % of
  two-character shots. Frozen shots (only camera / text move) 15 %.
- **Openings and endings** (.work/v16/labels/open_end.md): frame 0 is the premise object in the home place with the
  camera already moving (8 of 8); first cut 0.75-1.2 s; a face by 1.8 s; the comment card sits over a warm two-shot held
  2.1-3.2 s; a 0.9-1.0 s rewind lands on the frame-0 composition.
- **Engine (V16 plans, "v16" in studio.json):** stability caps (no idle head tilt), beats (`cast[].beats`), effects with
  a target (`effects`), listening (automatic looks and delayed reactions), object handoff and follow, hand inserts,
  subject-aware framing that holds from the shot start, no punch / cut-in on two-character shots, no recipe shake.
- **Gates:** check_v16.py (plan), layout_qa.py (OpenCV), acting_qa.py (engine trace), tests/v16 (regression).

## 11. What this bible is not

It is not a list of competitor scenes to remake. The library shows *how* they build a frame; every place, prop,
gag and colour in our episodes is designed new for our story and our cast.

## 14. V17: light, depth and our own colour (measured on 466 competitor shots, one per detected shot)
**Why the V16 picture looked flat.** It passed all 10 checks because none of them measured light or depth.

| Measure (OpenCV, 540x960, median) | competitor | V16 before | V17 |
|---|---|---|---|
| dead-flat pixels | 0.52 | 0.60 | 0.52 |
| soft shading | 0.133 | 0.089 | 0.168 |
| diagonal edges in the lower 30 % (perspective, round shapes) | 0.22 | 0.14 | 0.23 |
| brightness (V) | 185 | 199 | 187 |

The causes: flat fills with no light; a full-width slab as the "front piece" that hid the floor; pale walls with no
darker ground; inserts and close shots that dropped the room.

**Colour psychology we use (our hues, not theirs).** Three value steps in every room: the window is the lightest,
the upper wall carries the feeling, the lower wall and floor ground it. Warm means safety and belonging (apricot
living room, butter hall). Cool fresh means morning (sea glass kitchen). Orchid over plum is wonder (bedroom).
Tangerine over berry is mischief (den). Sage over pine is quiet (library). Indigo with gold is a secret (vault).
Ember red is alarm and lasts one beat. The wall behind a character must differ from the identity colour (Pip cobalt,
Mina yellow, Mom pink, Dad green), and the lower wall must not share a hue with the furniture in front of it.
