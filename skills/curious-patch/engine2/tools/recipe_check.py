#!/usr/bin/env python3
"""Recipe-range check (V12 Phase 3.5, mistakes.txt M42). Every camera recipe in camera_recipes.json carries a "why" note
taken from the competitor study. This check reads the ranges the note cites and tests the recipe's own values against
them, both raw and as the engine plays them with the V12 camera energy (tools/direction_pass.py ENERGY: the recipe
punch x3 capped, and the 0.09 key-word punch that fires on the same key words).

    recipe_check.py [--json out.json]

Parsed from the note: "punches (8-35 %)" / "punch +10%" -> punch_mag; "N-M %/s push" / "push of about N %/s" -> push;
"Nx" push targets -> push_max. A value is OK when it lies inside the cited range (punch and push: at least the low end).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
E2 = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from direction_pass import ENERGY  # noqa: E402

PCT = r'(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*%'


def cited(why):
    out = {}
    w = why.replace('\u2009', ' ')
    for m in re.finditer(PCT + r'\s*(/s)?', w):
        lo, hi, per_s = float(m.group(1)) / 100, float(m.group(2)) / 100, bool(m.group(3))
        ctx = w[max(0, m.start() - 60):m.end() + 40].lower()
        if per_s or 'push' in ctx and '/s' in ctx:
            out.setdefault('push', (lo, hi))
        elif 'punch' in ctx:
            out.setdefault('punch_mag', (lo, hi))
    return out


def main():
    R = json.load(open(os.path.join(E2, 'camera_recipes.json')))['recipes']
    rows, bad_raw, bad_eff = [], 0, 0
    for r in R:
        for fmt in ('short', 'long'):
            v = r.get(fmt) or {}
            for key, (lo, hi) in cited(r.get('why', '')).items():
                if fmt == 'long' and key == 'punch_mag' and 'short' in r.get('why', '').lower() and 'long' not in r.get('why', '').lower():
                    continue
                raw = v.get(key)
                if raw is None:
                    continue
                eff = max(min(ENERGY['punchMax'], raw * ENERGY['punch']), ENERGY['wordPunch']) if key == 'punch_mag' else max(ENERGY['minPush'], raw * ENERGY['push'])
                ok_raw, ok_eff = raw >= lo - 1e-9, eff >= lo - 1e-9
                bad_raw += not ok_raw; bad_eff += not ok_eff
                rows.append({'beat': r['beat'], 'format': fmt, 'key': key, 'cited': [lo, hi], 'raw': raw, 'played_v12': round(eff, 4),
                             'raw_ok': ok_raw, 'v12_ok': ok_eff})
    for x in rows:
        print(f"{'OK  ' if x['raw_ok'] else 'LOW '}{'| v12 OK  ' if x['v12_ok'] else '| v12 LOW '}{x['beat']:15s} {x['format']:5s} {x['key']:9s} "
              f"note {x['cited'][0]:.3f}-{x['cited'][1]:.3f}  raw {x['raw']:.3f}  played {x['played_v12']:.3f}")
    print(f'recipe check: {len(rows)} cited values; {bad_raw} below their own note as authored, {bad_eff} below it as played with V12 energy')
    if '--json' in sys.argv:
        json.dump({'rows': rows, 'below_raw': bad_raw, 'below_v12': bad_eff}, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
    return 1 if bad_eff else 0


if __name__ == '__main__':
    sys.exit(main())
