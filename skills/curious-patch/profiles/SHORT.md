# Short profile (9:16, 1080x1920, 30 fps)

**V10.2 [Measured on our own story demo, `.work/v10_2/episodes/V10_2_SHORT_STORY_DEMO`]:** cut at 25.3 cuts / min,
median shot 1.88 s, 0 punch-ins, 50 % of shots with camera motion, 1 cut in the first 3 s. That reads well for acting
but is half the reference pace (57 / 0.81 s / 36 / 87 % / 3-4). Next episodes: more cut-ins on reactions, punch-ins on
keywords (`direct.js` beats), and no establishing shot where the characters are under ~25 % of the frame height
(`CAMDIR.SIZE.establish` .32 is the floor, prefer `action` .45 or `twoShot` .6 in 9:16).

Merged in v10.1 from the v9 `shorts/insights/` notes (copied to `profiles/insights_v9/`, unchanged) and the v10 motion
study. Labels: [Measured] = read off the reference videos (S1-S8, `.work/study/index.txt`); [House rule] = our choice.

## Pace
- [Measured] Median shot 0.81 s, ~57 cuts / min, ~36 punch-ins / min, ~80 sound events / min, ~150 words / min with
  almost no gaps. v9 ep02 cut at 69.3 cuts / min.
- [Measured] 3-4 cuts in the first 3 s and a face by 1.7 s.
- [Measured, v10 motion study, 90x160 grey frame difference] the competitor shorts: median 5.20-7.73, 18-29 % of
  frames below 3.0 (low movement). Our v9 short: median 2.81, 51 % low. Raise it with acting, staging and the camera
  moves below, never with shake or flashes.
- Voice: kokoro SPEED 1.12 (make.sh default for `format: 'short'`).

## Hook [House rule]
- Frame 0 is the most dramatic true moment: one face at least 22 % of the frame width, the danger visible around it.
- The first line is a "What if ... ?" whose answer is the video. One idea per shot; something new in kind every 6-8 s.
- Story shape the references repeat: hook, flash-forward to the worst moment, rewind, Day 1 to Day 5 (each bigger), a
  mid-video gag, a twist planted early, a loop back to frame 0 (rewind starts when the last word ENDS: `LINE(i, 'e')`).

## Camera and framing
- [Measured] Slow push 3-13 % / s on 59 % of shots; punch-in about +3 % on a stressed word, back in about 4 frames;
  hard cuts in 85-95 % of joins; whips are 4-5 frames; white flashes are rare (we use none).
- [House rule] hook / shock / emotion: MCU or CU. Power (Mom): MCU low angle. Jokes and action with legs: MS / MWS.
  New game world: MWS high angle. Eyes stay near the same spot across a cut (review.js EYE-JUMP). No overlaps.
- [House rule, v10.1] Physical beats use a LOCKED frame of the whole action (`FIT(x0, x1, floorY)` in the motion
  suite: the action span fills the width, the floor at 80 % of the height) so contact reads against a still world.
- Safe zone [House rule]: faces and words between y 288 and y 1248, at least 60 px from the left and 180 px from the right.

## Captions
- [Measured] 1-3 words, centred at 64.5 % of the height, pop in, no exit animation.
- [House rule] One coloured keyword per chunk by meaning (pink family, green reward, yellow stakes, red danger). Never
  over eyes or mouth (review.js CAPTION).

## Motion (shared with long-form)
- R6: six blocks, no elbow / knee / wrist. Walk: shoulders swing opposite the legs; jump / fall: arms straight up.
- The head leads; the planted foot never slides (motion_qa FOOT_SLIDE <= 3 % of the foot width); nothing is ever fully
  still (idle breathes, shifts weight, blinks).

## Sources for the rest
Algorithm, kids rules and originality, expression VFX, environment / light / colour and the design loop:
`profiles/insights_v9/01_algorithm.md`, `03_kids_rules_and_originality.md`, `06_expression_vfx.md`,
`07_environment_light_colour.md`, `08_design_loop.md`.
