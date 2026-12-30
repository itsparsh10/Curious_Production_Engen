#!/usr/bin/env python3
"""build_v4.py : Sneeze V4 -> reels/long01_sneeze/studio.json.
Source of truth: V4 Files/Sneeze_v4_Final.md + Sneeze_v4_Shots.csv (87 timed cues, 265.5 s, 7,965 frames at 30 fps).
Every card starts at a second on the V4 timeline (cue start, or a cut inside a cue where the staging calls for one);
several cues share one continuous shot where the screenplay says so. P1 is the left pad (x -290), P2 the right
(x +290), Mina's ledge is x +560. The real Pip wears the strawberry hat from 0:39.6 on; copies never do.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
EP = os.path.dirname(HERE)
CUES = {c['id']: c for c in json.load(open(os.path.join(HERE, 'cues.json')))}
T = lambda cid, off=0.0: round(CUES[cid]['t0'] + off, 3)
HAT = 'strawberry'
P1, P2, LEDGE = [-290], [290], [560]

# ------------------------------------------------------------------ places
def world(sid, base, brief, redress=None, **o):
    s = {'id': sid, 'kind': 'base', 'base': 'v18world', 'brief': brief, 'options': dict(world=base, **o)}
    if redress: s['redress_of'] = redress
    return s

DOOR = dict(below='lava', stage='STAGE 99', move=.2)
DOORLBL = {'label': 'LAST DOOR', 'sub': '2 PLAYERS NEEDED'}
SCENES = [
    world('v4_door', 'obby', 'The last door of the hardest obby: P1 left, P2 right, Mina\'s ledge on the right, lava below.', **DOOR),
    world('v4_door_night', 'obby', 'The same door at night: the real Pip asleep on P1, P2 empty.', redress='v4_door', time='night', **DOOR),
    world('v4_door_warm', 'obby', 'The same door in warm morning light: the resolution.', redress='v4_door', time='morning', **DOOR),
    world('v4_tycoon', 'tycoon', 'Behind the door: a money tycoon where every player earns $50 a jump.', title='CASH TYCOON', item='gem', noBoard=True,
          buttons=[['+$50', 'PER JUMP', '#4CEB7A'], ['+$50', 'PER JUMP', '#4CEB7A'], ['PET SHOP', '$300', '#C58BFF']]),
    world('v4_tycoon_night', 'tycoon', 'The tycoon after sleep mode: copies asleep on every button.', redress='v4_tycoon', time='night', title='CASH TYCOON', item='gem', noBoard=True,
          buttons=[['+$50', 'PER JUMP', '#4CEB7A'], ['+$50', 'PER JUMP', '#4CEB7A'], ['PET SHOP', '$300', '#C58BFF']]),
    world('v4_tycoon_end', 'tycoon', 'Through the door at the end: the tycoon in warm light, no counters.', redress='v4_tycoon', time='morning',
          title='CASH TYCOON', item='gem', buttons=[], noBoard=True),
    world('v4_plaza', 'patchPark', 'The lobby plaza where the copies pour out.', time='afternoon'),
    world('v4_plaza_spring', 'patchPark', 'The plaza after the spring update: flowers in every crack.', redress='v4_plaza', time='morning',
          flowers={'n': 170, 'y0': .62, 'y1': 1.02, 'scale': 44, 'grow': 1}),
    world('v4_plaza_dusk', 'patchPark', 'The plaza at sunset: Mom spawns into a sea of Pips.', redress='v4_plaza', time='evening'),
    world('v4_plaza_night', 'patchPark', 'The plaza in sleep mode: twilight, a billion sleeping copies.', redress='v4_plaza', time='night'),
    world('v4_lava', 'lava', 'The lava course at night: Mina\'s search.', time='night'),
    world('v4_island', 'skyIsland', 'The whole island seen from above.', time='evening'),
    {'id': 'v4_street_top', 'kind': 'base', 'base': 'v18topdown', 'brief': 'The street seen straight down: a river of copies between Pip and Mina.', 'options': {}},
    {'id': 'v4_menu', 'kind': 'backdrop', 'style': 'dots', 'colors': ['#5B3FD6', '#2D1E8A'], 'brief': 'The game\'s own menus (gift, accessories, shop, admin).'},
]

# ------------------------------------------------------------------ helpers
def A(id='pip', at='c', face='happy', clip=None, hat=False, faces=None, **kw):
    m = {'id': id, 'at': at, 'face': face}
    if clip: m['clip'] = clip
    if hat is True: m['hat'] = HAT
    elif hat: m['hat'] = hat
    if faces: m['faces'] = faces
    m.update(kw); return m
def R(at='c', face='happy', clip=None, hat=True, **kw): return A('pip', at, face, clip, hat, **kw)            # the real Pip, hat on
def Rq(at='c', face='happy', clip=None, hat=True, **kw): return A('pip9', at, face, clip, hat, speaks=False, **kw)   # real Pip, silent id
def CPY(k, at, face='grin', clip=None, **kw): return A(k if isinstance(k, str) else f'pip{k}', at, face, clip, False, **kw)
def clones(n, mood='idle', y0=.6, y1=.86, x0=-1300, x1=1300, scale=.3, **kw):
    c = dict(n=n, mood=mood, y0=y0, y1=y1, x0=x0, x1=x1, scale=scale); c.update(kw); return c
def ui(fn, at=0, until=None, **opts):
    if 'color' in opts: opts['col'] = opts.pop('color')
    g = dict(type='ui', fn=fn, at=at, opts=opts)
    if until is not None: g['until'] = until
    return g
def sym(kind, at=.1, who=None): g = dict(type='symbol', kind=kind, at=at); g.update({'who': who} if who else {}); return g
def V(t, **kw): return dict(type=t, **kw)
def poof(at=0, who=None, r=180): v = dict(type='poof', at=at, r=r); v.update({'who': who} if who else {}); return v
def door(**kw): d = dict(DOORLBL); d.update(kw); return d
SNEEZE = {'flash': {'at': .04, 'k': .4}}

CARDS = []
def C(cid, start, tpl, place, purpose, picture, change, cast=None, g=None, v=None, **kw):
    c = {'id': cid, 'start': start, 'template': tpl, 'place': place, 'purpose': purpose, 'picture': picture, 'change': change}
    if cast: c['cast'] = cast
    if g: c['graphics'] = g
    if v: c['vfx'] = v
    c.update(kw); CARDS.append(c)

# ================================================================== 01 COLD OPEN 0:00-0:18 (a preview: its sneezes do not count)
C('s01a', 0, 'giant_face', 'v4_plaza', 'hook', 'Pip\'s twitching nose fills the frame, cropped above the eyebrows; a pollen speck drifts onto it',
  'his eyes cross and his nose wrinkles toward a sneeze', [R('c', 'nervous', faces=[[.9, 'scream']])],
  v=[V('motes', n=10, color='#FFE27A')], fx18={'move': {'z': 1.45, 'y': .68}})
C('s01b', T('S01', 1.8), 'two_shot', 'v4_plaza', 'hook', 'ACHOO: a bareheaded copy slides out sideways and bumps into Pip; both stare',
  'the copy skids in from the cloud and stops shoulder to shoulder', [R([-115], 'shock', 'recoil'), CPY(2, [115], 'shock', 'walk', params={'toDx': -150}, dx=150)],
  v=[poof(0, 'pip2', 210), V('shake', at=.03, amp=10)], fx18=dict(SNEEZE, move={'z': 2.92, 'y': .97}), cap={'y': .9})
C('s02a', T('S02'), 'two_shot', 'v4_plaza', 'escalation', 'the copy inhales; Pip reaches across to stop him', 'Pip\'s hand stretches out too late',
  [R([-115], 'panic', 'stopPalm'), CPY(2, [115], 'nervous', faces=[[.6, 'scream']])], fx18={'move': {'z': 2.92, 'y': .97}}, cap={'y': .9})
C('s02b', T('S02', 1.5), 'group', 'v4_plaza', 'escalation', 'four blue torsos seen past a shop awning: the second sneeze split them both',
  'two clouds burst and four bodies stand where two were', [R('ll', 'scream', 'recoil'), CPY(2, 'l', 'scream', 'recoil'), CPY(3, 'r', 'shock'), CPY(4, 'rr', 'shock')],
  v=[poof(0, 'pip3'), poof(.05, 'pip4'), V('shake', at=.03, amp=8)], fx18=dict(SNEEZE, move={'z': 1.25, 'y': .62}, awning={'h': .4, 'n': 7}),
  setO={'props': [{'prop': 'planter', 'x': -700, 'y': -40, 'w': 330, 'front': True, 'opts': {'col': '#FF6FA8'}}]})
C('s03', T('S03'), 'ots', 'v4_plaza_dusk', 'shock', 'over Mom\'s shoulder: four turning shoulders match into a sea of Pips that blocks the horizon',
  'the crowd turns toward her row by row', [CPY(2, 'c', 'curious'), A('mom', 'l', 'shock')],
  setO={'clones': clones(240, 'idle', y0=.5, y1=.82, scale=.28, turnAt=.35, turnSpread=.5)})
C('s04', T('S04'), 'crowd_ews', 'v4_plaza_dusk', 'joke', 'hundreds of Pips turn together and shout WHAT; Mom recoils; one tiny hand waves at the back',
  'every head snaps toward Mom at once', [A('mom', 'c', 'jawdrop', 'recoil')],
  setO={'clones': [clones(260, 'shout', y0=.5, y1=.84, scale=.27, turnAt=.05, turnSpread=.08, faces=['yell', 'shock']),
                   clones(1, 'wave', y0=.47, y1=.47, x0=820, x1=820, scale=.16)]})
C('s05a', T('S05'), 'group', 'v4_plaza_dusk', 'shock', 'three Pips grab Mom\'s outstretched hand at once', 'three hands land on hers in the same frame',
  [A('mom', 'c', 'panic', 'reach'), CPY(2, 'l', 'grin', 'reach'), CPY(3, 'r', 'grin', 'reach'), CPY(4, 'll', 'grin', 'reach')],
  setO={'clones': clones(120, 'idle', y0=.6, y1=.8, scale=.27)})
C('s05b', T('S05', 1.3), 'high_overview', 'v4_plaza_dusk', 'escalation', 'pull up above the plaza: it overflows with blue Pips to every edge',
  'the camera rises and the crowd keeps going past the shops', [A('mom', 'c', 'panic')],
  setO={'clones': [clones(700, 'idle', y0=.42, y1=.62, scale=.1, p=.7), clones(220, 'idle', y0=.64, y1=.92, scale=.25)]},
  fx18={'move': {'z': [[0, 1.35], [1.2, 1.0]], 'y': [[0, .7], [1.2, .5]]}})
C('s06', T('S06'), 'full_body', 'v4_door_night', 'threat', 'night: a sleeping player\'s blue sleeve rests on a green pad; face out of frame',
  'the AUTO-KICK clock blinks red on 00:10', [R(P1, 'sleepy', 'sit', speaks=False)],
  setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'move': {'z': 3.1, 'y': .95, 'x': .5}, 'night': 0.35})
C('s07a', T('S07'), 'full_body', 'v4_door_night', 'threat', 'Mina\'s hand reaches in toward the sleeping sleeve', 'her fingers close in on him',
  [R(P1, 'sleepy', 'sit', speaks=False), A('mina', [-140], 'worried', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)},
  fx18={'move': {'z': 2.9, 'y': .95, 'x': .5}, 'night': 0.35})
C('s07b', T('S07', 2.2), 'full_body', 'v4_door', 'transition', 'match cut on the touch: daylight, Pip\'s own hand reaching toward the same pad; small EARLIER label',
  'the night becomes day on the same hand', [A('pip', [-150], 'determined', 'reach', flip=True)], g=[ui('label', 0, text='EARLIER', x=.13, y=.1, size=66, until=1.6)],
  setO={'door2': door(open=0, p1=0, p2=0)}, fx18={'move': {'z': 2.9, 'y': .95, 'x': .5}})

# ================================================================== 02 THE EMPTY BUTTON 0:18-0:42
C('s08a', T('S08', .5), 'wide_establish', 'v4_door', 'setup', 'tilt up from Pip\'s feet to the enormous purple door over bubbling lava: TWO PLAYERS NEEDED',
  'the frame climbs from the pads to the door sign', [A('pip', P1, 'curious', 'idle')], setO={'door2': door(open=0, p1=1, p2=0)},
  fx18={'move': {'z': [[0, 1.6], [2.6, 1.0]], 'y': [[0, .82], [2.6, .5]]}}, cap={'feet': True})
C('s08b', T('S08', 3.0), 'full_body', 'v4_door', 'setup', 'Pip lunges for P2 with one hand; it misses and he lands back on P1',
  'his hand swipes past the red pad', [A('pip', P1, 'determined', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True})
C('s09a', T('S09'), 'full_body', 'v4_door', 'joke', 'ONE... Pip jumps from P1 to P2', 'he leaves P1 and its light dies the instant he lifts off',
  [A('pip', P1, 'grin', 'jump', params={'dx': 580, 'h': 120})], setO={'door2': door(open=0, p1=[[0, 1], [.45, 0]], p2=[[0, 0], [1.1, 0], [1.15, 1]])}, cap={'feet': True})
C('s09b', T('S09', 1.9), 'mcu', 'v4_door', 'reaction', 'on P2 Pip looks back at the dark P1; his grin drops', 'grin to disappointed',
  [A('pip', P2, 'grin', faces=[[.4, 'disappointed']])])
C('s10a', T('S10'), 'full_body', 'v4_door', 'joke', 'Pip stretches one foot across both pads; his feet slide apart toward the lava edge',
  'he teeters with his arms windmilling over the lava', [A('pip', [0], 'panic', 'teeter', params={'at': [1080, 929], 'out': 1, 'dur': 1.6})],
  setO={'door2': door(open=0, p1=1, p2=1)}, cap={'feet': True})
C('s10b', T('S10', 2.0), 'ms', 'v4_door', 'reveal', 'a small hand grabs his blue sleeve just before he falls', 'the grip tightens on the sleeve',
  [A('pip', [0], 'scream', 'scared'), A('mina', [230], 'determined', 'reach')], fx18={'move': {'z': 1.5, 'y': .55, 'x': .55}})
C('s11', T('S11'), 'two_shot', 'v4_door', 'setup', 'reveal Mina pulling her brother back to safety; she smiles and steps toward P2',
  'she lets go and walks toward the right pad', [A('pip', P1, 'relieved', 'recoil'), A('mina', [200], 'happy', 'walk', params={'toDx': 90})],
  setO={'door2': door(open=0, p1=1, p2=0)})
C('s12a', T('S12'), 'two_shot', 'v4_door', 'joke', 'Pip crosses his arm in front of P2, blocking her', 'his arm shoots out across her path',
  [A('pip', P1, 'smug', 'stopPalm'), A('mina', [290], 'happy', faces=[[.6, 'confused']])], setO={'door2': door(open=0, p1=1, p2=0)})
C('s12b', T('S12', 1.6), 'mcu', 'v4_door', 'reaction', 'hold on Mina\'s offered hand, still open', 'her smile falters',
  [A('mina', 'c', 'curious', 'reach', faces=[[.8, {'eyes': 'open', 'brows': 'worried', 'mouth': 'small', 'lid': 'sad', 'lidK': .3}]])])
C('s13', T('S13'), 'two_shot', 'v4_door', 'sad', 'Mina looks at his sleeve where she grabbed it; Pip quietly pulls it free', 'he tugs the sleeve out of her reach',
  [A('pip', P1, 'guilty', 'innocent'), A('mina', [300], 'disappointed')], setO={'door2': door(open=0, p1=1, p2=0)})
C('s14a', T('S14'), 'ms', 'v4_door', 'setup', 'Mina holds out a small pink gift box', 'she lifts the box up toward him',
  [A('mina', 'c', 'happy', 'present')], setO={'props': [{'prop': 'giftBox', 'x': -40, 'y': 150, 'w': 150, 'opts': {'open': 0}}]})
C('s14b', T('S14', 1.3), 'insert_object', 'v4_door', 'reveal', 'the lid lifts: a hand-stitched strawberry hat with a tiny white patch',
  'the lid swings off and the hat rises out', object={'prop': 'giftBox', 'at': 'c', 'w': 260, 'frame': .5, 'opts': {'open': [[0, 0], [.8, 1]]}},
  v=[V('sparks', at=.7, n=14)])
C('s15a', T('S15'), 'two_shot', 'v4_door', 'payoff', 'Mina reaches up and puts the hat on Pip', 'the hat pops onto his head',
  [A('pip', P1, 'confused', hat={'kind': HAT, 'from': .6}), A('mina', [120], 'happy', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)})
C('s15b', T('S15', 1.4), 'mcu', 'v4_door', 'joke', 'the hat slips over his eyes; he pushes it up with one finger', 'the brim slides down, then one finger lifts it',
  [A('pip', 'c', 'blank', 'adjustSpecs', hat={'kind': HAT, 'dy': [[0, .0], [.3, .45], [1.0, .45], [1.4, 0]]}, speaks=False)])

# ================================================================== 03 THE WRONG TEAMMATE 0:42-1:03
C('s16a', T('S16'), 'two_shot', 'v4_door', 'joke', 'Pip sees his reflection in the polished door, hat and all', 'his face curdles at the reflection',
  [R('l', 'suspicious', faces=[[.6, 'angry']]), A('pip8', 'r', 'suspicious', hat=HAT, alpha=.38, blur=1.5, flip=True, speaks=False)],
  setO={'door2': door(open=0, p1=1, p2=0)})
C('s16b', T('S16', 2.0), 'screen_ui', 'v4_menu', 'joke', 'the accessory menu: Pip taps UNEQUIP twice; TEMPORARILY DISABLED', 'the cursor clicks twice and a warning shakes',
  g=[ui('modal', 0, title='ACCESSORIES', text='Strawberry Hat (equipped)', buttons=[{'label': 'UNEQUIP', 'col': '#9AA3B5'}], press={'i': 0, 't': .4}, w=.6, y=.36),
     ui('toast', .9, title='UNEQUIP', text='TEMPORARILY DISABLED', w=.36, scale=2.3, y=.6, x=.68)])
C('s17', T('S17'), 'wide_establish', 'v4_door', 'sad', 'Mina turns away but stays on the right ledge; a speck of pollen floats up from the flowers below',
  'the pollen speck rises between them', [R(P1, 'smug', 'cross'), A('mina', LEDGE, 'sad', 'turn')],
  setO={'door2': door(open=0, p1=1, p2=0), 'props': [{'prop': 'pollen', 'x': [[0, 300], [3, 0]], 'y': [[0, 60], [3, 330]], 'w': 6}],
        'flowers': {'n': 40, 'y0': .9, 'y1': 1.03, 'x0': 300, 'x1': 1100, 'scale': 34}}, cap={'feet': True})
C('s18a', T('S18'), 'mcu', 'v4_door', 'escalation', 'tight on Pip: the speck lands, ah... ah...', 'his head tips back and his eyes squeeze',
  [R('c', 'nervous', faces=[[1.0, 'scream']])], v=[V('motes', n=8, color='#FFE27A')])
C('s18b', T('S18', 1.45), 'wide_establish', 'v4_door', 'power', 'widen on ACHOO: a bareheaded copy skids out between Pip and Mina; both pads and all three visible',
  'the copy shoots out of the cloud and skids to a stop', [R(P1, 'scream', 'recoil'), CPY(2, [60], 'shock', do=[[0, 'idle', {}], [.35, 'walk', {'toDx': 200}]], dx=-140, alpha=[[0, 0], [.34, 0], [.36, 1]]), A('mina', LEDGE, 'happy', faces=[[.4, 'shock']])],
  v=[poof(.35, 'pip2', 200), V('shake', at=.38, amp=8)], fx18={'flash': {'at': .39, 'k': .4}}, setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True})
C('s19', T('S19'), 'wide_establish', 'v4_door', 'sad', 'Mina reaches toward Pip; the copy is in the way', 'her hand stops at the copy\'s shoulder',
  [R(P1, 'shock'), CPY(2, [140], 'curious', speaks=False), A('mina', [430], 'worried', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True})
C('s20', T('S20'), 'wide_establish', 'v4_door', 'joke', 'Pip shushes her, stands on P1 and waves the copy toward P2', 'his finger points the copy at the empty pad',
  [R(P1, 'angry', 'pointAt'), CPY(2, [140], 'curious', 'walk', params={'toDx': 150}, speaks=False), A('mina', [460], 'sad')], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True})
C('s21', T('S21'), 'wide_establish', 'v4_door', 'reveal', 'the copy lands on P2; its light turns green only on contact', 'the second lamp flips red to green',
  [CPY('pip2', [290], 'smug', 'jump', params={'dx': 150, 'h': 90}, dx=-150), Rq(P1, 'grin'), A('mina', [460], 'sad', speaks=False)],
  setO={'door2': door(open=0, p1=1, p2=[[0, 0], [.75, 0], [.8, 1]])}, cap={'feet': True})
C('s22a', T('S22'), 'two_shot', 'v4_door', 'reveal', 'We? Pip turns to his copy; behind them the door begins to open', 'their shock melts into grins',
  [R(P1, 'shock', faces=[[.9, 'grin']]), CPY(2, P2, 'shock', faces=[[.9, 'grin']], speaks=False)], setO={'door2': door(open=[[0, 0], [2, .6]], p1=1, p2=1)})
C('s22b', T('S22', 1.2), 'two_shot', 'v4_door', 'payoff', 'they high-five; Mina drops her hand in the background', 'palms meet with a spark',
  [R([-170], 'laugh', 'fist'), CPY(2, [170], 'laugh', 'fist', speaks=False), A('mina', [560], 'sad', 'deflate', speaks=False)], v=[V('sparks', at=.25, n=12)], setO={'door2': door(open=.7, p1=1, p2=1)})
C('s23a', T('S23'), 'wide_establish', 'v4_door', 'sad', 'the boys race through the golden doorway; Mina lowers her hand', 'two Pips sprint into the light',
  [R(P1, 'laugh', 'run', params={'toDx': 290}, alpha=[[0, 1], [.75, 1], [1.05, 0]]), CPY(2, P2, 'laugh', do=[[0, 'idle', {}], [.75, 'run', {'toDx': -290}]], speaks=False, alpha=[[0, 1], [1.5, 1], [1.8, 0]]), A('mina', LEDGE, 'sad', 'deflate')],
  setO={'door2': door(open=1, p1=[[0, 1], [.5, 0]], p2=[[0, 1], [.75, 0]])})
C('s23b', T('S23', 2.2), 'full_body', 'v4_door', 'sad', 'she follows quietly before the door shuts behind all three; RETURN TO START sign on the far side',
  'the leaves close behind her', [A('mina', [200], 'sad', 'walk', params={'toDx': -200}, alpha=[[0, 1], [.95, 1], [1.25, 0]])], setO={'door2': door(open=[[0, 1], [1.25, 1], [1.75, 0]], p1=0, p2=0)},
  g=[ui('label', .2, text='RETURN TO START', y=.47, size=34, style='tag', fg='#5CE1FF', bob=False, until=1.4)])

# ================================================================== 04 A VERY PROFITABLE MISTAKE 1:03-1:24
C('s24', T('S24'), 'chase_track', 'v4_tycoon', 'setup', 'track beside the conveyor: both Pips land on cash buttons, +$50 each', 'two +$50 tags pop off the buttons',
  [R('btn0', 'grin', 'jump', params={'h': 100}), CPY(2, 'btn1', 'grin', 'jump', params={'h': 100})],
  g=[ui('label', 1.4, text='+$50', y=.3, x=.36, size=56, color='#4CEB7A'), ui('label', 1.6, text='+$50', y=.3, x=.64, size=56, color='#4CEB7A')])
C('s25a', T('S25'), 'two_shot', 'v4_tycoon', 'reveal', 'two coins fly into the same wallet; Pip\'s eyes follow them', 'his eyes go wide as the wallet doubles',
  [R('btn0', 'curious', faces=[[1.2, 'jawdrop']]), CPY(2, 'btn1', 'grin', speaks=False)], v=[V('coins', at=.2, n=6)])
C('s25b', T('S25', 2.0), 'mcu', 'v4_tycoon', 'setup', 'Pip slowly turns toward a planter with a giant pink flower', 'his look slides to the flower and turns sly',
  [R('c', 'curious', faces=[[.4, 'scheme']], look=[1, 0])])
C('s26', T('S26'), 'two_shot', 'v4_tycoon', 'joke', 'Pip gently lifts the giant flower by its stem; the copy backs away', 'the flower rises to his nose',
  [R('l', 'scheme', 'reach'), CPY('pip2', 'r', 'worried', 'recoil')],
  setO={'props': [{'prop': 'planter', 'x': [[0, -80], [2.4, -160]], 'y': [[0, 0], [2.4, 120]], 'w': 300, 'opts': {'col': '#FF6FA8'}}]})
C('s27', T('S27'), 'group', 'v4_tycoon', 'power', 'ACHOO: both split at once; four Pips land together on the buttons', 'two clouds burst into four landing Pips',
  [R('ll', 'scream', 'recoil'), CPY(2, 'l', 'shock'), CPY(3, 'r', 'grin', 'jump', params={'h': 80}), CPY(4, 'rr', 'grin', 'jump', params={'h': 80})],
  v=[poof(0, 'pip3'), poof(.05, 'pip4'), V('shake', at=.03, amp=8)], fx18=SNEEZE,
  g=[ui('label', .9, text='+$200', y=.28, size=64, color='#4CEB7A')])
C('s28a', T('S28'), 'mcu', 'v4_tycoon', 'joke', 'Pip with three hundred in his eyes', 'his grin goes greedy',
  [R('c', 'grin', faces=[[.6, 'greedy']])])
C('s28b', T('S28', 1.6), 'screen_ui', 'v4_menu', 'reveal', 'the pet shop: BABY DRAGON $300; one tap; PURCHASED', 'the cursor taps Buy and the tag flips to PURCHASED',
  g=[ui('shopCard', 0, title='PET SHOP', name='Baby Dragon', kind='Pet', rarity='Legendary', price=300, currency='coin', buy=.9, w=.56, y=.5)])
C('s28c', T('S28', 3.0), 'insert_object', 'v4_tycoon', 'reveal', 'one dragon hatches from its egg on the counter', 'the shell cracks and a tiny purple dragon pops out',
  object={'prop': 'babyDragon', 'at': 'c', 'w': 220, 'frame': .45, 'opts': {'hatch': [[0, .2], [.9, 1]]}}, v=[V('sparks', at=.7, n=16)])
C('s29a', T('S29'), 'group', 'v4_tycoon', 'joke', 'MINE: four pairs of hands lunge for the same dragon', 'eight hands converge on it',
  [R('ll', 'yell', 'reach'), CPY(2, 'l', 'yell', 'reach'), CPY(3, 'r', 'yell', 'reach'), CPY(4, 'rr', 'yell', 'reach')],
  setO={'props': [{'prop': 'babyDragon', 'x': 0, 'y': 130, 'w': 150, 'opts': {'duck': [[0, 0], [.6, 1]], 'look': [[0, -1], [1, 1]]}}]})
C('s29b', T('S29', 1.6), 'insert_object', 'v4_tycoon', 'threat', 'the dragon ducks and sneezes a tiny flame onto a flower; pollen bursts toward a copy',
  'a flame puff, then a cloud of pollen', object={'prop': 'babyDragon', 'at': 'c', 'w': 220, 'frame': .45, 'opts': {'duck': 1, 'flame': [[0, 0], [.3, 1], [.8, 0]]}},
  v=[V('motes', n=26, color='#FFE27A')])
C('s30', T('S30'), 'two_shot', 'v4_tycoon', 'threat', 'Pip clamps a hand over his own mouth; behind him a bareheaded copy inhales', 'the copy\'s face winds up behind him',
  [R('l', 'worried', 'cover'), CPY(3, 'r', 'nervous', faces=[[.8, 'scream']], speaks=False)], hold=True)

# ================================================================== 05 THE COPIES CAN DO IT TOO 1:24-2:02
C('s31', T('S31'), 'group', 'v4_tycoon', 'escalation', 'the copy sneezes: four become eight with the original still in frame; the belt buckles',
  'four clouds burst and the conveyor sags', [R('c', 'shock', 'recoil')], v=[poof(0, r=300), V('shake', at=.04, amp=10)], fx18=SNEEZE,
  setO={'clones': clones(7, 'shock', y0=.8, y1=.86, x0=-760, x1=760, scale=.42, faces=['shock'])})
C('s32a', T('S32'), 'two_shot', 'v4_tycoon', 'joke', 'Pip points at the copy', 'his finger jabs at it', [R('l', 'angry', 'pointAt'), CPY(3, 'r', 'innocent')])
C('s32b', T('S32', 1.0), 'two_shot', 'v4_tycoon', 'joke', 'the copy points straight back', 'two fingers aim at each other', [R('l', 'angry', 'pointAt'), CPY(3, 'r', 'smug', 'pointAt')])
C('s33', T('S33'), 'group', 'v4_tycoon', 'threat', 'a red reflection crosses all eight faces; the dragon backs away', 'a red light sweeps left to right',
  [CPY('pip2', 'c', 'smug', 'shrugGrin')], fx18={'red': {'at': .6, 'dur': 1.6}},
  setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-760, x1=760, scale=.42, faces=['worried']),
        'props': [{'prop': 'babyDragon', 'x': [[0, 520], [2.5, 760]], 'y': 0, 'w': 130, 'opts': {'look': -1}}]})
C('s34a', T('S34'), 'ms', 'v4_tycoon', 'setup', 'tilt up from the conveyor to a red warning hologram above the tycoon', 'the frame rises to the warning',
  [R('c', 'worried')], g=[ui('notify', 1.0, text='DUPLICATE GLITCH DETECTED', kind='warn', y=.12)], fx18={'move': {'z': [[0, 1.5], [2.0, 1.0]], 'y': [[0, .7], [2.0, .5]]}})
C('s34b', T('S34', 2.4), 'wide_establish', 'v4_tycoon', 'premise', 'the warning reads ANY PIP SNEEZES = ALL PIPS DOUBLE over eight Pips', 'the rule stamps on under the banner',
  [R('c', 'shock')], g=[ui('ruleCard', 0, y=.24, n=1, title='DUPLICATE GLITCH', text='ANY PIP SNEEZES = ALL PIPS DOUBLE')],
  setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-760, x1=760, scale=.42, faces=['shock'])})
C('s35a', T('S35'), 'two_shot', 'v4_tycoon', 'setup', 'Mina taps the nearest copy\'s shoulder and looks him in the eye: Bless you!', 'her hand lands on his shoulder',
  [A('mina', 'l', 'determined', 'reach'), CPY(4, 'r', 'curious', speaks=False)])
C('s35b', T('S35', 1.8), 'mcu', 'v4_tycoon', 'reaction', 'his name tag flashes COPY; nothing changes', 'a red COPY tag blinks over his head',
  [CPY(4, 'c', 'blank', speaks=False)], g=[ui('label', .1, text='COPY', y=.14, size=58, color='#FF5A6E')])
C('s36a', T('S36'), 'group', 'v4_tycoon', 'joke', 'Where\'s my brother? the others all point in different directions', 'seven arms swing to seven directions',
  [A('mina', 'c', 'confused'), CPY(2, 'll', 'smug', 'point', flip=True), CPY(3, 'l', 'grin', 'pointAt'), CPY(4, 'r', 'smug', 'point'), CPY(5, 'rr', 'grin', 'pointAt', flip=True)])
C('s36b', T('S36', 2.0), 'screen_ui', 'v4_tycoon', 'premise', 'the cure, once, on the failed tag: SAY BLESS YOU FACE-TO-FACE WITH THE ORIGINAL', 'the cure line types onto the tag',
  g=[ui('ruleCard', 0, y=.34, n=2, title='TO END THE GLITCH', text='SAY "BLESS YOU" FACE-TO-FACE WITH THE ORIGINAL')])
C('s37', T('S37'), 'chase_track', 'v4_tycoon', 'threat', 'I\'m right... the conveyor carries Pip past the opening into the plaza; another Pip fills his place',
  'he slides out of frame on the belt', [R('c', 'panic', 'walk', params={'toDx': 700}), A('mina', 'll', 'curious', look=[-1, 0])])
C('s38', T('S38'), 'wide_establish', 'v4_plaza', 'threat', 'from the plaza: eight Pips stare at the planter rolling off the conveyor', 'the planter rolls to a stop at their feet',
  [R('c', 'worried')], setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-760, x1=760, scale=.42, faces=['worried']),
                               'props': [{'prop': 'planter', 'x': [[0, 900], [2.5, 260]], 'y': 0, 'w': 230, 'rot': [[0, .4], [2.5, 0]]}]})
C('s39a', T('S39'), 'ms', 'v4_plaza', 'setup', 'Pip lowers a clear glass dome over the bloom; everyone holds their breath', 'the dome comes down over the flower',
  [R('l', 'determined', 'reach')], setO={'props': [{'prop': 'planter', 'x': 220, 'y': 0, 'w': 230}, {'prop': 'glassDome', 'x': 220, 'y': [[0, 300], [1.6, 0]], 'w': 230}]})
C('s39b', T('S39', 2.2), 'insert_object', 'v4_plaza', 'joke', 'the baby dragon flutters down and lands on top of the dome', 'it lands and settles',
  object={'prop': 'glassDome', 'at': 'c', 'w': 240, 'frame': .4},
  setO={'props': [{'prop': 'planter', 'x': 0, 'y': 0, 'w': 240}, {'prop': 'babyDragon', 'x': 0, 'y': [[0, 420], [1.2, 228]], 'w': 160, 'opts': {'flap': 14}}]})
C('s40a', T('S40'), 'mcu', 'v4_plaza', 'payoff', 'There. Pip relaxes', 'his shoulders drop with relief', [R('c', 'relieved', 'deflate')], hold=True)
C('s40b', T('S40', 1.8), 'ms', 'v4_plaza', 'threat', 'a tiny green shoot cracks the pavement between his shoes', 'the shoot pushes up through the crack',
  [R('c', 'relieved', speaks=False)], setO={'props': [{'prop': 'giantFlower', 'x': 0, 'y': 0, 'w': [[0, 6], [1.2, 70]], 'front': True, 'opts': {'col': '#52D46B'}}]},
  fx18={'move': {'z': 2.0, 'y': .9}})
C('s41', T('S41'), 'wide_establish', 'v4_plaza_spring', 'reveal', 'the dome lifts on a rising stalk; small notice: SPRING UPDATE +10,000,000 FLOWERS', 'the stalk shoots up and flowers pop everywhere',
  [R('l', 'jawdrop')], g=[ui('toast', .2, title='SPRING UPDATE INSTALLED', text='+10,000,000 FLOWERS')],
  setO={'flowers': {'n': 170, 'y0': .62, 'y1': 1.02, 'scale': 44, 'grow': [[0, 0], [2.2, 1]]},
        'props': [{'prop': 'planter', 'x': 260, 'y': 0, 'w': [[0, 240], [2.2, 520]]}, {'prop': 'glassDome', 'x': 260, 'y': [[0, 0], [2.2, 420]], 'w': 240}]})
C('s42a', T('S42'), 'face_cu', 'v4_plaza_spring', 'shock', 'rack focus: Pip\'s terrified face sharp, the street soft', 'his face sharp, the background blurred',
  [R('c', 'panic')], setO={'bgBlur': 6})
C('s42b', T('S42', 1.5), 'face_cu', 'v4_plaza_spring', 'threat', 'focus racks past him to a whole street of flowers opening; every nose twitches', 'Pip goes soft as the flowers come sharp',
  [R('c', 'panic', blur=[[0, 0], [.8, 5]])], setO={'bgBlur': [[0, 6], [.8, 0]]})

# ================================================================== 06 THE CROWD SEPARATES THEM 2:02-2:38
C('s43a', T('S43'), 'ms', 'v4_plaza_spring', 'escalation', 'from a shop doorway: pollen rolls down the street; one sneeze makes 16', 'a pollen wave sweeps past and copies pop',
  [CPY(3, 'c', 'scream', 'recoil')], v=[V('motes', n=40, color='#FFE27A'), poof(.1, r=240)], fx18=SNEEZE,
  setO={'clones': clones(15, 'panic', y0=.72, y1=.86, x0=-1000, x1=1000, scale=.36, appear={'at': .1, 'from': 8, 'dur': .4})})
C('s43b', T('S43', 1.5), 'full_body', 'v4_plaza_spring', 'escalation', 'street level: two more sneezes, the count jumps to 64', 'two waves of copies pop in',
  [R('c', 'panic')], v=[poof(.2, r=260), poof(.8, r=260)], fx18={'flash': {'at': .2, 'k': .3}},
  setO={'clones': clones(63, 'panic', y0=.62, y1=.88, scale=.3, appear={'at': .2, 'from': 16, 'dur': .8})})
C('s44', T('S44'), 'crowd_ews', 'v4_plaza_spring', 'escalation', 'crane to a rooftop as a ripple of sneezes fills the street; the red hat moves through the crowd toward Mina',
  'the camera rises as the crowd floods every corner', [A('mina', 'rr', 'worried', 'reach')],
  setO={'clones': [clones(400, 'panic', y0=.46, y1=.66, scale=.13, p=.8, appear={'at': .2, 'from': 60, 'dur': 3.2}), clones(160, 'panic', y0=.68, y1=.92, scale=.27, real=[.3, .55], appear={'at': 0, 'from': 40, 'dur': 3})]},
  fx18={'move': {'z': [[0, 1.4], [4, 1.0]], 'y': [[0, .72], [4, .5]]}})
C('s45', T('S45'), 'screen_ui', 'v4_street_top', 'sad', 'straight down at 4,096: Mina and Pip reach across a river of copies; their fingers almost meet',
  'the gap between their hands closes to a finger-width', setO={'n': 260, 'flow': 140, 'real': {'x': .34, 'y': .5}, 'mina': {'x': .66, 'y': .46}, 'gap': [[0, 260], [3.2, 26]]}, hold=True)
C('s46', T('S46'), 'screen_ui', 'v4_street_top', 'threat', 'lag: the same reach repeats twice, the crowd stutters and pushes him back; CONNECTION UNSTABLE',
  'the reach replays, then the river drags him away', g=[ui('toast', .2, title='CONNECTION UNSTABLE', text='Lag 9,999 ms')],
  setO={'n': 320, 'flow': 220, 'lag': .8, 'real': {'x': [[0, .36], [1.4, .38], [4, .18]], 'y': .52}, 'mina': {'x': .66, 'y': .46}, 'gap': [[0, 40], [1.4, 26], [4, 420]]},
  fx18={'loop': {'a': .2, 'b': .9, 'n': 2}, 'glitch': [[0, .15], [1.6, .3], [2, 0]]}, hold=True)
C('s47a', T('S47'), 'ms', 'v4_plaza_spring', 'sad', 'Your hat! I can see your... a wave of identical heads blocks her view', 'a row of heads rises up in front of her face',
  [A('mina', 'c', 'worried', 'reach')], setO={'clones': clones(30, 'panic', y0=.9, y1=.98, x0=-900, x1=900, scale=.62, appear={'at': 1.6, 'from': 0, 'dur': .6})})
C('s47b', T('S47', 2.4), 'full_body', 'v4_plaza_spring', 'setup', 'Pip lands by the RETURN TO START portal', 'he stumbles out of the crowd onto the spawn pad',
  [R('c', 'shock', 'recoil')], g=[ui('label', .1, text='RETURN TO START', y=.16, size=40, color='#5CE1FF')], setO={'spawn': .5})
C('s48a', T('S48'), 'ms', 'v4_plaza_spring', 'reveal', 'a small EQUIPMENT FIXED notice appears beside Pip', 'the notice slides in and he looks at it',
  [R('c', 'curious', look=[1, -.4])], g=[ui('toast', .2, title='EQUIPMENT FIXED', text='UNEQUIP available')])
C('s48b', T('S48', 1.5), 'screen_ui', 'v4_menu', 'sad', 'his thumb hovers over the working UNEQUIP button', 'the cursor drifts toward UNEQUIP and stops',
  g=[ui('modal', 0, title='ACCESSORIES', text='Strawberry Hat (equipped)', buttons=[{'label': 'UNEQUIP', 'col': '#4CEB7A'}, {'label': 'CLOSE', 'col': '#9AA3B5'}], press={'i': 1, 't': 1.4}, w=.6, y=.42)])
C('s48c', T('S48', 3.2), 'mcu', 'v4_plaza_spring', 'payoff', 'he sees Mina\'s stitches, closes the menu and pulls the hat snug', 'his hands press the hat down firmly',
  [R('c', 'determined', 'adjustSpecs', hat={'kind': HAT, 'dy': [[0, -.06], [.6, .06], [1.2, 0]]})], v=[V('glow', r=260, color='#FFE9A8')], hold=True)
C('s49a', T('S49'), 'ms', 'v4_plaza_spring', 'setup', 'Mina! I\'ll save you a spot! He points back toward the obby', 'his arm shoots toward the obby',
  [R('c', 'determined', 'point')], setO={'clones': clones(40, 'panic', y0=.66, y1=.86, scale=.34)})
C('s49b', T('S49', 2.3), 'full_body', 'v4_plaza_spring', 'transition', 'he dives into the return portal', 'a blue beam swallows him',
  [R('c', 'determined', 'jump', params={'h': 140})], setO={'spawn': [[0, 0], [.6, 1]]}, v=[V('sparks', at=.6, n=20, colors=['#5CE1FF', '#FFFFFF'])])
C('s50a', T('S50'), 'ms', 'v4_plaza_spring', 'sad', 'A spot? Where? Mina tries to follow', 'she pushes forward through shoulders',
  [A('mina', 'c', 'confused', 'walk', params={'toDx': 140})], setO={'clones': clones(50, 'run', y0=.66, y1=.9, scale=.36, speed=260, dir=-1)})
C('s50b', T('S50', 2.2), 'full_body', 'v4_plaza_dusk', 'reveal', 'the crowd sweeps her past the portal; a pink spawn ring lights up in front of her', 'a pink ring flares on the ground',
  [A('mina', 'r', 'worried', 'recoil')], setO={'spawn': [[0, 0], [1, 1]], 'clones': clones(60, 'run', y0=.6, y1=.82, scale=.3, speed=260, dir=-1)}, v=[V('rings', at=.6, r=280, color='#FF7EB6')])
# the teaser shot, repeated exactly (counter hidden), Mina beside Mom this time
C('s51', T('S51'), 'ots', 'v4_plaza_dusk', 'shock', 'repeat of the teaser: over Mom\'s shoulder, a sea of Pips', 'the crowd turns toward her row by row',
  [CPY(2, 'c', 'curious'), A('mom', 'l', 'shock')], setO={'clones': clones(240, 'idle', y0=.5, y1=.82, scale=.28, turnAt=.3, turnSpread=.5)})
C('s52', T('S52'), 'crowd_ews', 'v4_plaza_dusk', 'joke', 'the same synchronized turn and WHAT; Mina is beside Mom this time', 'every head snaps toward Mom',
  [A('mom', 'l', 'jawdrop', 'recoil'), A('mina', 'r', 'worried')], setO={'clones': clones(260, 'shout', y0=.5, y1=.84, scale=.27, turnAt=.05, turnSpread=.08, faces=['yell', 'shock'])})

# ================================================================== 07 MOM'S TEST AND THE BAD FIX 2:38-3:18
C('s53a', T('S53'), 'group', 'v4_plaza_dusk', 'shock', 'three boys take Mom\'s hand', 'three hands grab hers',
  [A('mom', 'c', 'panic', 'reach'), CPY(2, 'l', 'grin', 'reach'), CPY(3, 'r', 'grin', 'reach'), CPY(4, 'll', 'grin', 'reach')], setO={'clones': clones(120, 'idle', y0=.6, y1=.8, scale=.27)})
C('s53b', T('S53', 1.6), 'two_shot', 'v4_plaza_dusk', 'payoff', 'Mina pulls her mother free', 'Mom stumbles back out of the grip',
  [A('mom', 'l', 'relieved', 'recoil'), A('mina', 'r', 'determined', 'reach')], setO={'clones': clones(80, 'idle', y0=.6, y1=.78, scale=.25)})
C('s54a', T('S54'), 'two_shot', 'v4_plaza_dusk', 'setup', 'Mom crouches to eye level with one boy: what did you have for breakfast?', 'she leans down to his height',
  [A('mom', 'l', 'suspicious', 'lean'), CPY(2, 'r', 'curious', speaks=False)])
C('s54b', T('S54', 2.4), 'crowd_ews', 'v4_plaza_dusk', 'setup', 'the entire square leans in', 'a thousand heads lean forward', [A('mom', 'c', 'suspicious', 'lean')],
  setO={'clones': clones(260, 'idle', y0=.5, y1=.84, scale=.27, faces=['curious'])}, fx18={'move': {'z': [[0, 1.0], [1.6, 1.12]]}})
C('s55a', T('S55'), 'crowd_ews', 'v4_plaza_dusk', 'joke', 'CEREAL! the whole square shouts', 'every arm shoots up',
  [A('mom', 'c', 'jawdrop')], setO={'clones': clones(260, 'shout', y0=.5, y1=.84, scale=.27, stain=True, faces=['yell'])}, v=[V('shake', at=.02, amp=10)])
C('s55b', T('S55', .9), 'chase_track', 'v4_plaza_dusk', 'joke', 'whip across identical cereal stains on identical shirts', 'stain after stain flies past',
  [CPY(2, 'c', 'grin')], transition='whip', setO={'clones': clones(40, 'idle', y0=.82, y1=.95, scale=.62, stain=True, faces=['grin'], sway=0)})
C('s55c', T('S55', 1.5), 'mcu', 'v4_plaza_dusk', 'joke', 'Mom looks at the cereal smear on her own sleeve', 'her eyes drop to her sleeve',
  [A('mom', 'c', 'disappointed', look=[0, 1])])
C('s56a', T('S56'), 'mcu', 'v4_plaza_dusk', 'reaction', 'Of course. Same memories. Mom wipes her sleeve', 'she rubs her forehead, defeated', [A('mom', 'c', 'disappointed', 'facepalm')])
C('s56b', T('S56', 2.2), 'full_body', 'v4_plaza_dusk', 'threat', 'a flower brushes a copy\'s nose; sneezes travel down the street', 'a chain of clouds pops down the row',
  [CPY(3, 'c', 'scream', 'recoil')], v=[poof(0, r=200)], setO={'clones': clones(60, 'panic', y0=.62, y1=.86, scale=.3, appear={'at': .3, 'from': 20, 'dur': 1.2})})
C('s57a', T('S57'), 'high_overview', 'v4_island', 'escalation', 'aerial pullback: buildings, streets and bridges vanish under a blue crowd; 1,073,741,824 once',
  'the camera pulls back over the whole island', [CPY(5, 'c', 'curious', speaks=False)],
  setO={'clones': [clones(900, 'idle', y0=.42, y1=.64, scale=.08, p=.6), clones(280, 'idle', y0=.66, y1=.94, scale=.22)]},
  fx18={'move': {'z': [[0, 1.4], [2.6, 1.0]]}})
C('s57b', T('S57', 2.9), 'full_body', 'v4_door', 'reveal', 'brief cut: a blue shoe lands on P1 at the quiet door, away from the crowd; face hidden', 'the shoe touches the pad and it glows green',
  [R(P1, 'determined', 'jump', params={'h': 60}, speaks=False)],
  setO={'door2': door(open=0, p1=[[0, 0], [.5, 1]], p2=0)}, fx18={'move': {'z': 3.3, 'y': .97, 'x': .48}})
C('s58a', T('S58'), 'ms', 'v4_plaza_dusk', 'setup', 'Dad spawns in: I can put every Pip in sleep mode', 'he cracks his knuckles and opens the panel',
  [A('dad', 'c', 'determined', 'typing')], setO={'clones': clones(80, 'idle', y0=.6, y1=.8, scale=.27)})
C('s58b', T('S58', 1.8), 'screen_ui', 'v4_menu', 'setup', 'the emergency panel: TARGET ALL PIPS, SLEEP MODE; Mina and her parents stay awake', 'the target line fills in',
  g=[ui('adminPanel', 0, title='EMERGENCY PANEL', y=.08, w=.62, h=.68, lines=[{'t': .1, 'text': '> TARGET: ALL PIPS'}, {'t': .7, 'text': '> EXCLUDE: MINA, MOM, DAD'}], cmds=['SLEEP MODE', 'KICK', 'BAN', 'RESET'], press={'i': 0, 't': 1.6})])
C('s59a', T('S59'), 'two_shot', 'v4_plaza_dusk', 'threat', 'Mom: do it before they sneeze again! Dad taps SLEEP', 'his finger stabs the panel',
  [A('mom', 'l', 'yell', 'point'), A('dad', 'r', 'determined', 'typing')], setO={'clones': clones(80, 'idle', y0=.6, y1=.8, scale=.27, faces=['nervous'])})
C('s59b', T('S59', 1.8), 'crowd_ews', 'v4_plaza_dusk', 'payoff', 'every copy freezes mid-inhale and the plaza sinks to twilight', 'the light drains to blue and eyes close',
  [A('dad', 'c', 'relieved')], setO={'clones': clones(280, 'sleep', y0=.5, y1=.86, scale=.26)}, fx18={'night': [[0, 0], [1.8, .85]]})
C('s60a', T('S60'), 'two_shot', 'v4_plaza_night', 'joke', 'There. Nobody\'s sneezing. a sleeping copy slumps against Dad; he catches him', 'the copy tips over into Dad\'s arms',
  [A('dad', 'l', 'happy', 'carry'), CPY(2, 'r', 'sleepy', 'lean', speaks=False)], setO={'clones': clones(60, 'sleep', y0=.64, y1=.88, scale=.36)})
C('s60b', T('S60', 1.8), 'mcu', 'v4_plaza_night', 'reaction', 'the counter reads PAUSED; Dad grins', 'a pause badge settles on the counter', [A('dad', 'c', 'smug')],
  g=[ui('label', 0, text='PAUSED', y=.17, size=50, color='#9AA3B5')])
C('s61a', T('S61'), 'two_shot', 'v4_plaza_night', 'threat', 'Mina points: Dad... what\'s that little clock?', 'her finger follows a small clock on screen',
  [A('mina', 'l', 'worried', 'pointAt'), A('dad', 'r', 'happy', faces=[[1.6, 'worried']])])
C('s61b', T('S61', 2.0), 'screen_ui', 'v4_menu', 'threat', 'the original player\'s tile: ORIGINAL PLAYER IDLE, AUTO-KICK IN 20:00, still connected', 'the warning blinks on the tile',
  g=[ui('modal', 0, title='ORIGINAL PLAYER IDLE', text='Still connected. AUTO-KICK IN 20:00', buttons=[{'label': 'AUTO-KICK 20:00', 'col': '#E8283F'}], w=.6, y=.44)])
C('s62a', T('S62'), 'mcu', 'v4_plaza_night', 'threat', 'Mom: if Pip gets kicked, the copies stay forever', 'her face hardens', [A('mom', 'c', 'worried')],
  g=[ui('label', 1.4, text='ORIGINAL LEAVES = COPIES STAY', y=.12, x=.58, size=54, color='#FF5A6E')])
C('s62b', T('S62', 2.2), 'crowd_ews', 'v4_plaza_night', 'sad', 'pull back: the family surrounded by endless sleeping Pips', 'the camera drifts back and the crowd never ends',
  [A('mom', 'l', 'worried'), A('mina', 'c', 'sad'), A('dad', 'r', 'worried')], setO={'clones': [clones(800, 'sleep', y0=.44, y1=.64, scale=.1, p=.7), clones(200, 'sleep', y0=.66, y1=.92, scale=.25)]},
  fx18={'move': {'z': [[0, 1.25], [1.8, 1.0]]}})
C('s63a', T('S63'), 'full_body', 'v4_tycoon_night', 'setup', 'Mina climbs onto the conveyor rail to scan the sleeping crowd', 'she jumps up onto the rail',
  [A('mina', 'c', 'worried', 'jump', params={'h': 140})], setO={'clones': clones(40, 'sleep', y0=.7, y1=.86, scale=.34)})
C('s63b', T('S63', 2.0), 'mcu', 'v4_tycoon_night', 'payoff', 'twenty minutes to find my brother: fear turns to determination', 'her worried face sets firm',
  [A('mina', 'c', 'worried', 'fist', faces=[[.8, 'determined']])])

# ================================================================== 08 HOW MINA FINDS HIM 3:18-3:35
C('s64a', T('S64'), 'chase_track', 'v4_tycoon_night', 'chase', 'Red! There! Mina tracks past sleeping Pips in the tycoon; 15:00', 'she runs past row after row',
  [A('mina', 'l', 'determined', 'run', params={'toDx': 520})], setO={'clones': clones(36, 'sleep', y0=.7, y1=.84, scale=.34)})
C('s64b', T('S64', 2.0), 'two_shot', 'v4_tycoon_night', 'joke', 'she lifts something red from a sleeping copy\'s head: a flower; his hair is bare', 'the red thing comes up in her hand as a flower',
  [A('mina', 'l', 'curious', 'reach'), CPY(2, 'r', 'sleepy', 'sit', speaks=False)],
  setO={'props': [{'prop': 'redFlower', 'x': [[0, 260], [1, 110]], 'y': [[0, 260], [1, 330]], 'w': 120}]})
C('s65a', T('S65'), 'wide_establish', 'v4_lava', 'chase', 'Seriously? 10:00 on the lava course; a red shape behind a platform', 'she hops across the platforms toward it',
  [A('mina', 'l', 'disappointed', 'run', params={'toDx': 300})], setO={'clones': clones(24, 'sleep', y0=.72, y1=.84, scale=.3),
                                                                      'props': [{'prop': 'babyDragon', 'x': 420, 'y': 0, 'w': 140, 'opts': {'look': -1}}]})
C('s65b', T('S65', 2.0), 'two_shot', 'v4_lava', 'reveal', 'it is the baby dragon; it tugs her cuff', 'the dragon pulls on her sleeve',
  [A('mina', 'l', 'curious', look=[1, .6])], setO={'props': [{'prop': 'babyDragon', 'x': [[0, 120], [1, 70]], 'y': 40, 'w': 150, 'opts': {'look': -1, 'flap': 12}}]})
C('s66a', T('S66'), 'wide_establish', 'v4_lava', 'reveal', '02:00: follow the dragon\'s gaze to a distant purple sign pulsing 1/2', 'the sign pulses in the distance',
  [A('mina', 'l', 'curious', look=[1, -.2])], g=[ui('label', .3, text='LAST DOOR  1/2', y=.3, x=.68, size=48, color='#C58BFF')],
  setO={'props': [{'prop': 'babyDragon', 'x': 0, 'y': 40, 'w': 120, 'opts': {'look': 1}}]})
C('s66b', T('S66', 2.4), 'two_shot', 'v4_door', 'sad', 'half-second memory: Pip blocking Mina\'s foot', 'the old block replays in warm faded light',
  [A('pip', P1, 'smug', 'stopPalm'), A('mina', [290], 'confused')], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'memory': True})
C('s67', T('S67'), 'ms', 'v4_plaza_spring', 'payoff', 'memory: I\'ll save you a spot! his pointing gesture, this time without the crowd', 'his arm points clearly back toward the obby',
  [R('c', 'determined', 'point')], fx18={'memory': True})
C('s68a', T('S68'), 'mcu', 'v4_lava', 'reveal', 'Mina looks from the sign down to her own shoe: player two', 'her eyes widen',
  [A('mina', 'c', 'curious', look=[0, 1], faces=[[1.0, 'jawdrop']])])
C('s68b', T('S68', 1.4), 'chase_track', 'v4_lava', 'chase', 'she sprints past the last obstacle', 'she leaps the last gap and lands',
  [A('mina', 'l', 'determined', 'run', params={'toDx': 640})])

# ================================================================== 09 HE KEPT IT 3:35-3:50
C('s69', T('S69'), 'wide_establish', 'v4_door_night', 'reveal', '00:48: low on the empty P2, focus past it to Pip asleep on P1; the white stitches catch warm light from the door',
  'focus slides from the empty pad to the sleeping boy', [R(P1, 'sleepy', 'sit', speaks=False, blur=[[0, 7], [1.3, 7], [2.5, 0]])], setO={'door2': door(open=0, p1=1, p2=0), 'bgBlur': [[0, 0], [1.3, 0], [2.5, 2.5]]},
  v=[V('glow', r=300, color='#FFD9A8', alpha=.45)], fx18={'move': {'z': [[0, 2.5], [1.2, 2.5], [3.4, 1.7]], 'y': [[0, .9], [1.2, .9], [3.4, .66]], 'x': [[0, .66], [1.2, .66], [3.4, .38]]}, 'night': 0.35}, hold=True)
C('s70', T('S70'), 'two_shot', 'v4_door_night', 'sad', '00:31: Mina kneels beside him without touching P2; the door stays closed', 'she sinks down beside him',
  [R(P1, 'sleepy', 'sit', speaks=False), A('mina', [-60], 'curious', 'sit')], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'night': 0.35}, hold=True)
C('s71a', T('S71'), 'mcu', 'v4_door_night', 'sad', '00:20: They fixed that button', 'she looks from the pad to his hat', [A('mina', 'c', {'eyes': 'open', 'brows': 'worried', 'mouth': 'small', 'lid': 'sad', 'lidK': .3}, look=[-1, .2])], fx18={'night': 0.35})
C('s71b', T('S71', 1.4), 'screen_ui', 'v4_menu', 'payoff', 'insert memory: his thumb closing the working menu', 'CLOSE presses in warm faded light',
  g=[ui('modal', 0, title='ACCESSORIES', text='Strawberry Hat (equipped)', buttons=[{'label': 'UNEQUIP', 'col': '#4CEB7A'}, {'label': 'CLOSE', 'col': '#9AA3B5'}], press={'i': 1, 't': .5}, w=.6, y=.42)],
  fx18={'memory': True})
C('s72a', T('S72'), 'two_shot', 'v4_door_night', 'payoff', '00:14: You kept my hat. her fingers trace the white stitches; a small smile', 'her hand rests on the hat and she smiles',
  [R(P1, 'sleepy', 'sit', speaks=False), A('mina', [-80], {'eyes': 'open', 'brows': 'worried', 'mouth': 'small', 'lid': 'sad', 'lidK': .3}, 'reach', faces=[[1.2, 'smile']])], setO={'door2': door(open=0, p1=1, p2=0)},
  v=[V('glow', r=260, color='#FFD9A8', alpha=.4)], fx18={'night': 0.35}, hold=True)
C('s72b', T('S72', 3.1), 'full_body', 'v4_door_night', 'transition', 'the exact sleeping sleeve from the teaser', 'the clock blinks on 00:10',
  [R(P1, 'sleepy', 'sit', speaks=False)], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'move': {'z': 3.1, 'y': .95, 'x': .5}, 'night': 0.35})

# ================================================================== 10 THE LAST TEN SECONDS 3:50-4:00
C('s73a', T('S73'), 'full_body', 'v4_door_night', 'threat', '00:10: the opening touch, repeated: Pip! Wake up!', 'her hand lands on his shoulder',
  [R(P1, 'sleepy', 'sit', speaks=False), A('mina', [-140], 'worried', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'move': {'z': 2.9, 'y': .95, 'x': .5}, 'night': 0.35})
C('s73b', T('S73', 1.1), 'two_shot', 'v4_door_night', 'reveal', 'his eyes open; the avatar stays idle on P1', 'sleepy eyes blink open',
  [R(P1, 'sleepy', 'sit', faces=[[.3, 'curious']], speaks=False), A('mina', [-60], 'worried', 'reach')], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'night': 0.35})
C('s74', T('S74'), 'mcu', 'v4_door_night', 'joke', '00:08: Don\'t tell anyone. he blushes and pulls the brim down; a pollen speck lands on his nose', 'the brim comes down and the speck lands',
  [R('c', {'eyes': 'open', 'brows': 'worried', 'mouth': 'smile', 'redface': True, 'lid': 'sad', 'lidK': .25}, 'adjustSpecs', hat={'kind': HAT, 'dy': [[0, 0], [.6, .14]]})], v=[V('motes', n=4, color='#FFE27A')], fx18={'night': 0.35})
C('s75a', T('S75'), 'giant_face', 'v4_door_night', 'threat', '00:06: extreme close-up of his twitching nose, ah... ah...', 'his nose wrinkles and his eyes squeeze',
  [R('c', 'nervous', faces=[[.7, 'scream']])], fx18={'move': {'z': 1.45, 'y': .68}, 'night': 0.35})
C('s75b', T('S75', 1.0), 'two_shot', 'v4_door_night', 'threat', 'his hand starts the same shushing gesture; Mina hesitates', 'his palm comes up toward her',
  [R(P1, 'nervous', 'stopPalm'), A('mina', [-40], 'worried')], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'night': 0.35})
C('s76', T('S76'), 'two_shot', 'v4_door_night', 'payoff', '00:04: Pip lowers his hand, turns to Mina and waits; both faces together', 'the hand comes down and he looks at her',
  [R(P1, 'nervous', 'deflate', look=[1, 0]), A('mina', [-40], 'worried', faces=[[.6, 'curious']])], setO={'door2': door(open=0, p1=1, p2=0)}, fx18={'night': 0.35})
C('s77', T('S77'), 'two_shot', 'v4_door_night', 'payoff', 'BLESS YOU! finished at exactly 00:02; the warning becomes SAFE; the sneeze dies away', 'the red clock flips to a green SAFE',
  [R(P1, 'nervous', faces=[[.8, 'relieved']], speaks=False), A('mina', [-40], 'yell', 'point')], setO={'door2': door(open=0, p1=1, p2=0)}, v=[V('sparks', at=.9, n=18)], fx18={'night': 0.35})
C('s78', T('S78'), 'two_shot', 'v4_door_warm', 'payoff', 'Thanks, Mina. his shoulders settle, eyes on her, as the first golden glow travels outward', 'a golden ring spreads from the two of them',
  [R(P1, 'relieved', 'deflate', look=[1, 0]), A('mina', [-40], 'smile')], setO={'door2': door(open=0, p1=1, p2=0)},
  fx18={'wave': {'at': .4, 'x': .45, 'y': .6, 'dur': 1.6}, 'night': [[0, 0.35], [1.6, 0]]}, hold=True)

# ================================================================== 11 PLAYER TWO 4:00-4:25.5
C('s79a', T('S79'), 'crowd_ews', 'v4_plaza', 'payoff', 'the golden wave sweeps the plaza; copies dissolve row by row', 'the crowd blinks away behind the wave',
  [A('mom', 'c', 'relieved')], setO={'clones': clones(300, 'idle', y0=.5, y1=.86, scale=.26, vanish={'at': .1, 'to': 0, 'dur': 1.2})}, fx18={'wave': {'at': 0, 'x': .1, 'y': .6, 'dur': 1.4}})
C('s79b', T('S79', 1.5), 'wide_establish', 'v4_tycoon', 'payoff', 'through the tycoon: the last copy waves goodbye from the conveyor and dissolves; the dragon fades into gold',
  'one copy waves, then he and the dragon fade', [CPY(2, 'c', 'happy', 'wave', alpha=[[0, 1], [1.6, 1], [2.2, 0]], speaks=False)],
  setO={'props': [{'prop': 'babyDragon', 'x': 400, 'y': 0, 'w': 140, 'opts': {'fade': [[0, 0], [1.8, 1]]}}]}, g=[ui('label', 1.8, text='-$300', y=.36, x=.74, size=58, color='#FF5A6E')])
C('s79c', T('S79', 3.8), 'wide_establish', 'v4_door_warm', 'setup', 'back at the door: it stays closed; Pip and Mina alone', 'the dust settles on the closed door',
  [R(P1, 'relieved'), A('mina', [-40], 'happy')], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True})
C('s80a', T('S80'), 'two_shot', 'v4_door_warm', 'sad', 'Your dragon\'s gone. Mina sees the empty pet slot', 'she glances at the slot',
  [R(P1, 'relieved', 'typing'), A('mina', [-40], 'curious')], g=[ui('toast', .2, title='PETS', text='Empty slot', y=.46)], setO={'door2': door(open=0, p1=1, p2=0)})
C('s80b', T('S80', 1.8), 'mcu', 'v4_door_warm', 'payoff', 'Pip closes the inventory without looking at it', 'he swipes it shut, eyes on her', [R('c', 'smile', look=[1, 0])])
C('s81', T('S81'), 'wide_establish', 'v4_door_warm', 'payoff', 'the earlier wide shot: Pip starts to raise his arm, and this time offers her his hand', 'the arm that blocked her opens into a hand',
  [R(P1, 'guilty', 'reach', faces=[[1.6, 'smile']]), A('mina', [290], 'curious')], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True}, hold=True)
C('s82', T('S82'), 'wide_establish', 'v4_door_warm', 'payoff', 'Still wanna be player two? both feet and both pads visible; Mina chooses', 'she looks at his hand, then the empty pad, then smiles',
  [R(P1, 'smile', 'reach'), A('mina', [380], 'curious', faces=[[1.2, 'smile']], look=[-1, 0])], setO={'door2': door(open=0, p1=1, p2=0)}, cap={'feet': True}, hold=True)
C('s83a', T('S83'), 'wide_establish', 'v4_door_warm', 'payoff', 'Only if I go first. she takes his hand and steps onto P2; the pad compresses and turns green', 'her foot presses P2 down and it goes green',
  [R(P1, 'laugh'), A('mina', P2, 'mischief', do=[[0, 'idle', {}], [.95, 'walk', {'toDx': -110}]], dx=110)],
  setO={'door2': door(open=[[0, 0], [1.75, 0], [3.2, 1]], p1=1, p2=[[0, 0], [1.5, 0], [1.6, 1]])}, cap={'feet': True}, hold=True)
C('s83b', T('S83', 3.2), 'wide_establish', 'v4_door_warm', 'payoff', 'the door opens and she pulls him through', 'Mina runs in towing her brother',
  [A('mina', P2, 'laugh', 'run', params={'toDx': -260}), R(P1, 'laugh', 'run', params={'toDx': 260})], setO={'door2': door(open=1, p1=0, p2=0)})
C('s84', T('S84'), 'chase_track', 'v4_tycoon_end', 'payoff', 'Deal. follow them from behind; a stray petal drifts onto Mina\'s nose; no counters', 'a petal floats onto her nose',
  [R('l', 'laugh', 'walk', params={'toDx': 300}), A('mina', 'r', 'happy', 'walk', params={'toDx': 300})],
  setO={'props': [{'prop': 'pollen', 'x': [[0, 600], [1.8, 320]], 'y': [[0, 420], [1.8, 300]], 'w': 7}]})
C('s85', T('S85'), 'two_shot', 'v4_tycoon_end', 'loop', 'Ah... ACHOO! a second Mina pops out sideways and catches the first, the way Mina caught Pip', 'the copy catches her mid-stumble',
  [A('mina', 'l', 'scream', 'recoil'), A('mina2', 'r', 'grin', 'reach', dx=-120, speaks=False, alpha=[[0, 0], [.89, 0], [.91, 1]])], v=[poof(.9, 'mina2', 190)], fx18={'flash': {'at': .9, 'k': .35}})
C('s86', T('S86'), 'group', 'v4_tycoon_end', 'loop', 'PLAYER THREE! both Minas reach for Pip\'s hands; he freezes', 'two Minas grab for him and his eyes go wide',
  [A('mina', 'll', 'happy', 'reach'), A('mina2', 'l', 'laugh', 'reach'), R('r', 'shock', faces=[[.8, 'jawdrop']])])
C('s87a', T('S87'), 'two_shot', 'v4_tycoon_end', 'loop', 'he spins to the original Mina: BLESS YOU!', 'he spins and shouts at her',
  [R('l', 'yell', 'turn'), A('mina', 'r', 'shock'), A('mina2', 'rr', 'grin', alpha=[[0, 1], [1.1, 1], [1.4, 0]], speaks=False)], v=[poof(1.2, 'mina2', 170)])
C('s87b', T('S87', 1.5), 'two_shot', 'v4_tycoon_end', 'loop', 'the copy has winked out; hold their relieved faces for the final half second', 'two relieved faces, then cut',
  [R('l', 'relieved'), A('mina', 'r', 'relieved')], hold=True)

# ------------------------------------------------------------------ HUD on the V4 clock (seconds)
PIPS = [[63.0, 2], [74.3, 4], [84.4, 8], [122.4, 16], [124.0, 32], [124.6, 64], [126.5, 128], [128.4, 256], [129.4, 4096], [134.6, 1048576], [171.4, 1073741824],
        [240.3, 1048576], [241.1, 1024], [241.9, 2], [242.6, 1]]
HUD = [
    {'fn': 'counter', 'from': 63.0, 'until': 175.0, 'step': True, 'hideDuring': [[154.0, 161.0]],
     'opts': {'label': 'TOTAL PIPS', 'icon': 'follower', 'x': .03, 'align': 'left', 'y': .07, 'scale': 1.6}, 'keys': {'value': [[t, v] for t, v in PIPS if t < 175]}},
    {'fn': 'label', 'from': 175.0, 'until': 240.0, 'opts': {'text': 'TOTAL PIPS  1.07B', 'x': .135, 'y': .065, 'size': 46, 'bob': False}},
    {'fn': 'label', 'from': 183.0, 'until': 240.0, 'opts': {'text': 'PAUSED', 'x': .31, 'y': .068, 'size': 32, 'col': '#B8C0D4', 'bob': False}},
    {'fn': 'counter', 'from': 240.0, 'until': 258.0, 'step': True,
     'opts': {'label': 'TOTAL PIPS', 'icon': 'follower', 'x': .03, 'align': 'left', 'y': .07, 'scale': 1.6}, 'keys': {'value': [[240.0, 1073741824]] + [[t, v] for t, v in PIPS if t >= 240]}},
    {'fn': 'counter', 'from': 63.0, 'until': 84.0, 'step': True,
     'opts': {'label': 'CASH', 'icon': 'coin', 'prefix': '$', 'x': .97, 'align': 'right', 'y': .07, 'scale': 1.5},
     'keys': {'value': [[63.0, 0], [64.6, 50], [64.8, 100], [74.4, 300], [77.9, 0]]}},
    # the teaser's flash-forward clock, then the real clock: 20:00 at 3:06, jumps only across visible cuts, real time from 3:50
    {'fn': 'timer', 'from': 11.0, 'until': T('S07', 2.2), 'opts': {'label': 'AUTO-KICK', 'secs': 10, 'rate': 0, 'fmt': 'mm:ss', 'x': .025, 'align': 'left', 'y': .075, 'urgent': True}},
    {'fn': 'timer', 'from': 186.0, 'until': 230.0, 'step': True,
     'opts': {'label': 'AUTO-KICK', 'rate': 0, 'fmt': 'mm:ss', 'x': .025, 'align': 'left', 'y': .165},
     'keys': {'secs': [[186.0, 1200], [198.0, 900], [202.0, 600], [206.0, 120], [215.0, 48], [219.0, 31], [223.0, 20], [226.0, 14]]}},
    {'fn': 'timer', 'from': 230.0, 'until': 238.13, 'opts': {'label': 'AUTO-KICK', 'secs': 10, 'rate': 1, 'fmt': 'mm:ss', 'x': .025, 'align': 'left', 'y': .165, 'urgent': True}},
    {'fn': 'label', 'from': 238.1, 'until': 241.0, 'opts': {'text': 'SAFE', 'style': 'tag', 'x': .085, 'y': .165, 'size': 62, 'fg': '#4CEB7A', 'bob': False}},
]
PLAN = {
    'schema': 'cp-studio/1', 'episode': 'long01_sneeze', 'format': 'long', 'version': 'V4',
    'v16': {'version': 16, 'acting': {}, 'framing': {}}, 'sound': 'off', 'end': 265.5,
    'structure': {'chapterCards': False, 'subscribeGag': False, 'rewind': False},
    'caption': {'maxWords': 3, 'maxChars': 16, 'size': 100,
                'colors': {'sneeze': '#FF7EB6', 'achoo': '#FF7EB6', 'hat': '#FF5A6E', 'two': '#5CE1FF', 'dragon': '#C58BFF', 'bless': '#FFD23F',
                           'billion': '#FF4D4D', 'spot': '#FFD23F', 'brother': '#FFD23F', 'sleep': '#5CB8FF'},
                'upper': ['achoo']},
    'hud': HUD, 'edit': {'lead': 0},
    'scenes': SCENES, 'cards': CARDS,
    'missing_parts': [
        {'part': 'back view of the cast', 'where': 's03, s51', 'need': 'the rig only faces the camera; "from behind Mom" is an over-the-shoulder shot, and the crowd turns from 3/4 heads to the camera'},
        {'part': 'kneel clip', 'where': 's54a, s70', 'need': 'no kneel or crouch clip: Mom leans, Mina sits'},
        {'part': 'high-five clip', 'where': 's22b', 'need': 'staged as a fist bump with a spark'},
        {'part': 'sound bed', 'where': 'whole video', 'need': 'voice only by studio rule; the competitor runs music and effects'},
    ],
}


def main():
    ids = [c['id'] for c in CARDS]
    assert len(ids) == len(set(ids)), 'duplicate ids'
    st = [c['start'] for c in CARDS]
    assert all(b > a for a, b in zip(st, st[1:])), [(CARDS[i]['id'], st[i]) for i in range(len(st) - 1) if st[i + 1] <= st[i]]
    json.dump(PLAN, open(os.path.join(EP, 'studio.json'), 'w'), indent=1)
    print(f'studio.json: {len(CARDS)} cards, {len(SCENES)} scenes, last start {st[-1]} s')


if __name__ == '__main__':
    main()
