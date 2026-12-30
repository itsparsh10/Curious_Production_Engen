#!/usr/bin/env bash
# One command, a fresh directory, never approve or publish.
#   bash tools/from_script.sh source.txt short|long|both new_directory              Kokoro draft voice (V10 behaviour)
# V11 external voice (ElevenLabs or an actor; Kokoro is never run):
#   SHEET_ONLY=1 bash tools/from_script.sh source.txt short new_dir                compile + voice/DELIVERY_SHEET.md, stop
#   VOICE_DIR=/path/recordings bash tools/from_script.sh source.txt short new_dir  compile, ingest the recordings named
#        as on the sheet (L001_<speaker>.wav ...), build with them. With "both", VOICE_DIR holds short/ and long/
#        subfolders, or one set of files used for both formats.
set -euo pipefail
E="$(cd "$(dirname "$0")/.." && pwd)"; PY="$(cd "$E/../../.." && pwd)/kit/.venv/bin/python"
[ "$#" -eq 3 ] || { echo "Usage: bash tools/from_script.sh source.txt short|long|both new_directory  [SHEET_ONLY=1 | VOICE_DIR=<recordings>]";exit 2; }
build() {   # build <episode> <format>
  local ep="$1" fmt="$2"
  if [ "${SHEET_ONLY:-0}" = 1 ] || [ -n "${VOICE_DIR:-}" ]; then
    mkdir -p "$ep/voice/original"
    python3 "$E/tools/delivery_sheet.py" "$ep" > /dev/null
    if [ "${SHEET_ONLY:-0}" = 1 ]; then echo "delivery sheet: $ep/voice/DELIVERY_SHEET.md (record the files, then rerun with VOICE_DIR)"; return 0; fi
    local src="$VOICE_DIR"; [ -d "$VOICE_DIR/$fmt" ] && src="$VOICE_DIR/$fmt"
    cp "$src"/*.* "$ep/voice/original/" 2>/dev/null || { echo "no recordings in $src"; return 1; }
    "$PY" "$E/tools/voice_ingest.py" ingest "$ep" || return 1
    WORKERS="${WORKERS:-2}" bash "$E/make.sh" "$ep" external
  else
    WORKERS="${WORKERS:-2}" bash "$E/make.sh" "$ep" kokoro
  fi
}
if [ "$2" = both ]; then
  # Validate both direction plans before starting either expensive voice pass.
  mkdir "$3"
  for fmt in short long; do
    python3 "$E/tools/dialogue.py" "$1" "$fmt" "$3/$fmt"
  done
  failed=0
  for fmt in short long; do
    build "$3/$fmt" "$fmt" || failed=1
  done
  exit "$failed"
fi
python3 "$E/tools/dialogue.py" "$1" "$2" "$3"
build "$3" "$2"
