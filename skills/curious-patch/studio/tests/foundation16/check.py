"""Run from any directory with python3. All test productions are temporary copies."""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
here = Path(__file__).resolve().parent
base = here.parents[2]
engine = base / 'engine2'
tools = engine / 'tools'

def run(*cmd, mode='production', error=None, **env):
    proc = subprocess.run(cmd, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          env=dict(os.environ, MODE=mode, QA_SOFT='0', **env))
    if error is not None:
        assert proc.returncode and error in proc.stdout and 'Traceback' not in proc.stdout, proc.stdout
        print('PASS rejected', error)
    else:
        assert proc.returncode == 0, proc.stdout
        print(proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else 'PASS', Path(cmd[1]).name)
    return proc.stdout

with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    run('bash','-n',engine/'make.sh')
    run('node',here/'panels.js',engine/'web/dress.js')
    for suite in ['plan_check','story_engine','dress']:
        run(sys.executable,engine/'test'/suite/'run_tests.py',work/suite)
    ep = work/'episode'
    shutil.copytree(engine/'test/story_engine/CP-S-0002_sticky-notes',ep)
    path = ep/'plan.json'
    data = json.loads(path.read_text())
    checker = [sys.executable,tools/'plan_check.py',ep]
    assert 'story: 5 days' in run(*checker)
    story = data.pop('story')
    path.write_text(json.dumps(data))
    run(*checker,error='story: plan.story missing')
    assert 'not enforced' in run(*checker,mode='diagnostic')
    data['story'] = 'broken'
    path.write_text(json.dumps(data))
    run(*checker,error='invalid story or timing data')
    data['story'] = story
    direction = [sys.executable,tools/'direction_pass.py',ep]
    data['dress'] = dict(days=[],subscribe=False,cta=False,rewind={'dur':.8})
    path.write_text(json.dumps(data))
    run(*direction)
    pre = ep/'web/dress_pre.js'
    assert 'dur: 0.8' in pre.read_text()
    layer = json.loads((ep/'web/dress_data.js').read_text().split('window.DRESS = ')[1].strip().rstrip(';'))
    assert not any(k in layer for k in ('days','cta','subscribe'))
    data['dress'] = {'rewind':False}
    path.write_text(json.dumps(data))
    run(*direction)
    assert 'EPISODE.rewind' not in pre.read_text()
    data['dress']['rewind'] = {'dur':-1}
    path.write_text(json.dumps(data))
    run(*direction,error='finite positive number')
    clean = work/'fresh'
    (clean/'web').mkdir(parents=True)
    (clean/'web/episode.js').write_text("const EPISODE = {format:'short'};")
    run('bash',engine/'make.sh',clean,'keep',STAGE='prepare',mode='diagnostic' if '--preseal' in sys.argv else 'production')
    for f in ['char_views.js','motion_life.js','dress.js','sets_v16_acting.js','sets_v16_studio.js']:
        assert (clean/'web'/f).read_bytes() == (engine/'web'/f).read_bytes()
    assert (clean/'web/dress_pre.js').exists() and (clean/'web/dress_data.js').exists()
    run('bash',engine/'make.sh',clean,'keep',STAGE='validate-input',mode='diagnostic' if '--preseal' in sys.argv else 'production',error='no script.json')
    print('PASS clean engine copy and rejection of missing input')
    run(sys.executable,tools/'approval.py','verify',clean,'fresh.mp4','--delivery',error='no audio/validated.json')
