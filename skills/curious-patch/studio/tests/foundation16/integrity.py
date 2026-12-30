"""Independent checks of all 57 entries and fail-closed behavior on disposable copies."""
import collections, hashlib, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import ImageFont
base = Path(__file__).resolve().parents[3]
lock = json.loads((base/'LOCK.json').read_text())
keys = [f for c in lock['components'] for f in c['files']]
assert len(keys) == len(set(keys)) == 57 and set(keys)==set(lock['hashes'])
counts = collections.Counter()
with tempfile.TemporaryDirectory() as tmp:
    sandbox = Path(tmp)/'skills/curious-patch'
    for k in keys:
        path = base/k
        data = path.read_bytes()
        assert data and hashlib.sha256(data).hexdigest()==lock['hashes'][k], k
        dest = sandbox/k
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(path,dest)
        ext = path.suffix
        counts[ext]+=1
        if ext=='.py': compile(data,str(path),'exec')
        elif ext=='.js': subprocess.run(['node','--check',path],check=True)
        elif ext=='.sh': subprocess.run(['bash','-n',path],check=True)
        elif ext=='.json': json.loads(data)
        elif ext=='.ttf': ImageFont.truetype(str(path),24)
        elif ext=='.af':
            subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','sine=duration=1','-af',data.decode().splitlines()[0],'-f','null','-'],check=True)
        else: assert ext=='.md' and data.decode().strip()
    print('PASS',sum(counts.values()),'unique SHA256 matches and file format checks',dict(counts))
    verifier = sandbox/'engine2/tools/lock_check.py'
    shutil.copy(base/'engine2/tools/lock_check.py',verifier)
    shutil.copy(base/'LOCK.json',sandbox/'LOCK.json')
    subprocess.run([sys.executable,verifier,'verify'],check=True)
    for k in keys:
        target=sandbox/k
        with target.open('ab') as stream: stream.write(b'\n')
        proc=subprocess.run([sys.executable,verifier,'verify'],capture_output=True,text=True)
        assert proc.returncode==1 and 'LOCK CHANGED' in proc.stdout and k in proc.stdout, k
        shutil.copy(base/k,target)
    print('PASS 57/57 isolated single-file changes rejected')
