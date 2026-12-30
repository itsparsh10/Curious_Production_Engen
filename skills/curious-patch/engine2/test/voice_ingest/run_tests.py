#!/usr/bin/env python3
"""External-voice ingestion tests (V11 Phase 2). Run with kit/.venv/bin/python:
    run_tests.py <new output dir> <source episode with audio/vo_raw.wav + audio/lines.json + script.json> [--master <mp3>]

Builds "external recordings" from an approved existing voice (each line cut out of vo_raw.wav with room tone added, the
way a per-line ElevenLabs export arrives), then checks that a clean set ingests and that each broken set fails with an
actionable error. With --master, also ingests one master file (its approved script is taken from the file's own
transcript, which is only valid for a test). Prints PASS / FAIL per case and exits 1 on any FAIL.
"""
import hashlib, json, os, shutil, subprocess, sys
import numpy as np
import soundfile as sf

T = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(os.path.dirname(T))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(E2)))
PY = sys.executable
ING = os.path.join(E2, 'tools', 'voice_ingest.py')
SHEET = os.path.join(E2, 'tools', 'delivery_sheet.py')
SR_OUT = 44100
results = []


def run(*a, cwd=None, env=None):
    r = subprocess.run(list(a), capture_output=True, text=True, cwd=cwd, env=env)
    return r.returncode, r.stdout + r.stderr


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def case(name, ok, detail=''):
    results.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '\n     ' + detail.strip().replace('\n', '\n     ')[:1500]))


def make_clean(out, src):
    """episode with script.json + voice/L###_<who>.wav (0.2 s room tone head and tail, 44.1 kHz stereo)"""
    os.makedirs(os.path.join(out, 'voice'), exist_ok=True)
    shutil.copy(os.path.join(src, 'script.json'), out)
    raw, sr = sf.read(os.path.join(src, 'audio', 'vo_raw.wav'))
    L = json.load(open(os.path.join(src, 'audio', 'lines.json')))
    rng = np.random.default_rng(7)
    for l in L:
        seg = raw[int(l['start'] * sr): int((l['start'] + l['dur']) * sr)]
        n = int(round(len(seg) * SR_OUT / sr))
        seg = np.interp(np.linspace(0, len(seg) - 1, n), np.arange(len(seg)), seg)
        tone = lambda k: rng.normal(0, 10 ** (-62 / 20), int(k * SR_OUT))  # noqa: E731
        x = np.concatenate([tone(.2), seg, tone(.2)])
        st = np.stack([x, x * .98], 1)                                    # a stereo export
        sf.write(os.path.join(out, 'voice', f"L{l['i'] + 1:03d}_{l['who']}.wav"), st, SR_OUT, subtype='PCM_24')
    return L


def clone(a, b):
    shutil.copytree(a, b)
    for p in ('audio', 'web'):
        shutil.rmtree(os.path.join(b, p), ignore_errors=True)
    return b


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    out, src = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    if os.path.exists(out):
        sys.exit(f'{out} exists: give a new folder')
    os.makedirs(out)
    base = os.path.join(out, 'clean')
    L = make_clean(base, src)
    # 1. delivery sheet writes the manifest template with the same file names
    rc, o = run(PY, SHEET, base)
    man = json.load(open(os.path.join(base, 'voice', 'manifest.json')))
    case('delivery sheet + manifest template', rc == 0 and len(man['lines']) == len(L) and os.path.exists(os.path.join(base, 'voice', 'DELIVERY_SHEET.md')), o)
    pristine = clone(base, os.path.join(out, '_pristine'))
    # 2. clean ingest
    rc, o = run(PY, ING, 'ingest', base)
    X = json.load(open(os.path.join(base, 'audio', 'external.json'))) if os.path.exists(os.path.join(base, 'audio', 'external.json')) else {}
    case('clean set ingests (status OK, no TTS)', rc == 0 and X.get('status') == 'OK' and X.get('tts_used') is False, o)
    # originals byte-exact
    same = all(sha(os.path.join(base, 'audio', 'source', s['file'])) == sha(os.path.join(base, 'voice', s['file'])) == s['sha256'] for s in X.get('sources', []))
    case('originals kept byte-exact in audio/source', same and len(X.get('sources', [])) == len(L))
    # no speed change: every line keeps its spoken length (edges trimmed to 40/80 ms of air)
    got = {l['i']: l['dur'] for l in X.get('lines', [])}
    drift = max(abs(got.get(l['i'], 0) - l['dur']) for l in L)
    case(f'line lengths preserved (max difference {drift:.3f} s)', drift < .15, json.dumps(got))
    ver_rc, o2 = run(PY, ING, 'verify', base)
    case('verify passes on the ingested episode', ver_rc == 0, o2)
    # 3. tampering with an original after ingestion is caught
    t = clone(base, os.path.join(out, 'tampered'))
    run(PY, ING, 'ingest', t)
    p = os.path.join(t, 'audio', 'source', 'L001_pip.wav')
    if os.path.exists(p):
        a, sr = sf.read(p)
        sf.write(p, a * .5, sr, subtype='PCM_24')
        rc, o = run(PY, ING, 'verify', t)
        case('changed original is detected by verify', rc == 1 and 'original changed' in o, o)
    else:
        case('changed original is detected by verify', False, 'the tampered copy did not ingest')
    # 4. broken sets: each must fail with the named problem
    def broken(name, mutate, expect):
        d = clone(pristine, os.path.join(out, name))
        mutate(d)
        rc, o = run(PY, ING, 'ingest', d)
        okk = rc == 1 and all(e in o for e in expect) and not os.path.exists(os.path.join(d, 'audio', 'external.json'))
        case(f'{name}: refused with "{" + ".join(expect)}"', okk, o)
    v = lambda d, f: os.path.join(d, 'voice', f)  # noqa: E731
    broken('missing_file', lambda d: os.remove(v(d, 'L005_pip.wav')), ['file not found: '])
    def drop_entry(d):
        m = json.load(open(v(d, 'manifest.json')))
        m['lines'] = [x for x in m['lines'] if x['line'] != 5]
        json.dump(m, open(v(d, 'manifest.json'), 'w'))
    broken('line_without_recording', drop_entry, ['line 5 (L006, pip', 'has no recording'])
    def swap(d):
        a_, b_ = v(d, 'L003_mom.wav'), v(d, 'L004_pip.wav')
        tmp = a_ + '.tmp'
        os.rename(a_, tmp); os.rename(b_, a_); os.rename(tmp, b_)
    broken('wrong_order', swap, ['the recording says', 'It sounds like line'])
    def spk(d):
        m = json.load(open(v(d, 'manifest.json')))
        m['lines'][1]['speaker'] = 'mom'
        json.dump(m, open(v(d, 'manifest.json'), 'w'))
    broken('speaker_mismatch', spk, ['does not match the script speaker'])
    broken('duplicate_take', lambda d: shutil.copy(v(d, 'L001_pip.wav'), v(d, 'L007_pip.wav')), ['duplicate file'])
    def trunc(d):
        a_, sr_ = sf.read(v(d, 'L009_mina.wav'))
        sf.write(v(d, 'L009_mina.wav'), a_[: int(len(a_) * .55)], sr_, subtype='PCM_24')
    broken('truncated_export', trunc, ['ends mid-sound'])
    def script_changed(d):
        S = json.load(open(os.path.join(d, 'script.json')))
        S[1]['text'] = 'Three points, easy!'
        json.dump(S, open(os.path.join(d, 'script.json'), 'w'))
    broken('script_changed_after_recording', script_changed, ['script.json changed after the recordings were made'])
    # 5. make.sh refuses TTS on an external-voice episode and never touches the voice
    d = clone(base, os.path.join(out, 'refuse_tts'))
    run(PY, ING, 'ingest', d)
    os.makedirs(os.path.join(d, 'web'), exist_ok=True)
    open(os.path.join(d, 'web', 'episode.js'), 'w').write("const EPISODE={format:'short'};\n")
    before = sha(os.path.join(d, 'audio', 'vo_raw.wav'))
    env = dict(os.environ, STAGE='voice', MODE='diagnostic')
    rc, o = run('bash', os.path.join(E2, 'make.sh'), d, 'kokoro', env=env)
    case('make.sh refuses kokoro on an external-voice episode', rc != 0 and 'external-voice production' in o and sha(os.path.join(d, 'audio', 'vo_raw.wav')) == before, o)
    rc, o = run('bash', os.path.join(E2, 'make.sh'), d, os.path.join(d, 'voice', 'L001_pip.wav'), env=env)
    case('make.sh refuses a raw voice file on an external-voice episode', rc != 0 and 'external-voice production' in o, o)
    rc, o = run('bash', os.path.join(E2, 'make.sh'), d, 'external', env=env)
    st = json.load(open(os.path.join(d, 'status.json')))
    case('make.sh external stops after voice with VOICED (no TTS)', rc == 0 and st['status'] == 'VOICED' and 'no TTS' in st['note'] and sha(os.path.join(d, 'audio', 'vo_raw.wav')) == before, o)
    # 6. master mode
    if '--master' in sys.argv:
        mp3 = os.path.abspath(sys.argv[sys.argv.index('--master') + 1])
        m = os.path.join(out, 'master')
        os.makedirs(os.path.join(m, 'voice'))
        shutil.copy(mp3, os.path.join(m, 'voice', 'dialogue_master.mp3'))
        sys.path.insert(0, os.path.join(ROOT, 'kit'))
        sys.path.insert(0, os.path.join(E2, 'tools'))
        import voice_ingest as VI  # noqa
        asr = VI.ASR()
        words = asr.words_long(VI.decode(os.path.join(m, 'voice', 'dialogue_master.mp3'), VI.ASR_SR))
        sents, cur = [], []
        for w, _ in words:
            cur.append(w)
            if w.endswith(('.', '?', '!')):
                sents.append(' '.join(cur)); cur = []
        if cur:
            sents.append(' '.join(cur))
        json.dump([{'who': 'narrator', 'text': s} for s in sents], open(os.path.join(m, 'script.json'), 'w'), indent=1)
        json.dump({'schema': 'cp-voice/1', 'source': 'ElevenLabs', 'mode': 'master', 'language': 'en',
                   'script_sha256': sha(os.path.join(m, 'script.json')), 'master': {'file': 'dialogue_master.mp3'}},
                  open(os.path.join(m, 'voice', 'manifest.json'), 'w'), indent=1)
        rc, o = run(PY, ING, 'ingest', m)
        X = json.load(open(os.path.join(m, 'audio', 'external.json'))) if os.path.exists(os.path.join(m, 'audio', 'external.json')) else {}
        dur_src = VI.probe(mp3).get('duration', 0)
        vo = sf.info(os.path.join(m, 'audio', 'vo.wav')).duration if X else 0
        case(f'master ingests: {len(sents)} lines found, timing kept ({vo:.2f} s vs {dur_src:.2f} s)', rc == 0 and X.get('status') == 'OK'
             and len(X.get('lines', [])) == len(sents) and abs(vo - dur_src) < .06, o)
        ordered = all(a_['start'] < b_['start'] for a_, b_ in zip(X.get('lines', []), X.get('lines', [])[1:]))
        case('master line cues are in order and inside the file', ordered and all(0 <= l['start'] < l['start'] + l['dur'] <= vo + .05 for l in X.get('lines', [])))
        # a reworded line must be caught
        d2 = clone(m, os.path.join(out, 'master_reworded'))
        S = json.load(open(os.path.join(d2, 'script.json')))
        S[min(2, len(S) - 1)]['text'] = 'Completely different words that nobody ever said in this recording at all.'
        json.dump(S, open(os.path.join(d2, 'script.json'), 'w'))
        man = json.load(open(os.path.join(d2, 'voice', 'manifest.json')))
        man['script_sha256'] = sha(os.path.join(d2, 'script.json'))
        json.dump(man, open(os.path.join(d2, 'voice', 'manifest.json'), 'w'))
        rc, o = run(PY, ING, 'ingest', d2)
        case('master: a reworded script line is refused', rc == 1 and 'words were found in the master' in o, o)
    shutil.rmtree(pristine, ignore_errors=True)
    n_fail = sum(1 for _, ok in results if not ok)
    print(f'\n{len(results) - n_fail} of {len(results)} voice-ingest tests passed')
    json.dump([{'test': n, 'pass': ok} for n, ok in results], open(os.path.join(out, 'results.json'), 'w'), indent=1)
    sys.exit(1 if n_fail else 0)


if __name__ == '__main__':
    main()
