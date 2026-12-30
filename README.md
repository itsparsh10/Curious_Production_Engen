# 🎬 Curious Production Engine (`Curious_Production_Engen`)

![Status](https://img.shields.io/badge/Engine-V16%20%7C%20V17%20%7C%20V18%20Long-2F6BFF?style=for-the-badge)
![Formats](https://img.shields.io/badge/Formats-9%3A16%20Shorts%20%26%2016%3A9%20Long-FF5E9A?style=for-the-badge)
![Resolution](https://img.shields.io/badge/Render-1920x1080%20%40%2030fps-22C46E?style=for-the-badge)
![Audio](https://img.shields.io/badge/Word--Sync-ElevenLabs%20%2B%20Parakeet-FFB627?style=for-the-badge)

**Curious Production Engine** turns a one-line idea or script into a broadcast-ready **9:16 cartoon Short** or **16:9 long-form story video** featuring the original **Curious Patch** cast, real word-level lip sync, dead-center captions, stable eye-level camera direction, dynamic game-style HUDs, OpenCV layout QA, and matching high-CTR YouTube thumbnails — all driven from clean data (`studio.json`) through a single runner (`./cp`).

![Curious Patch High-CTR Thumbnails Showcase](docs/showcase/thumbnails_preview_sheet.jpg)

---

## 📋 Table of Contents
- [End-to-End Production Flow](#-end-to-end-production-flow)
- [Rendered Frame Showcase (`long01_sneeze`)](#-rendered-frame-showcase-long01_sneeze)
- [High-CTR YouTube Thumbnail Lab](#-high-ctr-youtube-thumbnail-lab)
- [Engine Architecture (V15 → V18)](#-engine-architecture-v15--v18)
- [Measured Quality & Scorecard Targets](#-measured-quality--scorecard-targets)
- [Our Original Cast](#-our-original-cast)
- [Quick Start & CLI Reference](#-quick-start--cli-reference)
- [Repository Layout](#-repository-layout)
- [Non-Negotiable Rules](#-non-negotiable-rules)

---

## 🔁 End-to-End Production Flow

Every episode flows through **one deterministic pipeline** with **3 explicit human approval gates** (**A: Script**, **B: Scenes**, **C: Final Video**). AI agents handle research, scripting, staging, direction, layout checking, and critique through `./cp`.

```mermaid
flowchart LR
    A["💡 Idea / Brief<br/>brief.md"] --> B["🔎 Research<br/>research.md"]
    B --> C["✍️ Script & Hooks<br/>hooks.md + script.json"]
    C --> GA{"GATE A<br/>Human approves<br/>script"}
    GA --> V["🎙️ ElevenLabs Voice<br/>./cp voice (Parakeet<br/>word timings + lip sync)"]
    V --> S["🎨 Scenes<br/>studio.json scenes<br/>(V15-V17 palettes)"]
    S --> D["🎬 Director Cards<br/>studio.json cards<br/>(cut on spoken words)"]
    D --> CK["✅ Plan Check<br/>./cp check"]
    CK --> BD["📊 Board & QA<br/>stills + OpenCV layout<br/>+ 11-pt scorecard"]
    BD --> CR["👁️ Visual Critic<br/>review/critic.json<br/>(max 3 rounds)"]
    CR --> GB{"GATE B<br/>Human approves<br/>scenes"}
    GB --> R["⚙️ Headless Render<br/>Playwright + FFmpeg<br/>H.264 CRF-17 + AAC"]
    R --> T["🖼️ Thumbnail Lab<br/>4x 1280x720 JPG<br/>from real rig"]
    T --> GC{"GATE C<br/>Human approves<br/>video"}
    GC --> L["📈 Learn & Log<br/>lessons.md"]
```

### Stage-by-Stage Pipeline

| Stage | Owner | Output | Check / Gate |
|---|---|---|---|
| **brief** | Person or AI | `reels/<slug>/brief.md` | Idea, audience, format, core question |
| **research** | Researcher | `research.md` | Sourced facts & premise checks |
| **script** | Writer | `hooks.md`, `script.json` | 3 scored hooks + HOLD escalation arc |
| **approve_script** | **YOU** | `state.json` | **Gate A** — `./cp approve <slug> script` |
| **voice** | **YOU** + runner | `audio/vo.wav`, `audio/words.json`, `web/amp.js` | Real ElevenLabs voice + Parakeet alignment |
| **scenes** | Scene Artist | `studio.json` → `scenes` | V15–V17 palettes, perspective depth, front pieces |
| **cards** | Director | `studio.json` → `cards` | One shot per beat, cut on `{line, word}` |
| **check** | Runner | Plan verification log | `./cp check <slug>` (`check_long.py` / `check_plan.py`) |
| **board** | Runner | `stills/`, `layout_sheet.jpg`, `scorecard.md`, `acting.md` | `./cp board <slug>` (OpenCV + 11-point scorecard) |
| **critic** | Critic (vision) | `review/critic.json` | Frame-by-frame visual review (max 3 rounds) |
| **approve_scenes** | **YOU** | `state.json` | **Gate B** — `./cp approve <slug> scenes` |
| **render** | Runner | Final `1920x1080` / `1080x1920` MP4 | Chromium headless + FFmpeg H.264 CRF-17 + loudnorm |
| **thumbnails** | Thumbnail Lab | `reels/<slug>/thumbnails/*.jpg` | 4x `1280x720` engine-rig thumbnails + preview sheet |
| **approve_video** | **YOU** | `state.json` | **Gate C** — `./cp approve <slug> video` |
| **learn** | Person + AI | `lessons.md` | Post-upload retention & CTR notes |

> **Start every session with:**
> ```bash
> ./cp next <slug>    # exact next step, who owns it, and command to run
> ./cp status <slug>  # full stage checklist
> ```
> Agents **never** run `./cp approve` — approval gates belong strictly to the owner.

---

## 🖼️ Rendered Frame Showcase (`long01_sneeze`)

Actual `1920x1080` frames exported from `long01_sneeze_ELEVENLABS_V18_FINAL.mp4` (**4:00.4 · 171 shots · 42.6 shots/min · median shot 1.36 s · 9 cuts in first 10 s · `-15.3 LUFS` / `LRA 3.0 LU` / `Peak -0.8 dBFS`**):

| Hook Frame (`0.3 s`) | Scale Math Counter (`103.0 s`) |
| :---: | :---: |
| ![Hook frame with Pip wearing strawberry hat and dead-center caption](docs/showcase/frame_hook.jpg) | ![Auto-fitted 8.59 billion counter card with dead-center caption](docs/showcase/frame_counter.jpg) |
| **Crowd Escalation (`158.5 s`)** | **Idle Error Modal (`173.2 s`)** |
| ![YOU 8.59B vs EARTH 8.3B over sea of Pip clones](docs/showcase/frame_crowd.jpg) | ![Centered Disconnected modal with AFK KICK 20:00 timer](docs/showcase/frame_error.jpg) |
| **HUD Countdown & Callback (`191.5 s`)** | **Emotional Loop Payoff (`239.2 s`)** |
| ![Top HUD with COPIES OF YOU and AFK KICK separated cleanly](docs/showcase/frame_afk.jpg) | ![Closing frame with expressive Pip and centered Bless you caption](docs/showcase/frame_ending.jpg) |

### Full 4-Minute Episode Contact Sheet (48 Tiles)
Every single caption across the 4-minute runtime is locked **dead-center horizontally (`x = 960 px`, `y = 0.815 H`)**, matching top long-form Roblox story channels with zero left/right jumping, zero HUD collisions, and zero cropped faces.

![Full 48-tile final contact sheet for long01_sneeze](docs/showcase/long01_final_sheet.jpg)

---

## 🎯 High-CTR YouTube Thumbnail Lab

Generated directly from the **same engine rig (`CP.draw` + `V18.strawberryHat` + `V18.clones`)** via [`reels/long01_sneeze/thumbnails/render_thumbs.js`](reels/long01_sneeze/thumbnails/render_thumbs.js) — guaranteeing **100% character consistency** between thumbnail and video with thick white sticker outlines, multi-stroke gradient typography, and bottom-right timestamp clearance.

| Variant A — Scale & Shock (`410K` formula) | Variant B — Curiosity Hunt (`794K` formula) |
| :---: | :---: |
| ![EVERY SNEEZE x2 OF ME?! thumbnail](docs/showcase/thumb_01_every_sneeze_x2.jpg) | ![FIND THE REAL ONE! thumbnail](docs/showcase/thumb_02_find_real_one.jpg) |
| **Variant C — Action Explosion (`1.6M` formula)** | **Variant D — Family Drama (`184K` formula)** |
| ![1 SNEEZE = x2 COPIES?! thumbnail](docs/showcase/thumb_03_achoo_8billion.jpg) | ![MY MOM LOST ME?! thumbnail](docs/showcase/thumb_04_mom_lost_me.jpg) |

---

## 🏗️ Engine Architecture (`V15` → `V18`)

Protected core files are SHA-256 verified by [`skills/curious-patch/LOCK.json`](skills/curious-patch/LOCK.json). Every new capability extends the engine through clean additive modules rather than rewriting locked foundations:

```mermaid
flowchart TD
    Plan["studio.json<br/>(pure data: scenes, cards, hud, caption)"] --> Compiler["plan_to_web.py + make.sh<br/>(LOCK-verified build)"]
    Voice["ElevenLabs MP3 / WAV<br/>(Parakeet words.json + amp.js)"] --> Compiler
    Compiler --> Engine["engine2/web/<br/>core · cast · motion · physics · acting · cam · stage"]
    Engine --> V15["sets_v15*.js<br/>Two-tone walls, floors, furniture parts"]
    V15 --> V16["sets_v16_*.js<br/>Acting, recoil, hand contact, framing holds"]
    V16 --> V17["sets_v17.js<br/>Window light, perspective depth, soft focus"]
    V17 --> V18["sets_v18_long.js<br/>16:9 crowds, strawberry hat, 2-player door,<br/>dead-center captions, auto-fit big counters,<br/>calm camera stability (no mid-sentence punch)"]
    V18 --> Render["Playwright Chromium + FFmpeg<br/>(H.264 CRF-17 + AAC 192kbps)"]
    Render --> QA["OpenCV layout_qa.py + scorecard.py<br/>(11-point check)"]
```

### Key V18 Long-Form Fixes Built Into `sets_v18_long.js`
- **Dead-center bottom captions:** Forces `capX = CX` (`960 px` on 1920w) and `capY = 0.815 * H` on every 16:9 frame — eliminating horizontal jumps across cuts.
- **Self-contained big odometer auto-fit:** Hooks `UI.counter` after `ui.js` loads so 10-digit numbers (`1,073,741,824`, `8,589,934,592`) shrink gracefully to never overlap the icon.
- **HUD collision & edge protection:** Separates top-left `COPIES OF YOU` and top-right `AFK KICK` pills, suppresses top-edge-clipped `+N/-N` floaters, and keeps right-edge `YOU` meter margins crisp.
- **Camera stability:** Disables mid-sentence `comp.js` auto-punch micro-zoom jolts (`r.autoPunch = false` unless `hit: true`), allowing smooth pushes, calm holds, and wide pull-outs.
- **Clone crowds & world props:** Sprite-cached crowds drawn from the real character rig with wave `appear`/`vanish` timing, head-tracked hats, two-player doors, giant flowers, and sky-face overlays.

---

## 📊 Measured Quality & Scorecard Targets

| # | Assessment | Long-Form Target (16:9) | `long01_sneeze` V18 |
|---:|---|---|---|
| 1 | Camera angle (flat) | 0 tilted frames / cards | `0 / 0` **PASS** |
| 2 | Camera motion | push `50–78%`, settle `<= 15%`, shake `<= 12%` | push **`51%`**, settle `0%`, shake `4%` **PASS** |
| 3 | Overlap (OpenCV) | 0 FAIL, touching `<= 15%` | `0 FAIL`, `7` touching **PASS** |
| 4 | Faces clear | 0 hidden or cut | **`0` hidden or cut** **PASS** |
| 5 | Text + graphics | 0 FAIL, graphics `>= 50%`, VFX `>= 20%` | graphics `64%`, VFX `35%` |
| 6 | Depth (front piece) | `>= 45%` of room shots | **`100%`** **PASS** |
| 7 | Colour | sat `98–126`, bright `172–214`, loud `10–32%` | sat `118`, bright `196`, loud `25%` **PASS** |
| 8 | Background detail | edge `.04–.09`, 3+ wall objects + furniture | edge **`0.069`** **PASS** |
| 9 | Editing rhythm | median `1.0–2.2 s`, `>= 6` cuts in first `10 s` | median **`1.36 s`**, **`9` cuts in `10 s`** **PASS** |
| 10 | Variety | `>= 12` templates, top place `<= 40%` | `12` templates, top `17%` **PASS** |
| 11 | Light and depth | flat `<= 0.60`, soft `>= 0.099`, diag `>= 0.25` | flat `0.47`, soft `0.12`, diag `0.39` **PASS** |

> **Audio mastering (`long01_sneeze_ELEVENLABS_V18_FINAL.mp4`):**
> Normalized from raw `-20.8 LUFS / LRA 8.2 LU` to **`-15.3 LUFS / LRA 3.0 LU / Peak -0.8 dBFS`** (zero clipping, matching competitor loudness dynamics `2.5–3.0 LU`).

---

## 👥 Our Original Cast

Always rendered from the canonical rig in `skills/curious-patch/cast/cast.js` — faces, proportions, and outfits never change:

| Character | Role | Signature Look |
|---|---|---|
| **Pip** | Main hero | Blue hoodie with gold star patch |
| **Mina** | Little sister | Yellow hoodie with strawberry patch |
| **Mom** | Mom | Pink jacket over cream shirt, heart necklace, bun |
| **Dad** | Dad | Green shirt, glasses |
| **Leo** | Friend | Orange outfit |
| **Nana** | Grandma | Lavender cardigan |
| **Button** | Pet | Companion character |
| **h0llow** | Glitch / antagonist | Dark violet figure |

---

## 🚀 Quick Start & CLI Reference

### 1. One-time setup
```bash
bash install.sh
# or: bash kit/setup.sh --voice   (Node + Playwright + Python OpenCV venv + ffmpeg + Parakeet model)
```

### 2. Core `./cp` Workflow
```bash
./cp new <slug> --idea "one-line premise"     # create episode scaffold
./cp next <slug>                              # show exact next step + owner
./cp status <slug>                            # inspect all pipeline stages
./cp roles                                    # list AI roles and instruction files

# After human approves script (Gate A):
./cp approve <slug> script
./cp voice <slug> path/to/elevenlabs.mp3      # word timings (Parakeet) + lip-sync envelope

# Plan check + stills + OpenCV layout + 11-point scorecard:
./cp check <slug>
./cp board <slug>
./cp frames <slug>                            # PNG review sequence (V16 motion strips)

# After human approves scenes (Gate B):
./cp approve <slug> scenes
./cp render <slug>                            # final MP4 render

# Verify locked engine foundations:
./cp verify-v16
python3 skills/curious-patch/studio/tests/v16/run_v16_tests.py reels/ep03_v16
```

### 3. Generate High-CTR YouTube Thumbnails
```bash
NODE_PATH="$PWD/kit/node_modules" node reels/long01_sneeze/thumbnails/render_thumbs.js
```

---

## 📁 Repository Layout

```text
Curious_Production_Engen/
├── cp                              # Unified episode pipeline CLI runner
├── AGENTS.md                       # Complete rules & workflow for AI agents
├── install.sh                      # One-shot toolchain setup
├── docs/
│   └── showcase/                   # README gallery images (thumbnails, frames, contact sheet)
├── reels/
│   ├── ep03_v15/                   # V15 regression reference plan
│   ├── ep03_v16/                   # V16 Shorts reference episode
│   └── long01_sneeze/              # 16:9 long-form flagship episode
│       ├── brief.md · research.md · hooks.md · competitor_study.md
│       ├── script.json · script_v3_escalated.json · script_v3_review.md
│       ├── studio.json             # 171 cards, 21 scenes, word-locked HUD
│       ├── plan/build_plan.py      # Single-table shot list generator
│       └── thumbnails/             # 4x 1280x720 JPG + preview sheet + render_thumbs.js
└── skills/curious-patch/
    ├── LOCK.json                   # SHA-256 lock manifest for protected core files
    ├── cast/                       # Canonical character rigs (cast.js)
    ├── bible/                      # Brand, cast, camera, colour & film grammar rules
    ├── engine2/
    │   ├── web/                    # Canvas2D engine (sets_v15–v18_long.js, ui.js, comp.js...)
    │   ├── tools/                  # align.py, layout.js, trace16.js, render.js, make.sh
    │   └── test/                   # Motion & cinematic regression suites
    └── studio/
        ├── roles/                  # researcher, writer, scene-artist, director, critic
        ├── schemas/                # studio.json schema specification
        ├── tools/                  # studio.py, check_long.py, check_plan.py, scorecard.py
        └── tests/                  # V16 verification & regression tests
```

*(Large local binaries — rendered `.mp4` videos, `.work/` caches, `kit/models/`, `kit/.venv/`, `kit/node_modules/`, and copyrighted reference videos — are excluded via `.gitignore`.)*

---

## 🔒 Non-Negotiable Rules

1. **Write data, not per-episode engine code.** Episodes live in Markdown and `studio.json`; missing visual elements go into `"missing_parts"`.
2. **Respect `LOCK.json`.** Protected foundation files are verified by hash — extend with additive files (`sets_v18_long.js`), never rewrite locked cores.
3. **Human approval gates belong to the owner.** Never bypass Gate A (script), Gate B (scenes), or Gate C (final video).
4. **Flat eye-level camera.** No accidental dutch tilt or mid-sentence zoom jitter; variety comes from shot size, subject, and clean cuts on spoken words.
5. **Original cast & art only.** Measure pacing, structure, and CTR psychology from references — never copy competitor characters, names, scripts, jokes, or artwork.

---

<p align="center">
  Built with <b>Curious Patch Studio V16–V18</b> · Made for fast, consistent, high-retention animated storytelling.
</p>
