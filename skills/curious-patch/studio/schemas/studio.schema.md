# studio.json (schema `cp-studio/1`)

One file per episode, written by the director (cards) and the scene artist (scenes). `tools/plan_to_web.py`
turns it into `web/shots.js`; `engine2/web/sets_studio.js` renders it. Sizes are in 1080-based pixels.

```json
{
 "schema": "cp-studio/1", "episode": "ep04_slug",
 "v16": {"version": 16, "acting": {}, "framing": {}}, "sound": "off",
 "caption": { "maxWords": 2, "maxChars": 11, "size": 120, "colors": { "egg": "#FFD23F" }, "upper": ["egg"] },
 "counter": { "label": "EGGS STOLEN", "icon": "egg", "start": 0, "from": { "line": 1, "word": 3 },
              "values": [[{ "line": 4, "word": 4 }, 1]], "hideDuring": [[ref, ref]], "gold": 4 },
 "music": [[0, "happy"], [{ "line": 16, "word": 0 }, "tense"]],
 "rewind": { "at": { "line": 25, "word": -1 }, "dur": 0.9 },
 "scenes": [ scene, ... ],
 "cards":  [ card, ... ],
 "missing_parts": [ { "part": "dentist_chair", "why": "Day 3 happens at the dentist" } ]
}
```

## Time references (`start`, `at` in counter / music / rewind)
`{ "line": 7, "word": 2 }` = the 3rd word of script line 7 (negative counts from the end), or a number of seconds.
Cards are sorted by start; each shot ends where the next begins. Plan about one card per 0.9 s.

## scene
```json
{ "id": "mom_bakery", "kind": "room", "home": false,
  "wall":  { "color": "#FFB8A8", "pattern": "gingham", "accent": "#FF9C88", "trim": "#FFF6E0", "skirt": "#C8576A" },
  "floor": { "kind": "checker", "color": "#FFF6E6", "color2": "#F7C3CC" },
  "back":  [ { "part": "window", "x": -300, "y": 470, "w": 330, "h": 380, "view": "city" } ],
  "mid":   [ { "part": "fridge", "x": -560, "z": 0.1 } ],
  "front": [ { "part": "counter", "x": 0, "w": 940, "h": 230 } ],
  "foreground": [ { "part": "plant", "x": -500, "w": 330, "p": 1.5 } ],
  "rug": { "color": "#F5977A", "w": 420 },
  "glow": [ { "x": 0, "y": 600, "r": 400, "color": "#FFE9A8", "a": 0.4 } ],
  "spots": { "egg_spot": [150] },
  "env": { "sat": 1.02, "contrast": 1.04, "bright": 1 } }
```
- `x`: offset from the frame centre (the portrait frame shows about -540..540 at the default zoom).
- `back` parts: `y` = height of the part's centre above the wall base (wall parts) or 0 (standing parts).
- `mid` parts stand on the floor: `z` 0 = against the wall, 1 = at the cast line.
- `front` parts stand on the cast line in front of the characters; `dy` lowers them (default 40).
- `foreground`: blurred, `p` 1.3-1.7 (depth), `dy` default 330.
- wall `pattern`: plain dots stripes stars starprint hearts diamond quilt gingham. floor `kind`: herringbone patch tile checker carpet plain.
- `kind: "backdrop"`: `{ "style": "burst|rays|dots|stripes|grid|swirl", "colors": ["#hex", "#hex"], "icons": ["coin"] }`.
- `kind: "base"`: re-dress an engine set: `{ "base": "schoolExterior", "options": { "time": "morning" } }`.
- Parts: run `python3 skills/curious-patch/studio/tools/parts.py` for the list with their options.

## card
```json
{ "id": "c04", "start": { "line": 0, "word": 6 }, "template": "giant_face", "place": "backdrop_laser", "purpose": "power",
  "picture": "Pip's face fills the frame on a violet swirl, eyes ignite",
  "change": "eyes go violet and fire two beams out of frame",
  "cast": [ { "id": "pip", "at": "hero", "face": "determined", "clip": "idle", "params": {}, "dx": 0, "flip": false,
              "faces": [[0.4, "shock"]], "look": [600, -400] } ],
  "object": { "prop": "egg", "at": "hand" | "<spot name>", "holder": "pip", "hand": "R", "w": 100, "dy": 0, "until": 0.4,
              "opts": { "col": "#A864F0", "rarity": "EPIC", "glow": 0.6 } },
  "graphics": [ { "type": "word", "text": "ZAP!", "at": 0.3, "style": "pink", "y": 0.15 } ],
  "vfx": [ { "type": "beam", "at": 0.12, "color": "#C58BFF" } ],
  "shield": { "who": "pip", "at": -1, "color": "#4CEB7A", "hits": [0.4] },
  "camera": { "dx": 0, "dy": 0, "dutch": 5, "push": 0.1 },
  "day": 2, "transition": "cut | whip", "sfx": [["poof", 0.02, 0.7]] }
```
- More card fields: `"hold": true` (a shot over 2.6 s with movement inside), `"hit": true` (one big punch + impact on the
  joke word; 4-6 per Short), `"punch": false` (no punches), `object.frame` (insert: the object's share of the frame width,
  default 0.42), `scene.dayO` ({ x, y } of the DAY title in pixels; default top-left at 16.5 % of the height).
- Automatic framing (do not fight it with camera offsets): body shots in a room with a front piece are lowered so the
  piece's top sits at about 65-75 % of the height; close shots of a held object shift toward the hand. Give
  `camera.dx / dy` only to correct what you still see in the stills.
- Scenes: `"redress_of": "<scene id>"` marks a re-dress of a place (same place, new state; counted as one place).
  Parts `box`, `podium`, `sign` take `gloss: true|false` (default false). `table` takes `solid: true` (a cloth front).
  Base `hatchArena` takes `options.egg: false` (the stage egg is gone).
- `template`: giant_face face_cu mcu ms full_body two_shot group wide_establish high_overview low_angle ots
  pov_hands insert_object screen_ui split_screen crowd_ews chase_track transformation title_card showcase
- `purpose`: hook premise setup escalation joke reaction reveal cta payoff loop transition power threat sad shock chase
- `face`: any cast face (happy grin laugh shock sad cry angry smug love starry wink worried scheme dizzy blank smile
  curious suspicious determined relieved confused guilty mischief panic disappointed embarrassed greedy nervous yell)
  or an extreme (jawdrop scream roar rage greed lovestruck starstruck busted smugmax sob). Extremes keep their emotion
  while the character talks (the mouth uses that emotion's lip-sync shapes). `"speaks": false` on a cast member keeps
  the mouth still (a listener, a silent reaction).
- `clip`: idle walk run jump wave cheer point shrug facepalm cheeks think cross hips stare present carry reach hug cry
  scared dance victory recoil tremble hold nod fist gloat shrugGrin deflate stopPalm adjustSpecs pointAt innocent.
  Travel clips take `params.toDx` (pixels to travel) instead of a world x.
- `at` (cast and object): a scene spot name (hero, center, left, right, back, or the scene's own spots).
- `object.prop`: egg starNote tongs sock goldSock basket ... (`PROP.*`); `opts` are that prop's options.
- `graphics[].type`: word symbol tag label notify day subscribe comments alarm speech speedCheck.
- `vfx[].type`: sparks rings confetti poof speedLines motes impact coins glow cracks beam explosion shake.
  Position: `who` + `k` (height on the body, 0 = head top, 1 = chest), `onObject: true`, or `x`/`y` (0..1 of the frame).


## V15 additions

### Plan level
| Field | Meaning |
|---|---|
| `sound` | `"off"` (default): the video carries the recorded voice only. `"on"` brings back music and SFX cues. |

### Scene (V15 room)
| Field | Meaning |
|---|---|
| `style` | `"v15"`: the storybook room painter (`engine2/web/sets_v15.js`) |
| `palette` | one of `studio/palettes.json` (sunny_kitchen, cozy_living, dreamy_bedroom, bright_school, playful_den, secret_vault, danger_alarm, sunset_treehouse, garden_day, library_calm, hallway_welcome) |
| `colors` | `{ role: "#hex" }` overrides of palette roles for this scene |
| any colour value | `"@role"` = that palette colour (`@wall`, `@fabric`, `@fabric2`, `@accent`, `@accent2`, `@accent3`, `@wood`, `@woodDark`, `@cabinet`, `@metal`, `@glass` ...) |
| `wall` | `{ pattern: dots / stars / hearts / stripes / diamond / plain, color, accent (pattern colour), size, skirt, trim }`; colours default to the palette |
| `band` | `{ kind: tile / wainscot / beadboard / none, h (height above the wall base), color, line, size }` |
| `floor` | `{ kind: plain (wood planks with soft light) / tile / checker / herringbone / carpet, color, color2, planks: false }` |
| `light` | `{ window: [x, y] (wall glow centre), r, a, color }` |
| `ceiling` | 0..1 darker top edge (default .1) |
| `rug` | `{ x, w, d, v, shape: oval / scallop / rect, color, color2, inner, innerColor }` |
| `width` | drawn room width in px (default 1400): the V15 framing keeps the camera inside it |
| parts | `v_*` parts (list: `python3 studio/tools/parts.py`); the V14 parts still work and can be mixed in |

### Card
| Field | Meaning |
|---|---|
| `camera.feet`, `camera.z` | V15 body-shot framing: screen row of the floor line (0..1) and zoom |
| `camera.raw` | `true`: skip the V15 framing (the template's own camera) |
| `camera.allowTilt` | `true` lets `camera.dutch` through for one comic beat (the scorecard reports it) |
| `allow` | `{ "props-face": "reason" }` (also `graphics-face`, `front-face`, `vfx-face`, `caption-face`, `ui-face`): an intended overlap the layout gate should not fail, with the reason |


## V16 additions (plans with "v16": { "acting": {...}, "framing": {...} })

### Card
| Field | Meaning |
|---|---|
| `cast[].beats` | `[[t, kind, {dir, k, dur, dx}]]` physical beats in shot seconds: act, hit, knock, duck, startle, spin, lean_in, dash, nod, headshake, bounce, slump (engine2/web/sets_v16_acting.js). dir = screen direction: the strike for a doer, the cause for a receiver |
| `cast[].looks` | `[[t, target]]` eye / head targets (an id or [x, y]); listeners get a look at the subject automatically |
| `cast[].react` | the reaction face a listener snaps to (default from the purpose) |
| `subject` | who the others react to (default cast[0]) |
| `listen` | false: no automatic listening |
| `effects` | `[{type, at, ...}]`: beamHit {from, to or x,y, react, color}, push {from, to}, shieldHit {from, to}, knockback / recoil / duck / spin / startle {who}, scatter {kind paper / books / coins / stars / feathers, who or x,y}, impact, dust, flyOut {items: [{prop, opts, from: [dx, height], to: [x, y]}]} |
| `object.handoff` | `[[t, holder]]` the object moves from hand to hand inside the shot |
| `object.from` | the object appears at t |
| `object.at: "follow"` | rides on a character without hands: `who`, `dx`, `dy` from its head (the dog's mouth) |
| `object.owner` | the person who put a resting object there (continuity check) |
| `object.opts.inside` | a prop inside a prop, e.g. `"starNote"` in an opening egg |
| `insert_object` + `object.at: "hand"` | frames the holder's hand (hands taking or losing the object) |
| `camera.face`, `camera.frontLine`, `camera.follow`, `camera.cutIn` | face height on screen, front-piece line, keep tracking the cast, allow the automatic cut-in |
| graphics `comments` | `x, y, w, h` (fractions) place and size the comment card |
