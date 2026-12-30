#!/usr/bin/env python3
"""make_script.py : V4 source of truth (V4 Files/Sneeze_v4_Shots.csv) -> script.json + plan_v4/cues.json.
cues.json: every CSV row with its start / end seconds, speaker id and line index (spoken rows only get a line)."""
import csv, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
EP = os.path.dirname(HERE)
WHO = {'Narrator': 'narrator', 'Pip': 'pip', 'Mina': 'mina', 'Mom': 'mom', 'Dad': 'dad', 'Copy': 'pip2', 'Crowd': 'crowd',
       'All four': 'crowd', 'Game': 'device', 'Second Mina': 'mina2', 'Pip (memory)': 'pip', 'Action': None}


def sec(s):
    m, x = s.split(':'); return int(m) * 60 + float(x)


def clean(t):
    return t.replace('\u2019', "'").replace('\u2018', "'").replace('\u201c', '"').replace('\u201d', '"').replace('\u2026', '...').strip()


def main():
    rows = list(csv.DictReader(open(os.path.join(EP, 'V4 Files', 'Sneeze_v4_Shots.csv'), encoding='utf-8-sig')))
    script, cues = [], []
    for r in rows:
        who = WHO[r['Speaker'].strip()]
        text = clean(r['Dialogue'])
        c = {'id': r['Shot'], 'scene': r['Scene'], 't0': sec(r['New in (m:ss)']), 't1': sec(r['New out exclusive (m:ss)']),
             'f0': int(r['First frame (0-based)']), 'f1': int(r['Last frame inclusive']), 'speaker': r['Speaker'], 'who': who,
             'text': text, 'staging': clean(r['Staging and camera']), 'line': None}
        if who and text:
            c['line'] = len(script)
            script.append({'who': who, 'text': text})
        cues.append(c)
    # frame coverage check: contiguous, no gaps or overlaps, ends at 7,965 frames
    for a, b in zip(cues, cues[1:]):
        assert b['f0'] == a['f1'] + 1, (a['id'], b['id'])
    assert cues[0]['f0'] == 0 and cues[-1]['f1'] == 7964, cues[-1]['f1']
    json.dump(script, open(os.path.join(EP, 'script.json'), 'w'), indent=1, ensure_ascii=False)
    json.dump(cues, open(os.path.join(HERE, 'cues.json'), 'w'), indent=1, ensure_ascii=False)
    words = sum(len(re.findall(r"[A-Za-z0-9',]+", s['text'])) for s in script)
    print(f'{len(cues)} cues, {len(script)} spoken lines, {words} words, frames 0-{cues[-1]["f1"]}')


if __name__ == '__main__':
    main()
