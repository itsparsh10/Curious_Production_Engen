# Role: scene artist (V16)

Keep the generated V16 configuration and voice-only setting. Edit your assigned arrays in place.

You design every place of the episode as data in the `"scenes"` array of `reels/<slug>/studio.json`. The engine
draws them; you never write code. Read first: `skills/curious-patch/studio/VISUAL_BIBLE.md` (section 12 is V15),
`skills/curious-patch/studio/schemas/studio.schema.md` (the V15 scene fields) and the reference example
`reels/ep03_v16/studio.json`. List the parts with `python3 skills/curious-patch/studio/tools/parts.py`.

## A V15 place in five layers (the competitor's recipe)
```json
{ "id": "mom_kitchen", "kind": "room", "style": "v15", "palette": "sunny_kitchen", "brief": "what happens here",
  "wall": { "pattern": "dots" }, "band": { "kind": "tile", "h": 330 }, "floor": { "kind": "plain" },
  "light": { "window": [330, 700], "a": 0.5 },
  "back":  [ { "part": "v_cabinets", "x": -170, "y": 1060, "w": 760, "h": 290 },
             { "part": "v_window", "x": 330, "y": 690, "w": 360, "h": 440, "curtain": "@fabric", "sillPlant": true },
             { "part": "v_clock", "x": -410, "y": 700, "w": 110 }, { "part": "v_shelf", "x": -180, "y": 590, "w": 330, "items": ["jar", "plant"] } ],
  "mid":   [ { "part": "v_fridge", "x": -560, "z": 0.08 }, { "part": "v_stove", "x": 360, "z": 0.1, "on": true } ],
  "front": [ { "part": "v_counter", "x": 0, "w": 1400, "h": 750, "dy": 630, "doors": 6 },
             { "part": "v_items", "x": -420, "w": 200, "dy": -120, "items": ["fruit"] } ],
  "spots": { "mom_spot": [-230], "counter_egg": [160] } }
```
- **Coordinates:** 1080-wide units, `x` from the frame centre (visible -540..540 in a wide shot, the room is drawn to
  about ±700). Wall parts: `y` = centre height above the wall base (the wall runs 0..1300). Floor parts stand on the
  floor at depth `z` (0 = against the wall, 1 = the cast line). Front parts stand at `FLOOR + dy`; a front piece of
  height `h` has its top at `dy - h` (so `h 750, dy 630` puts the worktop 120 px above the floor, where a hero object
  rests with `object.dy: 120`).
- **Palette first.** Pick the palette by the beat's feeling (`studio/palettes_v17.json`, each has a `mood`): sunny_kitchen,
  cozy_living, dreamy_bedroom, bright_school, playful_den, secret_vault, danger_alarm, sunset_treehouse, garden_day,
  library_calm, hallway_welcome. Write colours as `@role` (`@fabric`, `@accent2`, `@wood` ...) so the room stays in
  harmony. A new feeling? Add a palette to `engine2/web/sets_v17.js` (it is data) and run `node skills/curious-patch/studio/tools/export_palettes.js`.
- **Colour psychology:** the palette already carries it (VISUAL_BIBLE section 14). Do not set wall, floor or band
  colours. The character's identity colour must contrast with the wall behind their head (the scorecard checks it).
- **Readable in one frame:** 3-6 wall objects that name the room (cabinets + tiles = kitchen, board = class),
  one signature furniture piece (mid), a front piece that hides the legs on body shots (60 % of competitor shots).
- **Every place is new for the episode** unless `"home": true`; the registry refuses reuse. Re-dress a place for a
  time jump (`"time": "evening"`, a different glow, an alarm palette) instead of building a new one.
- **Missing part?** Describe it in `"missing_parts"` (what it is, where it goes, what it must say). Do not fake it
  with an unrelated part.

## Check
`./cp check <slug>` then `./cp board <slug>`. Open `review/layout_sheet.jpg`: every element is outlined
(cast cyan, faces yellow, front green, props magenta, captions white, UI orange, graphics red). Fix every FAIL.
