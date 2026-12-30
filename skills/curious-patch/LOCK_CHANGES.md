# Protected-file changes

Every accepted change to a file in LOCK.json. Written by engine2/tools/lock_check.py seal-fix.

## 2026-12-27 20:23:13 engine2/make.sh
- reason: V11 additive guards: refuse TTS and raw voice files on external-voice episodes, verify recordings, lock check at prepare, cp-plan/11 check at direct, voice positions after align. Approval, render, mix and QA regions byte-identical.
- evidence: `.work/v11/lock_evidence/make_sh_v11.md`
- sha256 699d7d8c2307 -> 164e0bb1a83a

## 2026-12-27 23:52:37 engine2/web/comp.js
- reason: Phase 2.5: nonverbal / creature / sfx event tokens (nocap) must never become spoken captions (assignment section 7).
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 e7e274ebb70e -> dabc2995440a

## 2026-12-27 23:52:37 engine2/web/motion.js
- reason: Phase 2.5: per-speaker loudness (AMP_BY) so overlapping speakers move their mouths independently; V10 path unchanged without AMP_BY.
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 d71458b68a5b -> 98c19873c363

## 2026-12-27 23:52:38 engine2/tools/voice_place.py
- reason: Phase 2.5: honour approved interruptions (lines.json overlap); default 0 keeps the V10 placement exactly.
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 d1c0a961007c -> 5af70e322668

## 2026-12-27 23:52:38 engine2/tools/av_sync.py
- reason: Phase 2.5: sounds that do not come from a mouth (mouth false) are not counted as speech in MOUTH_COVERAGE; no threshold changed.
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 71f4c2eb7861 -> 1ef5ae65e49d

## 2026-12-27 23:52:38 engine2/web/stage.js
- reason: Phase 2.5 caption intelligence: captions avoid faces, chest emblems, Dad's watch hand and story props inside the caption band (D10).
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 c4b3eea457b1 -> 65f3ac0a0b72

## 2026-12-27 23:52:38 engine2/make.sh
- reason: Phase 2.5: approval integrity (D3), V11 production mode, caption QA, documented QA exceptions, creatures.js engine file; existing approve checks kept.
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 164e0bb1a83a -> 2f39159ccdde

## 2026-12-27 23:52:38 bible/02_CAST.md
- reason: Phase 2.5 legacy documentation correction: active cast reference rewritten from the Engine 2 rig; Engine 1 text kept as history.
- evidence: `.work/v11/lock_evidence/phase2_5_protected_changes.md`
- sha256 65dd8105e3d5 -> b1a92cfe0635

## 2026-12-27 23:52:38 engine2/tools/approval.py (newly protected, component approval_system)
- reason: approval integrity evidence and verification used by make.sh approve and deliver

## 2026-12-27 23:52:38 engine2/tools/caption_qa.js (newly protected, component qa_integrity)
- reason: caption intelligence checks run in every V11 production build

## 2026-12-27 23:52:38 engine2/tools/plan_check.py (newly protected, component qa_integrity)
- reason: V11 production plan validation run in the direct stage

## 2026-12-27 23:52:38 engine2/tools/voice_ingest.py (newly protected, component audio_preservation)
- reason: external recordings are preserved byte-exact and never re-timed by this tool

## 2026-12-28 00:00:37 engine2/tools/voice_ingest.py
- reason: narration lines kept their no-mouth rule: the ingest default kind speech no longer overrides who=narrator (found by the portrait fixture build)
- evidence: `.work/v11/validation/04_external_audio/build_short.log`
- sha256 f506b5d34721 -> cf1574e0b888

## 2026-12-28 11:14:29 engine2/tools/gap_report.py (newly protected, component qa_integrity)
- reason: V12 Phase 0-1 tool (engine2/tools/gap_report.py)

## 2026-12-28 11:14:29 engine2/tools/density_check.py (newly protected, component qa_integrity)
- reason: V12 Phase 0-1 tool (engine2/tools/density_check.py)

## 2026-12-28 11:14:29 engine2/tools/master_v12.af (newly protected, component qa_integrity)
- reason: V12 Phase 0-1 tool (engine2/tools/master_v12.af)

## 2026-12-28 11:14:53 engine2/tools/plan_check.py
- reason: V12 Phase 1: additive density guard (density_check.py) for cp-plan/11 Short plans; mistakes.txt M4 M31 M32
- evidence: `.work/v12/lock_evidence/phase0_1_protected_changes.md`
- sha256 4df2d14d901b -> 1890fbbd68e7

## 2026-12-28 11:14:53 engine2/make.sh
- reason: V12 Phase 1: V11 productions master with tools/master_v12.af (legacy string unchanged); MODE passed to plan_check; fix unbound pids on full resume
- evidence: `.work/v12/lock_evidence/phase0_1_protected_changes.md`
- sha256 2f39159ccdde -> 295d0a9fbdf3

## 2026-12-28 14:32:58 engine2/make.sh
- reason: V12 Phases 2-3: dress.js in ENGINE_FILES; direction pass in the compile stage of V11 productions (legacy gets window.DRESS = null); dress_qa.js in the validate stage
- evidence: `.work/v12/lock_evidence/phase2_3_protected_changes.md`
- sha256 295d0a9fbdf3 -> b21a0df27765

## 2026-12-28 14:32:58 engine2/web/dress.js (newly protected, component qa_integrity)
- reason: V12 Phase 2-3 (engine2/web/dress.js)

## 2026-12-28 14:32:58 engine2/tools/direction_pass.py (newly protected, component qa_integrity)
- reason: V12 Phase 2-3 (engine2/tools/direction_pass.py)

## 2026-12-28 14:32:58 engine2/tools/dress_qa.js (newly protected, component qa_integrity)
- reason: V12 Phase 2-3 (engine2/tools/dress_qa.js)

## 2026-12-29 18:23:05 engine2/make.sh
- reason: Fresh preparation failed canonical copy verification for char_views.js and motion_life.js. Copy both, initialize direction files, clear disabled prelude and verify the lock on the separate approval entry.
- evidence: `skills/curious-patch/studio/tests/foundation16/evidence.md`
- sha256 b21a0df27765 -> bf4101beca0c

## 2026-12-29 18:23:05 engine2/tools/plan_check.py
- reason: Keep the missing production story guard, report malformed story data and reject invalid script structures. Preserve the diagnostic-only warning path.
- evidence: `skills/curious-patch/studio/tests/foundation16/evidence.md`
- sha256 1890fbbd68e7 -> 825e2fb4b62a

## 2026-12-29 18:23:05 engine2/web/dress.js
- reason: Preserve V16 extreme faces, acting and story panels. Count unavoidable day-card face overlaps and reject invalid reframe intervals that could cause an unbounded loop.
- evidence: `skills/curious-patch/studio/tests/foundation16/evidence.md`
- sha256 d4f32f81043c -> fde40c75a1a1

## 2026-12-29 18:23:05 engine2/tools/direction_pass.py
- reason: All four fresh direction fixtures failed before web existed. Create it before writing the rewind prelude, respect explicit disabled panels and reject invalid rewind durations.
- evidence: `skills/curious-patch/studio/tests/foundation16/evidence.md`
- sha256 a2fc821116e9 -> 0f2a636c39e9
