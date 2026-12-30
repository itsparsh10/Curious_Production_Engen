"""One default for new episodes. Preserve plans authored before V16."""
import json
from pathlib import Path


def initialize(episode):
    path = Path(episode) / 'studio.json'
    if path.exists():
        return
    data = {'schema': 'cp-studio/1', 'episode': path.parent.name,
            'v16': {'version': 16, 'acting': {}, 'framing': {}},
            'sound': 'off', 'scenes': [], 'cards': [], 'missing_parts': []}
    with path.open('x') as stream:
        json.dump(data, stream, indent=1)


def version(episode):
    path = Path(episode) / 'studio.json'
    if not path.is_file():
        return 'v15'
    plan = json.loads(path.read_text())
    if 'v16' not in plan:
        return 'v15'
    if not isinstance(plan['v16'], dict) or plan['v16'].get('version', 16) != 16:
        raise SystemExit('FAIL: restore "v16": {"version":16} in studio.json')
    return 'v16'


def validate(episode):
    path = Path(episode) / 'studio.json'
    if not path.is_file():
        raise SystemExit('FAIL: create studio.json with ./cp new <slug> first')
    plan = json.loads(path.read_text())
    if not plan.get('cards'):
        raise SystemExit('FAIL: add cards to studio.json before checking or building')
    if version(episode) != 'v16':
        return
    verify_modules()
    if plan.get('sound', 'off') != 'off':
        raise SystemExit('FAIL: set "sound": "off" for the V16 voice-only delivery')


def verify_modules():
    """Verify only the V16 extensions. The protected engine has its own LOCK.json."""
    import hashlib
    studio = Path(__file__).resolve().parents[1]
    records = json.loads((studio / 'V16.lock.json').read_text())['sha256']
    for name, expected in records.items():
        source = studio.parent / name
        if not source.is_file() or hashlib.sha256(source.read_bytes()).hexdigest() != expected:
            raise SystemExit(f'FAIL: {name} differs from V16.lock.json. Review the change and rerun V16 tests before updating its digest.')
    print(f'V16 extension lock OK ({len(records)} files)')
