# Long-form profile (16:9, 1920x1080, 30 fps)

**V10.2 [Measured on our own story demo, `.work/v10_2/episodes/V10_2_LONG_STORY_DEMO`]:** 14.0 cuts / min, median shot
2.37 s, 1.9 punch-ins / min, 40 % of shots with camera motion; frozen holds removed with slow pushes. Landscape suits the
one-take crossing and real two-shots; it still cuts at about 60 % of the reference rate. Next episodes: cut-ins on
reactions during the conversation, a second angle in the long take.

Same engine, cast, physics and contact rules as the short. What changes is the directing. Numbers: the long references
L1-L6 (`.work/study/index.txt`), measured in the v10 study. [Measured] vs [House rule] as in SHORT.md.

## Pace
- [Measured] 24.5 cuts / min, median shot 1.633 s, ~12.4 punch-ins / min, captions on 46.9 % of the runtime,
  ~130 words / min. Voice: kokoro SPEED 0.97 (make.sh default for `format: 'long'`).
- [House rule] Do not cut long-form at short pace: the old `reels/ep02_wide` ran at 69.3 cuts / min.
- [House rule] Acting beats may hold 3-5 s; the motion suite adds +0.3 s after each action in long-form.

## Structure [House rule]
- A cold open (one held MS pushing 1.2-1.9x: `OPENING({ t0, t1, hero, zoom })`), then acts of 30-60 s, each opened by an
  establishing WS of a room the first time we go there.
- Loops and day cards are optional; a clear act turn every 45-60 s keeps the arc readable at 3-5 min.

## Camera and framing
- [House rule] More room around the action than the short: the motion-suite FIT puts the floor at 86 % of the height;
  wides establish, MS / MCU carry dialogue; two-shots are wider (both bodies in frame).
- Captions go into the empty side of the frame (stage.js `_captionClear`, long branch), never over a face.
- Physical beats: locked frame of the whole action, as in the short. For a full-height action (a ceiling launch) the
  16:9 frame makes the character small: cut in to a MS for the landing.

## Motion
Identical to the short (`profiles/SHORT.md`, Motion). The physical QA is format-independent: the same contact frames,
the same planted-foot tolerance.
