#!/usr/bin/env python3
"""Line delivery sheet for an external voice session (ElevenLabs or a voice actor). V11.

  delivery_sheet.py <episode> [--fps 30]

Reads script.json (the approved lines) and, when present, plan.json (V11: script[] entries with emotion, intent,
emphasis, pause, action, pronounce). Writes, without changing the script:
  voice/DELIVERY_SHEET.md   one row per line: stable line ID, speaker, approved text, emotion, vocal intention, emphasis,
                            pause after, the physical action the line plays against, pronunciation, the file name to
                            export; then the same lines grouped per speaker (one voice session each)
  voice/delivery_sheet.csv  the same table for a spreadsheet
  voice/manifest.json       a lines-mode manifest template with the expected file names and the script sha256
                            (only when none exists): the recordings dropped into voice/ under those names ingest as-is
The approved text is printed exactly as written. Emphasis is a note for the performer, never typed into the line.
"""
import csv, hashlib, json, os, re, sys


def num(v):
    """a pause value as seconds (0.4, '0.4', '0.4 s'), or None"""
    if isinstance(v, (int, float)):
        return float(v)
    m = re.match(r'\s*(\d+(?:\.\d+)?)', str(v or ''))
    return float(m.group(1)) if m else None


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    ep = os.path.abspath(sys.argv[1])
    sp = os.path.join(ep, 'script.json')
    S = json.load(open(sp))
    ssha = hashlib.sha256(open(sp, 'rb').read()).hexdigest()
    plan = {}
    pp = os.path.join(ep, 'plan.json')
    if os.path.exists(pp):
        P = json.load(open(pp))
        for e in P.get('script', []):
            if isinstance(e.get('line'), int):
                plan[e['line']] = e
    title = ''
    voices = {}
    if os.path.exists(pp):
        P = json.load(open(pp))
        title = (P.get('episode') or {}).get('title', '')
        voices = {k: (v.get('voice') if isinstance(v, dict) else v) for k, v in ((P.get('audio') or {}).get('voices') or {}).items()}
    mp0 = os.path.join(ep, 'voice', 'manifest.json')
    if os.path.exists(mp0):
        for k, v in (json.load(open(mp0)).get('speakers') or {}).items():
            if isinstance(v, dict) and v.get('voice'):
                voices.setdefault(k, v['voice'])
    rows = []
    for i, L in enumerate(S):
        L = {'text': L, 'who': 'narrator'} if isinstance(L, str) else L
        p = plan.get(i, {})

        def g(k, d=''):
            # direction fields: the plan (the director's current intent) wins, script.json fills gaps; 0 is a value
            for src in (p, L):
                if src.get(k) is not None and src.get(k) != '':
                    return src[k]
            return d
        lid = L.get('id') or p.get('id') or f'L{i + 1:03d}'
        who = L.get('who', 'narrator')
        pause = g('pause_after', L.get('pause', ''))
        rows.append({'line': i, 'id': lid, 'speaker': who, 'voice': voices.get(who, ''), 'text': L['text'], 'kind': g('kind', 'speech'), 'event': g('event'), 'caption': g('caption'),
                     'emotion': g('emotion'), 'intention': g('intent') or g('intention'), 'emphasis': g('emphasis'),
                     'tags': g('tags'), 'pause_after': pause, 'action': g('action'),
                     'pronounce': g('pronounce'), 'file': f'{lid}_{who}.wav'})
    vd = os.path.join(ep, 'voice')
    os.makedirs(vd, exist_ok=True)
    # a studio production (cp_studio.py) keeps the recordings in voice/original/
    prefix = 'original/' if os.path.isdir(os.path.join(vd, 'original')) else ''
    cols = ['id', 'speaker', 'voice', 'text', 'kind', 'event', 'caption', 'emotion', 'intention', 'emphasis', 'tags', 'pause_after', 'action', 'pronounce', 'file']
    with open(os.path.join(vd, 'delivery_sheet.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['line'] + cols)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    esc = lambda s: str(s).replace('|', '/').replace('\n', ' ')  # noqa: E731
    o = [f'# Voice delivery sheet{": " + title if title else ""}', '',
         f'Script revision (sha256 of script.json): `{ssha}`', '',
         'Record every line exactly as written. One file per line, named as in the last column (WAV preferred, 44.1 kHz or',
         '48 kHz, mono or stereo). Leave about 0.2 s of room tone at the head and tail; do not speed up, trim pauses inside a',
         'line or add music. Pauses between lines are set in the edit from the "pause after" column.', '',
         '- **Voice actor:** emotion, intention and emphasis are performance notes.',
         '- **ElevenLabs (text to speech):** paste the approved text exactly, with the voice in the "voice" column. Use the',
         '  notes to choose the voice settings or to add delivery tags in the generator ("tags" column: only where listed);',
         '  never change, add or drop words. Generate several takes and export the chosen one under the listed file name.',
         '- **Nonverbal and creature lines** (kind not "speech") are sounds: an actor performs them, or ElevenLabs sound',
         '  effects makes them. Their text is the sound word shown on screen.', '',
         '| ID | speaker | voice | approved text | emotion | vocal intention | emphasis | tags | pause after | action on screen | pronunciation | export as |',
         '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    for r in rows:
        o.append('| ' + ' | '.join(esc(r[c]) for c in ['id', 'speaker', 'voice', 'text', 'emotion', 'intention', 'emphasis', 'tags', 'pause_after', 'action', 'pronounce', 'file']) + ' |')
    o += ['', '## Sessions by speaker', '']
    for who in sorted({r['speaker'] for r in rows}):
        o.append(f'### {who}')
        o += [f"- **{r['id']}** {r['text']}" + (f"  _({r['emotion']})_" if r['emotion'] else '') for r in rows if r['speaker'] == who]
        o.append('')
    open(os.path.join(vd, 'DELIVERY_SHEET.md'), 'w').write('\n'.join(o) + '\n')
    mp = os.path.join(vd, 'manifest.json')
    if not os.path.exists(mp):
        man = {'schema': 'cp-voice/1', 'source': 'ElevenLabs', 'mode': 'lines', 'language': 'en', 'script_sha256': ssha,
               'speakers': {w: {'voice': ''} for w in sorted({r['speaker'] for r in rows})}, 'gap': .05, 'trim': True,  # V12 Phase 1 (M31): competitor Shorts have 0 gaps over 0.5 s; lines nearly butt together
              
               'lines': [{'line': r['line'], 'id': r['id'], 'file': prefix + r['file'], 'speaker': r['speaker'], 'kind': r['kind'], **({'event': r['event']} if r['event'] else {}),
                          **({'pause_after': num(r['pause_after'])} if num(r['pause_after']) is not None else {})} for r in rows]}
        for k in man['speakers']:
            man['speakers'][k]['voice'] = voices.get(k, '')
        json.dump(man, open(mp, 'w'), indent=1)
        print(f'wrote {mp} (template: fill in the voices, keep the file names)')
    print(f'wrote {vd}/DELIVERY_SHEET.md and delivery_sheet.csv ({len(rows)} lines, {len({r["speaker"] for r in rows})} speakers)')

if __name__ == '__main__':
    main()
