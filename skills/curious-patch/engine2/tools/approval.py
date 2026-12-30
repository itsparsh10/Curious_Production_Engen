#!/usr/bin/env python3
"""Approval integrity (V11 Phase 2.5). Called by make.sh; usable by hand for an audit.

  approval.py record <episode> <mp4>            (validate stage, production mode, after QA PASS and the scene checks)
        writes audio/validated.json: production id, the MP4 sha256 + frame count, QA result and report hashes, the plan
        check, and a fingerprint (sha256) of every input that shapes the picture or the sound
  approval.py verify <episode> <mp4> [--approval | --delivery]
        refuses unless: the validation record exists and was made in production mode with QA PASS; the status history
        reached REVIEW_REQUIRED through the validate stage; the MP4, audio/validated.sha256 and the record agree; no input
        changed since validation (script, plan, voice, shots, engine copy, mix ...); a cp-plan/11 plan still passes
        plan_check.py; --approval: review/APPROVAL.json is a human decision for this exact MP4 and production id;
        --delivery: review/approved.json matches as well
  approval.py fingerprint <episode>             print the input fingerprint

Assurance limit: this protects against accidents (a diagnostic, failed, stale or edited build reaching delivery, an
approval of another file). It is not tamper-proof against someone with write access who rewrites every record by hand;
the files are plain JSON on the local disk. The human approval stays the final gate.
"""
import glob, hashlib, json, os, subprocess, sys, time

TOOLS = os.path.dirname(os.path.realpath(__file__))
INPUTS = ['script.json', 'plan.json', 'web/episode.js', 'web/shots.js', 'web/words.js', 'web/amp.js', 'web/lines.js',
          'web/.engine_manifest.json', 'audio/vo.wav', 'audio/mix.wav', 'audio/cues.json', 'audio/external.json',
          'voice/manifest.json', 'episode_manifest.json']


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def fingerprint(ep):
    fp = {}
    files = INPUTS + sorted(os.path.relpath(p, ep) for p in glob.glob(os.path.join(ep, 'web', '*.js')) + [os.path.join(ep, 'web', 'index.html')])
    for f in dict.fromkeys(files):
        p = os.path.join(ep, f)
        if os.path.isfile(p):
            fp[f] = sha(p)
    return fp


def production_id(ep):
    m = os.path.join(ep, 'episode_manifest.json')
    if os.path.exists(m):
        try:
            return json.load(open(m))['id']
        except Exception:  # noqa
            pass
    return os.path.basename(os.path.normpath(ep))


def qa_result(ep):
    p = os.path.join(ep, 'audio', 'qa.txt')
    if not os.path.exists(p):
        return None, None
    t = open(p).read()
    fails = [l for l in t.split('\n') if l.startswith('FAIL ')]
    return ('FAIL' if fails else 'PASS'), sha(p)


def plan_status(ep):
    p = os.path.join(ep, 'plan.json')
    if not os.path.exists(p) or '"cp-plan/11"' not in open(p).read():
        return 'not_v11'
    r = subprocess.run([sys.executable, os.path.join(TOOLS, 'plan_check.py'), ep], capture_output=True, text=True)
    return 'PASS' if r.returncode == 0 else 'FAIL'


# whole-video measurements that a story can legitimately miss (assignment 8.5); every other QA FAIL stays a FAIL
EXCEPTION_ELIGIBLE = {'caption coverage'}


def qa_exceptions(ep):
    """0 when every FAIL line of audio/qa.txt is covered by review/qa_exceptions.json: an eligible check, a reason of
    real length and a separate evaluation that exists and passed (e.g. audio/caption_qa.json spoken completeness)"""
    names = [l for l in open(os.path.join(ep, 'audio', 'qa.txt')).read().split('\n') if l.startswith('FAIL ')]
    xp = os.path.join(ep, 'review', 'qa_exceptions.json')
    X = json.load(open(xp)) if os.path.exists(xp) else []
    bad = []
    for line in open(os.path.join(ep, 'audio', 'qa.txt')).read().split('\n'):
        if not line.startswith('FAIL '):
            continue
        check = next((c for c in EXCEPTION_ELIGIBLE if line[5:].strip().startswith(c)), None)
        ex = next((x for x in X if check and x.get('check') == check), None)
        if not check:
            bad.append(f'{line.strip()}: not an exception-eligible check')
        elif not ex or len(str(ex.get('reason', '')).strip()) < 30:
            bad.append(f'{line.strip()}: no documented exception (review/qa_exceptions.json with check, reason, evidence)')
        else:
            ev = os.path.join(ep, ex.get('evidence', ''))
            ok = os.path.isfile(ev) and json.load(open(ev)).get('status') == 'PASS' if ev.endswith('.json') and os.path.isfile(ev) else False
            if not ok:
                bad.append(f'{check}: the separate evaluation {ex.get("evidence")} is missing or did not PASS')
    for b in bad:
        print('QA EXCEPTION REFUSED:', b)
    if not bad and names:
        print(f'QA FAIL kept in audio/qa.txt and accepted by documented exception: {", ".join(x["check"] for x in X)}')
    return 1 if bad or not names else 0


def record(ep, mp4, qa_in='PASS'):
    st = json.load(open(os.path.join(ep, 'status.json')))
    if st.get('mode') != 'production':
        sys.exit('validation evidence is only recorded for production builds')
    qa, qsha = qa_result(ep)
    if qa == 'FAIL' and qa_in == 'PASS_WITH_EXCEPTIONS' and qa_exceptions(ep) == 0:
        qa = 'PASS_WITH_EXCEPTIONS'
    if qa not in ('PASS', 'PASS_WITH_EXCEPTIONS'):
        sys.exit('QA did not pass: no validation evidence')
    ps = plan_status(ep)
    if ps == 'FAIL':
        sys.exit('plan_check.py fails: no validation evidence')
    v = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
                                            'stream=nb_read_packets,width,height,r_frame_rate', '-of', 'json', os.path.join(ep, mp4)]))['streams'][0]
    reports = {r: sha(os.path.join(ep, r)) for r in ['audio/motion.json', 'audio/story.json', 'audio/sync.json', 'audio/framing.json',
                                                     'audio/caption_qa.json', 'review/qa_exceptions.json']
               if os.path.exists(os.path.join(ep, r))}
    rec = {'schema': 'cp-validation/1', 'production_id': production_id(ep), 'mp4': mp4, 'mp4_sha256': sha(os.path.join(ep, mp4)),
           'frames': int(v.get('nb_read_packets', 0)), 'size': f"{v.get('width')}x{v.get('height')}", 'fps': v.get('r_frame_rate'),
           'mode': 'production', 'qa': qa, 'qa_sha256': qsha, 'plan_check': ps, 'reports': reports, 'inputs': fingerprint(ep),
           'recorded': time.strftime('%Y-%m-%d %H:%M:%S')}
    json.dump(rec, open(os.path.join(ep, 'audio', 'validated.json'), 'w'), indent=1)
    print(f"validation evidence: {rec['production_id']} {rec['mp4_sha256'][:12]} ({rec['frames']} frames), {len(rec['inputs'])} inputs fingerprinted")


def verify(ep, mp4, approval=False, delivery=False):
    errs = []
    def need(c, m):
        if not c:
            errs.append(m)
    st = json.load(open(os.path.join(ep, 'status.json')))
    h = st.get('history') or []
    vp = os.path.join(ep, 'audio', 'validated.json')
    need(os.path.exists(vp), 'no audio/validated.json: the build never passed the production validate stage')
    need(st.get('mode') == 'production', f"status mode is {st.get('mode')}: only production builds can be approved")
    reached = [e for e in h if len(e) >= 3 and e[1] == 'validate' and e[2] == 'REVIEW_REQUIRED']
    need(bool(reached), 'status history has no validate -> REVIEW_REQUIRED entry (status.json edited or the build did not validate)')
    later_fail = [e for e in h[h.index(reached[-1]) + 1:] if e[2] in ('FAILED', 'QA_FAILED', 'DIAGNOSTIC_COMPLETE', 'DIAGNOSTIC_RENDERED')] if reached else []
    need(not later_fail, f'a later build stage ended {later_fail[-1][2] if later_fail else ""}: validate again')
    if not os.path.exists(vp):
        return report(errs)
    V = json.load(open(vp))
    m = os.path.join(ep, mp4)
    need(os.path.exists(m), f'{mp4} missing')
    cur = sha(m) if os.path.exists(m) else None
    need(V.get('mp4') == mp4 and V.get('mp4_sha256') == cur, 'the MP4 is not the one that was validated')
    vs = os.path.join(ep, 'audio', 'validated.sha256')
    need(os.path.exists(vs) and open(vs).read().strip() == cur, 'audio/validated.sha256 missing or different')
    need(V.get('qa') in ('PASS', 'PASS_WITH_EXCEPTIONS') and V.get('mode') == 'production', 'the validation record is not a production QA PASS')
    qa, qsha = qa_result(ep)
    need(qsha == V.get('qa_sha256'), 'audio/qa.txt changed since validation')
    if V.get('qa') == 'PASS_WITH_EXCEPTIONS':
        need(qa_exceptions(ep) == 0, 'the documented QA exception no longer holds')
    need(V.get('production_id') == production_id(ep), f"production id {production_id(ep)} differs from the validated {V.get('production_id')}")
    fp = fingerprint(ep)
    changed = sorted(k for k in set(fp) | set(V.get('inputs', {})) if fp.get(k) != V.get('inputs', {}).get(k))
    need(not changed, 'inputs changed after validation (rebuild and review again): ' + ', '.join(changed[:8]))
    for r, s in (V.get('reports') or {}).items():
        need(os.path.exists(os.path.join(ep, r)) and sha(os.path.join(ep, r)) == s, f'{r} changed since validation')
    if V.get('plan_check') != 'not_v11':
        need(plan_status(ep) == 'PASS', 'plan.json (cp-plan/11) no longer passes plan_check.py')
    if approval or delivery:
        ap = os.path.join(ep, 'review', 'APPROVAL.json')
        need(os.path.exists(ap), 'no review/APPROVAL.json (a human writes it)')
        if os.path.exists(ap):
            A = json.load(open(ap))
            need(A.get('decision') == 'APPROVED' and A.get('role') == 'human', 'APPROVAL.json must say decision APPROVED, role human')
            need(str(A.get('reviewer') or '').strip() and str(A.get('notes') or '').strip(), 'APPROVAL.json needs a reviewer and notes')
            need(A.get('sha256') == cur, 'APPROVAL.json is for a different MP4 (sha256)')
            need(A.get('production_id') == V.get('production_id'), 'APPROVAL.json production_id does not match this production')
    if delivery:
        aj = os.path.join(ep, 'review', 'approved.json')
        need(os.path.exists(aj), 'no review/approved.json: run the approve stage first')
        if os.path.exists(aj):
            J = json.load(open(aj))
            need(J.get('sha256') == cur and J.get('inputs') == V.get('inputs'), 'approved.json does not match the validated MP4 and inputs')
    if not errs and approval and not delivery:
        json.dump({'production_id': V['production_id'], 'sha256': cur, 'inputs': V['inputs'], 'approved_at': time.strftime('%Y-%m-%d %H:%M:%S'),
                   'reviewer': json.load(open(os.path.join(ep, 'review', 'APPROVAL.json'))).get('reviewer')},
                  open(os.path.join(ep, 'review', 'approved.json'), 'w'), indent=1)
    return report(errs)


def report(errs):
    for e in errs:
        print('APPROVAL REFUSED:', e)
    if not errs:
        print('approval integrity: OK')
    return 1 if errs else 0


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == 'record':
        record(os.path.abspath(a[1]), a[2], a[3] if len(a) > 3 else 'PASS')
    elif a[0] == 'qa-exceptions':
        sys.exit(qa_exceptions(os.path.abspath(a[1])))
    elif a[0] == 'verify':
        sys.exit(verify(os.path.abspath(a[1]), a[2], '--approval' in a, '--delivery' in a))
    elif a[0] == 'fingerprint':
        print(json.dumps(fingerprint(os.path.abspath(a[1])), indent=1))
    else:
        sys.exit(__doc__)
