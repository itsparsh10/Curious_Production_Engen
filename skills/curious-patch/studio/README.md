# Curious Patch Studio (V15 pipeline, V16 acting, V17 look)
Start at `AGENTS.md`. The look of V16 plans comes from `engine2/web/sets_v17.js` (VISUAL_BIBLE section 14).

The system that designs every episode's places and shots at competitor level, without hand-written scene code.

## V15 in one line
Run everything with `./cp next <slug>` from the project root (see `AGENTS.md`). V15 adds: storybook rooms from
palettes (`engine2/web/sets_v15*.js`, `palettes.json`), a level camera, the OpenCV layout gate (`tools/layout_qa.py`
via `studio.py layout`), the 10-point scorecard (`tools/scorecard.py`), role files (`roles/`) and a voice-only
deliverable (`<slug>.v15.mp4`).

## How it works (V14 core, still used)

```
 your script + ElevenLabs voice
        │  studio.py new            (word timings)
        ▼
 cp-scene-artist ─► studio.json "scenes"  (each place as ~20 lines of data)
 cp-director     ─► studio.json "cards"   (one card per shot, cut on spoken words)
        │  studio.py check          GATE 1: plan rules (check_plan.py), numbers from 425 competitor shots
        ▼
 studio.py board  ─► web/shots.js (generated) ─► one still per shot
        │                           GATE 2: no two neighbouring shots alike, nothing like an earlier episode
        ▼
 cp-critic ─► review/critic.json    scores every still on 7 checks; FIX notes go back to the director / artist
        │  (repeat board + critic, max 3 rounds)
        ▼
 studio.py render ─► MP4 + V12 master + competitor scorecard   GATE 3
        ▼
 YOU watch it ─► studio.py approve  (its places and frames join the registry: they can never be reused by accident)
```

**Why this works with any model:** the agents only write JSON with a fixed schema. Every rule lives in code that
prints exactly what is wrong and how to fix it. The engine turns the JSON into animation the same way every time.

## Files

| Path | What |
|---|---|
| `library/S1..S8.json` | 425 competitor shots, labelled (template, angle, place, background, change, graphics, vfx, purpose) |
| `library/stats.json`, `aggregate.py` | the measured numbers per Short (`python3 aggregate.py EP03` compares an episode) |
| `VISUAL_BIBLE.md` | the rules, each with its number |
| `schemas/studio.schema.md` | every field of studio.json |
| `examples/pilot_v14.studio.json` | a finished plan that passes |
| `tools/studio.py` | the pipeline runner |
| `tools/check_plan.py`, `check_frames.py` | the gates |
| `tools/plan_to_web.py` | studio.json -> web/shots.js |
| `tools/layout_qa.py`, `engine2/tools/layout.js` | V15 OpenCV layout gate: element masks, overlaps, faces, text, tilt; `review/layout_sheet.jpg` |
| `tools/scorecard.py` | V15 scorecard: 10 assessments against the competitor |
| `tools/export_palettes.js`, `palettes.json` | V15 palettes (source: `engine2/web/sets_v15.js`) |
| `roles/` | V15 role instructions for any model: researcher, writer, scene artist, director, critic |
| `tools/find_refs.py` | search the competitor library ("how do they show a reveal?") |
| `tools/parts.py` | the scene parts the engine can draw, with options |
| `registry/` | places and frames of approved episodes (reuse refused) |
| `engine2/web/sets_studio.js` | the runtime: SCENEKIT (rooms from data), SHOTKIT (20 shot templates), STUDIO.build |
| `.kiro/skills/cp-shot-design/` | the skill the agents load |
| `.kiro/agents/cp-director.json`, `cp-scene-artist.json`, `cp-critic.json` | the three agents |

## Make an episode

```bash
python3 skills/curious-patch/studio/tools/studio.py new ep04_slug --voice Voices/Ep2/voice.mp3 --script script.json
# in Kiro: "Use cp-scene-artist and then cp-director to plan reels/ep04_slug"
python3 skills/curious-patch/studio/tools/studio.py check ep04_slug
python3 skills/curious-patch/studio/tools/studio.py board ep04_slug
# in Kiro: "Use cp-critic to review reels/ep04_slug", apply its notes, board again (max 3 rounds)
python3 skills/curious-patch/studio/tools/studio.py render ep04_slug
# watch it; only then:
python3 skills/curious-patch/studio/tools/studio.py approve ep04_slug
```

## Growing the kit

When a card needs something the engine cannot draw, the scene artist lists it in `missing_parts`. A person (or a
coding session) adds it once to `sets_studio.js` (`NEW` parts) or `props.js` (`PROP.*`), with a test still; every
later episode can use it. Every addition to the kit makes the next episode cheaper.
