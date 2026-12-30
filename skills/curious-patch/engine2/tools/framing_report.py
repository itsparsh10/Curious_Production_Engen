"""Camera-space coverage. Keep acting traces separate from the cast drawn on each angle."""
import json,sys,statistics
from pathlib import Path

def measure(trace,words,lines):
    m=trace['meta'];w=m['w'];h=m['h']
    speakers={l['i']:l['who'] for l in lines}
    visible=set(); drawn=set(); rows=[]; sizes=[]; eyes=[]; missed=[]; clipped=[]
    for f in trace['frames']:
        v=f.get('cam');i=f['f']
        if v is None:missed.append(i);continue
        faces=[]
        for c in f['cast']:
            if not c.get('onSet',True):continue
            a=c['head'];z=v['z'];s=z*a['w']/w
            x=.5+(a['x']-v['x'])*z/w;y=.5+(a['y']-v['y'])*z/h
            if c['mouth'] is not None:drawn.add((i,c['id']))
            if not (0<x<1 and 0<y<1):continue
            faces.append((s,x,y,c['id']))
            if c['mouth'] is not None and 0<y+.26*s*w/h<1:visible.add((i,c['id']))
        if not faces or v.get('i') in ('foot','insert'):continue
        s,x,y,name=max(faces);sizes.append(s);eyes.append(y)
        if x-s/2<0 or x+s/2>1 or y-.55*s*w/h<0:clipped.append(i)
        if v.get('i') in ('emotion','reaction'):rows.append(s)
    spoken={(i,speakers[a['line']]) for a in words if a['line'] in speakers for i in range(round(a['s']*m['fps']),round(a['e']*m['fps']))}
    def pct(x):return round(100*x,2)
    def stats(a):
        if not a:return None
        a=sorted(a)
        return [pct(a[round((len(a)-1)*p)]) for p in (.25,.5,.75,1)]
    return dict(format=m['format'],frames=len(trace['frames']),missing=missed,units='percent of frame. Quartiles and maximum. Camera before screen effects.',
        face_frames=len(sizes),head_width=stats(sizes),reaction_width=stats(rows),eye_line=stats(eyes),
        possible_edge_frames=clipped,spoken_frames=len(spoken),onscreen_speaking_pct=pct(len(visible & spoken)/len(spoken)) if spoken else None,
        note='Visible mouth is estimated from the head center. Reaction shots and object inserts can carry offscreen speech. Inspect occlusion visually.')
if __name__=='__main__':
    d=Path(sys.argv[1])/'audio'
    def read(n):return json.loads((d/(n+'.json')).read_text()) if (d/(n+'.json')).exists() else []
    r=measure(read('trace'),read('words'),read('lines'));(d/'framing.json').write_text(json.dumps(r,indent=2))
    print('Framing',r['format'],r['head_width'],'reaction',r['reaction_width'],'possible edge frames',len(r['possible_edge_frames']))
    if r['missing']:raise SystemExit('Missing camera frames')
