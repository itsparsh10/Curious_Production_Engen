#!/usr/bin/env python3
"""Curious Patch studio (V11): production folders, external-voice builds and evidence collection in one command.
Run from the project root (or anywhere: paths resolve from this file). Never invokes TTS.

  cp_studio.py new <short|long|both> <slug> [--title "T"] [--from <folder>] [--root <dir>] [--purpose "..."]
        create productions/<shorts|long_form>/CP-<S|L>-<NNNN>_<slug>/ with the V11 layout (00_admin ... 10_delivery);
        --from imports a Mode A folder (brief.md, research.md, script.json, plan.json, voice/...)
  cp_studio.py sheet  <id>       ElevenLabs delivery sheet + manifest template (02_voice/manifest.json, files in original/)
  cp_studio.py ingest <id>       validate + ingest the recordings in 02_voice/original/ (refuses on errors)
  cp_studio.py build  <id> [--stage <stage>] [--diagnostic] [--workers N] [--resume]
        make.sh on the build workspace with the external voice (no Kokoro), then collect
  cp_studio.py collect <id>      copy / hard-link the evidence into 02_voice, 08_renders, 09_quality (no re-render)
  cp_studio.py status [id]       every production, its format, stage and status
  cp_studio.py path <id>         print the production folder

Layout: 07_animation/ is the Engine 2 episode workspace (make.sh's runtime contract: web/, audio/, script.json, plan.json,
voice/). Its script.json, plan.json, voice/, review/, deliver/ and episode_manifest.json are symlinks to the
authoritative files in 01_script/, 04_direction/, 02_voice/, 09_quality/review/, 10_delivery/ and 00_admin/, so
nothing is duplicated and every output is listed in 00_admin/episode_manifest.json.
"""
import glob, hashlib, json, os, re, shutil, subprocess, sys, time

TOOLS = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(TOOLS)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(E2)))
PY = os.path.join(ROOT, 'kit', '.venv', 'bin', 'python')
DIRS = ['00_admin', '01_script', '02_voice/original', '03_research', '04_direction', '05_assets/environments', '05_assets/props',
        '05_assets/creatures', '05_assets/costumes', '05_assets/graphics', '06_storyboard/frames', '07_animation/web',
        '08_renders/previews', '08_renders/masters', '09_quality/technical', '09_quality/creative', '09_quality/originality',
        '09_quality/comparison', '09_quality/motion', '09_quality/audio', '09_quality/review', '10_delivery']
LINKS = {'script.json': '../01_script/script.json', 'plan.json': '../04_direction/production_plan.json', 'voice': '../02_voice',
         'episode_manifest.json': '../00_admin/episode_manifest.json', 'review': '../09_quality/review', 'deliver': '../10_delivery'}
SLUG = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')
BANNED = {'final', 'final-final', 'new', 'new2', 'latest', 'test-again', 'fixed-final', 'final-really-final'}


def opt(a, k, d=None):
    return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else d


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def roots(a=None):
    r = os.path.abspath(opt(a or [], '--root', os.path.join(ROOT, 'productions')))
    return r


def find(pid, a=None):
    for base in [roots(a), os.path.join(ROOT, 'productions')] + glob.glob(os.path.join(ROOT, '.work', 'v11', 'validation', '*', 'productions')):
        for sub in ('shorts', 'long_form'):
            for d in glob.glob(os.path.join(base, sub, pid + '*')):
                if os.path.isdir(d):
                    return d
    sys.exit(f'no production {pid} (cp_studio.py status)')


def next_id(base, fmt):
    letter, sub = ('S', 'shorts') if fmt == 'short' else ('L', 'long_form')
    nums = [int(m.group(1)) for d in glob.glob(os.path.join(base, sub, f'CP-{letter}-*')) for m in [re.match(rf'CP-{letter}-(\d{{4}})_', os.path.basename(d))] if m]
    return f'CP-{letter}-{(max(nums) + 1) if nums else 1:04d}', sub


def write(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(obj, open(p, 'w'), indent=1)


def new(a):
    fmt, slug = a[1], a[2]
    if fmt not in ('short', 'long', 'both'):
        sys.exit('format must be short, long or both')
    if not SLUG.match(slug) or slug in BANNED:
        sys.exit(f'slug "{slug}": use a descriptive lowercase-hyphen story name (not final / new / latest ...)')
    base = roots(a)
    made = []
    for f in (['short', 'long'] if fmt == 'both' else [fmt]):
        pid, sub = next_id(base, f)
        d = os.path.join(base, sub, f'{pid}_{slug}')
        for x in DIRS:
            os.makedirs(os.path.join(d, x), exist_ok=True)
        full = f'{pid}_{slug}'
        man = {'schema': 'cp-episode/11', 'id': full, 'number': pid, 'slug': slug, 'format': f, 'title': opt(a, '--title', slug.replace('-', ' ').title()),
               'purpose': opt(a, '--purpose', 'production'), 'created': time.strftime('%Y-%m-%d %H:%M:%S'), 'revision': 1,
               'size': '1080x1920' if f == 'short' else '1920x1080', 'fps': 30, 'engine': 'skills/curious-patch/engine2',
               'workspace': '07_animation', 'voice': 'external (02_voice/original, ElevenLabs or actor)', 'sibling': None,
               'paths': {'brief': '00_admin/brief.md', 'script': '01_script/script.json', 'delivery_sheet': '01_script/delivery_sheet.md',
                         'voice_manifest': '02_voice/manifest.json', 'voice_originals': '02_voice/original/', 'voice_verification': '02_voice/verification.json',
                         'alignment': '02_voice/alignment.json', 'word_timings': '02_voice/word_timings.json', 'research': '03_research/references.md',
                         'plan': '04_direction/production_plan.json', 'assets': '05_assets/asset_manifest.json', 'storyboard': '06_storyboard/storyboard.jpg',
                         'animatic': '06_storyboard/animatic.mp4', 'workspace': '07_animation/', 'masters': '08_renders/masters/',
                         'render_manifest': '08_renders/render_manifest.json', 'quality': '09_quality/', 'review': '09_quality/review/',
                         'delivery': '10_delivery/'}}
        try:
            import jsonschema
            jsonschema.validate(man, json.load(open(os.path.join(os.path.dirname(E2), 'schemas', 'episode_manifest.schema.json'))))
        except ImportError:
            pass
        write(os.path.join(d, '00_admin', 'episode_manifest.json'), man)
        write(os.path.join(d, '00_admin', 'production_status.json'), {'id': full, 'stage': 'created', 'status': 'CREATED', 'time': man['created']})
        write(os.path.join(d, '00_admin', 'revisions.json'), [{'revision': 1, 'time': man['created'], 'note': 'created'}])
        open(os.path.join(d, '00_admin', 'decisions.md'), 'w').write(f'# Decisions: {full}\n\n| time | decision | reason | informed by |\n| --- | --- | --- | --- |\n')
        ws = os.path.join(d, '07_animation')
        for k, v in LINKS.items():
            if not os.path.lexists(os.path.join(ws, k)):
                os.symlink(v, os.path.join(ws, k))
        open(os.path.join(ws, 'web', 'episode.js'), 'w').write(
            f"const EPISODE = {{ format: '{f}', look: 'C', title: {json.dumps(man['title'])}, voicePlace: true }};\n")
        src = opt(a, '--from')
        if src:
            imp(os.path.abspath(src), d)
        made.append(d)
        print(f'created {os.path.relpath(d, ROOT)}')
    if len(made) == 2:
        for d, other in ((made[0], made[1]), (made[1], made[0])):
            p = os.path.join(d, '00_admin', 'episode_manifest.json')
            m = json.load(open(p)); m['sibling'] = os.path.basename(other); write(p, m)


def imp(src, d):
    """bring a Mode A folder into the layout (copies: the source stays as it was)"""
    pairs = [('brief.md', '00_admin/brief.md'), ('research.md', '03_research/references.md'), ('script.json', '01_script/script.json'),
             ('plan.json', '04_direction/production_plan.json'), ('review/decisions.md', '00_admin/decisions_imported.md'),
             ('voice/DELIVERY_SHEET.md', '01_script/delivery_sheet.md'), ('voice/delivery_sheet.csv', '01_script/delivery_sheet.csv'),
             ('voice/ELEVENLABS_NOTES.md', '02_voice/ELEVENLABS_NOTES.md')]
    for a, b in pairs:
        if os.path.exists(os.path.join(src, a)):
            shutil.copy2(os.path.join(src, a), os.path.join(d, b))
            print(f'  imported {a} -> {b}')
    mp = os.path.join(src, 'voice', 'manifest.json')
    if os.path.exists(mp):
        m = json.load(open(mp))
        for l in m.get('lines', []):
            if not l['file'].startswith('original/'):
                l['file'] = 'original/' + l['file']
        write(os.path.join(d, '02_voice', 'manifest.json'), m)
        print('  imported voice/manifest.json -> 02_voice/manifest.json (files under original/)')


def ws(d):
    return os.path.join(d, '07_animation')


def run(cmd, env=None, cwd=None):
    print('$', ' '.join(cmd))
    return subprocess.run(cmd, env=env, cwd=cwd).returncode


def sheet(a):
    d = find(a[1], a)
    rc = run(['python3', os.path.join(TOOLS, 'delivery_sheet.py'), ws(d)])
    for f in ('DELIVERY_SHEET.md', 'delivery_sheet.csv'):
        p = os.path.join(d, '02_voice', f)
        if os.path.exists(p):
            shutil.copy2(p, os.path.join(d, '01_script', f.lower() if f.endswith('.md') else f))
    return rc


def ingest(a):
    d = find(a[1], a)
    rc = run([PY, os.path.join(TOOLS, 'voice_ingest.py'), 'ingest', ws(d)])
    collect_voice(d)
    status_mirror(d)
    return rc


def collect_voice(d):
    w = ws(d)
    cp = [('audio/external.json', '02_voice/verification.json'), ('audio/voice_positions.json', '02_voice/alignment.json'),
          ('audio/words.json', '02_voice/word_timings.json'), ('audio/external_report.md', '02_voice/verification_report.md'),
          ('voice/check_report.md', '02_voice/check_report.md')]
    for a_, b in cp:
        if os.path.exists(os.path.join(w, a_)) and os.path.realpath(os.path.join(w, a_)) != os.path.realpath(os.path.join(d, b)):
            shutil.copy2(os.path.join(w, a_), os.path.join(d, b))
    x = os.path.join(w, 'audio', 'external.json')
    if os.path.exists(x):
        X = json.load(open(x))
        write(os.path.join(d, '02_voice', 'review_required.json'), {'unverified': X['validation']['unverified'], 'warnings': X['validation']['warnings'],
                                                                    'note': 'a human listens to every UNVERIFIED line before approval'})


def build(a):
    d = find(a[1], a)
    env = dict(os.environ, WORKERS=opt(a, '--workers', os.environ.get('WORKERS', '2')), NODE_PATH=os.path.join(ROOT, 'kit', 'node_modules'))
    if '--diagnostic' in a:
        env['MODE'] = 'diagnostic'
    if opt(a, '--stage'):
        env['STAGE'] = opt(a, '--stage')
    if '--resume' in a:
        env['RESUME'] = '1'
    voice = 'external' if os.path.exists(os.path.join(ws(d), 'audio', 'external.json')) else 'keep'
    rc = run(['bash', os.path.join(E2, 'make.sh'), ws(d), voice], env=env)
    collect(a, d)
    return rc


def collect(a, d=None):
    d = d or find(a[1], a)
    w = ws(d)
    man = json.load(open(os.path.join(d, '00_admin', 'episode_manifest.json')))
    pid, rev = man['id'], man.get('revision', 1)
    collect_voice(d)
    st = json.load(open(os.path.join(w, 'status.json'))) if os.path.exists(os.path.join(w, 'status.json')) else {}
    mp4 = os.path.join(w, pid + '.mp4')
    rm = {'id': pid, 'revision': rev, 'status': st.get('status'), 'mode': st.get('mode'), 'time': st.get('time'), 'masters': [], 'segments': '07_animation/seg/'}
    if os.path.exists(mp4):
        kind = 'diagnostic' if st.get('mode') == 'diagnostic' else 'review'
        dst = os.path.join(d, '08_renders', 'masters', f'{pid}_r{rev:02d}_{kind}.mp4')
        if os.path.exists(dst) and sha(dst) != sha(mp4):
            dst = os.path.join(d, '08_renders', 'masters', f'{pid}_r{rev:02d}_{kind}_{time.strftime("%Y%m%d%H%M%S")}.mp4')
        if not os.path.exists(dst):
            try:
                os.link(mp4, dst)
            except OSError:
                shutil.copy2(mp4, dst)
        rm['masters'].append({'file': os.path.relpath(dst, d), 'sha256': sha(dst)})
        sh = os.path.join(w, pid + '.sheet.jpg')
        if os.path.exists(sh):
            shutil.copy2(sh, os.path.join(d, '08_renders', 'previews', f'{pid}_r{rev:02d}_sheet.jpg'))
    snaps = os.path.join(w, 'stills', '_snaps.jpg')
    if os.path.exists(snaps):
        shutil.copy2(snaps, os.path.join(d, '06_storyboard', 'storyboard.jpg'))
    q = [('audio/qa.txt', 'technical/qa.txt'), ('audio/caption_qa.json', 'technical/caption_qa.json'), ('audio/caption_qa.txt', 'technical/caption_qa.txt'),
         ('audio/review.txt', 'technical/staging_review.txt'), ('audio/validated.json', 'technical/validated.json'), ('audio/framing.json', 'technical/framing.json'),
         ('audio/motion.md', 'motion/motion.md'), ('audio/motion.json', 'motion/motion.json'), ('audio/story.md', 'creative/story.md'),
         ('audio/sync.json', 'audio/sync.json'), ('audio/qa_exceptions.json', 'technical/qa_exceptions.json')]
    for a_, b in q:
        if os.path.exists(os.path.join(w, a_)):
            shutil.copy2(os.path.join(w, a_), os.path.join(d, '09_quality', b))
    write(os.path.join(d, '08_renders', 'render_manifest.json'), rm)
    status_mirror(d)
    print(f'collected {pid}: status {st.get("status")} ({st.get("mode")})' + (f', master {rm["masters"][0]["file"]}' if rm['masters'] else ''))


def status_mirror(d):
    w = ws(d)
    st = json.load(open(os.path.join(w, 'status.json'))) if os.path.exists(os.path.join(w, 'status.json')) else {}
    p = os.path.join(d, '00_admin', 'production_status.json')
    cur = json.load(open(p)) if os.path.exists(p) else {}
    voice = 'ingested' if os.path.exists(os.path.join(w, 'audio', 'external.json')) else ('recordings present' if glob.glob(os.path.join(d, '02_voice', 'original', '*.*')) else 'awaiting recordings')
    cur.update({'stage': st.get('stage', cur.get('stage')), 'status': st.get('status', cur.get('status')), 'mode': st.get('mode'), 'time': st.get('time', cur.get('time')),
                'voice': voice, 'note': st.get('note')})
    write(p, cur)


def status(a):
    rows = []
    for base in sorted({roots(a), os.path.join(ROOT, 'productions')} | set(glob.glob(os.path.join(ROOT, '.work', 'v11', 'validation', '*', 'productions')))):
        for sub in ('shorts', 'long_form'):
            for d in sorted(glob.glob(os.path.join(base, sub, 'CP-*'))):
                if len(a) > 1 and not a[1].startswith('--') and not os.path.basename(d).startswith(a[1]):
                    continue
                status_mirror(d)
                s = json.load(open(os.path.join(d, '00_admin', 'production_status.json')))
                m = json.load(open(os.path.join(d, '00_admin', 'episode_manifest.json')))
                rows.append((os.path.relpath(d, ROOT), m['format'], m.get('purpose'), s.get('stage'), s.get('status'), s.get('mode'), s.get('voice')))
    for r in rows:
        print(' | '.join(str(x) for x in r))
    if not rows:
        print('no productions yet: cp_studio.py new short <slug>')


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'):
        print(__doc__); sys.exit(0)
    cmd = a[0]
    if cmd == 'new':
        new(a)
    elif cmd == 'sheet':
        sys.exit(sheet(a))
    elif cmd == 'ingest':
        sys.exit(ingest(a))
    elif cmd == 'build':
        sys.exit(build(a))
    elif cmd == 'collect':
        collect(a)
    elif cmd == 'status':
        status(a)
    elif cmd == 'path':
        print(find(a[1], a))
    else:
        sys.exit(__doc__)
