"""Create optional WebVTT from actual placed lines and non-overlapping sound cues."""
import json,sys,html
from pathlib import Path
d=Path(sys.argv[1])
def read(name):return json.loads((d/'audio'/(name+'.json')).read_text())
names={'cloth':'Cloth rustles','creak':'Creaking','step':'Footsteps','whoosh':'Whoosh','plop':'Plop','squeak':'Squeak','ding':'Ding','sparkle':'Chimes','tick':'Clock ticks','heartbeat':'Heartbeat','impact':'Impact','bubble':'Bubbling','spring':'Boing','thud':'Thud','pop':'Pop','alarm':'Alarm'}
def ts(t):
 m=round(t*1000)
 return f'{m//3600000:02}:{m//60000%60:02}:{m//1000%60:02}.{m%1000:03}'
lines={a['i']:a for a in read('lines')}
rows=[(a['placed'],a['end'],a['who'].title()+': '+lines[a['i']]['text']) for a in read('voice_placed')]
s=read('cues')
for a,k,*_ in sorted(s['cues']):
 if k not in names:continue
 b=min(a+1.1,s['dur'],min((x-.04 for x,y,_ in rows if x>a),default=s['dur']))
 if b-a>=.76 and not any(x<=a<y+.12 or (x<=a<x+2.7 and text=='['+names[k]+']') for x,y,text in rows):
  rows.append((a,b,'['+names[k]+']'))
rows.sort()
assert all(a<b and (not i or rows[i-1][1]<=a+.0001) for i,(a,b,_) in enumerate(rows))
(d/(d.name+'.vtt')).write_text('WEBVTT\n\n'+''.join(f'{ts(a)} --> {ts(b)}\n{html.escape(text,quote=False)}\n\n' for a,b,text in rows))
print(d.name,len(lines),'lines,',len(rows)-len(lines),'sound captions')
