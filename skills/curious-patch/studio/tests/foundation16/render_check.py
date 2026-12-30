"""Compile EP03 from source in a fresh directory and compare sampled frames. Use kit/.venv/bin/python."""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
import cv2
here = Path(__file__).resolve().parent
root = here.parents[4]
engine = root/'skills/curious-patch/engine2'
ref = root/'reels/ep03_v16'
mode = 'diagnostic' if '--preseal' in sys.argv else 'production'
env = dict(os.environ, NODE_PATH=str(root/'kit/node_modules'), MODE=mode, STAGE='compile',
           QA_SOFT='0', PREP='0', DRESS='keep')
with tempfile.TemporaryDirectory() as tmp:
    ep = Path(tmp)/ref.name
    for f in ['studio.json','script.json','audio/vo.wav','audio/words.json','web/episode.js',
              'web/dress_data.js','web/words.js','web/amp.js','web/lines.js']:
        (ep/f).parent.mkdir(exist_ok=True,parents=True)
        shutil.copy(ref/f,ep/f)
    if (ref/'scenes').is_dir():
        shutil.copytree(ref/'scenes',ep/'scenes')
    def run(*command):
        subprocess.run(command,cwd=ep,env=env,check=True)
    run(sys.executable,engine.parent/'studio/tools/plan_to_web.py',ep)
    if '--full' in sys.argv:
        assert mode == 'production'
        run(sys.executable,engine.parent/'studio/tools/studio.py','render',ep,'--workers','3')
        status = json.loads((ep/'status.json').read_text())
        assert (status['mode'],status['status']) == ('production','RENDERED')
        output = ep/(ep.name+'.v16.mp4')
        def probe(path):
            return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams']
        picture,voice = probe(output)
        assert len(probe(ep/'silent.mp4')) == 1
        assert (picture['width'],picture['height'],picture['r_frame_rate'])==(1080,1920,'30/1')
        assert voice['codec_type']=='audio' and voice['sample_rate']=='48000'
        assert abs(float(voice['duration'])-float(picture['duration'])) < .05
        assert abs(float(picture['duration'])-57.554)<.1
        run('ffmpeg','-v','error','-xerror','-i',output,'-f','null','-')
        print('PASS temporary production render and decode',picture['nb_frames'],picture['duration'],voice['duration'],voice['codec_name'])
        sys.exit(0)
    run('bash',engine/'make.sh',ep,'keep')
    status = json.loads((ep/'status.json').read_text())
    assert status['mode']==mode and status['status']=='COMPILED'
    run('node',here.parent/'v16/test_v16.js',ep)
    run('node',engine/'tools/frames16.js',ep/'sample','--workers','2','--every','23')
    old = ref/'frames_v16'
    cur = json.loads((ep/'sample/frames.json').read_text())
    prev = json.loads((old/'frames.json').read_text())
    for key in ['total','fps','w','h','spans','cards']:
        assert cur[key]==prev[key], key
    diffs=[]
    for i in range(0,cur['total'],23):
        name = f'f_{i:06d}.png'
        a,b=(cv2.imread(str(d/name)) for d in (ep/'sample',old))
        assert a.shape==b.shape==(1920,1080,3)
        diff = cv2.absdiff(a,b)
        diffs.append((float(diff.mean()),int(diff.max()),i))
    print(mode, 'sample count',len(diffs),'worst mean absolute channel difference /255, peak, frame',max(diffs))
    assert max(diffs)[0]<0.01,sorted(diffs)[-5:]
