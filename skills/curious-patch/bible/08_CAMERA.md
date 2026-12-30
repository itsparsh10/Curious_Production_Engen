# 08 · Camera: what the competitor does, why it works, and the recipe per beat
Sources: 8 shorts (S1–S8, 9:16, 720×1280, 30 fps) and 6 long-form (L1–L6, 16:9). Notes: `.work/study/notes/*.md`.
Numbers: `.work/study/<ID>/shots.json` (OpenCV similarity tracking per frame) plus new passes for this file: hooks (first 3 s),
19 beat types (271 beat timestamps taken from the notes' story sections, looked up shot by shot), punch-to-word alignment
against `audio.words.json`, and eye-line heights read on a 10 % grid (14 short and 12 long frames).
Machine-readable recipes: `engine2/camera_recipes.json`. Timestamps are written (ID mm:ss.s).
**The engine's operative rules are section (f) (v7, per format).** Sections (a)-(e) are the measurements behind them; where (c) or (d)
differ from (f), (f) wins: framing is by head width, settles are for entries only, dutch is for panic and chaos only, cuts are the default.
Units: push = drift in fraction of scale per second (0.039 = 3.9 %/s, the `CAM.push` rate); punch_mag and settle are fractions
of scale; shake is a fraction of frame width; dutch is in degrees.

## (a) The competitor's camera system
**1. The camera never stops.** A slow push-in runs under 59 % of short shots and 64 % of long shots. The median rate on push
shots is 5.4 %/s in shorts (p25 2.7, p75 10.3) and 3.1 %/s in long-form (p25 1.7, p75 5.7). Pooled over all shots it is
3.9 %/s and 2.0 %/s, which are the engine defaults. Fully static shots (13 %/14 %) are almost all inserts and rewind frames.
**2. Zoom in far more than out.** Pull-outs are 7 % of short shots and 9 % of long shots. Big moves: 22 short shots zoom in
more than 1.5× against 6 that pull out below 0.75× (3.7 : 1). Long-form has 146 against 57 (2.6 : 1).
- Pull-outs are always reveals of context. The school gasps at 0.56× (S1 00:19.1). The coin flood is 0.68× over 2.4 s (S3 00:17.0).
  The PRO ARENA reveal is 0.67× with −12.6° roll (S8 00:26.0). The tower stands in a lava sea (S6 00:38.3, −66 %/s). The kid sits
  alone in the corner (S7 00:35.7). In long-form: the wake beat is 0.57× in 1 s (L2 4:09.5), the lobby 0.31× over 13.8 s (L4 1:13.0),
  and the backyard 0.34× (L3 7:22.2).
- Big push-ins (1.5–4×) are spent on emotion and on story turns. The Day 5 empty hall goes to an MCU at 3.95× in 2.5 s (S3 00:35.1).
  The idea beat goes MS to "HOT!" CU at 1.91× in 1.1 s (S6 00:44.5). The road runs into the tablet portal at 2.54× (S8 00:18.6).
  Long-form adds one 4–10× dive per act: the clock readouts at 5.2–6.3× (L2 9:19.6) and the crowd-to-stage dive at 9.4× (L5 5:27.7).
**3. Settle.** 26 % of short shots (7 % long) open off-scale and ease to the framing in about 8 frames. 57 % of them open larger
and ease back. The median offset is 5.6 %. Hooks and day openers settle hard: −44.7 (S4 00:02.9), −85.7 on the village snap
(S2 00:03.5), −19.9 on Day 1 (S5 00:09.2).
**4. Punch-ins sit on words, not on a clock.** Shorts run 36 punches/min and long-form 12/min.
- Shorts punch 24 % of spoken words (long-form 8 %), about 46 % of caption chunks (36 punches against 78 caption changes per min).
- 52 % of punches land within ±0.1 s of a word onset. The median offset is −0.013 s, so the punch lands on the onset frame.
- Magnitude in shorts: p50 2.9 %, p75 4.6 %, p90 8.7 %. They decay in 4 frames (p75 7).
- The punched words are the premise noun ("Respawn" 8× in S1), exclamations, numbers and SFX.
  Function words make up 25 %, and those are SFX hits that land on a filler word.
- Punches of 8 % and up are punchlines: "dentist" 24.8 % (S1 00:50.0), "shower" 31.2 % (S5 00:19.2), DING 23.4 % (S4 00:12.7),
  "Too hot?" 15.9 % (S6 00:44.8).
**5. Angles.** About 90 % of shots are eye-level and frontal, and characters face the lens even in two-shots (S4 00:12.6).
- Low angles are kept for scale and power: the tower (S6 00:36.5, L6 0:26.0), the dragon (L3 7:02.9), the speed-coil teacher
  (L6 4:14.2), the thermostat lifted overhead (S6 00:46.1).
- High angles are kept for game overviews (S6 00:07.5, L6 1:52.5).
- Roll over 2° appears on 15 % of short shots: 2–7° on comic and panic beats (S4 00:18.0 6.5°, S7 00:11.8 +10.9°).
  There is at most one 360° spin per film (S4 00:47.4).
- Shake is on 7 % of short shots and 1.4 % of long shots. It only marks impacts, rage and strain (S6 00:41.9, S8 00:33.7).
**6. Shot sizes** (averaged from the notes' per-video counts):
- Shorts: ECU+CU 15 % (5 % in S1 up to 37 % in S4), MCU 11 %, MS 38 %, WS+EWS 20 %, POV/insert 17 %, OTS 0–7 %.
- Long-form: ECU+CU 9 %, MCU 16 %, MS 33 %, WS+EWS 28 %, insert 11 %.
- **Close-ups are reserved** for emotion (tears S3 00:37.3, S7 00:36.8, S2 00:40.7), shock (S4 00:47.0, S7 00:19.2), decisions
  (the smirk before each trade, S3 00:08.9), the premise body part (S4's ECU eyes) and the hook's subject word (S6 00:00.8).
  Jokes play in MS/WS. Information plays on inserts.
**7. Transitions.** 85–97 % are hard cuts. Whips are 2–5 smeared frames (S5 00:01.1). Zoom-throughs go into screens and portals
(S7 00:01.75, S8 00:18.7, L5 2:27.5). White flashes are 0–2 per short. A poof or sparkle sweep hides a swap. A VHS rewind ends every film.
**8. The hook (first 3 s of every short), measured shot by shot:**
| ID | Shots in 3 s | Sequence (duration; move) | Punch on |
| --- | --- | --- | --- |
| S1 | 4 | insert button 0.87 s (18° fly-in) → full-figure MS 0.43 (29 %/s) → insert 0.33 → WS bed creep 1.98× over 5.0 s | "Roblox" 2.5 % |
| S2 | 4 | EWS plaza rush 2.2× in 1.17 s → MS stall 1.5× → CU at 2.6 s | "Roblox" 7.5 %, "NPC?" 11.8 % |
| S3 | 4 | WS couch 1.40× in 0.87 s → MS + trade UI 0.77 → CU smirk at 1.63 → whip to night WS 2.4 | "TRADE", "in" 5.4 % |
| S4 | 3 | CU face from frame 0 (coin on "ONE" 0.8 s) → ECU eyes at 1.87 (settle 17.6) → ECU blink + coin 2.87 | coin flash |
| S5 | 4 | MS bed 12 %/s 0.77 → smash ECU eyes on "NEVER" 0.77 → POV tablet 1.13 → MS 2.57 | "Roblox?" 4.6 % |
| S6 | 4 | WS room 12.6 %/s 0.77 → MCU dad on "DAD" 0.77 → POV tablet 1.43 → MS kid 2.17 | "played" 2.5 % |
| S7 | 4 | WS viewfinder 0.33 → rush 2.49× in 1.4 s to CU kiss (−6.7°) → zoom-through to game WS 1.73 → CU facecam 2.8 | "Roblox" 3.7 % |
| S8 | 3 | MS teacher 2.27 s, push to MCU on "TEACHER" (0.8 s) → MS kid "No Roblox" 2.27 | "No" 2.1 % |
- **Hook rules from the table:**
  - The first cut comes at a median of 0.82 s (0.33–2.27 s), and 3–4 shots play in 3 s.
  - A CU or MCU face appears by 1.7 s in 6 of 8 shorts (S4 at frame 0; S5, S6 and S8 at 0.8 s).
  - Working game UI or a POV proves the premise by 1.1–2.7 s.
  - The first shot pushes at a median of about 7 %/s, twice the norm. 5 of 8 hooks contain an in-shot rush of 1.4× or more.
  - The punch lands on the premise noun. No hook opens with a pull-out.
- **Long-form hooks** open on one 3–8 s creep shot of 1.67–1.88× (12–20 %/s) under the title question (L3, L5, L6).
  - L4 instead opens on an ECU and then rushes 3.75× in 2 s.
  - A teaser montage of 0.3–1.5 s shots follows, then the Day-5 flash-forward and "Okay, I can explain…" with a rewind.

## (b) Why it works: camera psychology (sources paraphrased)
- **Close-ups make children read minds, if the face shows emotion.** Close-ups of a sad face led viewers to attribute more
  mental states than long shots did, but a neutral face showed no effect ([Rooney & Bálint 2018](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2017.02349/full)).
  - More close-ups help only up to a point. Too many reduce the effect ([Bálint et al., "Shot scale matters"](https://www.academia.edu/80607236/Shot_scale_matters_The_effect_of_close_up_frequency_on_mental_state_attribution_in_film_viewers)).
  - So keep CUs for feelings and decisions, and cap them at about 15–20 % of shots.
- **Looming grabs attention; receding does not.** Expanding (approaching) stimuli capture attention, receding ones do not ([Franconeri & Simons 2003](https://visionplus.psych.northwestern.edu/Papers_files/FranconeriSimons_Motion.pdf)).
  - Objects on a collision path with the viewer get priority ([Lin, Franconeri & Enns 2008](https://visionplus.psych.northwestern.edu/Papers_files/LinFranconeriEnns_PsySci.pdf)).
  - This is the case for push-ins, rushes, and characters running at the lens. Pull-outs inform but do not hook, so use them only for reveals.
- **Cuts and punches trigger orienting responses.** Structural changes such as cuts cause involuntary orienting (heart-rate
  deceleration) ([Lang 1990](http://journals.sagepub.com/doi/abs/10.1177/009365090017003001)).
  - A faster edit rate raised arousal and memory without overloading viewers, within limits ([Lang et al. 1999/2000](https://www.researchgate.net/publication/249025611_The_Effects_of_Edits_on_Arousal_Attention_and_Memory_for_Television_Messages_When_an_Edit_Is_an_Edit_Can_an_Edit_Be_Too_Much)).
  - A word-locked punch is our inference from this research: a micro-orienting event that tags the keyword. There is no direct study of zoom punches.
- **Kids look when the form signals content.** Young viewers use formal cues (sound effects, children's or odd voices, auditory
  changes) to decide whether to look, and comprehension keeps them looking ([Anderson & Lorch, active theory](http://files.eric.ed.gov/fulltext/ED176848.pdf)).
  - Formal features such as action, zooms and SFX shape children's attention ([Huston & Wright](http://files.eric.ed.gov/fulltext/ED140950.pdf)).
  - Therefore every camera hit must sit on a meaningful word or SFX. Never punch at random.
- **Faces and eyes come first.** Newborns detect eye contact ([Farroni et al. 2002, PNAS](https://www.pnas.org/doi/10.1073/pnas.152159999)).
  - In complex scenes, infants' looking at faces grows across the first year ([Frank, Vul & Johnson 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2663531/)).
  - Younger children look more at the eyes, and older ones more at a talking mouth ([Frank, Vul & Saxe](https://langcog.stanford.edu/papers/FVS-underreview.pdf)).
  - So frontal faces looking at the lens, big readable eyes, and a mouth inside the CU.
- **Low angle means power, high angle means small. Treat this as a convention.** Camera angle predictably shifted how strong
  viewers judged characters to be, while viewers barely remembered the angle itself ([Kraft 1987](https://link.springer.com/content/pdf/10.3758/BF03197032.pdf)).
  - Power is partly represented as vertical position ([Schubert 2005](https://www.researchgate.net/publication/7686307_Your_Highness_Vertical_Positions_as_Perceptual_Symbols_of_Power)).
  - One related effect failed a pre-registered replication ([Giessner et al. 2019](https://online.ucpress.edu/collabra/article/5/1/25/113011/Power-and-Vertical-Positions-in-an-Organization)).
  - Use the angle as an amplifier on parents, teachers and monsters, and combine it with scale (giant face above a tiny kid).
- **A Dutch angle reads as imbalance and unease** ([Wikipedia: Dutch angle](https://en.wikipedia.org/wiki/Dutch_angle); [CineD](https://www.cined.com/the-craft-of-the-dutch-angle-unease-distortion-and-doubt-in-a-tilted-frame/)).
  - For kids keep it at 3–7°, on panic, menace and silly beats. Never hold it under calm dialogue.
- **The first second is the swipe gate.** YouTube publishes no "good" Stayed-to-watch benchmark. A 2023 study of 5,400 Shorts found
  that the best performers kept 70–90 % of viewers past the swipe ([Shortimize summary](https://www.shortimize.com/blog/youtube-shorts-retention-rate)).
  This is industry data rather than peer-reviewed research. It is the reason for a face plus motion plus the premise word inside 1 s.
- **Vertical framing rewards height and faces.** 16:9 suits width, two-shots and lateral moves ([Tone Production](https://toneproduction.net/shooting-vertical-video-framing-9-16/)).
  - The classic guide puts the eye line about a third down and shrinks headroom as framing tightens ([Stills Lab](https://stillslab.com/news/headroom-and-lead-room-where-to-actually-put-a-face-in-the-frame)).
  - In Shorts, platform UI covers about 309 px at the top, 380 px at the bottom, 49 px at each side and a right button rail on
    1080×1920 ([Kreatli](https://kreatli.com/safe-zone-checker/youtube-safe-zone-checker)). A stricter guide reserves 288 top / 672 bottom / 192 right ([Socialync](https://www.socialync.io/tools/safe-zones/youtube-shorts)).

## (c) Decision table (S = shorts, L = long-form; measured medians from the beat pass, n per beat in brackets)
| Beat | Size (alt) | Angle | Camera move | Dur S / L | Next shot | Long-form difference |
| --- | --- | --- | --- | --- | --- | --- |
| Hook [8+6] | CU (MCU, WS→rush, ECU) | eye | push 8 %/s, or a 1.4–2.5× rush in ≤1.4 s; settle 10 %; punch the premise noun | 0.6–1.35 / 3–4.5 s | POV/insert proof, CU | one MS creep 1.7–1.9× (18 %/s), then teaser shots |
| Premise reveal [12] | insert/POV (CU) | eye | settle 8 %, punch 5 % + ring burst on the reveal word | 0.8–1.4 / 1.5–4.4 | CU reaction | zoom-through into the screen or portal |
| Rule / setup [8] | MS (insert) | eye | push 2.9 %/s, one punch on the rule word | 1.5–3.5 / 2–5 | insert, MS demo | near-static (0.6 %/s), no punches; extras act out each rule |
| Day card [55] | WS new set (MS) | eye | hard cut on "Day"; push 5.1 %/s; numeral slam = impact 10 % + 0.25 s shake | 1.0–2.1 / 2.2–4.5 | insert prop, CU | push 2.9 %/s; one big card punch (L3 3:46.6 +48 %) |
| Escalation list [21] | MCU same framing (MS, insert) | eye | punch every item 3.2 %, settle in 8 %, counter up; end on a pull-out of the pile | 0.9–2.0 / 1.9–3.3 | next item, WS pile | MS/WS, small roll |
| Joke / punchline [28] | MS full body (WS, ECU gag) | eye | push 5 %/s; punch 7.5 % (up to 35 %) on the punch word/SFX; 0.3 s shake on impacts | 1.1–1.9 / 1.5–4.6 | CU reaction, WS | MS two-shot, punch 2.5 %, smash cuts |
| Reaction [14] | CU (MCU) | eye | settle in 8 %; punch 7 % on the reaction word | 0.4–1.5 / 1.3–2.9 | back to MS/WS | MCU, push 4.7 %/s |
| Shock / scream [12] | CU (ECU) | eye + 6° roll | impact 12 %, shake 2 % for ~10 frames; optional one 360° spin per film | 0.5–1.05 / 0.75–1.5 | MS, insert | same, slightly longer |
| Threat / danger [17] | WS of the big thing (MCU angry face) | low, 5° | tilt-up or fast pull-out reveal; impact 15 % on SLAM; shake | 0.6–3.6 / 1.9–3.9 | CU fear after ~0.6 s | 33 % pull-out reveals; ECU monster eye; darker, cooler light |
| Power (parent/teacher) [11] | MCU centred (MS) | low | push 3.4 %/s; glint + punch on the order word; roll 5° on a wager | 2.0–2.9 / 1.4–3.2 | kid CU | giant face CU in the sky above the small avatar (L4 2:42.5) |
| Sad / low point [13] | CU tears (MCU, EWS before it) | eye | steady push 4 %/s, no punches, no shake; background blur; EWS→MCU 3.95× once | 0.9–2.2 / 1–5 | insert (the call), CU | MCU, holds up to 5 s |
| Realization / idea [9] | CU (MCU) | eye | in-shot rush MS→CU about 1.9× in 1.1 s; punch 9–16 % on the trigger word | 0.8–1.4 / 1.5–4.9 | insert of the solving object | MCU, gentler push (7.5 %/s) |
| Triumph / comeback [14] | MS full body (WS) | eye | short cuts (0.6 s) on a sunburst, settle 8 %, then one long hold or crowd pull-out | 0.5–2.1 / 2.6–3.5 | WS crowd | WS/EWS world, 4° roll, push 4.3 %/s |
| Chase / action [14] | WS track (MS running at the lens) | eye (L: high) | lateral track; roll 5°; 0.3–1 s shake bursts; whip between places | 1.4–2.3 / 1.4–5.5 | CU fear, WS | orbits ±14–29°, crane, high overviews |
| Dialogue [12] | MCU singles facing the lens (CU) | eye | settle in 8 %, punch 5 % on the key word of each line | 0.8–1.5 / 2.7–4.6 | reverse MCU | frontal MS two-shot on the thirds, near-static, OTS rare |
| Insert / screen / UI [17] | insert/POV (ECU) | eye | almost static (0.5 %/s); punch on tap/stamp; blur the room behind | 0.6–1.5 / 1–4.2 | CU, MS | a 4–6× push into the readout works as a beat |
| Transformation [12] | MS held frame (WS) | eye | hold still; poof or sparkle sweep covers the swap; small impact | 0.5–4.3 / 3–7 | MS, CU | WS, in-place set morph |
| Call-to-action [25] | insert UI sheet (MS) | eye | static, defocused background, punch on the keyword | 2.3–3.2 / 3.5–6.4 | MS button gag | same |
| Loop ending [14] | earlier shots reversed | eye | VHS rewind, 3–6 frames per shot, land on frame 0 | 0.1–0.28 per clip | frame 0 | 12–19 clips |

## (d) Framing rules
**9:16 (shorts)**
- **Horizontal position.** Singles sit centred (x ≈ 0.50) and face the lens. Two characters stack vertically (a giant face on top
  and the avatar below) or stand shoulder to shoulder in an MS.
- **Eye line (measured):** CU 0.37–0.45 of height from the top (median about 0.42), MCU 0.36–0.44, MS 0.25–0.35, WS about 0.45.
  This sits lower than the 1/3 rule because the top 16 % is under Shorts UI and the caption sits at 64.5 %. The engine's FRAMING
  table (section f) sets every size by head width and eye line from the v7 measurement.
- **Headroom:** a CU crops the top of the hair (0–5 %), an MCU leaves 5–10 %, an MS 10–15 %.
- **Caption-safe zone.** The caption is centred at 64.5 % height, on the chest. Keep eyes and mouth above 58 %.
  Keep all text inside y 16–70 % and x 5–82 %, which avoids the header, the description block and the right button rail.
- **UI placement.** The competitor puts the HUD counter at the very top right (S4 00:01.2), where Shorts UI can cover it.
  We place counters at y 17–22 %, top right. The Roblox menu icon goes top left at the same height. Toasts and modals go centre
  at y 25–50 %. Comment sheets slide up from the bottom and must stay above 70 %.

**16:9 (long-form)**
- **Eye line:** 0.30–0.45 (median about 0.38), closer to the third line.
- **Horizontal position.** Singles sit centred or on a third. Two-shots put one character on each third (Mom left, kid right:
  L5 1:21.5). Trios stand in a row across about 70 % of the width (L6 6:51). The game avatar is centred with the giant parent
  face filling the top half (L4 2:42.5).
- **Caption** at 70–72 % height over the torso. When the subject is centred, it moves into the empty side (L6 0:31.5).
- **Reserved areas.** The right 10 % holds the progress meter (L1, L2) and the top right holds info cards. HUD goes in the
  corners. Keep action at x < 88 %.

## (e) Ten classic sequences (timings measured)
1. **Hook rush:** WS of the set with a 12 %/s push (0.77 s) → cut on the subject word to an MCU with a punch (0.67 s) → POV of the game proof (0.73 s) → MS deadpan reaction (0.97 s). (S6 00:00.0–00:03.1)
2. **Day opener:** hard cut on "Day" to an MS/WS with the card, settle about 20 % (1.5 s) → insert of the absurd prop (0.8 s) → CU reaction with a symbol (0.9 s) → POV WIN or counter → SPLAT gag in MS. (S5 00:09.2–00:12.4)
3. **Decision / trade:** MS of the annoying relative → CU smirk on "So you" (0.6 s) → POV UI with a hand pressing (1.0 s) → MS of the relative dematerialising → MS/WS reward with a 5 % punch on YES. 4–5 s in total. (S3 00:20.7–00:25.4)
4. **Gag, onlookers, reveal:** WS trip gag → 0.3 s cut to the gasping onlookers → pull-out at 0.56× to the whole school (0.8 s) → MCU kicker line. (S1 00:18.5–00:21.1)
5. **Escalation list:** one framing per item at 0.7–1.5 s each with a punch per noun and a counter rising, 7 shots in 4.2 s, ending on a WS of the result. (S4 00:18.0–00:22.2; S1 00:31.1–00:34.9)
6. **Threat reveal:** low-angle tilt-up on the tower (0.6 s) → fast pull-out to the tower in a lava sea (−66 %/s) → game fail WS → kid rage CU with shake and a 10 % punch on "impossible!". (S6 00:36.5–00:42.7)
7. **Low point:** EWS of the empty hall → 3.95× push over 2.5 s into an MCU → CU tears with background blur (1.1 s) → insert of the trade request. (S3 00:34.1–00:40.6)
8. **Idea to twist:** MS → 1.91× rush to CU on "HOT!" (1.1 s) → +16 % punch on "Too hot?" → low-angle insert of the thermostat → WS in-place lava-to-ice transformation (1.6 s). (S6 00:44.5–00:48.7)
9. **Climax press:** alternating CU and insert, 5 shots in 1.3 s, ending on the press and a smoke/crystal transformation. (S3 00:43.4–00:45.3)
10. **Long-form readout beat:** trigger line in MS → WS time-lapse (1.5–4 s) → wake pull-out at 0.57× in 1 s → 5–6× push into the clock insert in about 1 s → MCU reactions → WS of the changed world. (L2 4:09.5; 9:19.6)
- **Loop coda:** comment sheet (2.5–3 s, static) → relapse button gag in MS → VHS rewind of 6–19 clips at 0.1–0.2 s each → frame 0. (S5 00:47.4–00:53.4)
- **Two-layer power (long-form):** sky-face CU line → avatar MS reaction (1.0 s) → UI insert of the consequence → avatar MS payoff with a "POP!" punch. (L4 3:21.7–3:29.6)

## (f) Engine v7: the camera per format (operative)
Sources: bible/09 section 3 (`analysis/tools/framing.py`), the S5/S6/L6 sheets in `.work/study/*/sheet_00.jpg`, and the
diagnosis of our rejected ep02 v6 (`.work/v7/ours_study`): alternating cropped CUs and tiny-hero wides, every shot eye-level,
37 % settle-ins, 10 whips + 2 white flashes in 49 s, red grades on the cast. Code: `engine2/web/cam.js`, `stage.js`, `direct.js`,
`fx.js` (TRANS), `light.js` (LIGHT.CAST). Boards: `.work/v7/camera_short.jpg`, `.work/v7/camera_long.jpg`, `.work/v7/grade_before_after.jpg`.

**Formats never mix.** short = 9:16 = 1080x1920 = `format: 'short'`; long = 16:9 = 1920x1080 = `format: 'long'`. `make.sh` prints
the format and size first and stops if the rendered picture has the other size; `qa.py` fails on a size that does not match
`EPISODE.format`.

### Framing: head width / frame width, eye line / frame height (`FRAMING` in cam.js)
| size | short head W | short eye | long head W | long eye | headroom rule |
| --- | --- | --- | --- | --- | --- |
| ECU | 1.00 | .44 | .55 | .44 | may crop the head |
| CU | .55 | .40 | .30 | .42 | hair top may be trimmed by up to 1.5 % of H |
| MCU | .38 | .38 | .19 | .40 | whole head, >= 3 % of H above it |
| MS | .24 | .38 | .12 | .40 | whole head >= 3 %, arms and hands inside the frame |
| MWS | .18 | .40 | .09 | .41 | same as MS |
| WS | .12 | .43 | .065 | .43 | same as MS |
| EWS | .07 | .46 | .035 | .46 | same as MS |
- Measured targets: shorts head W p25/50/75 = .12/.24/.36 with eyes at .35-.44; long .07/.09/.15 with eyes at .39-.46. The
  long MS is now a full figure in its room (v6 was "body 1.05 H", cropped).
- The headroom rule holds at the shot's peak zoom (`CAMNORM.zMax`: 1.18 short, 1.12 long = push + punch + settle) and after
  the keystone. All zoom moves (push, settle, punch, impact, the compositor's word punch) scale about the eye line
  (`cam.focX/focY`), so a push-in never drives the head out of the top.
- Sitting characters are framed on their real head height (SCENE corrects the anchor for the folded legs); the arm reach of
  the current pose (`halfW`) keeps hands inside MS and wider.
- **Two-shots are the default for two speakers.** `cam: { on: ['mom', 'pip'], size: 'MS' }` (`CAM.frame2`) puts both heads at the
  size's head width (average) with both bodies inside 88 % of the width. SCENE with two or more actors and no `cam` frames a
  two-shot; the dialogue beat frames a two-shot when the shot has two actors (`single: true` or a `size` for one).

### Angles that read in 2D (`ANGLES` in cam.js, `CAM.angle`, `cam: { angle }`)
A high or low angle is three things at once:
1. **Keystone** (`CAM.keystone`, applied by SCENE after the world and screen FX, before POV hands, UI and captions): the finished
   frame is redrawn in ~480 horizontal strips with a true pitch homography (focal length 1 H). High = -15 deg (short) / -14 (long):
   top wider, the head bigger than the feet, verticals converge downward. Low = +15 / +14: bottom wider, legs long, the subject
   towers. Overscanned so no edge shows; the eye row stays fixed; `CAM.frame` divides out the magnification so the head width
   stays on the table (high angles show the subject at 90 %). Cost 2.3 ms (short) / 2.6 ms (long) per frame.
2. **Parallax tilt** (`cam.tilt` -2.2 high, +2 low): far layers move by tilt x 12 % of H at depth 0, so the horizon climbs above
   the heads (more floor, the obby course seen from above) or drops below the shoulders (the subject against the sky).
3. **Placement**: high puts the eye line 8 % (short) / 7 % (long) lower, low 4 % higher.
- Points drawn after the warp (UI that follows a character) use `toView(cam, x, y)` instead of `toScreen`.
- **When:** eye level for real-world dialogue and jokes; **high** for every in-game establishing shot (the recipes'
  `angle_game`: day_card, hook, rule_setup, chase on the game sets), and for "small" moments (sad at 60 %); **low** for power
  (parents, teachers), threat (towers, giants, lava sea) and triumph (the win pose); **dutch** only on panic (shock 6 / 5 deg) and
  chaos (shorts chase 4 deg), never on calm beats.

### Recipes per beat (`camera_recipes.json` -> `web/recipes.js` via `tools/recipes_js.py`)
| beat | short: size, angle, push %/s, settle, punch, out | long: size, angle, push %/s, settle, punch, out |
| --- | --- | --- |
| hook | MS (game: high), 10, -, keyword 4 %, whip | MS (game: high), 12 (cap 1.9x), -, keyword 2.5 %, whip |
| hook_word / proof / face | MCU / insert / MCU, 4 / 2 / 4, impact 8 % on the word | CU / insert / MCU, 3 / 2 / 3 |
| premise_reveal | insert, 2.5, settle 6 %, keyword 5 % | insert, 2, -, keyword 4.5 % |
| rule_setup | MS (game: high), 3, -, keyword | MS (game: high), 0.6, -, none |
| day_card | WS (game: high), 5, settle 6 %, keyword 3 % | WS (game: high), 2.9, settle 4 %, none |
| escalation | MCU, 3, -, every chunk 3.2 % | MS, 2, -, keyword |
| joke | MS, 5, -, keyword 7.5 % + impact | MS, 3.5, -, keyword 2.5 % |
| reaction | MCU, 4, -, keyword 6 % | MCU, 3.5, -, keyword 3 % |
| shock | CU, dutch 6, 1.5, -, impact 12 % + shake | CU, dutch 5, 2.5, -, impact 12 % |
| threat | WS low, 4.5, -, impact 15 % | WS low, 2, -, impact 10 % |
| power | MCU low, 3.4, -, keyword | MCU low, 2.5, -, keyword |
| sad | CU high 60 %, 4, -, none | MCU high 60 %, 3, -, none |
| realization | MS rush 55 %/s capped 1.9x (to CU), keyword 9 % | MCU, 4.5, -, keyword 6 % |
| triumph | MS low, 3, -, keyword | WS low, 4.3, -, keyword |
| chase | WS (game: high), dutch 4, 4.5, shake | WS (game: high), 2, - |
| dialogue | two-shot MS / single MCU, 3, keyword 4 % | two-shot MS / single MCU, 1.9, keyword 3 % |
| insert | insert, 0.5 | insert, 1.8 |
| transformation | MS held, 1.5, out **poof** | WS held, 2.4, out **poof** |
| cta | insert static | insert 0.8 |
| loop | insert static, out whip | insert static, out whip |
- Shares the recipe sizes give on ep02's beat mix (42 beat shots): MS 43 %, WS 26 %, MCU 17 %, CU 7 %, insert 7 %; settle-ins
  14 %; transitions 37 cuts, 4 poofs, 1 whip. Long-form shares depend on its own beat mix (more dialogue, rules and jokes);
  the per-beat long sizes follow the L3-L6 notes. Targets live in `camera_recipes.json` `targets`.
- Settles: only day_card and premise_reveal (short) / day_card (long) in the recipes; shots without a beat settle on 12 %
  (short) / 5 % (long) of cuts (`HOUSE.settleShare`). v6 settled 37 %.
- Pushes: shorts 3-13 %/s (the 55 %/s realization rush is capped at 1.9x), long 1.9-4.8 %/s; inserts, cta and loop sit still.
- Punches land on keyword caption chunks (`punch_on`), shorts 22-50/min, long 9-18/min.

### Opening (`OPENING()` in direct.js)
- **Short:** `OPENING({ t0, t1, word, hero, wordShot, proofShot, faceShot })` builds the measured first 3 s: (1) MS/WS of the hero
  mid-action pushing 10 %/s until the stressed premise word (default 0.8 s); (2) a smash cut on that word to an MCU/ECU face with an
  impact punch; (3) POV or insert proof at 1.1-1.5 s; (4) a CU/MCU face; then a whip into the story. It warns when the first cut
  is after 1.4 s, no face is on screen by 1.7 s, or fewer than 3 shots play in 3 s.
- **Long:** `OPENING({ t0, t1, hero, zoom: 1.6, spin })` is one held MS cold open pushing 1.2-1.9x over its length (push =
  ln(zoom) / duration), cutting (or with `spin: true` smearing) into the teaser and flash-forward the episode adds.

### Transitions and VFX (`TRANS` in fx.js)
- **Cut by default** (85-95 % of transitions). Every recipe's `transition_out` is `cut` except: whip out of the hook and on the
  loop, `poof` out of a transformation. No recipe uses `flash`; `tools/recipes_js.py` refuses one.
- `whip` (5 frames): the outgoing frame slides out and the incoming follows right behind, both with a directional blur that peaks
  mid-way, plus speed streaks cut from the pictures themselves. No navy gap, no white lines, picture on every frame.
- `smear` (8 frames): the spin reveal, a rotational smear over a zoomed copy of the same picture.
- `poof` (20 frames: 2 in, 14 held, 4 out): a local cloud burst over the subject hides the swap (centre `trO: { x, y }`).
- `zoomThrough` into a screen or portal is a per-shot choice (premise reveal, insert), not a default; its white pop peaks at 40 %.
- `flash` stays for explicit use; it never blanks the frame (peak 70 %), and a shot's `fx.flash` is capped at 70 % too.
- **Day titles** are written over the first shot of the new place: `beatShot('day_card', ..., { day: 3 })` (or `day: 3` in a
  `scene({ beat: 'day_card' })`) draws `UI.dayCard` over the shot and hides captions while it plays. No separate card frame.

### Light on the cast (`LIGHT.CAST`, SCENE `castLight`)
- A set grade (`light`) or mood (`mood`) grades the set at full strength, but characters are laid back on top lit only by the
  look's mild cast light: a tint of at most 15 % (lava/danger and anger turn **warm orange, never red**; night and mystery cool),
  a small brightness and saturation change, and a soft rim on the light side (lava from below, moon from the top left).
  Foreground set pieces, world FX and the OTS shoulder keep the full grade. `castLight: 'graded'` restores the old full-frame grade.
