# Curious Patch Studio V16: instructions for any AI agent

You are working in the Curious Patch studio: it turns an idea or a script into a finished 9:16 cartoon Short (or a
16:9 long video) with our own cast, at the level of the leading Roblox-story channels. The person you work for gives
the idea, approves the script, records the voice in ElevenLabs, approves the scenes and approves the video.
Everything else is yours, through one runner.

## Start here, every time
```bash
./cp next <slug>        # what to do now, who does it, the exact command
./cp status <slug>      # all stages
./cp roles              # the AI roles and the file each one reads
```
Do exactly what `./cp next` says. When it names an AI role, read that role's file in
`skills/curious-patch/studio/roles/` and do that job. When it says YOU, stop and tell the person what to look at.
Never run `./cp approve` yourself: approvals belong to the person.

## The pipeline
| Stage | Who | Writes | Gate |
|---|---|---|---|
| brief | person or agent | `brief.md` | |
| research | researcher | `research.md` (sources for every fact) | |
| script | writer | `hooks.md`, `script.json` | **A: the person approves the script** |
| voice | person | ElevenLabs recording → `./cp voice <slug> file.mp3` (word timings, lip sync) | |
| scenes | scene artist | `studio.json` "scenes" (V15 palettes + parts) | |
| cards | director | `studio.json` "cards" (one per shot, cut on spoken words) | `./cp check` |
| board | runner | stills, OpenCV layout sheet, 11-point scorecard | `./cp board` |
| critic | critic (sees images) | `review/critic.json` | max 3 rounds |
| | | | **B: the person approves the scenes** |
| render | runner | `<slug>.v16.mp4` (voice only, no music, no SFX) + `silent.mp4` | |
| | | | **C: the person approves the video** |

## V16 (acting, consequence, framing): reels/ep03_v16 is the reference
New episodes use V16 by default. Preserve the generated `v16` object and `"sound": "off"`.
Use `./cp check <slug>` for both plan checks and `./cp board <slug>` for stills, layout, scorecard and acting trace.
Use `./cp frames <slug>` for the PNG review sequence after the board. Review the actual motion strips, including
hand contact, recoil, readable props and the opening and closing frames. Respect every human approval gate.
Older plans without a V16 block retain their existing behavior. V15 is the room style used by V16.
Check V16 extensions with `./cp verify-v16`. The separate protected foundation still uses `LOCK.json`.
Regression test with `python3 skills/curious-patch/studio/tests/v16/run_v16_tests.py reels/ep03_v16`.

## The look (V17): the engine paints it, you only name it
V16 plans are painted by `engine2/web/sets_v17.js`. A scene needs only `"style": "v15"`, a `"palette"`, 3-6 `back`
objects, `mid` furniture and a `front` piece. The engine adds the two-tone wall, perspective floor, shading, shadows,
window light, real furniture in front, soft focus on close shots and the room behind mood backdrops.
- Do not set wall, floor or band colours by hand. Pick the palette by the feeling (`studio/palettes_v17.json`, `mood`).
- Do not draw new background code per episode. A missing object goes in `"missing_parts"`.
- `./cp board` must end with `SCORE 11/11`. Assessment 11 (light and depth) fails a flat picture.
- One picture per check: open `stills/_snaps.jpg` and look before you report. A score is not a review.

## Rules that never change
- **Write data, not engine code.** Roles write Markdown and JSON (`studio.json`). The engine (`skills/curious-patch/engine2/`)
  draws everything. If a picture needs something the engine cannot draw, list it in `studio.json` `"missing_parts"`.
- **Our cast only:** Pip, Mina, Mom, Dad, Leo, Nana, Button, h0llow. Faces and outfits never change.
- **Copy methods, never art.** No competitor characters, names, scenes, jokes or logos.
- **Flat camera.** Eye level, no tilt, no dutch. Variety comes from shot size and subject.
- **Silent picture.** The deliverable has the recorded voice and nothing else (`"sound": "off"` in studio.json).
- **Every check prints the fix.** Read the FAIL line, change the field it names, run the step again.
- Protected engine files are listed in `skills/curious-patch/LOCK.json`; extend with new files instead of editing them.

## Where things are
| Path | What |
|---|---|
| `cp` | the runner (state in `reels/<slug>/state.json`) |
| `skills/curious-patch/studio/roles/` | researcher, writer, scene artist, director, critic |
| `skills/curious-patch/studio/VISUAL_BIBLE.md` | the visual and editing rules, each measured on 425 competitor shots |
| `skills/curious-patch/studio/schemas/studio.schema.md` | every field of studio.json |
| `skills/curious-patch/studio/palettes.json` | V15 colour palettes by mood (source: `engine2/web/sets_v15.js`) |
| `python3 skills/curious-patch/studio/tools/parts.py` | every scene part with its options |
| `reels/ep03_v15/` | plan and audio only; the regression tests check that V15 behaviour is unchanged |
| `refrence_videos/` | the 8 competitor Shorts the targets are measured on (study them, never copy art) |

## Tools the runner needs
Node with Playwright (`kit/node_modules`), Python 3 with OpenCV (`kit/.venv`), ffmpeg. Setup: `bash install.sh`.
