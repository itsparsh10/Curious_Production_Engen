#!/usr/bin/env python3
"""Approval integrity tests (V11 Phase 2.5):  python3 run_tests.py <REVIEW_REQUIRED workspace> <new out dir> [<diagnostic workspace>]

Each case is an ISOLATED COPY of a production-mode build that reached REVIEW_REQUIRED. The approval files written here
are TEST FIXTURES of the mechanism, labelled as such; they approve nothing real and nothing is published.
Expected: the untouched copy approves and delivers; every tampered or stale copy is refused at approve or deliver."""
import hashlib, json, os, shutil, subprocess, sys

T = os.path.dirname(os.path.realpath(__file__))
E2 = os.path.dirname(os.path.dirname(T))
APP = os.path.join(E2, 'tools', 'approval.py')
results = []
COPY = ['status.json', 'script.json', 'plan.json', 'episode_manifest.json', 'audio/validated.json', 'audio/validated.sha256', 'audio/qa.txt', 'audio/vo.wav',
        'audio/mix.wav', 'audio/cues.json', 'audio/external.json', 'audio/motion.json', 'audio/story.json', 'audio/sync.json', 'audio/framing.json',
        'audio/caption_qa.json', 'voice/manifest.json', 'review/qa_exceptions.json']


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def clone(src, dst):
    os.makedirs(dst)
    man = json.load(open(os.path.join(src, 'episode_manifest.json')))
    name = man['id']
    for f in COPY + [f'{name}.mp4', f'{name}.sheet.jpg']:
        p = os.path.join(src, f)
        if os.path.exists(p):
            os.makedirs(os.path.dirname(os.path.join(dst, f)) or dst, exist_ok=True)
            shutil.copy2(os.path.realpath(p), os.path.join(dst, f))
    shutil.copytree(os.path.join(src, 'web'), os.path.join(dst, 'web'))
    if os.path.isdir(os.path.join(src, 'audio', 'source')):
        shutil.copytree(os.path.join(src, 'audio', 'source'), os.path.join(dst, 'audio', 'source'))
    os.makedirs(os.path.join(dst, 'review'), exist_ok=True)
    return name


def approve_file(d, name, **over):
    a = {'decision': 'APPROVED', 'role': 'human', 'reviewer': 'TEST FIXTURE: approval-integrity test (not a human approval of any production)',
         'notes': 'mechanism test on an isolated copy; nothing is published', 'sha256': sha(os.path.join(d, name + '.mp4')),
         'production_id': json.load(open(os.path.join(d, 'audio', 'validated.json')))['production_id']}
    a.update(over)
    json.dump(a, open(os.path.join(d, 'review', 'APPROVAL.json'), 'w'), indent=1)


def make_approve(d):
    r = subprocess.run(['bash', os.path.join(E2, 'make.sh'), d, 'approve'], capture_output=True, text=True, env=dict(os.environ, APPROVE='1'))
    st = json.load(open(os.path.join(d, 'status.json')))
    return r.returncode, r.stdout + r.stderr, st.get('status')


def case(name, ok, out=''):
    results.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '\n     ' + out.strip().replace('\n', '\n     ')[-1500:]))


def main():
    src, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    diag = os.path.abspath(sys.argv[3]) if len(sys.argv) > 3 else None
    if os.path.exists(out):
        sys.exit(f'{out} exists')
    os.makedirs(out)
    # 1. untouched copy: approve + deliver
    d = os.path.join(out, 'valid'); name = clone(src, d); approve_file(d, name)
    rc, o, st = make_approve(d)
    delivered = os.path.exists(os.path.join(d, 'deliver', name + '.mp4')) and sha(os.path.join(d, 'deliver', name + '.mp4')) == sha(os.path.join(d, name + '.mp4'))
    case('valid production approves and delivers the exact MP4', rc == 0 and st == 'DELIVERED' and delivered, o)

    def refused(label, mutate, expect, when='approve'):
        dd = os.path.join(out, label); nm = clone(src, dd)
        if when == 'approve':
            approve_file(dd, nm)
            mutate(dd, nm)
            rc_, o_, st_ = make_approve(dd)
            ok = rc_ != 0 and st_ != 'DELIVERED' and any(e in o_ for e in expect.split('|')) and not os.path.exists(os.path.join(dd, 'deliver', nm + '.mp4'))
        else:
            approve_file(dd, nm)
            rc_, o_, st_ = make_approve(dd)
            mutate(dd, nm)
            r = subprocess.run([sys.executable, APP, 'verify', dd, nm + '.mp4', '--delivery'], capture_output=True, text=True)
            rc_, o_ = r.returncode, r.stdout
            ok = rc_ != 0 and expect in o_
        case(f'{label}: refused ("{expect}")', ok, o_)

    def edit_status(dd, nm):
        os.remove(os.path.join(dd, 'audio', 'validated.json'))
        s = json.load(open(os.path.join(dd, 'status.json'))); s['history'] = [h for h in s['history'] if h[1] != 'validate']
        s['history'].append(['2026-01-01 00:00:00', 'validate', 'QA_FAILED', 'audio/qa.txt'])
        s['status'] = 'REVIEW_REQUIRED'; json.dump(s, open(os.path.join(dd, 'status.json'), 'w'))
    refused('hand_edited_status_after_qa_fail', edit_status, 'no audio/validated.json')
    def mp4_changed(dd, nm):
        open(os.path.join(dd, nm + '.mp4'), 'ab').write(b'\0' * 16)
        approve_file(dd, nm)          # even an approval written for the changed file
    refused('mp4_changed_after_validation', mp4_changed, 'not the one that was validated|File changed after validation')
    def script_changed(dd, nm):
        p = os.path.join(dd, 'script.json'); S = json.load(open(p)); S[0]['text'] += ' '; json.dump(S, open(p, 'w'))
    refused('script_changed_after_validation', script_changed, 'inputs changed after validation')
    def shots_changed(dd, nm):
        open(os.path.join(dd, 'web', 'shots.js'), 'a').write('\n// edit after validation\n')
    refused('animation_changed_after_validation', shots_changed, 'inputs changed after validation')
    refused('approval_for_another_file', lambda dd, nm: approve_file(dd, nm, sha256='0' * 64), 'different MP4|exact video sha256 required')
    refused('approval_for_another_production', lambda dd, nm: approve_file(dd, nm, production_id='CP-S-9999_other'), 'production_id does not match')
    refused('approval_not_human', lambda dd, nm: approve_file(dd, nm, role='agent'), 'role human|Human review')
    def stale(dd, nm):
        s = json.load(open(os.path.join(dd, 'status.json'))); s['history'].append(['2026-01-01 00:00:00', 'render', 'FAILED', 'later build failed'])
        json.dump(s, open(os.path.join(dd, 'status.json'), 'w'))
    refused('later_failed_build_is_stale', stale, 'later build stage ended FAILED')
    refused('mp4_swapped_between_approval_and_delivery', lambda dd, nm: open(os.path.join(dd, nm + '.mp4'), 'ab').write(b'\0'), 'not the one that was validated', when='deliver')
    if diag:
        dd = os.path.join(out, 'diagnostic_build'); shutil.copytree(diag, dd, ignore=shutil.ignore_patterns('seg', 'silent.mp4'))
        nm = json.load(open(os.path.join(dd, 'episode_manifest.json')))['id'] if os.path.exists(os.path.join(dd, 'episode_manifest.json')) else os.path.basename(dd)
        os.makedirs(os.path.join(dd, 'review'), exist_ok=True)
        json.dump({'decision': 'APPROVED', 'role': 'human', 'reviewer': 'TEST FIXTURE', 'notes': 'diagnostic must be refused', 'sha256': sha(os.path.join(dd, nm + '.mp4')) if os.path.exists(os.path.join(dd, nm + '.mp4')) else '', 'production_id': nm},
                  open(os.path.join(dd, 'review', 'APPROVAL.json'), 'w'))
        rc, o, st = make_approve(dd)
        case('diagnostic build cannot be approved', rc != 0 and st != 'DELIVERED', o)
    n = sum(1 for _, ok in results if not ok)
    print(f'\n{len(results) - n} of {len(results)} approval-integrity tests passed')
    json.dump([{'test': a, 'pass': b} for a, b in results], open(os.path.join(out, 'results.json'), 'w'), indent=1)
    sys.exit(1 if n else 0)


if __name__ == '__main__':
    main()
