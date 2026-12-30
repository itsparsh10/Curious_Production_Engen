# 07 · Film grammar learned from the reference videos

Source: 8 shorts (9:16, ~55 s) and 6 long-form videos (16:9, 8–23 min), studied frame by frame.
- **Numbers:** `analysis/tools/study.py` (OpenCV: every frame at 30 fps), `transcribe.py` (word timings) and `summarize.py`. The pooled norms are in `engine2/norms.json`.
- **Per-video notes with timestamps:** `.work/study/notes/S1–S8.md` and `L1–L6.md`.

## Measured norms

| | Short (9:16) | Long (16:9) |
| --- | --- | --- |
| Median shot | 0.81 s | 1.6 s |
| Shots under 1 s | 61 % | 21 % |
| Cuts per minute | 57 | 25 |
| Slow push-in underneath | 3.9 %/s on 59 % of shots | 2 %/s on 64 % of shots |
| Punch-in on a word | +2.8 %, 36 per min, back in ~4 frames | +2.5 %, 12 per min |
| Shot opens zoomed and settles | 26 % of shots | 7 % of shots |
| Narration pace | 150 wpm, almost no gaps | 112–147 wpm |
| Loudness | −14 LUFS | −14 LUFS |
| Sound events | ~80 per min | ~83 per min |

In L1 and L2 the cut detector reports long shots. The cutting is no slower: the camera makes fast moves inside one big set (7–15 per minute), so the framing still changes about every 2–3 s.

## Story template (every short, and the long-form at larger scale)
1. **Hook by 2.5 s.** A "What if you…" question, with the premise shown as working game UI within 1.5–2.7 s.
2. **Flash-forward.** Cut to the Day-5 threat, then "Okay, I can explain…", then a VHS ◀◀ REWIND into the story.
3. **Five days.**
   - Each day cuts hard on the spoken word "Day", to a new or re-dressed set.
   - The day card plays for 1.1 s with captions hidden. Letters write on one per frame, the number slams in at 2× for 2 frames, then a yellow ring and an underline swoosh.
   - Days 1–4 run 4–8 s each. Day 5 is the longest (13–21 s in shorts, 22–30 % of long-form runtime).
4. **Subscribe gag at 47–65 %** of runtime. It is a joke inside the premise ("Everyone who subscribes gets [premise item]"), with a finger pressing the button.
5. **The twist uses a character's own trait,** which was planted earlier. Examples: Dad's thermostat freezes the lava; the teacher's "Yes, sweetie?" reflex walks her into it.
6. **Comment gag at 87–91 %.** A fake comment sheet where "@You" types the keyword.
7. **Loop.** A rewind montage of earlier shots, ~3 frames each, that lands on frame 0. Measured seam difference: 2–3/255.
8. **Long-form only.**
   - A device or rule gives each stage, with bursts of 2–4 triggers followed by 60–130 s of adventure.
   - Every early prop or rule pays off later, and the midpoint twist lands near 50 %.
   - The hook flash-forward is repeated near the climax.

## Shots and camera
- **Shot size by job:** jokes play in wide and medium-wide shots, emotion and reactions in close-ups, information in inserts (screens and UI).
- **Low angle for power** (Mom, the teacher). Big pushes are saved for spectacle and for the emotional low point. One 3–10× camera dive per act in long-form.
- **The camera never stops.** Every shot pushes in slowly. Punch-ins land on stressed words (median offset 0.0 s from the word onset).
- **Real life and the game connect through:**
  - match cuts (a face to its avatar)
  - zoom-throughs into screens
  - split screens with a zigzag divider
  - the parent's giant face in the sky above the small avatar
- **Transitions:** mostly hard cuts. Whips are 4–5 smeared frames. White flashes are 1 frame and rare. A poof is 2 frames in, ~14 held, 2–6 out, and it hides a character swap or size change.

## Characters and acting (reference, then what we add)
- **Reference:** bodies face the camera, even while walking sideways. Limbs are rigid and swing from the shoulder and hip.
  - The walk is a crab walk: legs kick out sideways in turn, the opposite arm swings, the body rolls about ±5° and bobs. Steps take 0.25–0.4 s.
  - Jumps and landings have no squash. Comic words, speed lines and shake sell impacts instead.
  - Mouths swap 3–5 shapes every 2–3 frames and are not matched to phonemes.
  - Blinks last 2–3 frames. Brows and eyes do most of the acting.
- **We add:**
  - soft elbows and knees, plus IK so hands reach real points (cheeks, chin, door, prop)
  - a 3/4 head turn, and eyes that track a target
  - anticipation before jumps, a landing squash and settle, and recoil on hits
  - personality per character (Pip bouncy, Mom hands-on-hips, Dad proud and goofy, Nana slow)
  - lip sync driven by the voice's loudness

## Captions
- **Chunks** are 1–3 words that change every 0.36–0.64 s. They pop 0.6× → 1.15× → 1.0× over 3 frames and have no exit animation.
- **Position:** centred at 64.5 % of the height in shorts and about 70 % in long-form. In long-form the caption moves into the empty side when a character is centred.
- **Colour:** one keyword per chunk is coloured by meaning.
  - pink: family and Mom
  - green: rewards and game words
  - yellow: stakes
  - purple: rules and sleep
  - cyan: numbers
  - red: danger
  - Dialogue takes the speaker's colour.
- **Typed text:** chat and system lines type on with a yellow block cursor.

## Light and world
- **Time of day** is mostly a palette swap plus props (sun, moon, clock, lamps).
- **Light follows emotion and power:**
  - a dark cool corner for the crying kid, against a neon parent
  - purple with red eyes for a threat
  - a yellow sunburst for the comeback
- **Consequences stay on set** (a coin pile, a dragon in the window). One object runs through the whole film (in S3, the cookie).
- **A Roblox-like menu icon in the top-left corner** tells kids "we are inside the game".
