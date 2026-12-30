# plan.json: the structured production plan (v10.2)
> **V11 note.** New productions use the V11 plan (`"schema": "cp-plan/11"`, template `../templates/plan_v11.json`, fields in `../references/11_production_engineering.md`), checked by `tools/plan_check.py` in the direct stage. The v10.2 plan below still builds with the old structure check.

The AI director writes `plan.json` from the script BEFORE it writes `web/shots.js`. The plan is the creative
interpretation; the engine is the deterministic execution. `make.sh` checks that plan.json parses and names a valid
format (stage `direct`). Keep it short: one entry per scene and per beat, no per-frame data.

```json
{
  "episode": { "title": "Mina's Rule", "format": "short", "profile": "profiles/SHORT.md", "target_s": 40, "look": "C" },
  "premise": "Mina says the floor is lava and the bedroom really turns into lava.",
  "objective": "Pip must reach the checkpoint without touching the lava.",
  "stakes": "Touching the lava means losing; Mom must not find out.",
  "rules": [ { "rule": "only the golden-sock foot may touch lava-safe surfaces", "established_in": "S3", "shown_by": "foot insert, gold glow, sparkle sound" } ],
  "speakers": { "pip": "curious, impulsive", "mina": "mischievous, deliberate", "mom": "observant, restrained" },
  "script": [ { "line": 0, "who": "mina", "text": "Hey, Pip. What if the floor was lava?", "emotion": "mischief", "intent": "set the premise" } ],
  "props": [ { "id": "goldSock", "draw": "PROP.goldSock", "owner": null, "meaning": "reward / ability (gold)", "rim": "#994B16" },
             { "id": "pad0", "draw": "PROP.pillow", "meaning": "safe platform (cyan rim when lava)" } ],
  "environments": [ { "set": "bedroom", "states": ["NORMAL", "LAVA TRANSFORMATION", "RESTORED"], "geography": "bed left (Mina far end, Pip near end), cushions centre, checkpoint + basket right, door left" } ],
  "scenes": [
    { "id": "S2", "name": "The floor changes", "dur": 7.6, "location": "bedroom",
      "characters": { "pip": { "wants": "to prove her wrong", "knows": "it is a game", "looks_at": "mina, then the floor", "emotion": "smug -> shock -> panic" },
                      "mina": { "wants": "to start the game", "emotion": "mischief -> yell -> smug" } },
      "beats": [ { "t": 0, "what": "Pip not impressed", "camera": "twoShot" },
                 { "t": 1.85, "what": "Mina's command (line 2)", "camera": "emotion (Mina), cool backing" },
                 { "t": "word LAVA", "what": "cracks spread from the point, the floor melts", "camera": "action wide", "sound": "magic, bubbles" },
                 { "t": "+1.6", "what": "Pip: it's real", "camera": "emotion (Pip)" } ],
      "contacts": [ { "actor": "pip", "event": "jump in place", "support": "bed" } ],
      "environment_state": { "lava": "0 -> 1 from word LAVA over 1.6 s", "from": "pad1" },
      "continuity": { "pip": "on the bed (x = bed + 60)", "mina": "on the bed (far end)", "inventory": {}, "room": "NORMAL -> LAVA" },
      "cause": "Mina's command", "consequence": "the floor is lava; next scene needs a rule to cross it" }
  ],
  "audio": { "voice": "kokoro, placed by scene (voicePlace)", "music": "happy, low, ducked", "sfx": "from physical events + authored cues" },
  "render": { "engine": "engine2", "fps": 30, "size": "1080x1920" }
}
```

Required: `episode.format` ('short' | 'long') and `scenes`. Everything else is strongly recommended because the
QA and the review use it: `continuity` per scene (positions, inventory, room state) is what the next scene starts
from; `cause` / `consequence` is what the story review checks (UNRESOLVED_STORY_EVENT).

How a plan becomes shots: one `BLOCK(id, name, dur, ...)` per scene (engine2/web/camdir.js), one shot per beat
(`CAMDIR.shot(intent, ...)`), the lines placed with `lines: [[line, offset]]`, the authored sound with `cues`.
Examples: `engine2/test/story_short/` and `engine2/test/story_long/` (each has its plan.json).
