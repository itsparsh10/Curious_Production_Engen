"""Audit existing diagnostic artifacts without re-rendering."""
import json,hashlib,sys
from pathlib import Path
def sha(p):
 with p.open('rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
overall={}
for fmt in ['short','long']:
 d=Path(sys.argv[1])/fmt
 def read(p):return json.loads((d/p).read_text())
 m=read('verified.json')
 assert sha(d/(fmt+'.mp4'))==m['master']
 assert len(m['tests'])==10
 n=0
 for i,t in enumerate(m['tests'],1):
  assert t['id']==f'T{i}' and t['first']==n and t['frames']>0
  assert sha(d/'clips'/f'T{i:02d}.mp4')==t['sha256']
  n+=t['frames']
 tr=read('audio/trace.json')
 assert not tr['errors'] and n==tr['meta']['frames'] and [f['f'] for f in tr['frames']]==list(range(n))
 assert not read('audio/framing.json')['missing']
 checks=read(fmt+'.qa.json')['results']
 assert checks and (d/'checks.txt').read_text().splitlines()[-1].startswith('0 failed checks.')
 overall[fmt]=dict(frames=n,clips=10,warnings=[a['check'] for a in checks if a['status']=='WARN'],failures=[a['check'] for a in checks if a['status']=='FAIL'])
print(json.dumps(overall,indent=2))
if any(a['failures'] for a in overall.values()):sys.exit('Media integrity verified. Editorial checks failed.')
