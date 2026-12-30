#!/usr/bin/env python3
"""External voice ingestion (V11): approved recordings (ElevenLabs or any studio) -> the Engine 2 voice timeline.
No speech is generated, replaced or rewritten here. Run with kit/.venv/bin/python from anywhere.

  voice_ingest.py init   <episode> [--dir voice]   write voice/manifest.json from the files in voice/ and script.json
                                                   (file names like L001_pip.wav or 01-pip.mp3); review it, then ingest
  voice_ingest.py check  <episode>                 validate only (nothing in audio/ changes): exit 1 on any error
  voice_ingest.py ingest <episode> [--force]       validate, copy the originals byte-exact to audio/source/, and write
                                                   audio/vo_raw.wav + audio/lines.json (the voice_place.py interface),
                                                   audio/vo.wav (the direct timeline), web/lines.js, audio/external.json
                                                   and audio/external_report.md. Refuses to run on errors unless
                                                   --force (then external.json says FORCED and make.sh refuses it)
  voice_ingest.py verify <episode>                 the originals in audio/source/ still match external.json (make.sh)
  voice_ingest.py positions <episode>              after alignment: the authoritative playback position of every line
                                                   and word -> audio/voice_positions.json (make.sh runs it)

voice/manifest.json (schema cp-voice/1):
  { "schema": "cp-voice/1", "source": "ElevenLabs", "mode": "lines" | "master", "language": "en",
    "script_sha256": "<sha256 of script.json when the lines were recorded (optional, delivery_sheet.py writes it)>",
    "speakers": { "pip": { "voice": "ElevenLabs voice name or id" } },
    "gap": 0.12,                       lines mode: default air between lines (s); ? and ! lines get +0.14 (house pacing)
    "trim": true,                      lines mode: trim only the dead air at the head and tail of each file
    "lines": [ { "line": 0, "id": "L001", "file": "L001_pip.wav", "speaker": "pip",
                 "kind": "speech" | "nonverbal" | "creature",      nonverbal / creature lines skip the text check
                 "pause_after": 0.6,                               an intentional pause after this line (s)
                 "overlap": 0.25,                                  an interruption: start this line 0.25 s before
                                                                   the previous one ends (direct timeline only)
                 "trim": false } ],
    "master": { "file": "dialogue.mp3", "cues": [ { "line": 0, "start": 0.4, "end": 2.1 } ] },   master mode;
                                       cues are optional (else every line is found in the master by recognition)
    "tracks": { "hi": { "mode": "lines" | "master", "lines": [...], "master": {...} } } }   other languages: stored,
                                       checked and checksummed; only the primary track drives the picture timing
"""
import difflib, hashlib, json, os, re, shutil, subprocess, sys, time
import numpy as np

TOOLS = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(TOOLS)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(E2)))
KIT = os.path.join(ROOT, 'kit')
SR = 44100
ASR_SR = 16000
AUDIO_EXT = ('.wav', '.mp3', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.aiff', '.aif')
TRIM_DB = -45.0                 # the same threshold make.sh used for an external file (edges only)
HEAD_KEEP, TAIL_KEEP = .04, .08 # air kept before the first and after the last sound when trimming a line file


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def decode(path, sr=SR):
    """float32 mono at sr (stereo is averaged: the original file is kept untouched in audio/source/)"""
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'],
                       capture_output=True)
    if r.returncode != 0:
        raise ValueError(r.stderr.decode(errors='replace').strip().split('\n')[-1] or 'ffmpeg could not decode the file')
    return np.frombuffer(r.stdout, dtype=np.float32).copy()


def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
                        'stream=codec_name,sample_rate,channels:format=duration', '-of', 'json', path], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout)
        s = (d.get('streams') or [{}])[0]
        return {'codec': s.get('codec_name'), 'sample_rate': int(s.get('sample_rate', 0) or 0), 'channels': int(s.get('channels', 0) or 0),
                'duration': round(float(d.get('format', {}).get('duration', 0) or 0), 3)}
    except Exception:
        return {}


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def frames_rms(a, sr, win=.01):
    hop = max(1, int(sr * win))
    n = len(a) // hop
    if n == 0:
        return np.array([0.0])
    return np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)


def sound_edges(a, sr, thr_db=TRIM_DB):
    """first and last sample above the threshold (10 ms frames)"""
    e = frames_rms(a, sr)
    idx = np.where(20 * np.log10(e + 1e-12) > thr_db)[0]
    if not len(idx):
        return None
    hop = int(sr * .01)
    return idx[0] * hop, min(len(a), (idx[-1] + 1) * hop)


def norm_words(s):
    return [w for w in (re.sub(r"[^a-z0-9']", '', x.lower()).strip("'") for x in s.replace('-', ' ').split()) if w]


NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten'}


def similarity(heard, script):
    a = [NUM.get(w, w) for w in norm_words(script)]
    b = [NUM.get(w, w) for w in norm_words(heard)]
    if not a and not b:
        return 1.0
    return difflib.SequenceMatcher(a=a, b=b, autojunk=False).ratio()


class ASR:
    """Parakeet (sherpa-onnx) loaded once; unavailable -> every text check is UNVERIFIED, never PASS"""
    def __init__(self):
        self.rec, self.why = None, ''
        try:
            sys.path.insert(0, KIT)
            import words as kw  # noqa
            self.kw = kw
            self.rec = kw.recognizer()
        except SystemExit as e:
            self.why = str(e)
        except Exception as e:  # noqa
            self.why = f'{type(e).__name__}: {e}'

    def words(self, a16):
        s = self.rec.create_stream()
        s.accept_waveform(ASR_SR, a16)
        self.rec.decode_stream(s)
        r = s.result
        out = []
        for tok, ts in zip(r.tokens, r.timestamps):
            if tok.startswith((' ', '▁')) or not out:
                out.append([tok.strip(' ▁'), float(ts)])
            else:
                out[-1][0] += tok
        return [w for w in out if w[0]]

    def words_long(self, a16, target=20.0, search=3.0):
        """the align.py method: ~20 s chunks cut at quiet points"""
        if len(a16) / ASR_SR < 28:
            return self.words(a16)
        e = frames_rms(a16, ASR_SR, .02)
        cuts = [0]
        while cuts[-1] / ASR_SR + target < len(a16) / ASR_SR - 2:
            t = cuts[-1] / ASR_SR + target
            lo, hi = int((t - search) * 50), int((t + search) * 50)
            cuts.append((lo + int(np.argmin(e[lo:hi]))) * int(ASR_SR * .02))
        cuts.append(len(a16))
        out = []
        for s0, s1 in zip(cuts[:-1], cuts[1:]):
            out += [[w, t + s0 / ASR_SR] for w, t in self.words(a16[s0:s1])]
        return out


class Report:
    def __init__(self):
        self.errors, self.warnings, self.unverified, self.passed = [], [], [], []

    def err(self, m):
        self.errors.append(m)

    def warn(self, m):
        self.warnings.append(m)

    def unv(self, m):
        self.unverified.append(m)

    def ok(self, m):
        self.passed.append(m)


def load_script(ep):
    p = os.path.join(ep, 'script.json')
    if not os.path.exists(p):
        sys.exit(f'{ep}: no script.json (the approved script)')
    S = json.load(open(p))
    lines = []
    for i, L in enumerate(S):
        if isinstance(L, str):
            L = {'text': L, 'who': 'narrator'}
        lines.append({'i': i, 'who': L.get('who', 'narrator'), 'text': L['text'], 'id': L.get('id') or f'L{i + 1:03d}',
                      'kind': L.get('kind', 'speech')})
    return lines, sha256(p)


def line_label(sl):
    t = sl['text']
    return f"line {sl['i']} ({sl['id']}, {sl['who']}: \"{t[:48]}{'...' if len(t) > 48 else ''}\")"


# ---------------------------------------------------------------- init
FN = re.compile(r'^(?:L)?(\d{1,4})[ _.\-]+([A-Za-z0-9]+)', re.I)


def init(ep, vdir='voice'):
    lines, ssha = load_script(ep)
    d = os.path.join(ep, vdir)
    pre = ''
    if os.path.isdir(os.path.join(d, 'original')):      # studio layout: recordings in voice/original/
        pre = 'original/'
    if not os.path.isdir(d):
        sys.exit(f'{d}: put the recordings there first (one file per line, e.g. L001_pip.wav, or one master file)')
    files = sorted(pre + f for f in os.listdir(os.path.join(d, pre)) if f.lower().endswith(AUDIO_EXT))
    if not files:
        sys.exit(f'{d}: no audio files')
    man = {'schema': 'cp-voice/1', 'source': 'external', 'language': 'en', 'script_sha256': ssha,
           'speakers': {w: {'voice': ''} for w in sorted({l['who'] for l in lines})}}
    numbered = [(FN.match(os.path.basename(f)), f) for f in files]
    if len(files) == 1 and len(lines) > 1 and not numbered[0][0] or any(os.path.basename(f).startswith('voice_master') for f in files):
        man.update(mode='master', master={'file': files[0]})
    else:
        man.update(mode='lines', gap=.12, trim=True, lines=[])
        for m, f in numbered:
            if not m:
                print(f'skipped {f}: name it <number>_<speaker>.<ext> (L001_pip.wav)')
                continue
            n = int(m.group(1))
            man['lines'].append({'line': n - 1, 'id': f'L{n:03d}', 'file': f, 'speaker': m.group(2).lower()})
    out = os.path.join(d, 'manifest.json')
    if os.path.exists(out):
        sys.exit(f'{out} exists: edit it, or delete it to start again')
    json.dump(man, open(out, 'w'), indent=1)
    print(f'wrote {out} ({man["mode"]} mode, {len(man.get("lines", [])) or 1} file(s)); review speakers, pauses and kinds, then run ingest')


# ---------------------------------------------------------------- validation
def validate(ep, asr=None):
    lines, ssha = load_script(ep)
    vdir = os.path.join(ep, 'voice')
    mp = os.path.join(vdir, 'manifest.json')
    R = Report()
    if not os.path.exists(mp):
        R.err(f'no voice/manifest.json (run: voice_ingest.py init {ep})')
        return R, None, lines, ssha
    man = json.load(open(mp))
    try:
        import jsonschema
        sch = json.load(open(os.path.join(os.path.dirname(E2), 'schemas', 'voice_manifest.schema.json')))
        for er in list(jsonschema.Draft202012Validator(sch).iter_errors(man))[:10]:
            R.err('manifest schema: ' + '/'.join(str(x) for x in er.path) + ': ' + er.message[:160])
    except ImportError:
        R.unv('jsonschema not installed: manifest structure checked by hand only')
    if man.get('schema') != 'cp-voice/1':
        R.err('manifest schema must be "cp-voice/1"')
    mode = man.get('mode')
    if mode not in ('lines', 'master'):
        R.err('manifest mode must be "lines" or "master"')
        return R, man, lines, ssha
    if man.get('script_sha256') and man['script_sha256'] != ssha:
        R.err('script.json changed after the recordings were made (manifest script_sha256 differs): re-record the changed lines or restore the approved script')
    elif man.get('script_sha256'):
        R.ok('script revision matches the recording manifest')
    else:
        R.warn('manifest has no script_sha256: the script revision used for the recording cannot be confirmed')
    asr = asr or ASR()
    if not asr.rec:
        R.unv(f'speech recognition unavailable ({asr.why}): recorded text and line order are not verified')
    plan = {'mode': mode, 'lines': [], 'master': None, 'tracks': {}}
    if mode == 'lines':
        _validate_lines(R, man.get('lines') or [], lines, vdir, man, asr, plan['lines'], primary=True)
    else:
        plan['master'] = _validate_master(R, man.get('master') or {}, lines, vdir, asr, primary=True)
    for lang, tr in (man.get('tracks') or {}).items():
        TR = Report()
        sub = {'mode': tr.get('mode', mode), 'lines': [], 'master': None}
        if sub['mode'] == 'lines':
            _validate_lines(TR, tr.get('lines') or [], lines, vdir, man, None, sub['lines'], primary=False)
        else:
            sub['master'] = _validate_master(TR, tr.get('master') or {}, lines, vdir, None, primary=False)
        TR.unv(f'[{lang}] the recorded text is not checked (the recogniser is English only); only the primary track drives timing')
        for k in ('errors', 'warnings', 'unverified', 'passed'):
            getattr(R, k).extend(f'[{lang}] {m}' if not m.startswith('[') else m for m in getattr(TR, k))
        plan['tracks'][lang] = sub
    return R, man, lines, ssha


def _file_checks(R, path, label):
    if not os.path.exists(path):
        R.err(f'{label}: file not found: {os.path.relpath(path)}')
        return None
    try:
        a = decode(path)
    except ValueError as e:
        R.err(f'{label}: cannot decode {os.path.basename(path)} ({e})')
        return None
    pr = probe(path)
    if not len(a):
        R.err(f'{label}: {os.path.basename(path)} is empty')
        return None
    peak = float(np.max(np.abs(a)))
    rms = float(np.sqrt(np.mean(a ** 2)))
    if db(rms) < -50:
        R.err(f'{label}: {os.path.basename(path)} is silent (RMS {db(rms):.0f} dBFS)')
    elif db(rms) < -35:
        R.warn(f'{label}: {os.path.basename(path)} is very quiet (RMS {db(rms):.0f} dBFS); the mix will raise the noise floor too')
    if peak >= .999:
        R.warn(f'{label}: {os.path.basename(path)} clips (peak at full scale): ask for a re-export without clipping')
    return a, pr, peak, rms


def _validate_lines(R, mlines, lines, vdir, man, asr, out, primary):
    by_line = {}
    for k, m in enumerate(mlines):
        if 'line' not in m or not isinstance(m['line'], int):
            R.err(f'manifest entry {k} ({m.get("file", "?")}) has no integer "line" (0-based script index)')
            continue
        by_line.setdefault(m['line'], []).append(m)
    # one recording per script line
    for sl in lines:
        got = by_line.get(sl['i'], [])
        if not got:
            R.err(f'{line_label(sl)} has no recording (expected e.g. {sl["id"]}_{sl["who"]}.wav)')
        elif len(got) > 1:
            R.err(f'{line_label(sl)} has {len(got)} recordings ({", ".join(g["file"] for g in got)}): keep exactly one take per line')
    for ln in by_line:
        if ln < 0 or ln >= len(lines):
            R.err(f'manifest names line {ln}, but script.json has lines 0..{len(lines) - 1}')
    # manifest order and file numbering
    seq = [m['line'] for m in mlines if isinstance(m.get('line'), int)]
    if seq != sorted(seq):
        R.warn('manifest entries are not in script order; the timeline follows script order, not manifest order')
    shas = {}
    for m in mlines:
        ln = m.get('line')
        if not isinstance(ln, int) or ln < 0 or ln >= len(lines):
            continue
        sl = lines[ln]
        label = line_label(sl)
        fm = FN.match(os.path.basename(m.get('file', '')))
        if fm and int(fm.group(1)) - 1 != ln:
            R.err(f'{label}: file {m["file"]} is numbered {int(fm.group(1))} but mapped to line {ln} (wrong order?)')
        spk = (m.get('speaker') or '').lower()
        if spk and spk != sl['who'].lower():
            R.err(f'{label}: manifest speaker "{spk}" does not match the script speaker "{sl["who"]}"')
        tag = fm.group(2).lower() if fm else ''
        if tag and not tag.isdigit() and tag not in ('line', 'take', 'vo', 'dialogue', sl['who'].lower()):
            R.err(f'{label}: file name speaker "{fm.group(2)}" does not match the script speaker "{sl["who"]}"')
        if not m.get('file'):
            R.err(f'{label}: manifest entry has no "file"')
            continue
        path = os.path.join(vdir, m['file'])
        fc = _file_checks(R, path, label)
        if not fc:
            continue
        a, pr, peak, rms = fc
        h = sha256(path)
        if h in shas:
            R.err(f'{label}: {m["file"]} is the same recording as {shas[h]} (duplicate file)')
        shas[h] = m['file']
        kind = m.get('kind') or sl.get('kind') or 'speech'
        edges = sound_edges(a, SR)
        trim = m.get('trim', man.get('trim', True))
        head = tail = 0.0
        if edges and trim:
            s0 = max(0, edges[0] - int(HEAD_KEEP * SR))
            s1 = min(len(a), edges[1] + int(TAIL_KEEP * SR))
            head, tail = s0 / SR, (len(a) - s1) / SR
            seg = a[s0:s1]
        else:
            seg = a
        if head + tail > 1.5:
            R.warn(f'{label}: {head + tail:.2f} s of silence trimmed from the file edges; if that silence is an intended pause, set "trim": false and "pause_after"')
        # truncation: still loud at the very end (or start) of the FILE
        e = frames_rms(a, SR)
        if len(e) >= 4 and db(np.max(e[-3:])) > -30:
            R.err(f'{label}: {m["file"]} ends mid-sound ({db(np.max(e[-3:])):.0f} dBFS in the last 30 ms): the export looks truncated')
        if len(e) >= 4 and db(np.max(e[:1])) > -24 and kind == 'speech':
            R.warn(f'{label}: {m["file"]} starts abruptly (sound in the first 10 ms): check the first word is complete')
        nwords = len(norm_words(sl['text']))
        if kind == 'speech' and nwords and len(seg) / SR < .11 * nwords:
            R.err(f'{label}: {len(seg) / SR:.2f} s is too short for {nwords} words (truncated or the wrong file)')
        rec = {'line': ln, 'id': m.get('id') or sl['id'], 'who': sl['who'], 'text': sl['text'], 'file': m['file'], 'sha256': h,
               'kind': kind, 'probe': pr, 'peak_db': round(db(peak), 1), 'rms_db': round(db(rms), 1), 'trim_head': round(head, 3),
               'trim_tail': round(tail, 3), 'dur': round(len(seg) / SR, 3), 'pause_after': float(m.get('pause_after', 0) or 0),
               'overlap': float(m.get('overlap', 0) or 0), 'asr': None, 'asr_score': None, '_seg': seg}
        if primary and asr and asr.rec and kind == 'speech':
            a16 = decode(path, ASR_SR)
            heard = ' '.join(w for w, _ in asr.words(a16))
            sc = similarity(heard, sl['text'])
            rec['asr'], rec['asr_score'] = heard, round(sc, 3)
            # another line this recording clearly matches (a file in the wrong slot); only trusted for lines long
            # enough to recognise (4+ words), because cartoon interjections ("Ow.", "Hot, hot!") are misheard alone
            others = [x for x in lines if x['i'] != ln and len(norm_words(x['text'])) >= 4]
            best = max(others, key=lambda x: similarity(heard, x['text'])) if others else None
            wrong = best is not None and similarity(heard, best['text']) >= .85 and similarity(heard, best['text']) > sc + .2
            reliable = nwords >= 4
            if wrong:
                R.err(f'{label}: the recording says "{heard}" (match {sc:.2f}). It sounds like {line_label(best)}: wrong file or wrong order')
            elif sc < .6 and reliable:
                R.err(f'{label}: the recording says "{heard}" (match {sc:.2f}), not the approved line')
            elif sc < .6:
                R.unv(f'{label}: short line, recognition heard "{heard}": listen to {m["file"]} to confirm it is the approved line')
            elif sc < .85:
                R.warn(f'{label}: recorded text differs from the approved line (match {sc:.2f}): heard "{heard}"')
            else:
                R.ok(f'{label}: text matches ({sc:.2f})')
        elif primary and kind != 'speech':
            R.ok(f'{label}: {kind} line, text check not applicable')
        out.append(rec)
    # recordings on disk that no manifest entry uses (an extra line, a retake left behind)
    listed = {os.path.normpath(m.get('file', '')) for m in mlines}
    for sub in sorted({os.path.dirname(f) for f in listed} or {''}):
        dd = os.path.join(vdir, sub)
        if os.path.isdir(dd):
            for f in sorted(os.listdir(dd)):
                rel = os.path.normpath(os.path.join(sub, f))
                if f.lower().endswith(AUDIO_EXT) and rel not in listed and not f.startswith('voice_master'):
                    R.warn(f'{rel} is in the voice folder but not in the manifest (extra line or a leftover take?): it is ignored')
    rates = sorted({r['probe'].get('sample_rate') for r in out if r.get('probe')})
    if len(rates) > 1:
        R.warn(f'recordings use different sample rates {rates}: all are converted to {SR} Hz for the build (originals kept)')
    # near-duplicate takes (same audio under two names after re-encoding)
    for i in range(len(out)):
        for j in range(i + 1, len(out)):
            A, B = out[i]['_seg'], out[j]['_seg']
            if abs(len(A) - len(B)) < .01 * SR and len(A) > SR * .2:
                n = min(len(A), len(B))
                c = float(np.corrcoef(A[:n], B[:n])[0, 1]) if n > 10 else 0
                if c > .98:
                    R.err(f'lines {out[i]["line"]} and {out[j]["line"]}: {out[i]["file"]} and {out[j]["file"]} are the same audio (correlation {c:.3f})')
    out.sort(key=lambda r: r['line'])


def _validate_master(R, mm, lines, vdir, asr, primary):
    if not mm.get('file'):
        R.err('master mode needs master.file')
        return None
    path = os.path.join(vdir, mm['file'])
    fc = _file_checks(R, path, 'master')
    if not fc:
        return None
    a, pr, peak, rms = fc
    rec = {'file': mm['file'], 'sha256': sha256(path), 'probe': pr, 'dur': round(len(a) / SR, 3), 'peak_db': round(db(peak), 1),
           'rms_db': round(db(rms), 1), 'cues': [], '_a': a}
    e = frames_rms(a, SR)
    if len(e) >= 4 and db(np.max(e[-3:])) > -30:
        R.err(f'master: {mm["file"]} ends mid-sound: the export looks truncated')
    cues = mm.get('cues')
    if not cues and mm.get('speaker_manifest'):
        # input method B: voice_master.wav + speaker_manifest.json ([{line, speaker, start, end}] or {"cues": [...]})
        sp = os.path.join(vdir, mm['speaker_manifest'])
        if not os.path.exists(sp):
            R.err(f'master: speaker manifest {mm["speaker_manifest"]} not found')
        else:
            sm_ = json.load(open(sp))
            cues = sm_.get('cues') if isinstance(sm_, dict) else sm_
    for c in cues or []:
        ln = c.get('line')
        if isinstance(ln, int) and 0 <= ln < len(lines) and c.get('speaker') and c['speaker'].lower() != lines[ln]['who'].lower():
            R.err(f'{line_label(lines[ln])}: speaker manifest says "{c["speaker"]}" (metadata check; the voice itself is not identified)')
    if cues:
        seen = set()
        for c in cues:
            ln = c.get('line')
            if not isinstance(ln, int) or not (0 <= ln < len(lines)):
                R.err(f'master cue names line {ln}: not in script.json')
                continue
            if ln in seen:
                R.err(f'master cue for line {ln} appears twice')
            seen.add(ln)
            if not (0 <= c.get('start', -1) < c.get('end', -1) <= rec['dur'] + .05):
                R.err(f'master cue for {line_label(lines[ln])}: start/end outside the recording')
            rec['cues'].append({'line': ln, 'start': float(c['start']), 'end': float(c['end']), 'source': 'manifest'})
        for sl in lines:
            if sl['i'] not in seen:
                R.err(f'{line_label(sl)} has no cue in the master')
        if cues != sorted(cues, key=lambda c: c.get('start', 0)) or [c['line'] for c in sorted(cues, key=lambda c: c.get('start', 0))] != sorted(seen):
            R.warn('master cues are not in script order: the master plays the lines in a different order than script.json')
        R.unv('master mode: the speaker of each line is taken from the script (no speaker identification on one track)')
    if primary and asr and asr.rec:
        heard = [[NUM.get(w, w), t] for h, t in asr.words_long(decode(path, ASR_SR)) for w in norm_words(h)]
        hw = [w for w, _ in heard]
        sw, owner = [], []
        for sl in lines:
            for w in norm_words(sl['text']):
                sw.append(NUM.get(w, w))
                owner.append(sl['i'])
        sm = difflib.SequenceMatcher(a=sw, b=hw, autojunk=False)
        start = [None] * len(sw)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                start[blk.a + k] = heard[blk.b + k][1]
        for sl in lines:
            idx = [k for k, o in enumerate(owner) if o == sl['i']]
            got = [start[k] for k in idx if start[k] is not None]
            share = len(got) / max(1, len(idx))
            if sl.get('kind', 'speech') != 'speech':
                continue
            if share < .5:
                R.err(f'{line_label(sl)}: only {share:.0%} of its words were found in the master (missing, reworded or out of order)')
            elif share < .85:
                R.warn(f'{line_label(sl)}: {share:.0%} of its words found in the master (check for rewording)')
            if got and not cues:
                nxt = next((start[k] for k in range(idx[-1] + 1, len(sw)) if start[k] is not None), rec['dur'])
                end_k = max(k for k in idx if start[k] is not None)
                # end: the next line's first word, or the sound end before it
                seg_end = min(nxt, rec['dur'])
                s_i = int(seg_end * SR)
                tail = sound_edges(a[int(start[end_k] * SR):s_i], SR)
                end = start[end_k] + (tail[1] / SR if tail else .4)
                rec['cues'].append({'line': sl['i'], 'start': round(max(0, min(got) - .03), 3), 'end': round(min(end + .05, seg_end), 3),
                                    'source': 'recognition', 'found': round(share, 2)})
        extra = [hw[j] for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag in ('insert', 'replace') for j in range(j1, j2) if (j2 - j1) >= 3]
        if extra:
            R.warn(f'master: {len(extra)} recognised words are not in the script (e.g. "{" ".join(extra[:8])}"): check for ad-libs or extra takes')
        if not cues:
            R.unv('master mode: the speaker of each line is taken from the script (no speaker identification on one track)')
        seq = [c['line'] for c in rec['cues']]
        if not cues and seq != sorted(seq):
            R.err('master: the lines are recorded in a different order than script.json')
    elif not cues:
        R.err('master mode without cues needs speech recognition to find the lines (kit setup.sh --voice), or add master.cues')
    rec['cues'].sort(key=lambda c: c['line'])
    # recognised cues carry a little air on both sides; never let one line's window run into the next line's
    for c0, c1 in zip(rec['cues'], rec['cues'][1:]):
        if c0['source'] == 'recognition' and c0['end'] > c1['start']:
            c0['end'] = round(max(c0['start'] + .05, c1['start']), 3)
    return rec


# ---------------------------------------------------------------- build
def _pace_gap(sl, rec, default_gap):
    """house pacing from tts.py: air, a beat after the first line and after ? and !, plus the authored pause"""
    g = default_gap + (.14 if sl['i'] == 0 or sl['text'].rstrip().endswith(('?', '!')) else 0)
    return g + rec.get('pause_after', 0)


def build(ep, force=False):
    asr = ASR()
    R, man, lines, ssha = validate(ep, asr)
    if R.errors and not force:
        write_report(ep, R, man, None, dry=True)
        print_report(R)
        print(f'\nNOT INGESTED: {len(R.errors)} error(s). Fix the recordings or the manifest; nothing in audio/ was changed.')
        return 1
    A = os.path.join(ep, 'audio')
    os.makedirs(os.path.join(A, 'source'), exist_ok=True)
    os.makedirs(os.path.join(ep, 'web'), exist_ok=True)
    vdir = os.path.join(ep, 'voice')
    srcs = []

    def keep(fname, h):
        dst = os.path.join(A, 'source', fname)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst) and sha256(dst) != h:
            raise SystemExit(f'audio/source/{fname} exists with different content: an approved original would be overwritten. Use a new episode folder.')
        if not os.path.exists(dst):
            shutil.copy2(os.path.join(vdir, fname), dst)
        if sha256(dst) != h:
            raise SystemExit(f'copy of {fname} does not match the original')
        srcs.append({'file': fname, 'sha256': h, 'bytes': os.path.getsize(dst)})

    import soundfile as sf
    mode = man['mode']
    timeline = []
    plan_lines = []
    if mode == 'lines':
        recs = {r['line']: r for r in _collect(R, man, lines, vdir, asr)}
        raw, direct = [], []
        t_raw = 0.0
        t_dir = 0.0
        prev_end = 0.0
        g0 = float(man.get('gap', .12))
        for sl in lines:
            r = recs.get(sl['i'])
            if not r:
                continue
            keep(r['file'], r['sha256'])
            seg = r['_seg'].astype(np.float32)
            # raw: clean, non-overlapping segments (voice_place.py cuts lines out of it by start/dur)
            plan_lines.append({'i': sl['i'], 'who': sl['who'], 'text': sl['text'], 'start': round(t_raw, 3), 'dur': round(len(seg) / SR, 3),
                               'id': r['id'], 'file': r['file'], 'kind': r['kind'], 'overlap': r['overlap'], 'pause_after': r['pause_after']})
            raw.append(seg)
            gap = _pace_gap(sl, r, g0)
            raw.append(np.zeros(int(round(gap * SR)), dtype=np.float32))
            t_raw += len(seg) / SR + gap
            # direct timeline: the same gaps, plus interruptions (a line may start before the previous one ends)
            start = max(0.0, prev_end - r['overlap']) if r['overlap'] > 0 and timeline else t_dir
            timeline.append({'i': sl['i'], 'id': r['id'], 'who': sl['who'], 'start': round(start, 3), 'end': round(start + len(seg) / SR, 3),
                             'interrupts': r['overlap'] > 0})
            direct.append((start, seg))
            prev_end = start + len(seg) / SR
            t_dir = prev_end + gap
        vo_raw = np.concatenate(raw) if raw else np.zeros(1, np.float32)
        n = int(round(max(e['end'] for e in timeline) * SR)) + int(.25 * SR) if timeline else 1
        vo = np.zeros(n, np.float32)
        for st, seg in direct:
            b = int(round(st * SR))
            vo[b:b + len(seg)] += seg
        peak = float(np.max(np.abs(vo))) if len(vo) else 0
        if peak > .999:
            R.warn(f'overlapping lines sum to a peak of {db(peak):.1f} dBFS: the mix limiter will catch it, check the interruption by ear')
    else:
        m = _collect_master(R, man, lines, vdir, asr)
        keep(m['file'], m['sha256'])
        vo_raw = m['_a'].astype(np.float32)
        vo = vo_raw.copy()           # the master's own timing is authoritative: no trimming, no speed change
        for c in m['cues']:
            sl = lines[c['line']]
            plan_lines.append({'i': sl['i'], 'who': sl['who'], 'text': sl['text'], 'start': round(c['start'], 3),
                               'dur': round(c['end'] - c['start'], 3), 'id': sl['id'], 'file': m['file'], 'kind': sl.get('kind', 'speech'),
                               'cue_source': c['source']})
            timeline.append({'i': sl['i'], 'id': sl['id'], 'who': sl['who'], 'start': round(c['start'], 3), 'end': round(c['end'], 3)})
    for lang, tr in (man.get('tracks') or {}).items():
        files = [x['file'] for x in (tr.get('lines') or [])] + ([tr['master']['file']] if tr.get('master', {}).get('file') else [])
        for f in files:
            p = os.path.join(vdir, f)
            if os.path.exists(p):
                keep(f, sha256(p))
    sf.write(os.path.join(A, 'vo_raw.wav'), vo_raw, SR)
    sf.write(os.path.join(A, 'vo.wav'), vo, SR)
    json.dump(plan_lines, open(os.path.join(A, 'lines.json'), 'w'), indent=1)
    open(os.path.join(ep, 'web', 'lines.js'), 'w').write(
        'const LINES = ' + json.dumps([{k: l[k] for k in ('i', 'who', 'text', 'dur')} for l in plan_lines]) + ';\n')
    status = 'FORCED' if R.errors else 'OK'
    ext = {'schema': 'cp-external-voice/1', 'status': status, 'created': time.strftime('%Y-%m-%d %H:%M:%S'),
           'tts_used': False, 'speed_change': False, 'mode': mode, 'source': man.get('source'), 'language': man.get('language', 'en'),
           'script_sha256': ssha, 'manifest_sha256': sha256(os.path.join(vdir, 'manifest.json')), 'sample_rate': SR,
           'sources': srcs, 'lines': plan_lines, 'direct_timeline': timeline,
           'tracks': {k: {'mode': v.get('mode', mode)} for k, v in (man.get('tracks') or {}).items()},
           'vo_sha256': sha256(os.path.join(A, 'vo.wav')), 'vo_raw_sha256': sha256(os.path.join(A, 'vo_raw.wav')),
           'validation': {'errors': R.errors, 'warnings': R.warnings, 'unverified': R.unverified, 'passed': len(R.passed)},
           'note': 'audio/source/ holds the approved originals byte-exact. vo_raw.wav = the lines back to back (trimmed edges only, '
                   'never stretched); vo.wav = the direct timeline. With EPISODE.voicePlace the scenes move whole lines (voice_place.py).'}
    json.dump(ext, open(os.path.join(A, 'external.json'), 'w'), indent=1)
    write_report(ep, R, man, ext)
    print_report(R)
    print(f'\nINGESTED ({status}): {len(plan_lines)} lines, voice {len(vo) / SR:.2f} s, {len(srcs)} original file(s) kept in audio/source/')
    return 1 if R.errors else 0


def _collect(R, man, lines, vdir, asr):
    out = []
    _validate_lines(Report(), man.get('lines') or [], lines, vdir, man, None, out, primary=True)
    # keep the recognition results from the validation pass already reported (asr fields are informational)
    return out


def _collect_master(R, man, lines, vdir, asr):
    rep = Report()
    m = _validate_master(rep, man.get('master') or {}, lines, vdir, asr, primary=True)
    if not m or not m['cues']:
        raise SystemExit('master: could not place the lines (see the report)')
    return m


def verify(ep):
    p = os.path.join(ep, 'audio', 'external.json')
    if not os.path.exists(p):
        print('no audio/external.json: run voice_ingest.py ingest first')
        return 1
    X = json.load(open(p))
    bad = 0
    if X.get('status') != 'OK':
        print(f'external voice status is {X.get("status")}: ingestion had errors; fix them and ingest again')
        bad += 1
    if X.get('tts_used'):
        print('external.json says TTS was used: not an external-voice production')
        bad += 1
    for s in X['sources']:
        f = os.path.join(ep, 'audio', 'source', s['file'])
        if not os.path.exists(f) or sha256(f) != s['sha256']:
            print(f'original changed or missing: audio/source/{s["file"]}')
            bad += 1
    _, ssha = load_script(ep)
    if ssha != X['script_sha256']:
        print('script.json changed after ingestion: the approved dialogue is locked to the recordings; ingest again only if the user approved the change')
        bad += 1
    print(f'external voice: {len(X["sources"])} originals verified, {len(X["lines"])} lines' if not bad else f'external voice: {bad} problem(s)')
    return 1 if bad else 0


# ---------------------------------------------------------------- audio events (V11 Phase 2.5)
# kind: speech | narration | nonverbal | creature | sfx ; event: laugh, gasp, breath, whisper, growl, squeak, impact ...
# A line's mouth is animated only when it comes from that character's mouth. Overrides per script line: "mouth",
# "caption" (the sound word to show, or omit for none), "offscreen": true (voice kept, no mouth).
MOUTH_EVENTS = {'laugh', 'giggle', 'gasp', 'scream', 'shout', 'sigh', 'cry', 'sob', 'whisper', 'hum', 'yawn', 'cough', 'sneeze', 'groan', 'squeal', 'cheer'}


def line_events(ep, lines_meta=None):
    S = json.load(open(os.path.join(ep, 'script.json')))
    out = []
    for i, L in enumerate(S):
        L = {'text': L, 'who': 'narrator'} if isinstance(L, str) else L
        who = L.get('who', 'narrator')
        # the script's kind wins; the ingest default "speech" must not turn a narrator line into a mouth line
        mk = (lines_meta or {}).get(i, {}).get('kind')
        kind = L.get('kind') or (mk if mk and mk != 'speech' else None) or ('narration' if who == 'narrator' else 'speech')
        ev = L.get('event') or (kind if kind not in ('speech', 'narration', 'nonverbal') else None)
        if kind == 'speech':
            mouth = True
        elif kind in ('narration', 'sfx', 'creature'):
            mouth = False
        else:
            mouth = (ev or '') in MOUTH_EVENTS
        if L.get('offscreen'):
            mouth = False
        if 'mouth' in L:
            mouth = bool(L['mouth'])
        out.append({'i': i, 'id': L.get('id') or f'L{i + 1:03d}', 'who': who, 'kind': kind, 'event': ev, 'mouth': mouth,
                    'caption': L.get('caption') if kind not in ('speech', 'narration') else None, 'offscreen': bool(L.get('offscreen'))})
    return out


def apply_events(ep, pos):
    """rewrite audio/words.json + web/words.js: one event token per non-speech line (no spoken caption unless a
    caption word is given), the mouth flag on every word, SPEAKERS without the lines that do not move a mouth, and
    LINE_EVENTS for the shots (reactions to a laugh, a growl, a squeak)"""
    A = os.path.join(ep, 'audio')
    wj = os.path.join(A, 'words.json')
    if not os.path.exists(wj):
        return None
    W = json.load(open(wj))
    meta = {l['i']: l for l in json.load(open(os.path.join(A, 'external.json')))['lines']}
    EV = line_events(ep, meta)
    P = {p['i']: p for p in pos}
    out = []
    for e in EV:
        ws = [w for w in W if w.get('line') == e['i']]
        e['s'] = P.get(e['i'], {}).get('start')
        e['e'] = P.get(e['i'], {}).get('end')
        if e['kind'] in ('speech', 'narration'):
            for w in ws:
                w['mouth'] = e['mouth']
                w.pop('nocap', None)
            out += ws
        else:
            s = e['s'] if e['s'] is not None else (ws[0]['s'] if ws else 0)
            en = e['e'] if e['e'] is not None else (ws[-1]['e'] if ws else s + .3)
            tok = {'w': e['caption'] or f"[{e['event'] or e['kind']}]", 's': round(s, 3), 'e': round(en, 3), 'line': e['i'],
                   'kind': e['kind'], 'event': e['event'], 'mouth': e['mouth']}
            if not e['caption']:
                tok['nocap'] = 1
            out.append(tok)
    out.sort(key=lambda w: (w['s'], w['line']))
    json.dump(out, open(wj, 'w'), indent=0)
    js = open(os.path.join(ep, 'web', 'words.js')).read()
    vo = re.search(r'VO_DUR=([\d.]+)', js)
    speakers = {str(e['i']): e['who'] for e in EV if e['mouth'] and e['who'] != 'narrator'}
    open(os.path.join(ep, 'web', 'words.js'), 'w').write(
        'const WORDS=' + json.dumps(out) + ';\nconst VO_DUR=' + (vo.group(1) if vo else '0') + ';\nconst SPEAKERS=' + json.dumps(speakers) +
        ';\nconst LINE_EVENTS=' + json.dumps([{k: e[k] for k in ('i', 'id', 'who', 'kind', 'event', 's', 'e', 'mouth', 'caption')} for e in EV]) + ';\n')
    return EV


def amp_by_speaker(ep, pos, EV):
    """per-speaker mouth loudness (same mapping as align.py) from each line's own clean audio at its final position:
    two characters talking over each other move their mouths independently"""
    import soundfile as sf
    A = os.path.join(ep, 'audio')
    raw, sr = sf.read(os.path.join(A, 'vo_raw.wav'))
    raw = raw if raw.ndim == 1 else raw.mean(1)
    L = {l['i']: l for l in json.load(open(os.path.join(A, 'lines.json')))}
    vo = sf.info(os.path.join(A, 'vo.wav'))
    FPS = 30
    n = int(np.ceil(vo.duration * FPS)) + 1
    hop = sr / FPS
    tracks = {}
    for e in EV:
        p = next((q for q in pos if q['i'] == e['i']), None)
        l = L.get(e['i'])
        if not p or p['start'] is None or not l or not (e['mouth'] or e['kind'] == 'creature'):
            continue
        seg = raw[int(l['start'] * sr): int((l['start'] + l['dur']) * sr)]
        tr = tracks.setdefault(e['who'], np.full(n, -120.0))
        f0 = int(round(p['start'] * FPS))
        for k in range(int(np.ceil(len(seg) / hop))):
            f = f0 + k
            if 0 <= f < n:
                x = seg[int(k * hop): int((k + 1) * hop)]
                if len(x):
                    tr[f] = max(tr[f], 20 * np.log10(np.sqrt(np.mean(x ** 2) + 1e-12) + 1e-9))
    out = {}
    for who, dbs in tracks.items():
        a = np.clip((dbs + 42) / 26, 0, 1)
        a = np.convolve(a, [.25, .5, .25], 'same')
        out[who] = [round(float(v), 2) for v in a]
    ap = os.path.join(ep, 'web', 'amp.js')
    base = open(ap).read().split('\nconst AMP_BY=')[0].rstrip('\n') if os.path.exists(ap) else 'const AMP=[];'
    open(ap, 'w').write(base + '\nconst AMP_BY=' + json.dumps(out, separators=(',', ':')) + ';\n')
    return out


def positions(ep):
    A = os.path.join(ep, 'audio')
    X = json.load(open(os.path.join(A, 'external.json')))
    W = json.load(open(os.path.join(A, 'words.json'))) if os.path.exists(os.path.join(A, 'words.json')) else []
    placed = {p['i']: p for p in json.load(open(os.path.join(A, 'voice_placed.json')))} if os.path.exists(os.path.join(A, 'voice_placed.json')) else None
    direct = {d['i']: d for d in X['direct_timeline']}
    out = []
    for l in X['lines']:
        if placed is not None and l['i'] in placed:
            s, e, src = placed[l['i']]['placed'], placed[l['i']]['end'], 'voice_placed.json (scene placement)'
        else:
            d = direct.get(l['i'], {})
            s, e, src = d.get('start'), d.get('end'), 'external.json direct timeline'
        ws = [{'w': w['w'], 's': w['s'], 'e': w['e']} for w in W if w.get('line') == l['i']]
        out.append({'i': l['i'], 'id': l.get('id'), 'who': l['who'], 'text': l['text'], 'start': s, 'end': e, 'source': src,
                    'file': l.get('file'), 'words': ws})
    vo = os.path.join(A, 'vo.wav')
    EV = apply_events(ep, out)
    amps = amp_by_speaker(ep, out, EV) if EV else {}
    if EV:
        ev = {e['i']: e for e in EV}
        for o in out:
            o.update({k: ev[o['i']][k] for k in ('kind', 'event', 'mouth', 'caption')})
            o['words'] = [{'w': w['w'], 's': w['s'], 'e': w['e']} for w in json.load(open(os.path.join(A, 'words.json'))) if w.get('line') == o['i']]
    overl = [(a['i'], b['i']) for a, b in zip(out, out[1:]) if a['end'] is not None and b['start'] is not None and b['start'] < a['end'] - .02]
    json.dump({'schema': 'cp-voice-positions/1', 'vo_sha256': sha256(vo) if os.path.exists(vo) else None, 'lines': out,
               'overlaps': overl, 'speaker_tracks': sorted(amps)},
              open(os.path.join(A, 'voice_positions.json'), 'w'), indent=1)
    late = [o for o in out if placed is not None and o['i'] in placed and placed[o['i']]['placed'] - placed[o['i']]['asked'] > .02]
    nv = sum(1 for e in (EV or []) if e['kind'] not in ('speech', 'narration'))
    print(f'voice positions: {len(out)} lines -> audio/voice_positions.json' + (f'; {len(late)} pushed later than the scene asked' if late else '')
          + f'; {nv} nonverbal/creature/sfx events, {len(overl)} overlaps, speaker tracks: {", ".join(sorted(amps)) or "none"}')
    return 0


def print_report(R):
    for m in R.errors:
        print('ERROR     ', m)
    for m in R.warnings:
        print('WARN      ', m)
    for m in R.unverified:
        print('UNVERIFIED', m)
    print(f'{len(R.passed)} checks passed, {len(R.errors)} errors, {len(R.warnings)} warnings, {len(R.unverified)} unverified')


def write_report(ep, R, man, ext, dry=False):
    # a validation-only report goes next to the recordings: a check never writes into audio/
    A = os.path.join(ep, 'voice' if dry else 'audio')
    os.makedirs(A, exist_ok=True)
    o = [f'# External voice report ({"validation only, nothing ingested" if dry else ext["status"]})', '',
         f'Mode: {(man or {}).get("mode")} · source: {(man or {}).get("source")} · {time.strftime("%Y-%m-%d %H:%M")}', '']
    for title, items in (('Errors', R.errors), ('Warnings', R.warnings), ('Unverified', R.unverified)):
        o.append(f'## {title} ({len(items)})')
        o += [f'- {m}' for m in items] or ['- none']
        o.append('')
    if ext:
        o += ['## Lines', '', '| line | id | speaker | start | end | file |', '| --- | --- | --- | --- | --- | --- |']
        for d, l in zip(ext['direct_timeline'], ext['lines']):
            o.append(f"| {l['i']} | {l.get('id')} | {l['who']} | {d['start']:.2f} | {d['end']:.2f} | {l.get('file')} |")
        o.append('')
    open(os.path.join(A, 'check_report.md' if dry else 'external_report.md'), 'w').write('\n'.join(o))


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 2 or a[0] not in ('init', 'check', 'ingest', 'verify', 'positions'):
        sys.exit(__doc__)
    ep = os.path.abspath(a[1])
    if a[0] == 'init':
        init(ep, a[a.index('--dir') + 1] if '--dir' in a else 'voice')
    elif a[0] == 'check':
        R, man, _, _ = validate(ep)
        write_report(ep, R, man, None, dry=True)
        print_report(R)
        sys.exit(1 if R.errors else 0)
    elif a[0] == 'ingest':
        sys.exit(build(ep, '--force' in a))
    elif a[0] == 'verify':
        sys.exit(verify(ep))
    elif a[0] == 'positions':
        sys.exit(positions(ep))
