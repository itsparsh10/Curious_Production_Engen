"""Exercise the production runner in a disposable workspace with no approval or render."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parents[5]
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    shutil.copy(root / 'cp', work)
    (work / 'skills').symlink_to(root / 'skills', target_is_directory=True)
    def runner(*args, success=True):
        r = subprocess.run([str(work / 'cp'), *args], cwd=work, capture_output=True, text=True)
        assert (r.returncode == 0) == success, (r.stdout, r.stderr)
        return r.stdout + r.stderr

    runner('verify-v16')
    runner('new', 'demo', '--idea', 'test')
    ep = work / 'reels/demo'
    plan = ep / 'studio.json'
    data = json.loads(plan.read_text())
    assert data['v16']['version'] == 16 and data['sound'] == 'off'
    assert 'Script approval required' in runner('frames', 'demo', success=False)
    ref = root / 'reels/ep03_v16'
    shutil.copy(ref / 'studio.json', plan)
    (ep / 'audio').mkdir()
    shutil.copy(ref / 'audio/words.json', ep / 'audio')
    before = plan.read_bytes()
    runner('new', 'demo')
    assert plan.read_bytes() == before
    assert 'V16 PLAN PASS' in runner('check', 'demo')
    (ep / 'demo.v15.mp4').touch()
    assert '[ ] render' in runner('status', 'demo')
    (ep / 'demo.v16.mp4').touch()
    assert '[x] render' in runner('status', 'demo')
    plan.write_text('{}')
    assert 'restore the v16' in runner('check', 'demo', success=False)
    legacy = work / 'reels/legacy'
    legacy.mkdir()
    shutil.copy(root / 'reels/ep03_v15/studio.json', legacy)
    runner('new', 'legacy')
    assert 'Studio profile: V15' in runner('status', 'legacy')
    assert 'v16' not in json.loads((legacy / 'studio.json').read_text())
    print('PASS V16 defaults, profile checks, approval boundary, output detection and legacy preservation')
