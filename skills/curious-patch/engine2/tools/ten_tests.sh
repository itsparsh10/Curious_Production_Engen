#!/usr/bin/env bash
# Diagnostic only. Supply a new output folder and optionally a previous directory containing cine_short and cine_long.
set -euo pipefail
E="$(cd "$(dirname "$0")/.." && pwd)";ROOT="$(cd "$E/../../.." && pwd)"
OUT="${1:?output directory required}";OLD="${2:-}"
if [ "$OLD" = --verify ]; then
 python3 "$E/tools/verify_tests.py" "$OUT"
 exit 0
fi
mkdir "$OUT";OUT="$(cd "$OUT";pwd)"
export CP_ENCODER_PRESET="${CP_ENCODER_PRESET:-veryfast}" WORKERS="${WORKERS:-2}" MODE=diagnostic
failed=0
for fmt in short long;do
 d="$OUT/$fmt";mkdir -p "$d/web" "$d/audio"
 cp "$E"/test/cinematic/script.json "$d/"
 cp "$E"/test/cinematic/shots.js "$d/web/"
 printf "const EPISODE={format:'%s',look:'C',title:'cinematic'};const DIAG=false;\n" "$fmt" > "$d/web/episode.js"
 cat "$E/test/cinematic/episode_extra.js" >> "$d/web/episode.js"
 voice=kokoro
 if [ -n "$OLD" ];then
   src="$OLD/cine_$fmt";cmp "$src/script.json" "$d/script.json"
   cp "$src"/audio/{lines.json,vo_raw.wav,vo.wav} "$d/audio/"
   cp "$src/web/lines.js" "$d/web/"
   voice=keep
 fi
 bash "$E/make.sh" "$d" "$voice" >"$d/build.log" 2>&1 || { tail -20 "$d/build.log";exit 1; }
 tail -3 "$d/build.log"
 if ! grep -q 'DIAGNOSTIC_COMPLETE (QA PASS)' "$d/build.log"; then failed=1; fi
 bash "$E/tools/check_episode.sh" "$d" > "$d/checks.txt" || { tail -10 "$d/checks.txt"; failed=1; }
 python3 "$E/tools/framing_report.py" "$d"
 python3 "$E/tools/sidecar.py" "$d"
 python3 "$E/tools/test_clips.py" "$d"
done
python3 "$E/tools/verify_tests.py" "$OUT"
exit "$failed"
