# V16 foundation repair evidence

The original check matched 53 of 57 files. Each change below is individually recorded. No other protected hashes changed.

The three recovered baseline copies match their sealed SHA-256 values. For direction_pass.py the sealed source was unavailable. Its diff starts at the incoming working copy. The old sealed digest remains in the history.

## Before sealing

- A fresh diagnostic prepare reproduced missing web/char_views.js and web/motion_life.js. Strict preparation refused the four unsealed files.
- The direction suite failed all four cases with FileNotFoundError on web/dress_pre.js.
- After repairs, check.py --preseal passed 13 plan tests, 13 story tests, four direction tests and focused positive and negative checks for preparation, panel overlap, story data, rewind and missing input.
- render_check.py --preseal compiled a fresh isolated EP03 copy and passed all ten browser tests. All 63 shot spans and the 1,727-frame timeline matched. The worst frame-mean absolute channel difference across 76 samples was 0.00001061 on a 0–255 scale. The sample interval was 23 frames.

## [engine2/make.sh](make.sh.diff)

Fresh preparation failed canonical copy verification for char_views.js and motion_life.js. Copy both, initialize direction files, clear disabled prelude and verify the lock on the separate approval entry.

- Sealed b21a0df27765e9c50806ea40d5780e5553dc9f59f829d5da7cdb66b9ea6b1e08
- Incoming ddfde03f819eefd3e94d4e6f215df9600c6497119ac1db8fecf40d716d0ba942
- Repaired bf4101beca0c06283bb5b84814321d40c7cf74bf964b10385e5c8b9b18d56646

## [engine2/tools/plan_check.py](plan_check.py.diff)

Keep the missing production story guard, report malformed story data and reject invalid script structures. Preserve the diagnostic-only warning path.

- Sealed 1890fbbd68e727aa4b2ec5e70d76521665ed731fd2962f916dfbf1e903eedbe0
- Incoming 35f667b4b92ce492c52a0e55cfddc4626b6b2e39b4314cb742774ccba2b74a3c
- Repaired 825e2fb4b62a355c93cc19bfe23ccc81274101c9528c9037281e3bce528e13b8

## [engine2/web/dress.js](dress.js.diff)

Preserve V16 extreme faces, acting and story panels. Count unavoidable day-card face overlaps and reject invalid reframe intervals that could cause an unbounded loop.

- Sealed d4f32f81043cbcc581ed48bf2091be530959b26af95af94134f1bcf03110fd0a
- Incoming 03ca5d586740c0c475bbc7f6f82bdaf32e17497271c84ccf6484b10afee6a303
- Repaired fde40c75a1a1b0d6e54bd02d0fcfe0f0ba3624485e4f094cfe2e8b756d1ad258

## [engine2/tools/direction_pass.py](direction_pass.py.diff)

All four fresh direction fixtures failed before web existed. Create it before writing the rewind prelude, respect explicit disabled panels and reject invalid rewind durations.

- Sealed a2fc821116e9110028a022bd9cdb89069577cad09f3b8b966a25aaf41af76f6f
- Incoming b3099d071bac9b79f931a6c0304b077c03136abe848712f58e0f0790cfa44e37
- Repaired 0f2a636c39e9ec29d56ffd52df4ec60a6d01a8d23666253f96696614c4685330

## After sealing

- Independent inventory found 57 unique files and 57 matching SHA-256 digests. The original component membership, read-only manifests and preceding history were preserved. Four new history records point to this report.
- The independent format checks covered 20 Python sources, 20 JavaScript files, four shell scripts, three JSON documents, three fonts, six Markdown files and one FFmpeg audio filter. They include syntax, parsing, font load and filter execution as appropriate. They do not assert every possible runtime path.
- Each of the 57 files was modified separately in a disposable copy. All 57 changes caused strict verification to fail and identify the expected file.
- Both the V16 extension lock (six files) and runner default/legacy tests passed. The V16 final render now selects production mode explicitly. Diagnostic boards keep their existing behavior.
- [Production test log](production.log) covers clean preparation, invalid input, refusal of delivery without validation evidence, story and direction checks. No human approval was created.
- The strict isolated compilation reproduced the 63 shot boundaries and 1,727 frame positions at 30 fps, then passed the ten browser assertions. Across 76 sampled 1080 × 1920 PNGs, the worst frame-mean difference was 0.00001061 channel levels out of 255, at frame 184.
- The separate historical output inventory remained unchanged from before the repair. It reports 10,418 of 22,455 previous output entries and eight of 14 reference entries with matching sizes. These inventory discrepancies predate this repair and are outside the 57 source files. No inventory or historical render was rewritten.

## Reproduction from the workspace root

Run the browser tests locally with Playwright available. Temporary working copies are discarded automatically.

```sh
python3 skills/curious-patch/engine2/tools/lock_check.py verify
./cp verify-v16
python3 skills/curious-patch/studio/tests/v16/test_default.py
python3 skills/curious-patch/studio/tests/foundation16/check.py
kit/.venv/bin/python skills/curious-patch/studio/tests/foundation16/integrity.py
kit/.venv/bin/python skills/curious-patch/studio/tests/foundation16/render_check.py
kit/.venv/bin/python skills/curious-patch/studio/tests/foundation16/render_check.py --full
```

## Full production render test

The isolated runner reached RENDERED in production mode and generated the silent picture and voice-only MP4. FFmpeg decoded the complete file with error checking. The H.264 video contained all 1,727 frames, 1080 × 1920 at 30 fps. Video duration was 57.563411 seconds and AAC voice duration was 57.563000 seconds at 48 kHz. The difference was 0.411 ms. This checks stream timing, not perceptual lip sync. The temporary outputs were discarded.

The episode still carries creative warnings including camera movement, shake frequency and motion within shots. The saved EP03 board also flags touching elements and edit rhythm. The production test does not certify visual quality or authorize publication. EP03 remains at the owner's script gate.
