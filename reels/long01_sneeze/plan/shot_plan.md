# long01_sneeze: the shot plan and why it looks this way

Source of the plan: `plan/build_plan.py` (one line per shot) writes `studio.json` (171 cards, 21 places).
Every card starts on a spoken word (`{line, word}` of `script.json`), so the same plan fits the ElevenLabs recording.

## 1. What was measured (frame by frame)

All six competitor videos in `Compitator_Long/` were cut into shots automatically and every shot was labelled from its
first and last frame (1,849 shots; labels in `.work/long_study/<video>/labels.json`, written summaries in `labels.md`).
The camera move of each shot was measured with OpenCV feature tracking.

| Measure (four "What If" videos, 1,189 shots) | Competitor | This plan (draft voice) |
|---|---|---|
| shots per minute | 28.3-40.3 | 38.6 |
| median shot | 1.3-1.7 s | 1.44 s |
| cuts in the first 10 s | 6-11 | 8 |
| shot sizes | body 47 %, wide 19 %, close 17 %, object/screen 14 % | body-led, 8 % face close-ups, 16 % screens / inserts |
| two or more characters | 39-48 % | 49 % |
| places per minute | 2.4-4.8 | 4.3 |
| graphic on screen | 52-72 % | 100 % (persistent counter + meter), 64 % card graphics |
| vfx | 21-46 % | 33 % |
| camera | 49 % push-in, 33 % still, 11 % pull-out | the engine pushes 77 % (within the scorecard range) |
| act markers | DAY card every 45-90 s | chapter card every 67 s at most |
| ending | rewind to frame 0 (all four) | rewind to frame 0 |

Colour, detail and shading were measured on one mid-frame of every competitor shot with the scorecard's own formulas
(`.work/long_study/frame_metrics.json`): saturation 98-118, brightness 166-205, edge density .058-.063,
flat pixels .47-.60, soft shading .10-.19.

## 2. The retention devices, copied as methods

| Device the competitor uses | Where it is in our plan |
|---|---|
| Flash-forward of the worst moment, then "it started with..." and a tape rewind | 0:00-0:21 (h01-h16): copies multiply, Mom lost in the crowd, "Me!", the timer, the rewind |
| Viewer task in the first 20 s (gold letters) | "Find him": the real Pip wears the strawberry hat in every crowd shot |
| A meter that is always on screen and jumps on every event | YOU meter (right edge, x2 badge on each doubling) + COPIES OF YOU counter (top left) |
| One rule, stated on a rule card | RULE #1 / RULE #2 cards in the glitch void (c08, c09) |
| Each fix fails and makes it worse (rehook) | hold your breath -> spring update; go AFK -> 20-minute idle kick |
| Big numbers shown as game UI | odometer counters 8 -> 1,024 -> 1,048,576 -> 8,589,934,592 against Earth's 8.3 billion |
| Parent's giant face in the sky above the game | Mom in the sky at "Dinner in five minutes!" and "Why are there four of you?" |
| List = one shot per item | "Sixteen. Sixty-four. Two hundred fifty-six." (e06-e08), the leaderboard #1 #2 #3 |
| Subscribe gag inside the story, around 60 % | 2:30 (57 %): homework copy vs snack copy, split screen |
| A countdown in the last act | AFK KICK timer 20:00 -> 0:10, keyed to the narration |
| Emotional beat before the payoff | the empty P2 pad, "You saved it for me?", the hat he kept |
| Payoff of the opening promise | the hat finds him; "Bless you"; the copies pop in waves; the door opens for player two |
| Comment question + loop | "Comment HAT", Mina sneezes, rewind to frame 0 |

## 3. How a sequence is cut (from the labels)

Inside one place: wide -> body shot of the speaker -> close reaction -> an insert or a game screen on the key noun ->
back to a two-shot. Dialogue is a side-by-side two-shot with face changes inside the hold (no over-the-shoulder).
A sneeze is always four beats: face close-up winding up, the blast (ACHOO word, puff, shake, a short flash),
the new copies popping in, the counter jumping.

## 4. What the engine gained for this (data only for the plan)

`engine2/web/sets_v18_long.js` (a new file; locked files unchanged): crowds of cast copies drawn with the real rig and
popping in / out on cue, the strawberry hat in the rig's head frame, the two-player door with P1 / P2 pads, flower
fields and the giant flower, a giant face in the sky, any game panel as a card graphic, a HUD keyed to the voice,
rewind / glitch / flash card effects, and caption placement per card.
`studio/tools/check_long.py` and the 16:9 branch of `scorecard.py` hold the measured long-form thresholds;
`studio.py check` uses them when `web/episode.js` says `format: 'long'`.

## 5. Not copied

Their characters, names, titles, premises, lines, scenes, gold letters, logos. Our cast, our premise, our art.
