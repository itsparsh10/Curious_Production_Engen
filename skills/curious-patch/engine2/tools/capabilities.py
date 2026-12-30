#!/usr/bin/env python3
"""Curious Patch capability registry (V11). Run from anywhere; paths resolve from this file.

  capabilities.py build            scan (tools/capscan.js) -> capabilities/api_index.json, then join the curated
                                   registry with definition sites, test coverage and episode usage, and write
                                   capabilities/CAPABILITIES.md and capabilities/coverage.json
  capabilities.py find <words...>  search curated capabilities and every engine member (name, purpose, notes)
  capabilities.py show <id>        one curated capability in full
  capabilities.py check <plan.json>  read plan.requirements and report, per requirement, which capability covers it
                                   and how (see RESOLUTIONS); exits 1 when a requirement has no resolution or a
                                   resolution points at a capability that does not exist
  capabilities.py validate         the curated registry itself: ids unique, statuses and api refs valid

The curated registry (capabilities/registry.json) is the source of truth for what a capability is for, its status and
its limits. The API index is generated: never edit it by hand. A capability reference in the registry or a plan is
either a curated id ("char.jump") or an API member ("SETS.kitchen", "ACT.CLIPS.lift", "FX.dust").
"""
import json, os, re, subprocess, sys, glob

TOOLS = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(TOOLS)
CPDIR = os.path.dirname(E2)
ROOT = os.path.dirname(os.path.dirname(CPDIR))
CAPDIR = os.path.join(CPDIR, 'capabilities')
REG = os.path.join(CAPDIR, 'registry.json')
API = os.path.join(CAPDIR, 'api_index.json')
STATUSES = ['supported', 'partial', 'under_development', 'missing']
# how a plan requirement is met (assignment section 05)
RESOLUTIONS = ['existing', 'combination', 'episode_asset', 'episode_choreography', 'engine_extension', 'blocker']
SRC_FILES = sorted(glob.glob(os.path.join(E2, 'web', '*.js'))) + [os.path.join(CPDIR, 'cast', 'cast.js')]
TEST_FILES = sorted(glob.glob(os.path.join(E2, 'test', 'test_*.js'))) + sorted(glob.glob(os.path.join(E2, 'test', '*', '*.js')))
# finished or test episodes whose shots we count for "usage" (shallow globs only: .work holds ~10 GB of renders)
USAGE_GLOBS = ['reels/*/web/shots.js', '.work/v10_*/*/web/shots.js', '.work/v10_*/*/*/web/shots.js',
               '.work/v10_*/*/*/*/web/shots.js', '.work/v11/*/*/web/shots.js', '.work/v11/*/*/*/web/shots.js']


def load(p, default=None):
    if not os.path.exists(p):
        if default is not None:
            return default
        sys.exit(f'missing {p}')
    return json.load(open(p))


def api_members(api):
    """flat list of 'NS.key' strings from the api index (namespaces and globals)"""
    out = []
    for ns, members in (api.get('ns') or {}).items():
        if members is not None:
            out.append(ns)            # a whole namespace is a valid reference too (RECIPES, FRAMING)
        for k in (members or {}):
            out.append(f'{ns}.{k}')
    for g, d in (api.get('globals') or {}).items():
        if d.get('type') != 'undefined':
            out.append(g)
    return out


def ref_exists(ref, reg_ids, members):
    return ref in reg_ids or ref in members


def read_sources(files):
    return {f: open(f, encoding='utf8', errors='replace').read().split('\n') for f in files if os.path.exists(f)}


def def_site(member, sources):
    """best-effort definition site and the comment line just above it"""
    parts = member.split('.')
    key = parts[-1]
    ns = '.'.join(parts[:-1])
    pats = []
    if ns:
        pats.append(re.compile(r'\b' + re.escape(ns) + r'\.' + re.escape(key) + r'\s*=(?!=)'))
        pats.append(re.compile(r'^\s{0,8}' + re.escape(key) + r'\s*(:\s*(\(|function|[\w$]+\s*=>|\{|[\'"\[\d.-])|\([^)]*\)\s*\{)'))
        if ns == 'ACT.CLIPS':
            pats.insert(0, re.compile(r'^\s{0,6}' + re.escape(key) + r'\s*:\s*\{'))
    else:
        pats.append(re.compile(r'^\s*(function\s+' + re.escape(key) + r'\b|(const|let|var)\s+' + re.escape(key) + r'\s*=)'))
    for p in pats:
        for f, lines in sources.items():
            for i, ln in enumerate(lines):
                if p.search(ln):
                    doc = ''
                    for j in range(i - 1, max(-1, i - 4), -1):
                        s = lines[j].strip()
                        if s.startswith('//'):
                            doc = s.lstrip('/ ').strip()
                            break
                        if s:
                            break
                    if not doc:
                        m = re.search(r'//\s*(.+)$', ln)
                        doc = m.group(1).strip() if m else ''
                    return {'file': os.path.relpath(f, CPDIR), 'line': i + 1, 'doc': doc[:200]}
    return None


def mention_patterns(member):
    parts = member.split('.')
    key = parts[-1]
    pats = [re.escape(member)]
    if member.startswith('ACT.CLIPS.'):
        pats.append(r"\[\s*[^\]\n]{0,40}?,\s*['\"]" + re.escape(key) + r"['\"]")   # do-lists: [t, 'walk', {...}]
    if member.startswith('SETS.'):
        pats.append(r"SPOTS\(\s*['\"]" + re.escape(key) + r"['\"]")
        pats.append(r"set\s*:\s*['\"]" + re.escape(key) + r"['\"]")
    if member.startswith('CP.FACES.'):
        pats.append(r"face\s*:\s*['\"]" + re.escape(key) + r"['\"]")
        pats.append(r",\s*['\"]" + re.escape(key) + r"['\"]\s*(,\s*['\"]react['\"])?\s*\]")
    if member.startswith('CP.CAST.'):
        pats.append(r"(id\s*:\s*|ACT\.make\(\s*|A\(\s*)['\"]" + re.escape(key) + r"['\"]")
    if member.startswith('TRANS.'):
        pats.append(r"tr\s*:\s*['\"]" + re.escape(key) + r"['\"]")
    if member.startswith('RECIPES.'):
        pats.append(r"beat\s*:\s*['\"]" + re.escape(key) + r"['\"]")
    if member.startswith('CAMDIR.SIZE.') or member.startswith('CAMDIR.shot'):
        pats.append(r"shot\(\s*['\"]" + re.escape(key) + r"['\"]")
    return re.compile('|'.join(pats))


def build():
    node_path = os.path.join(ROOT, 'kit', 'node_modules')
    env = dict(os.environ, NODE_PATH=node_path)
    r = subprocess.run(['node', os.path.join(TOOLS, 'capscan.js'), API], cwd=E2, env=env, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr)
        sys.exit('capscan failed')
    api = load(API)
    reg = load(REG)
    members = api_members(api)
    # CAMDIR.SIZE intents are data keys, add them so plans can name an intent
    for k in (api['ns'].get('CAMDIR', {}).get('SIZE', {}).get('keys') or []):
        members.append(f'CAMDIR.SIZE.{k}')
    sources = read_sources(SRC_FILES)
    tests = {f: open(f, encoding='utf8', errors='replace').read() for f in TEST_FILES}
    usage_files = sorted({p for g in USAGE_GLOBS for p in glob.glob(os.path.join(ROOT, g))})
    usage = {}
    for f in usage_files:
        try:
            usage[f] = open(f, encoding='utf8', errors='replace').read()
        except OSError:
            pass
    cov = {}
    for m in members:
        pat = mention_patterns(m)
        t_hits = sorted(os.path.relpath(f, E2) for f, s in tests.items() if pat.search(s))
        u_hits = [f for f, s in usage.items() if pat.search(s)]
        ep = sorted({os.path.relpath(os.path.dirname(os.path.dirname(f)), ROOT) for f in u_hits})
        cov[m] = {'def': def_site(m, sources), 'tests': t_hits, 'episodes_using': len(ep), 'episode_examples': ep[:4]}
    json.dump({'members': cov, 'usage_roots': USAGE_GLOBS, 'episodes_scanned': len(usage_files)},
              open(os.path.join(CAPDIR, 'coverage.json'), 'w'), indent=1)
    errs = validate(reg, members)
    write_md(reg, cov, api, len(usage_files))
    print(f'{len(reg["capabilities"])} curated capabilities, {len(members)} engine members, {len(usage_files)} episodes scanned')
    untested = [m for m, c in cov.items() if not c['tests'] and c['def']]
    unused = [m for m, c in cov.items() if c['episodes_using'] == 0 and c['def'] and not m.startswith(('CP.', 'SETKIT.', 'EASE', 'FRAMING'))]
    print(f'members without a registered test: {len(untested)}; members never used in a scanned episode: {len(unused)}')
    if errs:
        print('\n'.join('REGISTRY ' + e for e in errs))
        sys.exit(1)


def validate(reg=None, members=None):
    reg = reg or load(REG)
    if members is None:
        api = load(API, {'ns': {}, 'globals': {}})
        members = api_members(api) + [f'CAMDIR.SIZE.{k}' for k in (api['ns'].get('CAMDIR', {}).get('SIZE', {}).get('keys') or [])]
    errs, seen = [], set()
    ids = {c['id'] for c in reg['capabilities']}
    for c in reg['capabilities']:
        cid = c.get('id', '?')
        if cid in seen:
            errs.append(f'{cid}: duplicate id')
        seen.add(cid)
        for k in ('name', 'purpose', 'status', 'formats', 'category'):
            if not c.get(k):
                errs.append(f'{cid}: missing {k}')
        if c.get('status') not in STATUSES:
            errs.append(f'{cid}: status must be one of {STATUSES}')
        for ref in c.get('api', []) + c.get('combines', []):
            if not ref_exists(ref, ids, members):
                errs.append(f'{cid}: unknown reference {ref}')
        if c.get('status') in ('supported', 'partial') and not c.get('api') and not c.get('combines') and not c.get('tools'):
            errs.append(f'{cid}: a supported or partial capability needs api, combines or tools')
        if c.get('status') == 'supported' and not (c.get('regression') or c.get('tested_examples')):
            errs.append(f'{cid}: "supported" needs regression coverage or a tested example (else use partial)')
        for t in c.get('tools', []):
            if not os.path.exists(os.path.join(CPDIR, t)):
                errs.append(f'{cid}: tool {t} does not exist')
    return errs


def fmt_list(v):
    return ', '.join(v) if isinstance(v, list) else (v or '')


def write_md(reg, cov, api, n_eps):
    by = {}
    for c in reg['capabilities']:
        by.setdefault(c['category'], []).append(c)
    o = ['# Curious Patch capability registry', '',
         'Generated by `engine2/tools/capabilities.py build` from `capabilities/registry.json` (curated) and a runtime scan',
         'of Engine 2 (`capabilities/api_index.json`). Do not edit this file; edit the registry and rebuild.', '',
         'Status: **supported** = implemented and covered by a regression test or a reviewed render; **partial** = works with',
         'stated limits; **under_development** = started, not production ready; **missing** = no implementation yet.', '',
         f'Episodes scanned for usage: {n_eps}. Before you decide that something is missing, run',
         '`python3 engine2/tools/capabilities.py find <words>`.', '']
    counts = {s: sum(1 for c in reg['capabilities'] if c['status'] == s) for s in STATUSES}
    o.append('| status | count |\n| --- | --- |\n' + '\n'.join(f'| {s} | {n} |' for s, n in counts.items()))
    o.append('')
    for cat in sorted(by):
        o.append(f'## {cat}')
        o.append('')
        o.append('| id | capability | status | formats | engine | limits |')
        o.append('| --- | --- | --- | --- | --- | --- |')
        for c in by[cat]:
            refs = c.get('api', [])[:4]
            o.append(f"| `{c['id']}` | {c['name']}: {c['purpose']} | {c['status']} | {fmt_list(c['formats'])} | "
                     f"{', '.join('`' + r + '`' for r in refs)} | {c.get('limitations', '')} |")
        o.append('')
    # the raw API surface, grouped by namespace, with test and usage counts
    o.append('## Engine members (generated)')
    o.append('')
    o.append('Every member the engine exports at runtime. `tests` = registered test files that mention it, `eps` = scanned')
    o.append('episodes that use it. Zero usage marks an underused capability, not a broken one.')
    o.append('')
    nss = {}
    for m, c in cov.items():
        ns = m.rsplit('.', 1)[0] if '.' in m else 'globals'
        nss.setdefault(ns, []).append((m, c))
    for ns in sorted(nss):
        if ns in ('CP', 'SETKIT', 'EASE', 'FRAMING') or ns.startswith('CP.'):
            names = ', '.join(m.rsplit('.', 1)[-1] for m, _ in sorted(nss[ns]))
            o.append(f'**{ns}** ({len(nss[ns])}): {names}')
            o.append('')
            continue
        o.append(f'**{ns}**')
        o.append('')
        o.append('| member | defined | tests | eps | note |')
        o.append('| --- | --- | --- | --- | --- |')
        for m, c in sorted(nss[ns]):
            d = c['def']
            where = f"{d['file']}:{d['line']}" if d else '?'
            note = (d or {}).get('doc', '').replace('|', '/')[:110]
            o.append(f"| `{m}` | {where} | {len(c['tests'])} | {c['episodes_using']} | {note} |")
        o.append('')
    open(os.path.join(CAPDIR, 'CAPABILITIES.md'), 'w').write('\n'.join(o) + '\n')


def words_of(s):
    return set(re.findall(r'[a-z0-9]+', s.lower()))


def find(terms):
    reg = load(REG)
    cov = load(os.path.join(CAPDIR, 'coverage.json'), {'members': {}})['members']
    q = words_of(' '.join(terms))
    if not q:
        sys.exit('find <words>')
    scored = []
    for c in reg['capabilities']:
        text = ' '.join([c['id'], c['name'], c['purpose'], c.get('limitations', ''), ' '.join(c.get('keywords', [])),
                         ' '.join(c.get('api', []))])
        w = words_of(text)
        s = len(q & w) + sum(1 for t in q if any(x.startswith(t) for x in w if len(t) > 3)) * .5
        if s:
            scored.append((s, c))
    scored.sort(key=lambda x: -x[0])
    print('curated capabilities:')
    for s, c in scored[:12]:
        print(f"  [{c['status']:<17}] {c['id']:<28} {c['name']} -- {c['purpose']}")
        if c.get('limitations'):
            print(f"  {'':19} limits: {c['limitations']}")
    hits = []
    for m, c in cov.items():
        w = words_of(m.replace('.', ' ') + ' ' + ((c.get('def') or {}).get('doc') or ''))
        w |= words_of(re.sub(r'([a-z])([A-Z])', r'\1 \2', m.rsplit('.', 1)[-1]))
        s = len(q & w)
        if s:
            hits.append((s, m, c))
    hits.sort(key=lambda x: (-x[0], x[1]))
    print('engine members:')
    for s, m, c in hits[:20]:
        d = c.get('def') or {}
        print(f"  {m:<32} tests {len(c['tests'])} eps {c['episodes_using']:<3} {d.get('file', '?')}:{d.get('line', '?')}  {d.get('doc', '')[:70]}")
    if not scored and not hits:
        print('  nothing found: classify the requirement (episode_asset / episode_choreography / engine_extension / blocker)')


def show(cid):
    reg = load(REG)
    c = next((c for c in reg['capabilities'] if c['id'] == cid), None)
    if not c:
        sys.exit(f'no capability {cid} (try: capabilities.py find {cid})')
    print(json.dumps(c, indent=1))


def check(plan_path, collect=None):
    """per-requirement capability resolution report for a plan (V11 plan field `requirements`).
    collect: an optional dict that receives {'errors': [...], 'warnings': [...]} for the caller's own summary"""
    plan = load(plan_path)
    reg = load(REG)
    api = load(API, {'ns': {}, 'globals': {}})
    members = set(api_members(api) + [f'CAMDIR.SIZE.{k}' for k in (api['ns'].get('CAMDIR', {}).get('SIZE', {}).get('keys') or [])])
    caps = {c['id']: c for c in reg['capabilities']}
    reqs = plan.get('requirements') or []
    errors, warns, rows = [], [], []
    if not reqs:
        errors.append('plan has no "requirements": list every story event that needs a capability')
    for r in reqs:
        rid, res, uses = r.get('id', '?'), r.get('resolution'), r.get('uses', [])
        if res not in RESOLUTIONS:
            errors.append(f'{rid}: resolution must be one of {RESOLUTIONS}')
        unknown = [u for u in uses if u not in caps and u not in members]
        if unknown:
            errors.append(f'{rid}: unknown capability {", ".join(unknown)} (capabilities.py find ...)')
        st = sorted({caps[u]['status'] for u in uses if u in caps})
        if res in ('existing', 'combination') and not uses:
            errors.append(f'{rid}: "{res}" must name the capabilities it uses')
        if res == 'existing' and any(caps[u]['status'] in ('missing', 'under_development') for u in uses if u in caps):
            errors.append(f'{rid}: "existing" uses a capability that is not available ({st})')
        if res in ('episode_asset', 'episode_choreography', 'engine_extension') and not r.get('deliverable'):
            errors.append(f'{rid}: "{res}" needs a "deliverable" (what will be built and where)')
        if res == 'blocker' and not r.get('needs'):
            errors.append(f'{rid}: a blocker must say what input is needed ("needs")')
        if r.get('omitted') and r.get('importance') in ('major', 'critical'):
            errors.append(f'{rid}: a {r.get("importance")} story event cannot be omitted; resolve it or mark it a blocker')
        if r.get('substitute') and not r.get('substitute_reason'):
            warns.append(f'{rid}: substitution without substitute_reason')
        for u in uses:
            if u in caps and caps[u]['status'] == 'partial':
                warns.append(f'{rid}: {u} is partial: {caps[u].get("limitations", "")}')
        rows.append((rid, r.get('event', ''), res, ', '.join(uses) or r.get('deliverable', '')))
    print(f'{"req":<6} {"resolution":<22} event / uses')
    for rid, ev, res, u in rows:
        print(f'{rid:<6} {str(res):<22} {ev[:60]}  <- {u[:90]}')
    for w in warns:
        print('WARN ', w)
    for e in errors:
        print('ERROR', e)
    print(f'{len(rows)} requirements, {len(errors)} errors, {len(warns)} warnings')
    if collect is not None:
        collect['errors'], collect['warnings'] = errors, warns
    return 1 if errors else 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'):
        print(__doc__)
        sys.exit(0)
    if a[0] == 'build':
        build()
    elif a[0] == 'find':
        find(a[1:])
    elif a[0] == 'show':
        show(a[1])
    elif a[0] == 'check':
        sys.exit(check(a[1]))
    elif a[0] == 'validate':
        e = validate()
        print('\n'.join(e) or 'registry OK')
        sys.exit(1 if e else 0)
    else:
        sys.exit(__doc__)
