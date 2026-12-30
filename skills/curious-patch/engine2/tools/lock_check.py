#!/usr/bin/env python3
"""Protected-foundation lock for Curious Patch (V11). Reads skills/curious-patch/LOCK.json.

  lock_check.py verify [--quiet] [--warn]   compare every locked file with its sealed sha256; exit 1 on an
                                            unsealed change or a missing file (--warn: report, exit 0)
  lock_check.py status                      the components, their files and whether each one matches
  lock_check.py seal-baseline               record the current hashes as the baseline (only when none exist yet)
  lock_check.py seal-fix <file> --reason "<why this change was necessary>" --evidence <path>
                                            accept ONE changed locked file: records old and new hash, the reason, the
                                            evidence (a regression report or diff that exists) and the date in
                                            LOCK.json history and LOCK_CHANGES.md
  lock_check.py outputs [--full]            check the read-only manifests (previous outputs, the reference library):
                                            every recorded file still exists with the same size (--full: same sha256)

Paths in LOCK.json are relative to skills/curious-patch; manifests are relative to the project root.
A locked file is never edited casually. The lock detects changes; it does not stop an editor from making one.
"""
import hashlib, json, os, sys, time, difflib

TOOLS = os.path.dirname(os.path.realpath(__file__))
CPDIR = os.path.dirname(os.path.dirname(TOOLS))
ROOT = os.path.dirname(os.path.dirname(CPDIR))
LOCK = os.path.join(CPDIR, 'LOCK.json')
LOG = os.path.join(CPDIR, 'LOCK_CHANGES.md')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def load():
    return json.load(open(LOCK))


def save(L):
    tmp = LOCK + '.part'
    json.dump(L, open(tmp, 'w'), indent=1)
    os.replace(tmp, LOCK)


def files_of(L):
    out = []
    for c in L['components']:
        for f in c['files']:
            out.append((c['id'], f))
    return out


def compare(L):
    rows = []
    for cid, f in files_of(L):
        p = os.path.join(CPDIR, f)
        want = L['hashes'].get(f)
        if not os.path.exists(p):
            rows.append((cid, f, 'MISSING'))
        elif not want:
            rows.append((cid, f, 'UNSEALED'))
        else:
            rows.append((cid, f, 'OK' if sha(p) == want else 'CHANGED'))
    return rows


def verify(quiet=False, warn=False):
    L = load()
    if not L['hashes']:
        print('LOCK: no baseline sealed yet (lock_check.py seal-baseline)')
        return 0 if warn else 1
    rows = compare(L)
    bad = [r for r in rows if r[2] != 'OK']
    if not quiet or bad:
        for cid, f, st in bad:
            print(f'LOCK {st:<8} {f}  ({cid})')
        print(f'LOCK: {len(rows) - len(bad)} of {len(rows)} protected files match the sealed baseline'
              + ('' if not bad else '; a change to a protected file needs: lock_check.py seal-fix <file> --reason ... --evidence ...'))
    return 0 if (not bad or warn) else 1


def status():
    L = load()
    rows = compare(L)
    by = {}
    for cid, f, st in rows:
        by.setdefault(cid, []).append((f, st))
    for c in L['components']:
        sts = by.get(c['id'], [])
        flag = 'OK' if all(s == 'OK' for _, s in sts) else 'ATTENTION'
        print(f"[{flag:<9}] {c['decision']:<8} {c['name']}")
        for f, s in sts:
            print(f'     {s:<8} {f}')
    print(f"sealed: {L.get('sealed')}; history entries: {len(L.get('history', []))}")


def seal_baseline():
    L = load()
    if L['hashes']:
        sys.exit('a baseline is already sealed; accept a verified fix with seal-fix')
    missing = [f for _, f in files_of(L) if not os.path.exists(os.path.join(CPDIR, f))]
    if missing:
        sys.exit('cannot seal, missing: ' + ', '.join(missing))
    L['hashes'] = {f: sha(os.path.join(CPDIR, f)) for _, f in files_of(L)}
    L['sealed'] = time.strftime('%Y-%m-%d %H:%M:%S')
    save(L)
    print(f"sealed {len(L['hashes'])} protected files at {L['sealed']}")


def seal_fix(f, reason, evidence):
    L = load()
    if f not in {x for _, x in files_of(L)}:
        sys.exit(f'{f} is not a protected file in LOCK.json')
    if not reason or len(reason.strip()) < 20:
        sys.exit('--reason must explain the demonstrated problem the change fixes (20+ characters)')
    ev = evidence if os.path.isabs(evidence) else os.path.join(ROOT, evidence)
    if not evidence or not os.path.exists(ev):
        sys.exit('--evidence must point at an existing regression report or diff')
    p = os.path.join(CPDIR, f)
    old, new = L['hashes'].get(f), sha(p)
    if old == new:
        sys.exit(f'{f} matches the sealed hash: nothing to accept')
    entry = {'date': time.strftime('%Y-%m-%d %H:%M:%S'), 'file': f, 'old': old, 'new': new, 'reason': reason.strip(),
             'evidence': os.path.relpath(ev, ROOT)}
    L['hashes'][f] = new
    L.setdefault('history', []).append(entry)
    save(L)
    head = '' if os.path.exists(LOG) else ('# Protected-file changes\n\nEvery accepted change to a file in LOCK.json. '
                                           'Written by engine2/tools/lock_check.py seal-fix.\n')
    with open(LOG, 'a') as o:
        o.write(head + f"\n## {entry['date']} {f}\n- reason: {entry['reason']}\n- evidence: `{entry['evidence']}`\n"
                f"- sha256 {str(old)[:12]} -> {new[:12]}\n")
    print(f'accepted {f}: {entry["reason"]}')


def outputs(full=False):
    L = load()
    bad = 0
    for r in L.get('read_only', []):
        mp = os.path.join(ROOT, r['manifest'])
        if not os.path.exists(mp):
            print(f"READ-ONLY {r['id']}: manifest missing ({r['manifest']})")
            bad += 1
            continue
        man = json.load(open(mp))['files']
        n_bad = 0
        for p, (size, h) in man.items():
            ap = os.path.join(ROOT, p)
            if not os.path.exists(ap):
                st = 'MISSING'
            elif os.path.getsize(ap) != size:
                st = 'SIZE'
            elif full and sha(ap) != h:
                st = 'CHANGED'
            else:
                continue
            n_bad += 1
            if n_bad <= 20:
                print(f'READ-ONLY {st:<8} {p}')
        print(f"READ-ONLY {r['id']}: {len(man) - n_bad} of {len(man)} files unchanged ({'sha256' if full else 'size'} check)")
        bad += n_bad
    return 1 if bad else 0


if __name__ == '__main__':
    a = sys.argv[1:] or ['verify']
    if a[0] == 'verify':
        sys.exit(verify('--quiet' in a, '--warn' in a))
    elif a[0] == 'status':
        status()
    elif a[0] == 'seal-baseline':
        seal_baseline()
    elif a[0] == 'seal-fix':
        if len(a) < 2:
            sys.exit(__doc__)
        def opt(k):
            return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else ''
        seal_fix(a[1], opt('--reason'), opt('--evidence'))
    elif a[0] == 'outputs':
        sys.exit(outputs('--full' in a))
    elif a[0] == 'add':
        # lock_check.py add <file> <component id> --reason "..."  : protect a NEW file (approval / QA tools)
        L = load(); f, cid = a[1], a[2]
        reason = a[a.index('--reason') + 1] if '--reason' in a else ''
        comp = next((c for c in L['components'] if c['id'] == cid), None)
        if not comp or not os.path.exists(os.path.join(CPDIR, f)) or len(reason) < 20:
            sys.exit('add <file> <existing component id> --reason "<20+ characters>"')
        if f not in comp['files']:
            comp['files'].append(f)
        L['hashes'][f] = sha(os.path.join(CPDIR, f))
        L.setdefault('history', []).append({'date': time.strftime('%Y-%m-%d %H:%M:%S'), 'file': f, 'old': None, 'new': L['hashes'][f], 'reason': 'added to ' + cid + ': ' + reason, 'evidence': 'LOCK.json'})
        save(L)
        with open(LOG, 'a') as o:
            o.write(f"\n## {time.strftime('%Y-%m-%d %H:%M:%S')} {f} (newly protected, component {cid})\n- reason: {reason}\n")
        print(f'protected {f} ({cid})')
    else:
        sys.exit(__doc__)
