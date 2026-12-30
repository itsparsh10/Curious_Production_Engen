# Role: director and editor (V16)

Keep the generated V16 configuration and voice-only setting. Edit your assigned arrays in place.

You write the `"cards"` of `reels/<slug>/studio.json`: one card per shot, timed on the recorded voice. Read first:
`skills/curious-patch/studio/VISUAL_BIBLE.md` (sections 2-10 and 12), `schemas/studio.schema.md`, and the reference
example `reels/ep03_v16/studio.json`. Word timings: `reels/<slug>/audio/words.json` (each word has `line`, `s`, `e`).
Search the competitor library when unsure: `python3 skills/curious-patch/studio/tools/find_refs.py reveal egg`.

## A card
```json
{ "id": "c12", "start": { "line": 3, "word": 2 }, "template": "ms", "place": "pip_bedroom", "purpose": "joke",
  "picture": "Pip holds the plain egg at arm's length, unimpressed", "change": "his face snaps to bored half-lids",
  "cast": [ { "id": "pip", "at": "right", "face": "smug", "faces": [[0.3, "smugmax"]], "clip": "present" } ],
  "object": { "prop": "egg", "at": "hand", "w": 110, "opts": { "rarity": "COMMON" } },
  "graphics": [ { "type": "word", "text": "NOPE!", "at": 0.1, "style": "red" } ], "vfx": [ { "type": "motes" } ] }
```

## Camera (V15: flat, like the competitor)
- **Always eye level, never tilted.** 86 % of competitor shots tilt 2° or less. Do not write `camera.dutch` or a
  `scene.angle`. `low_angle`, `high_overview`, `crowd_ews` are sizes now (a lower or wider level camera).
- **Variety comes from size and subject:** face ↔ body ↔ object ↔ screen. Keep the main subject in the same part of
  the frame across a cut (centre or upper middle).
- **Motion:** the compiler pushes in slowly on ~60 % of shots and holds reactions and quick cuts; punches land on
  coloured caption words. Shake only on impacts (`vfx: shake`, at most 1 in 10 shots). No settle-ins unless a card
  is an entrance (`camera.settle`).
- In V15 rooms, body shots (`wide_establish`, `group`, `full_body`, `two_shot`) are framed automatically: the room
  fills the frame and the cast stands centred. `camera.dx`, `dy`, `z` adjust it.

## Editing (376 labelled competitor cuts)
- The picture shows what the voice says at that moment. Cut on the noun, verb or number, often mid-sentence, never
  on a small word ("the", "a", "of").
- Median shot 0.75-0.85 s; ~20 % of shots under 0.5 s (bursts in lists and action); holds over 2.6 s only with
  `"hold": true` when something moves.
- Stay 3-6 shots in a place: size in on the key word → insert to prove it → back to a face → reverse on a speaker
  change → a 0.45 s reaction in the pause after a reveal.
- Every card has a graphic or a light VFX (competitor: 80 % / 55 %). The full stack (confetti + sunburst + shake) is
  for the one payoff.

## Acting
- Faces do the acting: snap to an extreme on the word (`faces: [[t, "jawdrop"]]`); extremes: jawdrop, scream, rage,
  greed, lovestruck, starstruck, busted, smugmax, roar, sob.
- Listeners react too: give the second character a face change, not a frozen smile.
- A hero object is held near the face, never over it (the layout gate measures it).
- Spread characters so their bodies do not overlap (the layout gate fails over 12 %). Four people: `at` -360, -120, 120, 360.

## V16 acting and consequence (studio.json "v16": {})
- Every theft, power and reaction happens on screen: both characters in one frame, the object passed with
  `object.handoff`, a power with `effects` that land on somebody (beamHit, shieldHit, push), the victim's beat.
- Give the subject a gesture on the stressed word (automatic `act` beat on body shots) and let listeners react
  (automatic); add `beats` where the action needs more (knock, duck, spin, dash, slump).
- Faces progress: never the same extreme twice in a row; star eyes on 1-2 beats per Short.
- Open on the premise object in the home place, end with a warm two-shot (>= 2 s), the tag, and a last card that repeats
  the first card. Run `./cp check <slug>` followed by `./cp board <slug>`.

## Long-form (16:9, V18)
When `web/episode.js` says `format: 'long'`, `./cp check` runs `studio/tools/check_long.py` (thresholds measured on
1,189 competitor long-form shots: 28-40 shots/min, median 1.3-1.7 s, a chapter card at least every 80 s).
Reference plan: `reels/long01_sneeze/plan/build_plan.py` and `plan/shot_plan.md`. V18 card fields
(`engine2/web/sets_v18_long.js`): cast `"hat"`, scene `"base": "v18world"` with `setO.clones / door2 / flowers / skyFace`,
graphics `{ "type": "ui", "fn": "<UI panel>" }`, plan `"hud"` keyed to words, card `"fx18"` (rewind, glitch, flash), `"cap"`.

## Check
`./cp check <slug>` (fix every FAIL, including the EDIT lines), then `./cp board <slug>`. The board prints the
10-point scorecard and writes `review/layout_sheet.jpg`. When the critic sends notes, change only the cards it names.
