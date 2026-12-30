#!/usr/bin/env bash
# Test an already rendered episode, without changing approval or the movie.
set -euo pipefail
T="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY="$T/../../../../kit/.venv/bin/python"
cd "${1:?episode folder required}"
test -s audio/trace.json
python3 "$T/motion_qa.py" audio/trace.json --out audio/motion.json --md audio/motion.md >/dev/null
python3 "$T/story_qa.py" audio/trace.json --out audio/story.json --md audio/story.md --cues audio/cues.json
reports=(audio/motion.json audio/story.json)
if [ -s audio/lines.json ]; then
 "$PY" "$T/av_sync.py" audio/trace.json audio/vo.wav --words audio/words.json --lines audio/lines.json --out audio/sync.json
 reports+=(audio/sync.json)
fi
python3 - "${reports[@]}" <<'PY'
import json,sys
trace=json.load(open('audio/trace.json'))
if trace['errors'] or [f['f'] for f in trace['frames']]!=list(range(trace['meta']['frames'])):sys.exit('Missing or invalid frame trace')
def errors(j):
 if isinstance(j,list):return sum(map(errors,j))
 if not isinstance(j,dict):return 0
 if j.get('status')=='FAIL':print(j.get('detail','FAIL'));return 1
 return sum(map(errors,j.values()))
n=sum(errors(json.load(open(p))) for p in sys.argv[1:])
print(n,'failed checks. Review minor and unverified items separately.')
sys.exit(int(n>0))
PY
