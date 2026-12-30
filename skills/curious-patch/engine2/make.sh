#!/usr/bin/env bash
# Patch Studio v2 (Engine 2): staged episode build. One canonical engine (this folder) for both formats.
#   make.sh <episode> [voice file | kokoro | keep | external]   run every stage (default voice: keep audio/vo.wav)
#   external (V11): the approved recordings ingested by tools/voice_ingest.py; TTS and other voice files are refused
#   STAGE=<stage> make.sh <episode> ...                   stop after that stage
#   PREP=1 make.sh <episode>                              = STAGE=prepare (copy the engine, nothing rendered)
#   AUDIO_ONLY=1   remix sound only, keep the last picture        WORKERS=6   parallel shot renders (default 4)
#   SPEED=1.1      kokoro speed (default by format: short 1.12 ~150 wpm, long 0.97 ~130 wpm)
#   MODE=diagnostic  a test / experiment build: it may go past a failed QA, ends DIAGNOSTIC_COMPLETE, never delivers
#   QA_SOFT=1        (v10.1 name) = MODE=diagnostic
#   RESUME=1         keep rendered segments whose engine + shots hash still matches (interrupted renders resume)
#   APPROVE=1 make.sh <episode> approve   production approval after the visual review (see the approve stage)
# Stages and the status each one writes to <episode>/status.json (v10.2):
#   prepare PREPARED -> validate-input INPUT_VALID (script.json + episode.js; shots.js is NOT needed yet) -> voice VOICED
#   -> align ALIGNED (word timings: author or refine web/shots.js against them now) -> direct DIRECTED (shots.js must
#   exist and parse; plan.json is checked when present) -> compile COMPILED (page loads, cues written) -> storyboard
#   STORYBOARDED -> preview PREVIEWED | PREVIEW_UNAVAILABLE -> review REVIEWED -> render RENDERED | DIAGNOSTIC_RENDERED
#   -> mix MIXED -> validate REVIEW_REQUIRED (QA passed, a visual review must approve) | QA_FAILED (stops) |
#   DIAGNOSTIC_COMPLETE (diagnostic mode) -> approve PRODUCTION_APPROVED -> deliver DELIVERED.
#   A diagnostic or failed build can never reach PRODUCTION_APPROVED or DELIVERED. Any error -> FAILED.
set -euo pipefail
E2="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CP="$(cd "$E2/.." && pwd)"; KIT="$(cd "$E2/../../../kit" && pwd)"
DIR="$(cd "${1:?usage: make.sh <episode> [voice file | kokoro | keep]}" && pwd)"
VOICE="${2:-keep}"; [ "$VOICE" = approve ] && VOICE=keep; WORKERS="${WORKERS:-2}"; PY="$KIT/.venv/bin/python"
STOP="${STAGE:-deliver}"; [ "${PREP:-0}" = "1" ] && STOP=prepare
STAGES=(prepare validate-input voice align direct compile storyboard preview review render mix validate approve deliver)
[ "${QA_SOFT:-0}" = "1" ] && MODE=diagnostic
MODE="${MODE:-production}"
[ "${2:-}" = approve ] && { STOP=deliver; VOICE=keep; }
printf '%s\n' "${STAGES[@]}" | grep -qx "$STOP" || { echo "unknown STAGE '$STOP' (one of: ${STAGES[*]})"; exit 2; }
export NODE_PATH="$KIT/node_modules" MODE
NAME="$(basename "$DIR")"
# V11: a studio production (tools/cp_studio.py) carries episode_manifest.json (cp-episode/11): its id names the outputs
# and it is a V11 production (cp-plan/11 plan required, scene checks always run). Folders without it: legacy mode.
V11=0
if [ -f "$DIR/episode_manifest.json" ] && grep -q '"cp-episode/11"' "$DIR/episode_manifest.json"; then
  V11=1; NAME="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['id'])" "$DIR/episode_manifest.json")"
fi
cd "$DIR"; mkdir -p audio web
CUR=prepare
status() {   # status <STATUS> [note]
  python3 - "$1" "$CUR" "${2:-}" <<'PY'
import json, sys, time, os
p = 'status.json'; s = json.load(open(p)) if os.path.exists(p) else {'history': []}
s.update(status=sys.argv[1], stage=sys.argv[2], note=sys.argv[3], time=time.strftime('%Y-%m-%d %H:%M:%S'), mode=os.environ.get('MODE', 'production'))
s['history'].append([s['time'], sys.argv[2], sys.argv[1], sys.argv[3]]); json.dump(s, open(p, 'w'), indent=1)
PY
}
fail() { status FAILED "$1"; echo "FAILED at $CUR: $1"; exit 1; }
trap 'status FAILED "command failed (line $LINENO)"' ERR
done_stage() { status "$1" "${2:-}"; [ "$CUR" = "$STOP" ] && { echo "stopped after stage $CUR ($1)"; trap - ERR; exit 0; }; return 0; }
final_stages() {
# ---------- approve: only a production build whose QA passed and whose render was reviewed ----------
CUR=approve
python3 - "$NAME.mp4" <<'PY' || fail "not approvable (see the reason above)"
import json, os, sys, hashlib
s = json.load(open('status.json')); h = s['history']
if s.get('status')!='REVIEW_REQUIRED' or s.get('mode')!='production' or os.environ.get('APPROVE')!='1': sys.exit('Requires production REVIEW_REQUIRED and APPROVE=1')
ap=json.load(open('review/APPROVAL.json'))
sha=hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest()
if os.path.isfile('audio/validated.sha256') and open('audio/validated.sha256').read().strip()!=sha: sys.exit('File changed after validation')
if ap.get('decision')!='APPROVED' or ap.get('role')!='human' or not str(ap.get('reviewer') or '').strip() or ap.get('sha256')!=sha or not str(ap.get('notes') or '').strip(): sys.exit('Human review, reviewer, notes and exact video sha256 required')
open('review/approved.sha256','w').write(sha)
PY
# V11: the evidence behind REVIEW_REQUIRED (audio/validated.json: production mode, QA PASS, the exact MP4, unchanged
# inputs, plan check, the production id in APPROVAL.json); status.json alone is not trusted
python3 "$E2/tools/approval.py" verify "$DIR" "$NAME.mp4" --approval || fail "approval integrity check failed (see APPROVAL REFUSED above)"
done_stage PRODUCTION_APPROVED "review/APPROVAL.json"

# ---------- deliver: copy and VERIFY every file (a failed copy fails the delivery) ----------
CUR=deliver
python3 "$E2/tools/approval.py" verify "$DIR" "$NAME.mp4" --delivery || fail "delivery integrity check failed (see APPROVAL REFUSED above)"
mkdir -p deliver || fail "cannot create deliver/"
for f in "$NAME.mp4" "$NAME.sheet.jpg" status.json review/APPROVAL.json; do
  cp "$f" deliver/ || fail "copy failed: $f"
  cmp -s "$f" "deliver/$(basename "$f")" || fail "copy differs: $f"
done
[ "$(shasum -a 256 "$NAME.mp4" | cut -c1-64)" = "$(cat review/approved.sha256)" ] || fail "the MP4 changed after approval: re-review it"
done_stage DELIVERED "$DIR/deliver/$NAME.mp4"
echo "done: $DIR/deliver/$NAME.mp4"
}
if [ "${2:-}" = approve ]; then
  python3 "$E2/tools/lock_check.py" verify --quiet || exit 1
  final_stages
  exit 0
fi

# ---------- prepare: copy the canonical engine, fonts and cast; record their hashes ----------
CUR=prepare
[ -f web/episode.js ] || fail "no web/episode.js (EPISODE.format 'short' | 'long')"
FORMAT="$(grep -oE "format[[:space:]]*:[[:space:]]*['\"](short|long)['\"]" web/episode.js | head -1 | grep -oE 'short|long' || true)"
if [ -z "$FORMAT" ]; then
  grep -qE "format[[:space:]]*:" web/episode.js && fail "EPISODE.format must be 'short' or 'long'"
  FORMAT=short
fi
if [ "$FORMAT" = long ]; then SIZE=1920x1080; RATIO=16:9; DSPEED=0.97; else SIZE=1080x1920; RATIO=9:16; DSPEED=1.12; fi
echo "== format: $FORMAT ($RATIO, $SIZE)  $NAME"
# V11: protected foundations (../LOCK.json). A production build stops on an unsealed change; a diagnostic build reports it.
if [ "$MODE" = diagnostic ]; then python3 "$E2/tools/lock_check.py" verify --quiet --warn || true
else python3 "$E2/tools/lock_check.py" verify --quiet || fail "a protected file changed without a sealed fix (python3 engine2/tools/lock_check.py status)"; fi
ENGINE_FILES="core.js palette.js char_views.js motion_life.js motion.js physics.js acting.js cam.js light.js fx.js props.js creatures.js ui.js recipes.js direct.js camdir.js stage.js comp.js dress.js index.html"
for f in $ENGINE_FILES; do cp "$E2/web/$f" web/; done
# V12: the dress layer files exist from the first page load (written for real in the compile stage)
[ -f web/dress_data.js ] || echo 'window.DRESS = null;' > web/dress_data.js
[ -f web/dress_pre.js ] || : > web/dress_pre.js
cp "$E2/web/"sets_*.js web/
cp "$CP/cast/cast.js" web/cast.js
mkdir -p web/fonts; cp "$CP/assets/fonts/"*.ttf web/fonts/
[ -f web/words.js ] || echo 'const WORDS=[];const VO_DUR=0;' > web/words.js
[ -f web/amp.js ] || echo 'const AMP=[];' > web/amp.js
[ -f web/lines.js ] || echo 'const LINES=[];' > web/lines.js
# source hashes: the copies must equal the canonical files (a stale or half-copied engine fails here, not in review)
python3 - "$E2" "$CP" <<'PY' || fail "engine copy does not match the canonical source"
import hashlib, json, os, sys, glob
E2, CP = sys.argv[1], sys.argv[2]
h = lambda p: hashlib.sha1(open(p, 'rb').read()).hexdigest()
pairs = [(os.path.join(E2, 'web', os.path.basename(p)), os.path.join('web', os.path.basename(p))) for p in glob.glob(os.path.join(E2, 'web', '*.js')) + [os.path.join(E2, 'web', 'index.html')]]
pairs.append((os.path.join(CP, 'cast', 'cast.js'), 'web/cast.js'))
man = {dst: {'source': src, 'sha1': h(src)} for src, dst in pairs}
bad = [d for d, m in man.items() if not os.path.exists(d) or h(d) != m['sha1']]
json.dump({src:hashlib.sha256(open(src,'rb').read()).hexdigest() for src in sorted(glob.glob(E2+'/tools/*')+[E2+'/make.sh']) if os.path.isfile(src)},open('toolchain.json','w'),indent=1)
json.dump(man, open('web/.engine_manifest.json', 'w'), indent=1)
if bad: print('mismatch:', bad); sys.exit(1)
PY
done_stage PREPARED "format $FORMAT"

# ---------- validate-input ----------
CUR=validate-input
[ -f script.json ] || fail "no script.json"
python3 -c "import json; json.load(open('script.json'))" || fail "script.json is not valid JSON"
python3 - <<'PY' || fail "script.json lines must be strings or {who, text}"
import json; S = json.load(open('script.json'))
assert isinstance(S, list) and all(isinstance(l, str) or (isinstance(l, dict) and l.get('text')) for l in S)
PY
done_stage INPUT_VALID "$(python3 -c "import json;print(len(json.load(open('script.json'))))") lines"

# ---------- voice (format-aware speed) ----------
CUR=voice
TRIM="silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
echo "== voice: $VOICE"
# V11: an external-voice production (voice/manifest.json or audio/external.json) never runs TTS and never re-trims;
# its originals are checked against audio/external.json (tools/voice_ingest.py) on every build
EXTERNAL=0; if [ -f audio/external.json ] || [ -f voice/manifest.json ]; then EXTERNAL=1; fi
if [ "$EXTERNAL" = 1 ] && [ "$VOICE" != external ] && [ "$VOICE" != keep ]; then
  fail "external-voice production: '$VOICE' is not allowed (ingest with tools/voice_ingest.py, then: make.sh <episode> external)"
fi
case "$VOICE" in
  external) "$PY" "$E2/tools/voice_ingest.py" verify "$DIR" || fail "external voice not ingested or changed (tools/voice_ingest.py ingest $DIR)" ;;
  keep)   [ -f audio/vo.wav ] || [ "$(python3 -c "import json;print(len(json.load(open('script.json'))))")" = 0 ] || fail "no audio/vo.wav: pass a voice file or 'kokoro'"
          if [ "$EXTERNAL" = 1 ]; then "$PY" "$E2/tools/voice_ingest.py" verify "$DIR" || fail "external voice changed since ingestion"; fi ;;
  kokoro) [ -x "$PY" ] || fail "voice tools missing: run  bash $KIT/setup.sh --voice"
          "$PY" "$E2/tools/tts.py" "${SPEED:-$DSPEED}"
          "$PY" "$E2/tools/voice_place.py" lines
          ffmpeg -nostdin -v error -y -i audio/vo_raw.wav -ac 1 -ar 44100 -af "$TRIM" audio/vo.wav ;;
  *)      ffmpeg -nostdin -v error -y -i "$VOICE" -ac 1 -ar 44100 -af "$TRIM" audio/vo.wav ;;
esac
if [ "$EXTERNAL" = 1 ]; then done_stage VOICED "external voice (audio/external.json), no TTS, no speed change"; else done_stage VOICED "speed ${SPEED:-$DSPEED}"; fi

# ---------- align (word timings + lip sync) ----------
CUR=align
NLINES="$(python3 -c "import json;print(len(json.load(open('script.json'))))")"
# placed voice (EPISODE.voicePlace): the shots say where each line goes (window.VOICE_AT); the line audio is moved there
if [ "$NLINES" != 0 ] && grep -qE "voicePlace[[:space:]]*:[[:space:]]*true" web/episode.js && [ -f web/shots.js ] && [ -f audio/lines.json ]; then
  echo '== voice placement'; node "$E2/tools/render.js" voiceplan || fail "voiceplan: the shots did not load"
  "$PY" "$E2/tools/voice_place.py" place || fail "voice placement failed"; VOICE=placed
fi
if [ "$NLINES" != 0 ] && [ -f audio/vo.wav ] && { [ "$VOICE" != "keep" ] || [ ! -s web/words.js ] || grep -q 'WORDS=\[\]' web/words.js; }; then
  echo "== word timings + lip sync"; "$PY" "$E2/tools/align.py" audio/vo.wav
  [ -f audio/voice_placed.json ] && "$PY" "$E2/tools/align_fix.py"
fi
if [ "$EXTERNAL" = 1 ] && [ -f audio/words.json ]; then "$PY" "$E2/tools/voice_ingest.py" positions "$DIR" || fail "voice positions failed"; fi
done_stage ALIGNED

# ---------- direct: the shots (authored by the director from the plan and the word timings) must exist ----------
CUR=direct
[ -f web/shots.js ] || fail "no web/shots.js: write it against audio/words.json (see plan.json / PRODUCTION_GUIDE)"
node --check web/shots.js || fail "web/shots.js has a syntax error"
if [ "$V11" = 1 ] && [ "$MODE" != diagnostic ] && ! { [ -f plan.json ] && grep -q '"cp-plan/11"' plan.json; }; then
  fail "a V11 production needs plan.json with schema cp-plan/11 (MODE=diagnostic for tests)"
fi
if [ -f plan.json ] && grep -q '"cp-plan/11"' plan.json; then
  MODE="$MODE" python3 "$E2/tools/plan_check.py" "$DIR" || fail "plan.json (cp-plan/11) has errors: see plan_check.md"
elif [ -f plan.json ]; then python3 - <<'PY' || fail "plan.json is not valid (see engine2/PLAN_SCHEMA.md)"
import json; P = json.load(open('plan.json'))
for k in ('episode', 'scenes'): assert k in P, 'plan.json needs ' + k
assert P['episode'].get('format') in ('short', 'long')
PY
fi
done_stage DIRECTED "$( [ -f plan.json ] && echo 'plan.json + shots.js' || echo 'shots.js (no plan.json)')"

# ---------- compile (the page loads without errors, timing is sane) ----------
CUR=compile
# V12 Phase 2 (mistakes.txt M30): the direction pass writes web/dress_data.js (symbols, SFX words, the story counter)
# for a V11 production; DRESS=0 or a legacy folder gets an empty layer (window.DRESS null: dress.js draws nothing)
# DRESS=keep keeps a web/dress_data.js written by hand-run direction_pass.py (a silent animatic folder, a test)
if [ "${DRESS:-}" = keep ] && [ -f web/dress_data.js ]; then echo "== dress: keeping web/dress_data.js"
elif [ "$V11" = 1 ] && [ "${DRESS:-1}" != 0 ]; then python3 "$E2/tools/direction_pass.py" "$DIR" || fail "direction pass failed"
else echo 'window.DRESS = null;' > web/dress_data.js; : > web/dress_pre.js; fi
node "$E2/tools/render.js" probe > audio/probe.json || fail "probe failed: the page did not compile"
cat audio/probe.json
echo "== sound cues"; node "$E2/tools/render.js" cues || fail "cues: the page did not load (see the errors above)"
done_stage COMPILED

# ---------- storyboard (one still per shot) ----------
CUR=storyboard
node "$E2/tools/render.js" stills shots > /dev/null || fail "storyboard stills failed"
done_stage STORYBOARDED "stills/_snaps.jpg"

# ---------- preview (motion board of the clips the episode uses, in its format) ----------
CUR=preview
CL="$(grep -oE "'(walk|run|jump|hop|pickup|toss|lift|teeter|slip|explain|scratch|lookAround|doubleTake|wave|cheer|point)'" web/shots.js | tr -d "'" | sort -u | head -6 | paste -sd, - || true)"
# a missing or failed motion board is reported as PREVIEW_UNAVAILABLE, never as a successful preview
if [ -z "$CL" ]; then done_stage PREVIEW_UNAVAILABLE "no physical clips to preview"
elif node "$E2/tools/motionboard.js" stills/_motion.png "$CL" pip "$FORMAT" && [ -s stills/_motion.png ]; then done_stage PREVIEWED "$CL"
else done_stage PREVIEW_UNAVAILABLE "motion board failed for $CL"; fi

# ---------- review (staging: overlaps, cut-off faces, captions over faces) ----------
CUR=review
node "$E2/tools/review.js" > audio/review.txt || fail "review failed to run"
tail -3 audio/review.txt
done_stage REVIEWED

# ---------- render (parallel segments; every shot must exist, any shot count) ----------
CUR=render
N=$(python3 -c "import json;print(json.load(open('audio/cues.json'))['shots'])")
if [ "${AUDIO_ONLY:-0}" != "1" ] || [ ! -f silent.mp4 ]; then
  echo "== rendering $N shots with $WORKERS workers"
  SIG="$(cat web/*.js web/index.html "$E2/tools/render.js" | shasum | cut -c1-16)"
  if [ "${RESUME:-0}" = "1" ] && [ -f seg/sig.txt ] && [ "$(cat seg/sig.txt)" = "$SIG" ]; then echo "== resume: keeping finished segments"; rm -f seg/*.part.mp4
  else rm -rf seg; mkdir -p seg; fi
  echo "$SIG" > seg/sig.txt; pids=()
  for ((w = 0; w < WORKERS; w++)); do
    ids=""; for ((i = w; i < N; i += WORKERS)); do [ -s "seg/shot_$(printf %03d $i).mp4" ] && [ "${RESUME:-0}" = "1" ] && continue; ids="${ids:+$ids,}$i"; done
    [ -n "$ids" ] && { node "$E2/tools/render.js" segments "$ids" > "seg/log$w.txt" 2>&1 & pids+=($!); }
  done
  rc=0; for p in ${pids[@]+"${pids[@]}"}; do wait "$p" || rc=1; done   # V12 fix: a full resume starts no worker (set -u)
  [ $rc = 0 ] || fail "a render worker failed, see $DIR/seg/log*.txt"
  # robust list: numeric order, any digit count, exactly N files, no .part leftovers
  python3 - "$N" <<'PY' || fail "segment list incomplete"
import glob, re, sys
n = int(sys.argv[1]); fs = [f for f in glob.glob('seg/shot_*.mp4') if not f.endswith('.part.mp4')]
fs.sort(key=lambda f: int(re.findall(r'shot_(\d+)\.mp4', f)[0]))
ids = [int(re.findall(r'shot_(\d+)\.mp4', f)[0]) for f in fs]
if ids != list(range(n)): print('expected shots 0..%d, got' % (n - 1), ids); sys.exit(1)
open('seg/list.txt', 'w').write(''.join("file '%s'\n" % f.replace('seg/', '') for f in fs))
PY
  ffmpeg -nostdin -v error -y -f concat -safe 0 -i seg/list.txt -c copy silent.mp4
fi
GOT="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 silent.mp4 | head -1 | grep -oE "^[0-9]+x[0-9]+" || true)"
[ "$GOT" = "$SIZE" ] || fail "format guard: picture is $GOT, a $FORMAT episode must be $SIZE"
if [ "$MODE" = diagnostic ]; then done_stage DIAGNOSTIC_RENDERED "$N shots"; else done_stage RENDERED "$N shots"; fi

# ---------- mix (music + SFX + voice) ----------
CUR=mix
# an episode with no voice (an empty script.json: tests, silent pieces) mixes against a silent voice track
if [ ! -f audio/vo.wav ]; then python3 - <<'PY'
import json, wave
d = json.load(open('audio/cues.json'))['dur']; w = wave.open('audio/vo.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100)
w.writeframes(b'\x00\x00' * int(44100 * d)); w.close()
PY
fi
# v10.2: the sound effects of the PHYSICAL events (contacts, steps, landings, impacts, slips) come from a trace of
# the render (tools/trace.js -> suite_cues.py), merged with the authored cues and the music plan
echo "== physical-event sound cues"
node "$E2/tools/trace.js" audio/trace.json > /dev/null || fail "trace failed"
"$PY" "$E2/tools/suite_cues.py" audio/trace.json . --no-beats --keep-music || fail "cue merge failed"
echo "== music + sfx mix"; "$PY" "$E2/tools/audio.py" || fail "audio mix failed"
done_stage MIXED

# ---------- validate (mux without truncation, durations, QA against the norms) ----------
CUR=validate
VD=$(ffprobe -v error -select_streams v:0 -show_entries format=duration -of csv=p=0 silent.mp4)
# V12 Phase 1 (mistakes.txt M33): a V11 production masters to the competitor's loudness range (2.2 LU, 3 % near-silence):
# levelling + compression + limiter + loudnorm LRA 3 (tools/master_v12.af). Legacy folders and MASTER=legacy keep V10's chain.
AF="alimiter=limit=0.85:attack=2:release=60,loudnorm=I=-13.5:TP=-1.5:LRA=9"
if [ "$V11" = 1 ] && [ "${MASTER:-v12}" != legacy ]; then AF="$(head -1 "$E2/tools/master_v12.af")"; echo "== master: V12 chain (tools/master_v12.af)"; fi
echo "== final mux (-14 LUFS); picture $VD s"
# the audio is padded / trimmed to the PICTURE length (no -shortest: it silently cut the longer stream)
ffmpeg -nostdin -v error -y -i silent.mp4 -i audio/mix.wav -map 0:v -map 1:a -c:v copy \
  -af "$AF,apad" -t "$VD" \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$NAME.part.mp4"
mv "$NAME.part.mp4" "$NAME.mp4"
python3 - "$NAME.mp4" <<'PY' || fail "audio and picture durations differ"
import json, subprocess, sys
d = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,duration,nb_frames,r_frame_rate', '-of', 'json', sys.argv[1]]))
v = next(s for s in d['streams'] if s['codec_type'] == 'video'); a = next((s for s in d['streams'] if s['codec_type'] == 'audio'), None)
fps = eval(v['r_frame_rate']); vd, ad = float(v['duration']), float(a['duration']) if a else 0
print(f'video {vd:.3f}s ({v.get("nb_frames")} frames), audio {ad:.3f}s')
sys.exit(0 if a and abs(vd - ad) <= 1.0 / fps + 0.03 else 1)
PY
ffmpeg -nostdin -v error -y -i "$NAME.mp4" -vf "fps=1/2,scale=270:-1,tile=8x3" -frames:v 1 "$NAME.sheet.jpg"
echo "== QA against the reference norms"
if "$PY" "$E2/tools/qa.py" "$NAME.mp4" --format "$FORMAT" > audio/qa.txt 2>&1; then QA=PASS; else QA=FAIL; fi
tail -20 audio/qa.txt
if [ "$MODE" = diagnostic ]; then
  status DIAGNOSTIC_COMPLETE "diagnostic build, QA $QA (audio/qa.txt); not eligible for approval or delivery"; trap - ERR
  echo "DIAGNOSTIC_COMPLETE (QA $QA): diagnostic builds are never approved or delivered"; exit 0
fi
# V11: caption intelligence (spoken completeness, sync, faces / emblems / hands / props, nonverbal leaks, mobile band)
if [ "$V11" = 1 ]; then node "$E2/tools/caption_qa.js" > audio/caption_qa.txt 2>&1 || { tail -12 audio/caption_qa.txt; fail 'caption checks failed: audio/caption_qa.txt'; }; fi
# V12 Phase 2: the dress layer must draw what was planned and never cover a face (tools/dress_qa.js, audio/dress_qa.json)
if [ -f web/dress.js ] && grep -q '"symbols"' web/dress_data.js 2>/dev/null; then node "$E2/tools/dress_qa.js" > audio/dress_qa.txt 2>&1 || { tail -6 audio/dress_qa.txt; fail 'dress checks failed: audio/dress_qa.txt'; }; fi
# V11: a failed whole-video measurement may pass ONLY through a documented exception (review/qa_exceptions.json:
# eligible check, reason, separate evidence); qa.txt keeps the FAIL and the human reviewer sees the exception
if [ "$QA" = FAIL ] && [ "$V11" = 1 ] && python3 "$E2/tools/approval.py" qa-exceptions "$DIR"; then QA=PASS_WITH_EXCEPTIONS; fi
if [ "$QA" = FAIL ]; then status QA_FAILED "audio/qa.txt"; trap - ERR; echo "QA_FAILED: see audio/qa.txt"; exit 1; fi
if [ "$V11" = 1 ] || [ -s direction.json ] || grep -q 'window.SUITE' web/shots.js; then
  bash "$E2/tools/check_episode.sh" "$PWD" || fail 'Scene checks failed. Inspect audio/story.md, motion.md and sync.json'
  python3 "$E2/tools/framing_report.py" "$PWD" || fail 'Missing framing evidence'
fi
shasum -a 256 "$NAME.mp4" | cut -c1-64 > audio/validated.sha256
python3 "$E2/tools/approval.py" record "$DIR" "$NAME.mp4" "$QA" || fail "could not record the validation evidence (audio/validated.json)"
status REVIEW_REQUIRED "QA $QA; review the render, then write review/APPROVAL.json and run: APPROVE=1 make.sh <episode> approve"
trap - ERR; echo "REVIEW_REQUIRED: QA passed. Review the render, then approve."; exit 0

