#!/usr/bin/env python3
"""Render and deliver the motion suite for one format (v10.1).

  suite_deliver.py <build dir> <trace.json> <out dir> <short|long> [--workers 4] [--diag <diag build dir>]

1. renders every shot as a segment (render.js segments, parallel workers), checks every segment exists
2. mixes the SFX track from the physical events (suite_cues.py must have written audio/cues.json; audio.py, MUSIC=0)
3. writes, per test, individual/T##_<fmt>.mp4 (picture + SFX) and the reels
   final/V10_1_<FMT>_ALL_TESTS_SILENT.mp4 (picture + a silent track) and _SFX.mp4 (picture + SFX)
4. --diag: renders the DIAG build too -> diagnostics/T##_<fmt>_diag.mp4 + diagnostics/V10_1_<FMT>_ALL_TESTS_DIAG.mp4
5. verifies every file with ffprobe (size, fps, frame count, video vs audio duration) -> <out>/deliver_check.json
"""
import argparse, json, os, subprocess, sys, glob, re, shutil

ap = argparse.ArgumentParser()
ap.add_argument('build'); ap.add_argument('trace'); ap.add_argument('out'); ap.add_argument('fmt')
ap.add_argument('--workers', type=int, default=4); ap.add_argument('--diag'); ap.add_argument('--prefix', default='V10_1'); ap.add_argument('--label', default='ALL_TESTS')
a = ap.parse_args()
HERE = os.path.dirname(os.path.abspath(__file__))
RENDER = os.path.join(HERE, 'render.js')
PY = sys.executable
T = json.load(open(a.trace)); meta = T['meta']; fps = meta['fps']; spans = meta['spans']; suite = meta['suite']
SIZE = '1080x1920' if a.fmt == 'short' else '1920x1080'
FMT = a.fmt.upper()
for d in ('individual', 'final', 'diagnostics'):
    os.makedirs(os.path.join(a.out, d), exist_ok=True)


def sh(cmd, cwd=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        print('FAILED:', ' '.join(cmd), r.stdout[-800:], r.stderr[-800:]); sys.exit(1)
    return r.stdout


def render_segments(build):
    n = len(spans)
    shutil.rmtree(os.path.join(build, 'seg'), ignore_errors=True); os.makedirs(os.path.join(build, 'seg'))
    procs = []
    for w in range(a.workers):
        ids = ','.join(str(i) for i in range(w, n, a.workers))
        if ids:
            procs.append(subprocess.Popen(['node', RENDER, 'segments', ids], cwd=build, stdout=open(os.path.join(build, 'seg', f'log{w}.txt'), 'w'), stderr=subprocess.STDOUT))
    rc = [p.wait() for p in procs]
    if any(rc):
        print('a render worker failed', rc); sys.exit(1)
    fs = sorted(glob.glob(os.path.join(build, 'seg', 'shot_*.mp4')), key=lambda f: int(re.findall(r'shot_(\d+)\.mp4', f)[0]))
    fs = [f for f in fs if not f.endswith('.part.mp4')]
    if len(fs) != n:
        print('expected', n, 'segments, got', len(fs)); sys.exit(1)
    return fs


def concat(files, dst):
    lst = dst + '.txt'
    open(lst, 'w').write(''.join(f"file '{os.path.abspath(f)}'\n" for f in files))
    sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', dst]); os.remove(lst)


def mux(video, dst, audio=None, ss=0.0):
    vd = float(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).strip())
    if audio:
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', video, '-ss', f'{ss:.4f}', '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
               '-af', 'alimiter=limit=0.85:attack=2:release=60,apad', '-t', f'{vd:.4f}', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', dst]
    else:
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', video, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
               '-t', f'{vd:.4f}', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', dst]
    sh(cmd)


def test_shots(test):
    ids = []
    for s in test['shots']:
        i = min(range(len(spans)), key=lambda k: abs(spans[k][0] - s['t0']))
        ids.append(i)
    return ids


segs = render_segments(a.build)
# SFX mix from the physical events
sh([PY, os.path.join(HERE, 'suite_cues.py'), a.trace, a.build])
env = dict(os.environ, MUSIC='0')
r = subprocess.run([PY, os.path.join(HERE, 'audio.py')], cwd=a.build, env=env, capture_output=True, text=True)
if r.returncode:
    print('audio.py failed', r.stderr[-1000:]); sys.exit(1)
mix = os.path.join(a.build, 'audio', 'mix.wav')
silent = os.path.join(a.build, 'silent_all.mp4'); concat(segs, silent)
mux(silent, os.path.join(a.out, 'final', f'{a.prefix}_{FMT}_{a.label}_SILENT.mp4'))
mux(silent, os.path.join(a.out, 'final', f'{a.prefix}_{FMT}_{a.label}_SFX.mp4'), mix)
for test in suite:
    ids = test_shots(test); tmp = os.path.join(a.build, f'_{test["id"]}.mp4')
    concat([segs[i] for i in ids], tmp)
    num = int(test['id'][1:])
    mux(tmp, os.path.join(a.out, 'individual', f'T{num:02d}_{a.fmt}.mp4'), mix, ss=spans[ids[0]][0]); os.remove(tmp)
if a.diag:
    dsegs = render_segments(a.diag)
    dall = os.path.join(a.diag, 'silent_all.mp4'); concat(dsegs, dall)
    mux(dall, os.path.join(a.out, 'diagnostics', f'{a.prefix}_{FMT}_{a.label}_DIAG.mp4'))
    for test in suite:
        ids = test_shots(test); tmp = os.path.join(a.diag, f'_{test["id"]}.mp4')
        concat([dsegs[i] for i in ids], tmp)
        mux(tmp, os.path.join(a.out, 'diagnostics', f'T{int(test["id"][1:]):02d}_{a.fmt}_diag.mp4')); os.remove(tmp)
# verification
rep = []
for f in sorted(glob.glob(os.path.join(a.out, '*', '*.mp4'))):
    d = json.loads(sh(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,nb_read_frames,duration:format=duration,size', '-of', 'json', f]))
    v = next(s for s in d['streams'] if s['codec_type'] == 'video'); au = next((s for s in d['streams'] if s['codec_type'] == 'audio'), None)
    vd, ad = float(v['duration']), float(au['duration']) if au else None
    ok = f"{v['width']}x{v['height']}" == SIZE and eval(v['r_frame_rate']) == fps and au is not None and abs(vd - ad) <= 1 / fps + .03
    rep.append({'file': os.path.relpath(f, a.out), 'size': f"{v['width']}x{v['height']}", 'fps': eval(v['r_frame_rate']), 'frames': int(v['nb_read_frames']), 'video_s': round(vd, 3), 'audio_s': None if ad is None else round(ad, 3), 'bytes': int(d['format']['size']), 'ok': ok})
json.dump(rep, open(os.path.join(a.out, 'deliver_check.json'), 'w'), indent=1)
bad = [r for r in rep if not r['ok']]
print(len(rep), 'files,', len(bad), 'failed checks')
for r in rep:
    print(('OK  ' if r['ok'] else 'BAD ') + f"{r['file']:52s} {r['size']} {r['frames']:5d}f video {r['video_s']:.3f}s audio {r['audio_s']}")
sys.exit(1 if bad else 0)
