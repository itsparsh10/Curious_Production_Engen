# Capabilities

| File | What it is | Edited by |
| --- | --- | --- |
| `registry.json` | the curated registry: one entry per reusable creative capability (id, purpose, status, formats, inputs, characters, environments, engine members, limits, tested examples, regression) | people and agents, then `capabilities.py validate` |
| `api_index.json` | the runtime inventory (assignment name: runtime_inventory): every member Engine 2 exports, scanned by loading the modules (`tools/capscan.js`) | generated, never by hand |
| `coverage.json` | per member: definition site, registered tests, how many scanned episodes use it | generated |
| `CAPABILITIES.md` | the readable registry + inventory | generated |

```bash
python3 skills/curious-patch/engine2/tools/capabilities.py find <words>     # before deciding anything is missing
python3 skills/curious-patch/engine2/tools/capabilities.py show <id>
python3 skills/curious-patch/engine2/tools/capabilities.py build           # after an engine change
```
Status words: supported (implemented + regression or reviewed render), partial (works within stated limits),
under_development, missing. A partial capability is never described as complete.
