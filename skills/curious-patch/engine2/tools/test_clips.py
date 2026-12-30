"""Split a rendered T1-T10 master on its real video segment boundaries and check every clip."""
from pathlib import Path
import json, sys, subprocess as sp, hashlib, math
def run(d):
    fmt=d.name
    tr=json.loads((d/'audio/trace.json').read_text())
    m=tr['meta'];fps=m['fps'];src=d/(fmt+'.mp4')
    assert fmt==m['format'] and fps==30 and len(m['suite'])==10
    clips=d/'clips';clips.mkdir(exist_ok=True)
    def probe(path,frames):
        info=json.loads(sp.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height,nb_frames,duration,r_frame_rate','-of','json',path]))['streams']
        v=next(s for s in info if s['codec_type']=='video');a=next(s for s in info if s['codec_type']=='audio')
        assert int(v['nb_frames'])==frames and v['r_frame_rate']=='30/1' and (v['width'],v['height'])==((1080,1920) if fmt=='short' else (1920,1080)),(path,v)
        assert abs(float(a['duration'])-frames/fps)<.05,(path,a)
        sp.run(['ffmpeg','-v','error','-nostdin','-xerror','-threads','2','-i',path,'-f','null','-'],check=True)
        with path.open('rb') as h: return hashlib.file_digest(h,'sha256').hexdigest()
    manifest={'master':probe(src,m['frames']),'tests':[]}
    starts=[s['shots'][0]['t0'] for s in m['suite']]
    cuts=[next(j for j,v in enumerate(m['spans']) if abs(v[0]-t)<1e-6) for t in starts]+[len(m['spans'])]
    def first(t):
        f=math.floor(t*fps)
        return f+int(f/fps<t)
    begin=0
    for i,s in enumerate(m['suite']):
        end=first(starts[i+1]) if i<9 else m['frames']
        path=clips/f'T{i+1:02d}.mp4'
        playlist=clips/f'T{i+1:02d}.txt'
        playlist.write_text(''.join(f"file '../seg/shot_{n:03d}.mp4'\n" for n in range(cuts[i],cuts[i+1])))
        sp.run(['ffmpeg','-nostdin','-y','-v','error','-f','concat','-safe','0','-i',playlist,'-ss',str(begin/fps),'-i',src,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-t',str((end-begin)/fps),'-movflags','+faststart',path],check=True)
        manifest['tests'].append(dict(id=s['id'],name=s['name'],first=begin,frames=end-begin,sha256=probe(path,end-begin)))
        begin=end
        (d/'verified.json').write_text(json.dumps(manifest,indent=1))
        print(fmt,s['id'],end,flush=True)
if __name__=='__main__':run(Path(sys.argv[1]).resolve())
