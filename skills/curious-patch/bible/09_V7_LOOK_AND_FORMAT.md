# v7: character build, colour level, camera by format (measured)

Sources: `.work/v7/framing/*.json` (`analysis/tools/framing.py`, 160 shots per long video, every shot of each short),
`.work/study/*/shots.json`, Sparsh's reference frames `.work/v7/ref/L6_427.png` (Dad CU, L6 7:07) and
`.work/v7/ref/L5_81.png` (Dad MS with hammer, L5 1:21), our ep02 v6 (`.work/v7/ours_study`).

## 0. Formats (never mix)
| word Sparsh uses | ratio | canvas | engine `format` |
| --- | --- | --- | --- |
| short / shot / reel | 9:16 | 1080x1920 | `'short'` |
| long form / video | 16:9 | 1920x1080 | `'long'` |
Every recipe, framing table, caption position and pacing number below is per format. `make.sh` and `qa.py` check
that the rendered size matches the episode's format.

## 1. Character build (from L6_427 and L5_81)
- **Arm = one block, hand = one block of the same width.** The sleeve is a rounded rectangle; the hand is a skin block
  exactly as wide as the sleeve, flush with it, its top edge a straight cuff line. No mitten, no wider hand, no fingers.
  Hand height = 0.77 x arm width. Corner radius about 0.15 x arm width on both blocks.
- **Arm length** about 1.9 x arm width (hand included), a little longer than the torso, so the hand hangs just below the
  hem. Arms hang in a slight A (0.1-0.2 rad), their inner outline touching the torso outline.
- **Outlines are tinted, not black:** each block is outlined in a dark shade of its own fill (blue `#7CBCEB` -> `#33466B`,
  skin `#EDC9A9` -> `#60453C`, hair `#624835` -> `#341E1C`, navy pants `#415373` -> `#242348`). Only the face features
  (eyes `#1C141F`, brows, mouth) are near-black. Line width about 0.03 x head width.
- **Flat fills with plastic gloss:** fills are flat (no muddy side shading); one long white streak (about 0.1 x width,
  60 % of the length) plus a thinner parallel streak on the left of each arm, leg and torso block, a short cap highlight
  at the top. Alpha about 0.35.
- **Motion:** the whole body leans (about 8 deg) and the head tilts further (about 15 deg) on emotion beats. Arms swing as
  rigid blocks from the shoulder; a small wrist turn rotates the hand block. Something changes on every sentence (head
  tilt, arm pose, lean); lip sync swaps 8-12 mouth shapes per second.

## 2. Colour level (frame medians; framing.py)
| | sat | value | strong-sat pixels | colourfulness | hue families |
| --- | --- | --- | --- | --- | --- |
| competitor shorts S1-S8 | 0.39-0.51 (median 0.45) | 0.58-0.76 | 25-44 % (median 0.37) | 71-98 (median 78) | 2-4 |
| competitor long L1-L6 | 0.34-0.46 (median 0.41) | 0.61-0.81 | 21-36 % | 68-94 | 2-3 |
| ours ep02 v6 (Patchwork pastel) | **0.34** | **0.74** | **19 %** | 74 | **2** |
Diagnosis: the v6 palette rule ("sets at 25-55 % saturation, value 80-97 %") made light, milky, low-chroma frames.
Targets for v7 sets: frame median **sat >= 0.45, strong >= 0.32, colourfulness >= 80, 3+ hue families**, value 0.65-0.80.
How the competitor keeps the cast first anyway: light-but-saturated walls (peach `#FFD092`, s 0.43 v 1.0), one deep
complementary band (teal wainscot, purple sofa, orange floor), tinted outlines and gloss on the cast, and no colour
grade on the characters (lava scenes light them warm, they never turn red).

## 3. Camera by format
### Framing (head width as a fraction of frame width; eye line as a fraction of frame height)
| | shorts 9:16 head W (p25/50/75) | eye y | long 16:9 head W | eye y |
| --- | --- | --- | --- | --- |
| competitor | 0.12 / 0.24 / 0.36 | 0.35-0.44 | 0.07 / 0.09 / 0.15 | 0.39-0.46 |
| ours v6 | 0.12 / 0.21 / 0.39, plus tiny wides | 0.42 | — | — |
Size shares, shorts (S6/S5/S8 notes): MS 39-46 %, WS 14-24 %, MCU 11-17 %, CU 6-18 %, POV/screen 6-23 %, insert 2-7 %,
OTS 0-2 %. Long (L3-L6): MS 30-35 %, WS 14-22 %, MCU 12-18 %, CU 8-10 %, insert 8-12 %, EWS 5-8 %, OTS/POV 0-8 %.
Two-shots are the default for dialogue in both formats.

### Angles (what the competitor uses, and when)
- **Eye level, front-on:** the default for all real-world dialogue.
- **High angle (30-45 deg down):** every in-game establishing shot (plaza, obby run, lawns, crowds) and "small" moments.
- **Low angle:** big things and power: towers, giants, the hero's win pose, a threat entering.
- **POV:** device in two block hands at the bottom (tablet, phone); the game plays inside the frame.
- **OTS / backs of heads:** the back of the hero in the foreground watching the subject (crowd, parent, screen).
- **Insert:** object or UI fills the frame (counter, watch, chat, plate).
- **Dutch:** only on panic and on entry settles (opens 15-25 % big, rotated 3.5-7 deg, settles in 0.3 s).

### Opening (first 3 s)
Shorts: premise question in the first 2.5 s; 3-4 cuts; shot 1 is an MS or WS of the hero mid-action with a 7-12 %/s
push; the stressed premise word smash-cuts to MCU or ECU (about 0.8 s); a POV or insert follows (about 1.1-1.5 s); a
face in CU or MCU by 1.7 s. Long: a 15-25 s cold open with the same question, one held MS with a 1.2-1.9x push (or a
reveal), then the flash-forward, "Okay, I can explain", rewind.

### Moves
| | shorts | long |
| --- | --- | --- |
| median shot | 0.6-1.0 s | 1.4-1.7 s |
| push-in share / speed | 47-64 % at 3-13 %/s | 50-74 % at 1.9-4.8 %/s |
| settle-in share | 5-36 %, median **12 %** (ours v6: 37 %) | 1-7 % |
| punch-ins | 22-50 per min | 9-18 per min |
| rotation > 1 deg | 10-50 % (small, median 0.3 deg) | 19-49 % |

## 4. Transitions and VFX
- **Hard cuts are 85-95 % of transitions.** No white flash frames, no iris, no wipes (S6, S8 notes). Ours v6 used 10
  whips, 2 white flashes and a glitch in 49 s: too many, and the flashes read as blank white frames.
- **Allowed:** a whip blur only into or out of the hook and the loop; a zoom-through into a screen; a smear on a spin
  reveal; the REWIND montage; DAY titles written over the first shot of the new place (no separate card frame); a
  POOF cloud for transformations.
- **VFX vocabulary:** impact star, action ticks, ? and !, sweat drop, anger vein, steam puffs, zigzag thought lines,
  star glint ring, flat flames with 2-3 frame flicker, counters that roll and end in a gold border with sparkles,
  confetti bursts, speed lines on whips, shake only on screams and hits.
