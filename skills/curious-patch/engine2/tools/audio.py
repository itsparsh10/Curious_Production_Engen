#!/usr/bin/env python3
"""Music + SFX + voice mix for a reel folder (run from the reel folder).
Reads audio/vo.wav and audio/cues.json ([[time, name, gain], ...] from render.js cues), writes audio/mix.wav.
Every sound is synthesised here; add a new SFX by adding a function to SFX.
Env: MUSIC=0.0..1 (default .2) sets the music level, BPM (default 124).
cues.json may carry "music": [[t, mood], ...] with moods happy | hype | tense | sad | mystery | silence;
the score switches section at those times with a short crossfade (emotional turn = sad piano, danger = tense).
"""
import json, os
import numpy as np, soundfile as sf
from scipy import signal
SR = 44100
rng = np.random.default_rng(7)
T = lambda n: np.arange(n) / SR
def bp(x, lo, hi, o=2): b, a = signal.butter(o, [lo / (SR / 2), min(hi / (SR / 2), .99)], 'band'); return signal.lfilter(b, a, x)
def lp(x, f, o=2): b, a = signal.butter(o, min(f / (SR / 2), .99), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def noise(d): return rng.standard_normal(int(d * SR))
def sweep(f0, f1, d, shape='sin'):
    n = int(d * SR); f = np.geomspace(f0, f1, n); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) if shape == 'sin' else signal.square(ph) * .5
def env(n, a=.004, rel=8.0): t = T(n); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * rel)
def tone(f, d, rel=8, harm=(1,), a=.003):
    n = int(d * SR); t = T(n); x = sum(np.sin(2 * np.pi * f * (k + 1) * t) * h for k, h in enumerate(harm)); return x * env(n, a, rel)
def mix(*parts):
    n = max(len(p) for p in parts); o = np.zeros(n)
    for p in parts: o[:len(p)] += p
    return o
def delay(x, at): return np.concatenate([np.zeros(int(at * SR)), x])
# ---------------- SFX ----------------
def s_pop(): x = sweep(400, 1400, .09) * env(int(.09 * SR), .002, 30); return x * .8
def s_whoosh(): d = .38; x = noise(d); k = np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2; return (bp(x, 400, 1800) * (1 - np.linspace(0, 1, len(x))) + bp(x, 1800, 7000) * np.linspace(0, 1, len(x))) * k * 1.4
def s_whooshUp(): return s_whoosh()[::-1] * .8
def s_thud(f=70, d=.35): n = int(d * SR); t = T(n); f_ = f * (1 + 2 * np.exp(-t * 30)); return np.sin(2 * np.pi * np.cumsum(f_) / SR) * np.exp(-t * 10) + lp(noise(d), 600) * np.exp(-t * 40) * .5
def s_impact(): return mix(s_thud(55, .6) * 1.1, hp(noise(.3), 1500) * env(int(.3 * SR), .001, 25) * .5, delay(s_boom_tail(), .02))
def s_boom_tail(): d = .8; return lp(noise(d), 300) * env(int(d * SR), .01, 5) * .6
def s_coin(f=1975):
    return mix(tone(f, .12, 25, (1, .3)), delay(tone(f * 1.335, .5, 7, (1, .35, .1)), .07)) * .5
def s_coins():
    o = np.zeros(int(1.4 * SR))
    for i in range(14): c = s_coin(1800 + (i % 5) * 140); st = int((i * .07 + rng.random() * .03) * SR); o[st:st + len(c)] += c[:len(o) - st] * (1 - i / 18)
    return o
def s_cash():  # register "ka-ching"
    bell = mix(*[delay(tone(f, .9, 4, (1, .5, .25)), i * .05) for i, f in enumerate([1568, 2093, 2637])]) * .35
    clunk = hp(noise(.08), 1000) * env(int(.08 * SR), .001, 50) * .6
    return mix(clunk, delay(bell, .06))
def s_boing(): n = int(.5 * SR); t = T(n); f = 180 * (1 + .5 * np.sin(2 * np.pi * 11 * t) * np.exp(-t * 4)) * (1 + t * 1.5); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * .7
def s_title(): return mix(s_thud(80, .3) * .7, delay(mix(*[delay(tone(f, .5, 6, (1, .4)), i * .06) for i, f in enumerate([523, 659, 784, 1047])]) * .3, .02))
def s_slowmo(): n = int(1.2 * SR); x = sweep(500, 90, 1.2) * np.exp(-T(n) * 1.5) + lp(noise(1.2), 400) * .3; return x * .5 * np.minimum(1, T(n) / .05)
def s_chalk():
    o = np.zeros(int(.9 * SR))
    for i in range(3): x = bp(noise(.18), 2500, 7000) * np.sin(np.pi * np.linspace(0, 1, int(.18 * SR))) * .5; st = int(i * .25 * SR); o[st:st + len(x)] += x
    return o
def s_click(): return hp(noise(.03), 2000) * env(int(.03 * SR), .0005, 120) + tone(3000, .03, 120) * .4
def s_purchase(): return mix(s_cash(), delay(s_sparkle() * .7, .1))
def s_sparkle(): return mix(*[delay(tone(f, .45, 8, (1, .3)), i * .045) for i, f in enumerate([2093, 2637, 3136, 3951, 4186])]) * .35
def s_ding(): return tone(1318, 1.0, 4, (1, .4, .2)) * .5
def s_glitch():
    d = .7; n = int(d * SR); x = signal.square(2 * np.pi * np.cumsum(np.repeat(rng.uniform(120, 900, 30), n // 30 + 1)[:n]) / SR) * .3
    gate = np.repeat(rng.random(40) > .3, n // 40 + 1)[:n]; return (x + bp(noise(d), 1000, 6000) * .4) * gate * np.exp(-T(n) * 1.5)
def s_crash(): return mix(s_thud(60, .4), hp(noise(.5), 800) * env(int(.5 * SR), .002, 9) * .5, delay(s_thud(90, .2) * .5, .12))
def s_stamp(): return mix(s_thud(90, .25) * 1.2, hp(noise(.1), 500) * env(int(.1 * SR), .001, 40) * .6)
def s_unplug(): return mix(tone(240, .12, 30) * .6, hp(noise(.05), 1500) * env(int(.05 * SR), .001, 80), delay(sweep(800, 120, .25) * env(int(.25 * SR), .002, 10) * .4, .05))
def s_error(): return mix(signal.square(2 * np.pi * 220 * T(int(.18 * SR))) * env(int(.18 * SR), .002, 8) * .25, delay(signal.square(2 * np.pi * 165 * T(int(.3 * SR))) * env(int(.3 * SR), .002, 6) * .25, .18))
def s_sad():  # trombone wah-wah
    o = []
    for i, (f, d) in enumerate([(233, .3), (220, .3), (208, .3), (196, .8)]):
        n = int(d * SR); t = T(n); v = 1 + .02 * np.sin(2 * np.pi * 6 * t) * (t > .2); x = signal.sawtooth(2 * np.pi * np.cumsum(f * v) / SR); x = lp(x, 900) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .05); o.append(x)
    return np.concatenate(o) * .3
def s_crunch(): o = np.zeros(int(.35 * SR)); [o.__setitem__(slice(int(i * .06 * SR), int(i * .06 * SR) + int(.05 * SR)), bp(noise(.05), 800, 5000) * env(int(.05 * SR), .001, 60)) for i in range(5)]; return o * .9
def s_record(): n = int(.5 * SR); return (bp(noise(.5), 300, 3000) * .5 + sweep(900, 200, .5) * .3) * np.exp(-T(n) * 4)
def s_doorSlam(): return mix(s_thud(50, .5) * 1.2, delay(hp(noise(.08), 1200) * env(int(.08 * SR), .001, 50) * .4, .01))
# ---- reference sound palette (study notes: rewind montage, poof swaps, typed chat, day cards, subscribe bell) ----
def s_rewind():  # VHS tape rewind: fast chirps over a falling whine
    d = 1.0; n = int(d * SR); t = T(n); x = sweep(1600, 300, d) * .25 + bp(noise(d), 2000, 8000) * .35 * (.5 + .5 * np.sign(np.sin(2 * np.pi * 18 * t)))
    return x * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .1)
def s_poof(): d = .45; return lp(noise(d), 1400) * env(int(d * SR), .004, 7) * 1.1 + sweep(300, 80, d) * env(int(d * SR), .002, 9) * .4
def s_type(): o = np.zeros(int(.5 * SR)); [o.__setitem__(slice(int(i * .07 * SR), int(i * .07 * SR) + int(.02 * SR)), hp(noise(.02), 3000) * env(int(.02 * SR), .0005, 160)) for i in range(7)]; return o
def s_bell(): return mix(tone(1568, 1.2, 3.5, (1, .5, .25)), delay(tone(2093, 1.0, 4, (1, .3)), .03)) * .5
def s_splash(): d = .7; return mix(bp(noise(d), 600, 6000) * env(int(d * SR), .005, 6), delay(s_thud(110, .2) * .4, 0)) * .9
def s_freeze(): d = 1.0; return mix(mix(*[delay(tone(f, .6, 6, (1, .2)), i * .05) for i, f in enumerate([2637, 3136, 3520, 4186, 4699])]) * .3, hp(noise(d), 4000) * env(int(d * SR), .02, 4) * .3)
def s_explosion(): d = 1.4; return mix(s_thud(45, .9) * 1.3, lp(noise(d), 900) * env(int(d * SR), .002, 3.5) * .9, hp(noise(.3), 2000) * env(int(.3 * SR), .001, 20) * .5)
def s_cheer(): d = 1.6; t = T(int(d * SR)); return bp(noise(d), 500, 3500) * (np.minimum(1, t / .15) * np.exp(-t * 1.2)) * (1 + .3 * np.sin(2 * np.pi * 5 * t)) * .8
def s_tick(): return mix(tone(2400, .04, 90) * .6, hp(noise(.02), 4000) * env(int(.02 * SR), .0005, 200) * .3)
def s_alarm(): d = 1.0; t = T(int(d * SR)); return signal.square(2 * np.pi * (700 + 250 * (np.sin(2 * np.pi * 3 * t) > 0)) * t) * .18 * np.minimum(1, (d - t) / .1)
def s_punch(): return mix(s_whoosh()[: int(.12 * SR)] * .6, delay(s_thud(85, .25), .1))
def s_dayCard(): return mix(s_whoosh()[: int(.25 * SR)] * .5, delay(s_title(), .2))
def s_subscribe(): return mix(s_click(), delay(s_bell(), .12))
def s_gasp(): d = .35; t = T(int(d * SR)); return bp(noise(d), 900, 3000) * np.minimum(1, t / .05) * np.exp(-t * 7) * .7
def s_heartbeat(): return mix(s_thud(55, .2), delay(s_thud(50, .2) * .7, .22))
def s_magic(): return mix(s_sparkle(), delay(sweep(600, 2400, .5) * env(int(.5 * SR), .01, 5) * .3, 0))
def s_squeak(): n = int(.18 * SR); return sweep(900, 1900, .18) * env(n, .003, 12) * .5
# v10 physical layer: every contact has its own sound (mattress, feet, cloth, lava, machine)
def s_creak(): d = .32; t = T(int(d * SR)); f = 140 + 60 * np.sin(2 * np.pi * 3 * t); return bp(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * env(int(d * SR), .03, 6), 200, 1800) * .45
def s_spring(): n = int(.55 * SR); t = T(n); f = 260 * (1 + .6 * np.sin(2 * np.pi * 17 * t) * np.exp(-t * 6)) * (1 + t * 2.2); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) * .6
def s_step(): return mix(s_thud(140, .09) * .35, hp(noise(.04), 2500) * env(int(.04 * SR), .001, 90) * .15)
def s_plop(): n = int(.22 * SR); return mix(sweep(700, 220, .22) * env(n, .002, 14) * .55, lp(noise(.12), 900) * env(int(.12 * SR), .002, 30) * .4)
def s_cloth(): d = .25; x = bp(noise(d), 1200, 6000); k = np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5; return x * k * .5
def s_bubble(): o = np.zeros(int(1.2 * SR)); [o.__setitem__(slice(int(a * SR), int(a * SR) + int(.08 * SR)), o[int(a * SR):int(a * SR) + int(.08 * SR)] + sweep(180 + 200 * rng.random(), 520, .08) * env(int(.08 * SR), .002, 30) * .35) for a in np.sort(rng.random(9)) * 1.1]; return lp(o, 1500)
def s_wobble(): n = int(.6 * SR); t = T(n); f = 520 + 160 * np.sin(2 * np.pi * 7 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3) * .3
def s_overload(): d = .9; t = T(int(d * SR)); return mix(signal.square(2 * np.pi * (90 + 40 * t) * t) * .12 * np.minimum(1, t / .1), bp(noise(d), 300, 2000) * np.minimum(1, t / .5) * .35)
def s_gulp(): n = int(.2 * SR); return sweep(300, 120, .2) * env(n, .01, 12) * .5
def s_thwip(): n = int(.16 * SR); return mix(sweep(1800, 500, .16) * env(n, .001, 22) * .35, hp(noise(.1), 3000) * env(int(.1 * SR), .001, 40) * .2)
SFX = {k[2:]: v for k, v in globals().items() if k.startswith('s_')}
# ---------------- music: bouncy game-lobby loop ----------------
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(m, d, bright=.6):
    n = int(d * SR); t = T(n); f = midi(m); x = np.sin(2 * np.pi * f * t) + bright * .4 * np.sin(2 * np.pi * f * 2 * t) + bright * .2 * np.sin(2 * np.pi * f * 3 * t)
    return x * env(n, .003, 6)
def marimba(m, d=.4): n = int(d * SR); t = T(n); f = midi(m); return (np.sin(2 * np.pi * f * t) + .25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 30)) * env(n, .002, 9)
def kick(): n = int(.25 * SR); t = T(n); f = 50 * (1 + 3 * np.exp(-t * 40)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
def hat(): return hp(noise(.05), 7000) * env(int(.05 * SR), .001, 70) * .35
def clap(): return bp(noise(.15), 900, 4000) * env(int(.15 * SR), .002, 22) * .6
def music(dur, bpm):
    beat = 60 / bpm; out = np.zeros(int((dur + 2) * SR))
    def put(x, t, g=1.0):
        i = int(t * SR); j = min(len(out), i + len(x));
        if i < len(out): out[i:j] += x[:j - i] * g
    prog = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69])]   # C G Am F
    mel = [72, 76, 79, 76, 74, 79, 77, 74, 72, 76, 81, 79, 77, 76, 74, 71]
    t, bar = 0.0, 0
    while t < dur:
        root, ch = prog[bar % 4]
        for b in range(4):
            tb = t + b * beat
            put(kick(), tb, .55 if b % 2 == 0 else .35); put(hat(), tb + beat / 2, 1)
            if b % 2 == 1: put(clap(), tb, .5)
            put(pluck(root - 12 + (7 if b == 2 else 0), beat * .9, .8), tb, .5)
            for k, m in enumerate(ch): put(pluck(m, beat * .45, .3), tb + beat / 2, .12)
        for k in range(8):
            if (bar + k) % 3 != 2: put(marimba(mel[(bar * 4 + k) % 16], .35), t + k * beat / 2, .22)
        t += 4 * beat; bar += 1
    return out
# ---------------- mix ----------------
vo, vsr = sf.read('audio/vo.wav')
if vo.ndim > 1: vo = vo.mean(1)
if vsr != SR: vo = signal.resample_poly(vo, SR, vsr)
C = json.load(open('audio/cues.json'))
dur = C['dur']; N = int((dur + .3) * SR)
VO = np.zeros(N); VO[:min(N, len(vo))] = vo[:N]; VO = hp(VO, 80); VO = VO / (np.max(np.abs(VO)) + 1e-9) * .9
# Control voice peaks without moving dialogue, reducing competition during consonants.
VO=np.tanh(1.28*VO)/1.12
# Match active speech across speakers. Preserve intentional dynamics and word timing.
if os.path.exists('audio/voice_placed.json'):
    windows=json.load(open('audio/voice_placed.json'))
    levels=[]
    for line in windows:
        a,b=round(line['placed']*SR),min(round(line['end']*SR),N)
        part=VO[a:b]; active=part[np.abs(part)>.025]
        if len(active)>SR*.04:levels.append((a,b,float(np.sqrt(np.mean(active**2)))))
    if levels:
        target=np.median([x for _,_,x in levels])
        for a,b,rms in levels:
            scale=np.clip(target/rms,.81,1.23)
            ramp=np.minimum(1,np.minimum(np.arange(b-a),np.arange(b-a)[::-1])/(.012*SR))
            VO[a:b]*=1+(scale-1)*ramp
fx = np.zeros(N); cache = {}; recent={}
for t, name, g in C['cues']:
    if name not in SFX: print('unknown sfx', name); continue
    if abs(t-recent.get(name,-10))<.012: continue
    recent[name]=t
    x = cache.setdefault(name, SFX[name]()); x = x / (np.max(np.abs(x)) + 1e-9)
    i = int(max(0, t) * SR); j = min(N, i + len(x)); fx[i:j] += x[:j - i] * g
def pad(dur, chords, bpm=70, dark=False):
    """slow piano/pad bed for sad, tense and mystery sections"""
    out = np.zeros(int((dur + 2) * SR)); beat = 60 / bpm; t, i = 0.0, 0
    while t < dur:
        for m in chords[i % len(chords)]:
            n = int(beat * 4 * SR); tt = T(n); f = midi(m)
            x = (np.sin(2 * np.pi * f * tt) + .3 * np.sin(2 * np.pi * f * 2 * tt)) * env(n, .02 if not dark else .3, 1.2)
            j = int(t * SR); out[j:j + n] += x[:len(out) - j] * .3
        t += beat * 4; i += 1
    return out
def tense(dur, bpm=140):
    out = np.zeros(int((dur + 2) * SR)); beat = 60 / bpm; t = 0.0; k = 0
    while t < dur:
        for b in range(4):
            j = int((t + b * beat) * SR); x = kick() * (.7 if b % 2 == 0 else .3); out[j:j + len(x)] += x[:len(out) - j]
            for h in range(2):
                y = hat(); jj = int((t + b * beat + h * beat / 2) * SR); out[jj:jj + len(y)] += y[:len(out) - jj] * .8
            p = pluck([45, 45, 46, 45][(k + b) % 4] - 12, beat * .9, .9); out[j:j + len(p)] += p[:len(out) - j] * .45
        t += 4 * beat; k += 1
    return out
SECTION = {
    'happy': lambda d: music(d, float(os.environ.get('BPM', 124))),
    'hype': lambda d: music(d, 136),
    'tense': lambda d: tense(d),
    'sad': lambda d: pad(d, [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]),
    'mystery': lambda d: pad(d, [[50, 53, 57], [49, 53, 56]], 56, True),
    'silence': lambda d: np.zeros(int((d + 2) * SR)),
}
plan = C.get('music') or [[0, 'happy']]
M = np.zeros(N)
for k, (t0, mood) in enumerate(plan):
    t1 = plan[k + 1][0] if k + 1 < len(plan) else dur + .3
    seg = SECTION.get(mood, SECTION['happy'])(t1 - t0 + .4)
    seg = seg / (np.max(np.abs(seg)) + 1e-9) * (.75 if mood in ('sad', 'mystery') else 1)
    i0, i1 = int(t0 * SR), min(N, int(t1 * SR) + int(.2 * SR))
    w = np.ones(i1 - i0); r = min(len(w), int(.2 * SR)); w[:r] = np.linspace(0, 1, r); w[-r:] = np.minimum(w[-r:], np.linspace(1, 0, r))
    M[i0:i1] += seg[: i1 - i0] * w
venv = lp(np.abs(VO), 5); duck = 1 - .5 * np.clip(venv / .04, 0, 1)
fade = np.minimum(1, T(N) / .3) * np.minimum(1, (N / SR - T(N)) / .6)
out = VO + M * float(os.environ.get('MUSIC', .2)) * duck * fade + fx * .42 * (.57+.43*duck)
out = out / (np.max(np.abs(out)) + 1e-9) * .9
sf.write('audio/mix.wav', np.stack([out, out], 1), SR)
print(f'mix: {len(C["cues"])} cues, {dur:.2f} s')
