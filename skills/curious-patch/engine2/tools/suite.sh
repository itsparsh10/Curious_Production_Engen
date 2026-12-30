#!/usr/bin/env bash
# Engine 2 motion acceptance suite (T1-T10): prepare a build folder for one format.
#   suite.sh <out-dir> short|long [diag]      then from <out-dir>:  node <engine2>/tools/render.js stills|segments ...
# diag = the same shots with DIAG markers (planted feet, hand points, grips, events) for the frame review.
set -euo pipefail
E2="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:?usage: suite.sh <out-dir> short|long [diag]}"; FMT="${2:?format short|long}"; DIAGF="${3:-}"
case "$FMT" in short|long) ;; *) echo "format must be short or long"; exit 1 ;; esac
mkdir -p "$OUT/web" "$OUT/audio"
[ -f "$OUT/script.json" ] || echo '[]' > "$OUT/script.json"
D=false; [ "$DIAGF" = diag ] && D=true
printf "const EPISODE = { format: '%s', title: 'Engine 2 motion suite T1-T10 (%s)' };\nconst DIAG = %s;\n" "$FMT" "$FMT" "$D" > "$OUT/web/episode.js"
cp "$E2/test/motion_suite/shots.js" "$OUT/web/shots.js"
PREP=1 bash "$E2/make.sh" "$OUT"
