#!/usr/bin/env python3
"""build_plan.py : writes reels/long01_sneeze/studio.json (scenes + cards + HUD) from the shot list below.

The shot list is the director's plan in one table: one card per shot, started on a spoken word ({line, word} of
script.json), so the same plan fits the draft voice and the ElevenLabs recording. Change the table, run this again.
Method copied from the 1,849 labelled competitor long-form shots (.work/long_study, see shot_plan.md); art is ours.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
EP = os.path.dirname(HERE)
HAT = 'strawberry'


def W(line, word=0):
    return {'line': line, 'word': word}


# ------------------------------------------------------------------ scenes
def world(sid, base, brief, redress=None, **o):
    s = {'id': sid, 'kind': 'base', 'base': 'v18world', 'brief': brief, 'options': dict(world=base, **o)}
    if redress: s['redress_of'] = redress
    return s


DOOR = dict(below='lava', stage='STAGE 99', move=.25)
SCENES = [
    world('s18_door', 'obby', 'The last door of the hardest obby: a two-player gate over lava, pads P1 and P2.', **DOOR),
    world('s18_door_night', 'obby', 'The same door at night: Pip asleep on P1, P2 empty.', redress='s18_door', time='night', **DOOR),
    world('s18_door_dawn', 'obby', 'The same door at sunrise: the payoff and the loop.', redress='s18_door', time='morning', **DOOR),
    world('s18_tycoon', 'tycoon', 'Behind the door: a money tycoon that pays per player.', title="PIP'S TYCOON", item='gem', cash=50,
          buttons=[['+1 DROPPER', 50, '#4CEB7A'], ['UPGRADE', 250, '#FFB627'], ['DRAGON', 9999, '#C58BFF']]),
    world('s18_tycoon_night', 'tycoon', 'The tycoon at night, full of sleeping copies.', redress='s18_tycoon', time='night', title="PIP'S TYCOON", item='gem', cash=9999999),
    world('s18_garden', 'skyIsland', 'A floating flower island: the giant flower that makes Pip sneeze.', time='morning', rays=.6,
          flowers={'n': 70, 'y0': .7, 'y1': .97, 'scale': 38}),
    world('s18_island_night', 'skyIsland', 'The whole map at night, copies asleep everywhere.', redress='s18_garden', time='night'),
    world('s18_glitch', 'voidServer', 'The server breaks: the duplicate glitch.', glitch=.45, sign='DUPLICATE GLITCH', players=8),
    world('s18_park', 'patchPark', 'The lobby: where the copies fill the server.', time='afternoon'),
    world('s18_park_spring', 'patchPark', 'Spring update: ten million flowers in the lobby.', redress='s18_park', time='morning',
          flowers={'n': 90, 'y0': .64, 'y1': .98, 'scale': 38, 'grow': 1}),
    world('s18_park_evening', 'patchPark', 'Sunset lobby: a billion of you, Mom and Dad join.', redress='s18_park', time='evening'),
    world('s18_park_night', 'patchPark', 'Night lobby: everyone AFK, the 20-minute countdown.', redress='s18_park', time='night'),
    world('s18_park_dawn', 'patchPark', 'Sunrise lobby: the copies pop away.', redress='s18_park', time='morning'),
    world('s18_lava', 'lava', 'The lava island at night: sleeping copies, Mina searching.', time='night'),
    {'id': 's18_maths', 'kind': 'backdrop', 'style': 'grid', 'colors': ['#24318F', '#0E1440'], 'brief': 'The maths: big doubling numbers.'},
    {'id': 's18_menu', 'kind': 'backdrop', 'style': 'dots', 'colors': ['#5B3FD6', '#2D1E8A'], 'brief': 'Game menus over a soft purple field (gift, avatar).'},
    {'id': 's18_maths2', 'kind': 'backdrop', 'style': 'burst', 'colors': ['#FF9A3D', '#C2410C'], 'brief': 'The maths, louder: a million.'},
    {'id': 's18_maths3', 'kind': 'backdrop', 'style': 'dots', 'colors': ['#1F7A5A', '#0B3B2C'], 'brief': 'The maths against Earth.'},
    {'id': 's18_burst', 'kind': 'backdrop', 'style': 'burst', 'colors': ['#FF6FA8', '#B8162F'], 'brief': 'Showcase: the worst hat ever.'},
    {'id': 's18_homework', 'kind': 'room', 'style': 'v15', 'palette': 'dreamy_bedroom', 'brief': 'Subscribe gag: a copy doing your homework.',
     'wall': {'pattern': 'stars'}, 'band': {'kind': 'none'}, 'floor': {'kind': 'plain'}, 'light': {'window': [-330, 760], 'a': .45},
     'back': [{'part': 'v_window', 'x': -330, 'y': 760, 'w': 360, 'h': 440, 'curtain': '@fabric', 'view': 'street'},
              {'part': 'v_poster', 'x': 120, 'y': 880, 'w': 200, 'h': 260, 'kind': 'rocket', 'title': 'A+'},
              {'part': 'v_shelf', 'x': 380, 'y': 700, 'w': 300, 'items': ['books', 'plant']},
              {'part': 'v_clock', 'x': -60, 'y': 1000, 'w': 110}],
     'mid': [{'part': 'v_bookcase', 'x': 560, 'z': .1}],
     'front': [{'part': 'v_desk', 'x': 0, 'w': 900, 'h': 260, 'dy': 40, 'items': ['books', 'laptop', 'pencils']}],
     'spots': {'desk': [0]}},
    {'id': 's18_snacks', 'kind': 'room', 'style': 'v15', 'palette': 'sunny_kitchen', 'brief': 'Subscribe gag: the copy that eats your snacks.',
     'wall': {'pattern': 'dots'}, 'band': {'kind': 'tile', 'h': 330}, 'floor': {'kind': 'checker'}, 'light': {'window': [330, 700], 'a': .5},
     'back': [{'part': 'v_cabinets', 'x': -170, 'y': 1060, 'w': 760, 'h': 290},
              {'part': 'v_window', 'x': 330, 'y': 690, 'w': 360, 'h': 440, 'curtain': '@fabric', 'sillPlant': True},
              {'part': 'v_clock', 'x': -410, 'y': 700, 'w': 110},
              {'part': 'v_shelf', 'x': -180, 'y': 590, 'w': 330, 'items': ['jar', 'plant']}],
     'mid': [{'part': 'v_fridge', 'x': -560, 'z': .08}],
     'front': [{'part': 'v_counter', 'x': 0, 'w': 1400, 'h': 750, 'dy': 630, 'doors': 6, 'items': ['fruit', 'jar', 'mug']}],
     'spots': {'counter': [0]}},
]

# ------------------------------------------------------------------ cast helpers
def P(id='pip', at='c', face='happy', clip=None, hat=False, faces=None, **kw):
    m = {'id': id, 'at': at, 'face': face}
    if clip: m['clip'] = clip
    if hat: m['hat'] = HAT
    if faces: m['faces'] = faces
    m.update(kw); return m


def R(at='c', face='happy', clip=None, **kw):            # the real Pip (wears the hat), speaking id
    return P('pip', at, face, clip, True, **kw)


def Rq(at='c', face='happy', clip=None, **kw):           # the real Pip while a copy speaks (silent id)
    return P('pip2', at, face, clip, True, **kw)


def CP_(k, at, face='grin', clip=None, **kw):            # a copy (no hat); k = 2..9, or 'pip' when the copy speaks
    return P(k if isinstance(k, str) else f'pip{k}', at, face, clip, False, **kw)


def clones(n, mood='idle', y0=.6, y1=.84, x0=-1300, x1=1300, scale=.32, real=None, **kw):
    c = dict(n=n, mood=mood, y0=y0, y1=y1, x0=x0, x1=x1, scale=scale)
    if real: c['real'] = real
    c.update(kw); return c


# graphics / vfx helpers
def word(text, at=.08, style='yellow', y=.22, size=124, **kw): return dict(type='word', text=text, at=at, style=style, y=y, size=size, **kw)
def sym(kind, at=.1, who=None): g = dict(type='symbol', kind=kind, at=at); g.update({'who': who} if who else {}); return g
def ui(fn, at=0, **opts): return dict(type='ui', fn=fn, at=at, opts=opts)
def chapter(n, sub): return ui('dayCard', 0, day=n, title='CHAPTER', sub=sub, style='plate', dots=7, today=n, y=.13)
def poof(at=0, who=None, r=170, k=.9): v = dict(type='poof', at=at, r=r, k=k); v.update({'who': who} if who else {}); return v
def V(t, **kw): return dict(type=t, **kw)
SNEEZE_FX = {'flash': {'at': .05, 'k': .5}}

CARDS = []


def C(cid, ref, tpl, place, purpose, picture, change, cast=None, g=None, v=None, **kw):
    c = {'id': cid, 'start': ref, 'template': tpl, 'place': place, 'purpose': purpose, 'picture': picture, 'change': change}
    if cast: c['cast'] = cast
    if g: c['graphics'] = g
    if v: c['vfx'] = v
    c.update(kw)
    # V18 stability: suppress mid-sentence zoom punches unless card explicitly marks hit=True
    if c.get('hit') is not True and 'punch' not in c:
        c['punch'] = False
    # V18 calm camera: hold steady on close-ups, reveals, dialogues & emotional beats (target ~55-62 % push)
    if 'camera' not in c and (tpl in ('two_shot', 'face_cu', 'mcu') or purpose in ('sad', 'setup', 'reaction')):
        if len(CARDS) % 2 == 0 or tpl == 'face_cu':
            c['camera'] = {'push': 0}
    if tpl == 'two_shot' and 'cap' not in c:
        c['cap'] = {'y': .815}
    if not c.get('vfx') and not c.get('fx18') and tpl in ('wide_establish', 'high_overview', 'crowd_ews', 'group', 'full_body') and len(CARDS) % 2 == 0:
        c['vfx'] = [V('motes', n=14, color='#FFF4C2')]
    CARDS.append(c)


CROWD_E = clones(160, 'shout', y0=.58, y1=.84, scale=.28, real=[.62, .7], realFace='grin')

# ================================================================== 0:00 HOOK (H) lines 0-7: the flash-forward
C('h01', 0, 'face_cu', 's18_park', 'hook', 'Pip fills the frame, nose twitching, eyes crossing', 'his face scrunches toward a sneeze',
  [R('c', 'nervous', faces=[[.5, 'jawdrop']])], v=[V('speedLines', kind='radial', alpha=.35)], camera={'push': 0})
C('h02', W(0, 3), 'face_cu', 's18_park', 'hook', 'ACHOO: Pip sneezes straight at the camera', 'the sneeze blasts, the face snaps to scream',
  [R('c', 'scream', 'recoil')], [word('ACHOO!', style='pink', y=.15, size=106)], [poof(.05, r=220), V('shake', at=.05, amp=12)], fx18=SNEEZE_FX, hit=True)
C('h03', W(0, 6), 'two_shot', 's18_park', 'premise', 'a second Pip pops out of the cloud beside him', 'the copy lands and grins back at him',
  [R('l', 'shock'), CP_(2, 'r', 'grin', 'wave')], [ui('label', .1, text='x2', y=.16, size=64)], [poof(0, 'pip2', r=200)])
C('h04', W(0, 9), 'wide_establish', 's18_park', 'premise', 'the lobby with two Pips on the spawn pad', 'the camera pushes in on the pair',
  [R('l', 'grin'), CP_(2, 'r', 'grin')], [word('ROBLOX', style='blue', y=.2)])
C('h05', W(1, 3), 'group', 's18_park', 'escalation', 'both Pips sneeze together and two more pop out', 'four Pips stand where two were',
  [R('ll', 'scream'), CP_(2, 'l', 'scream'), CP_(3, 'r', 'grin'), CP_(4, 'rr', 'grin')], [word('x4', style='yellow', y=.18)],
  [poof(0, 'pip3', r=180), poof(.06, 'pip4', r=180)], fx18=SNEEZE_FX)
C('h06', W(2, 1), 'crowd_ews', 's18_park_evening', 'escalation', 'sunset: the whole lobby packed with Pips', 'the crowd bounces as the camera pulls out',
  [R('c', 'grin')], [ui('toast', .3, title='SERVER FULL', text='4,096 / 4,096 players')], setO={'clones': CROWD_E}, camera={'push': -0.025}, transition='whip')
C('h07', W(2, 6), 'high_overview', 's18_park_evening', 'escalation', 'from above, Pips to the horizon', 'rows of Pips jump in waves',
  [R('c', 'laugh')], [word('YOU', style='blue')], setO={'clones': [clones(180, 'cheer', y0=.5, y1=.66, scale=.16, p=.8), clones(60, 'cheer', y0=.68, y1=.86, scale=.34, real=[.4, .5])]}, camera={'push': -0.02})
C('h08', W(3, 0), 'ms', 's18_park_evening', 'shock', 'Mom stands in the middle of a sea of Pips', 'she spins round, every face is the same',
  [P('mom', 'c', 'shock', 'tremble')], setO={'clones': clones(140, 'idle', y0=.6, y1=.88, scale=.34, real=[.2, .8])})
C('h09', W(3, 5), 'mcu', 's18_park_evening', 'shock', 'Mom close, eyes darting', 'her face drops to worried',
  [P('mom', 'c', 'worried', faces=[[.3, 'panic']])], [sym('question')], setO={'clones': clones(60, 'idle', y0=.7, y1=.9, scale=.4)})
C('h10', W(4, 0), 'crowd_ews', 's18_park_evening', 'joke', 'every Pip shouts ME at once', 'a thousand arms shoot up',
  [P('mom', 'c', 'jawdrop')], [word('ME!', style='red', size=170)], [V('shake', at=.02, amp=14)],
  setO={'clones': clones(260, 'shout', y0=.55, y1=.88, scale=.3, real=[.7, .6])})
C('h11', W(5, 0), 'high_overview', 's18_park_night', 'premise', 'night lobby, the camera glides over the crowd', 'one Pip in the crowd glows for a frame',
  [R('c', 'smug')], [ui('label', .2, text='ONLY 1 IS REAL', y=.15, size=56)], setO={'clones': clones(300, 'idle', y0=.52, y1=.88, scale=.24, real=[.55, .55])})
C('h12', W(5, 6), 'ms', 's18_park_night', 'reveal', 'the real Pip among copies, a ring pulses round him', 'the ring tightens on his hat',
  [R('c', 'smug', 'hips')], v=[V('rings', at=.1, r=300, color='#FFD23F'), V('glow', r=420, color='#FFE9A8')],
  setO={'clones': clones(60, 'idle', y0=.64, y1=.86, scale=.38)})
C('h13', W(6, 3), 'showcase', 's18_burst', 'joke', 'the strawberry hat spins on a pink burst', 'the hat pops in and wobbles',
  object={'prop': 'strawberryHat', 'w': 200}, g=[word('WORST HAT EVER', style='red', y=.18, size=96)], v=[V('sparks', at=.1)])
C('h14', W(6, 5), 'face_cu', 's18_park_night', 'joke', 'Pip under the hat, proud of it', 'his smile slides to a smug wink',
  [R('c', 'smug', faces=[[.5, 'smugmax']])], [sym('sparkles')])
C('h15', W(7, 0), 'crowd_ews', 's18_park_night', 'premise', 'the crowd at night with a big countdown above it', 'the countdown ticks and flashes red',
  [R('c', 'determined')], [ui('timer', 0, secs=10, rate=1, style='big', y=.3, urgent=10)],
  setO={'clones': clones(280, 'idle', y0=.55, y1=.88, scale=.26, real=[.35, .7])})
C('h16', W(7, 5), 'crowd_ews', 's18_park_night', 'transition', 'the whole picture rewinds like a tape', 'scenes scrub backwards into the obby',
  [R('c', 'shock')], fx18={'rewind': 1, 'glitch': .5}, transition='glitch',
  setO={'clones': clones(280, 'run', y0=.55, y1=.88, scale=.26, dir=-1, speed=900)})

# ================================================================== 0:21 CHAPTER 1: THE LAST DOOR (L: relatability)
DOOR_CLOSED = {'open': 0, 'p1': 1, 'p2': 0}
C('a01', W(8, 0), 'wide_establish', 's18_door', 'setup', 'the last door over the lava, Pip alone on pad P1', 'the camera pushes toward the locked gate',
  [P('pip', 'l', 'disappointed', 'idle')], [chapter(1, 'THE LAST DOOR')], setO={'door2': DOOR_CLOSED})
C('a02', W(8, 5), 'full_body', 's18_door', 'setup', 'Pip shoves the gate with both hands', 'the gate does not move, he slides back',
  [P('pip', 'c', 'determined', 'reach')], [word('LOCKED', style='red')], setO={'door2': {'open': 0, 'p1': 0, 'p2': 0}})
C('a03', W(8, 8), 'ms', 's18_door', 'setup', 'Pip under the stage sign: STAGE 99 of 99', 'his shoulders slump',
  [P('pip', 'c', 'sad', 'deflate')], [ui('label', .1, text='STAGE 99 / 99', y=.14, size=52)], setO={'door2': DOOR_CLOSED})
C('a04', W(9, 2), 'full_body', 's18_door', 'setup', 'the two pads: P1 green under Pip, P2 red and empty', 'P2 blinks red',
  [P('pip', 'l', 'curious', 'point')], [ui('label', .1, text='2 PLAYERS NEEDED', y=.16, size=56)], setO={'door2': {'open': 0, 'p1': 1, 'p2': [[0, 0], [.4, 0]]}})
C('a05', W(9, 5), 'mcu', 's18_door', 'reaction', 'Pip alone, sighing', 'a sweat drop slides down',
  [P('pip', 'c', 'disappointed')], [sym('sweat')])
C('a06', W(10, 0), 'ms', 's18_door', 'setup', 'Mina spawns beside him, waving', 'she pops in with sparkles and bounces',
  [P('mina', 'r', 'happy', 'wave')], [ui('toast', .1, title='MinaStar joined', text='Player 2?')], [V('sparks', at=.02)], setO={'door2': DOOR_CLOSED})
C('a07', W(11, 0), 'two_shot', 's18_door', 'joke', 'Pip holds up a palm at Mina', 'Mina\'s smile drops',
  [P('pip', 'l', 'smug', 'stopPalm'), P('mina', 'r', 'happy', faces=[[.5, 'sad']])], setO={'door2': DOOR_CLOSED})
C('a08', W(11, 4), 'mcu', 's18_door', 'reaction', 'Mina, hurt, under a NOOB label', 'her lip wobbles',
  [P('mina', 'c', 'sad')], [ui('label', .05, text='NOOB', y=.16, size=60, color='#9AA3B5')])
C('a09', W(12, 1), 'two_shot', 's18_door', 'setup', 'Mina holds out a gift box', 'Pip leans in, suspicious',
  [P('pip', 'l', 'suspicious', 'cross'), P('mina', 'r', 'happy', 'present')], setO={'door2': DOOR_CLOSED})
C('a10', W(12, 4), 'screen_ui', 's18_menu', 'setup', 'a gift popup: MinaStar sent you a present', 'the cursor clicks ACCEPT',
  g=[ui('modal', 0, title='MinaStar sent you a gift!', text='Strawberry Hat', buttons=[{'label': 'ACCEPT', 'col': '#4CEB7A'}, {'label': 'DECLINE', 'col': '#FF5A6E'}], press={'i': 0, 't': .9})])
C('a11', W(13, 1), 'ms', 's18_door', 'reveal', 'the strawberry hat lands on Pip\'s head', 'a poof, and the hat is on',
  [R('c', 'shock')], [ui('toast', .2, title='EQUIPPED', text='Strawberry Hat')], [poof(0, r=150, k=.1)])
C('a12', W(13, 6), 'mcu', 's18_door', 'setup', 'Mina beams, hands on her cheeks', 'hearts float up',
  [P('mina', 'c', 'love', 'cheeks')], [sym('hearts')])
C('a13', W(14, 0), 'face_cu', 's18_door', 'joke', 'Pip under the hat, disgusted', 'his face curdles to angry',
  [R('c', 'suspicious', faces=[[.5, 'angry']])])
C('a14', W(14, 3), 'ms', 's18_door', 'joke', 'Pip yanks at the hat, it will not come off', 'he tugs, the hat bounces back',
  [R('c', 'angry', 'reach')], [word('UGH!', style='green')])
C('a15', W(15, 3), 'screen_ui', 's18_menu', 'joke', 'the avatar menu: UNEQUIP is greyed out', 'the cursor clicks, an error shakes',
  g=[ui('modal', 0, title='Avatar', text='Strawberry Hat (equipped)', buttons=[{'label': 'UNEQUIP', 'col': '#9AA3B5'}], press={'i': 0, 't': .5}),
     ui('toast', 1.0, title='ERROR', text='Unequip is broken today')])
C('a16', W(15, 6), 'mcu', 's18_door', 'reaction', 'Pip, stuck with the hat', 'his jaw drops',
  [R('c', 'shock', faces=[[.3, 'jawdrop']])], [word('BROKEN!', style='red')])
C('a17', W(16, 0), 'group', 's18_door', 'joke', 'Mom\'s giant face fills the sky, shouting down', 'the kids flinch and look up',
  [R('l', 'shock', 'recoil'), P('mina', 'r', 'worried')], [ui('timer', 0, secs=300, rate=1, label='DINNER', y=.08)],
  setO={'door2': DOOR_CLOSED, 'skyFace': {'id': 'mom', 'face': 'yell', 'x': .5, 'y': .27, 's': 4.0}})
C('a18', W(17, 4), 'two_shot', 's18_door', 'setup', 'Pip turns his back on Mina', 'Mina\'s face falls',
  [R('l', 'smug', 'cross'), P('mina', 'r', 'sad')], setO={'door2': DOOR_CLOSED})
C('a19', W(17, 6), 'mcu', 's18_door', 'setup', 'Pip dreams of a second him', 'a thought bubble pops: 2 x ME',
  [R('c', 'scheme')], [ui('thought', .1, x=.62, y=.3, text='2 x ME!', side='right')])
C('a20', W(18, 1), 'face_cu', 's18_door', 'hook', 'Pip\'s nose fills the frame, twitching', 'the nose wiggles, pollen glows round it',
  [R('c', 'curious', faces=[[.6, 'nervous']])], v=[V('motes', n=18, color='#FFF4C2')], camera={'push': 0})
C('a21', W(19, 0), 'face_cu', 's18_door', 'escalation', 'Pip winds up the sneeze', 'his head tips back, eyes squeeze',
  [R('c', 'nervous', faces=[[.6, 'scream']])], v=[V('speedLines', kind='radial', alpha=.4)])
C('a22', W(19, 2), 'full_body', 's18_door', 'power', 'ACHOO: the blast knocks Pip back on his pad', 'a cloud bursts beside him',
  [R('l', 'scream', 'recoil'), CP_(2, 'r', 'grin')], [word('ACHOO!', style='pink', y=.15, size=110)], [poof(0, 'pip2', r=230), V('shake', at=.04, amp=12)],
  fx18=SNEEZE_FX, hit=True, setO={'door2': {'open': 0, 'p1': 1, 'p2': 1}})
C('a23', W(20, 0), 'mcu', 's18_door', 'setup', 'Mina starts to say bless you', 'Pip\'s hand cuts her off',
  [P('mina', 'c', 'happy', 'wave')])
C('a24', W(21, 0), 'two_shot', 's18_door', 'joke', 'Pip shushes Mina without looking', 'Mina shrinks back',
  [R('l', 'angry', 'stopPalm'), P('mina', 'r', 'embarrassed')])
C('a25', W(22, 0), 'two_shot', 's18_door', 'reveal', 'a second Pip on pad P2, shushing too', 'the copy copies the palm',
  [CP_('pip', 'r', 'smug', 'stopPalm'), Rq('l', 'angry', 'stopPalm')], [word('WE?', style='blue', at=.9)], setO={'door2': {'open': 0, 'p1': 1, 'p2': 1}})
C('a26', W(23, 0), 'face_cu', 's18_door', 'shock', 'the real Pip does a double take', 'his eyes go huge',
  [R('c', 'confused', faces=[[.3, 'jawdrop']])], [sym('exclaim')])

# ================================================================== 0:57 CHAPTER 2: TWO OF YOU
DOOR_BOTH = {'open': 0, 'p1': 1, 'p2': 1}
C('b01', W(24, 0), 'two_shot', 's18_door', 'reveal', 'two identical Pips, only one with the hat', 'they copy each other\'s cheer',
  [R('l', 'grin', 'cheer'), CP_(2, 'r', 'grin', 'cheer')], [chapter(2, 'TWO OF YOU')], setO={'door2': DOOR_BOTH})
C('b02', W(25, 0), 'two_shot', 's18_door', 'payoff', 'one Pip on each pad, both pads green', 'the lamps on the gate turn green',
  [R('l', 'determined'), CP_(2, 'r', 'determined')], setO={'door2': DOOR_BOTH})
C('b03', W(25, 4), 'full_body', 's18_door', 'payoff', 'the gate slides open on golden light', 'the leaves part, light pours out',
  [R('l', 'laugh', 'cheer'), CP_(2, 'r', 'grin', 'cheer')], [word('OPEN!', style='green')], [V('sparks', at=.6, n=30)],
  setO={'door2': {'open': [[0, 0], [1.0, 1]], 'p1': 1, 'p2': 1}})
C('b04', W(26, 0), 'mcu', 's18_door', 'joke', 'Pip taps his nose, proud', 'he grins wider on each word',
  [R('c', 'grin', 'point')], [word('BEST NOSE', style='yellow', at=.2)])
C('b05', W(26, 2), 'two_shot', 's18_door', 'joke', 'the two Pips fist-bump', 'their fists meet with a spark',
  [R('l', 'laugh', 'fist'), CP_(2, 'r', 'laugh', 'fist')], v=[V('sparks', at=.3, n=14)], setO={'door2': {'open': 1, 'p1': 1, 'p2': 1}})
C('b06', W(27, 3), 'wide_establish', 's18_tycoon', 'reveal', 'behind the door: a glittering money tycoon', 'droppers start and gems roll down the belt',
  [R('l', 'jawdrop'), CP_(2, 'r', 'grin')], [word('TYCOON', style='green', y=.2)], transition='whip')
C('b07', W(28, 0), 'two_shot', 's18_tycoon', 'setup', 'each Pip stands on a cash button', 'both buttons sink, cash ticks up',
  [R('btn0', 'grin'), CP_(2, 'btn1', 'grin')], setO={'press': 0})
C('b08', W(28, 4), 'screen_ui', 's18_tycoon', 'escalation', 'the cash board doubles', 'the number rolls from 50 to 100',
  g=[ui('counter', 0, big=True, y=.38, w=.6, label='CASH', icon='coin', value=[[0, 50], [.25, 100]], gold=True)], v=[V('coins', at=.25, n=12)])
C('b09', W(29, 0), 'mcu', 's18_tycoon', 'joke', 'Pip with money in his eyes', 'his grin goes greedy',
  [R('c', 'greedy', faces=[[.4, 'greed']])], [sym('sparkles')])
C('b10', W(29, 2), 'two_shot', 's18_tycoon', 'joke', 'both Pips rub their hands, scheming', 'they lean in together',
  [R('l', 'scheme', 'gloat'), CP_(2, 'r', 'scheme', 'gloat')])
C('b11', W(30, 1), 'wide_establish', 's18_garden', 'setup', 'a floating island of flowers, one flower taller than Pip', 'Pip charges at it',
  [R('l', 'determined', 'run', params={'toDx': 260})], v=[V('motes', n=16, color='#FFE27A')], object={'prop': 'giantFlower', 'at': 'r', 'w': 420, 'opts': {'col': '#FF6FA8'}})
C('b12', W(30, 6), 'ms', 's18_garden', 'joke', 'Pip buries his face in the giant flower', 'pollen puffs out round his head',
  [R('c', 'cheeks', 'reach')], allow={'props-face': 'his face is buried in the flower on purpose'}, object={'prop': 'giantFlower', 'at': 'c', 'dx': 120, 'w': 380, 'opts': {'col': '#FF6FA8'}},
  v=[V('motes', n=30, color='#FFE27A')])
C('b13', W(31, 1), 'group', 's18_garden', 'power', 'ACHOO: two Pips become four', 'two clouds burst and two more stand up',
  [R('ll', 'scream', 'recoil'), CP_(2, 'l', 'grin'), CP_(3, 'r', 'grin', 'cheer'), CP_(4, 'rr', 'grin', 'cheer')], [word('ACHOO!', style='pink')],
  [poof(0, 'pip3'), poof(.05, 'pip4'), V('shake', at=.03, amp=12)], fx18=SNEEZE_FX)
C('b14', W(32, 0), 'group', 's18_tycoon', 'escalation', 'four Pips on four buttons', 'they cheer in a wave',
  [R('ll', 'laugh', 'cheer'), CP_(2, 'l', 'laugh', 'cheer'), CP_(3, 'r', 'laugh', 'cheer'), CP_(4, 'rr', 'laugh', 'cheer')])
C('b15', W(32, 3), 'screen_ui', 's18_tycoon', 'escalation', 'the cash board: x4', 'the counter rolls to 400 and turns gold',
  g=[ui('counter', 0, big=True, y=.38, w=.6, label='CASH (x4)', icon='coin', value=[[0, 100], [.25, 400]], gold=True)], v=[V('coins', at=.25, n=18)])
C('b16', W(33, 1), 'screen_ui', 's18_tycoon', 'joke', 'the shop: BABY DRAGON, Buy', 'the cursor clicks Buy, Purchased pops',
  g=[ui('shopCard', 0, title='Buy Pet', name='Baby Dragon', kind='Pet', rarity='Legendary', price=9999, currency='coin', buy=.7)])
C('b17', W(33, 4), 'group', 's18_tycoon', 'joke', 'all four Pips reach for the shop at once', 'four greedy faces lunge',
  [R('ll', 'scheme', 'reach'), CP_(2, 'l', 'yell', 'reach'), CP_(3, 'r', 'scheme', 'reach'), CP_(4, 'rr', 'yell', 'reach')], [word('MINE!', style='orange')])
C('b18', W(34, 0), 'group', 's18_tycoon', 'threat', 'Mom\'s giant face in the sky, squinting at the screen', 'the four Pips freeze mid-grab',
  [R('ll', 'shock'), CP_(2, 'l', 'shock'), CP_(3, 'r', 'shock'), CP_(4, 'rr', 'shock')],
  setO={'skyFace': {'id': 'mom', 'face': 'suspicious', 'x': .5, 'y': .26, 's': 4.0}})
C('b19', W(34, 3), 'group', 's18_tycoon', 'reaction', 'four Pips act innocent in a row', 'four sweat drops drip together',
  [R('ll', 'nervous', 'innocent'), CP_(2, 'l', 'nervous', 'innocent'), CP_(3, 'r', 'nervous', 'innocent'), CP_(4, 'rr', 'nervous', 'innocent')], [sym('sweat')])
C('b20', W(35, 0), 'mcu', 's18_tycoon', 'joke', 'the real Pip winks at the sky', 'a smug wink',
  [R('c', 'smug', faces=[[.3, 'wink']])], [word('TEAMWORK', style='blue', size=100)])

# ================================================================== 1:24 CHAPTER 3: THE GLITCH (rehook)
C('c01', W(36, 0), 'group', 's18_tycoon', 'setup', 'four Pips dancing on a pile of gems', 'the dance stops dead',
  [R('ll', 'laugh', 'dance'), CP_(2, 'l', 'laugh', 'dance'), CP_(3, 'r', 'laugh', 'dance'), CP_(4, 'rr', 'laugh', 'dance')], [chapter(3, 'THE GLITCH')])
C('c02', W(36, 3), 'mcu', 's18_tycoon', 'threat', 'one copy\'s nose twitches', 'his eyes cross',
  [CP_(3, 'c', 'nervous', faces=[[.5, 'scream']])], v=[V('speedLines', kind='radial', alpha=.3)])
C('c03', W(37, 0), 'ms', 's18_tycoon', 'power', 'the copy sneezes', 'a cloud bursts and the screen jolts',
  [CP_('pip', 'c', 'scream', 'recoil')], [word('ACHOO!', style='pink')], [poof(.02, r=200), V('shake', at=.03, amp=12)], fx18=SNEEZE_FX)
C('c04', W(38, 0), 'two_shot', 's18_tycoon', 'shock', 'the real Pip points at the sneezing copy', 'he scowls, the copy shrugs',
  [R('l', 'angry', 'pointAt'), CP_(3, 'r', 'innocent', 'shrug')])
C('c05', W(39, 0), 'group', 's18_tycoon', 'escalation', 'eight Pips, packed shoulder to shoulder', 'four new clouds clear',
  [R('c', 'shock')], [word('8', style='yellow', size=170)], [poof(0, r=260)],
  setO={'clones': clones(7, 'idle', y0=.82, y1=.86, x0=-760, x1=760, scale=.42)})
C('c06', W(40, 1), 'screen_ui', 's18_glitch', 'threat', 'a red system warning drops over a breaking world', 'the banner pulses red, the picture glitches',
  g=[ui('notify', 0, text='DUPLICATE GLITCH DETECTED', kind='warn', y=.2)], fx18={'glitch': .5})
C('c07', W(41, 0), 'ms', 's18_glitch', 'threat', 'eight Pips on a cracked baseplate in the void', 'blocks break away under them',
  [R('c', 'worried')], setO={'clones': clones(7, 'panic', y0=.8, y1=.86, x0=-800, x1=800, scale=.4)}, fx18={'glitch': .12}, allow={'vfx-face': 'the glitch tears across the frame on purpose'})
C('c08', W(41, 2), 'screen_ui', 's18_glitch', 'premise', 'RULE 1: one sneeze doubles every copy', 'the rule card stamps down',
  g=[ui('ruleCard', 0, y=.4, n=1, title='RULE #1', text='ONE SNEEZE DOUBLES EVERY COPY')], hold=True)
C('c09', W(42, 3), 'screen_ui', 's18_glitch', 'premise', 'RULE 2: the real player needs a bless you', 'the second card stamps on top',
  g=[ui('ruleCard', 0, y=.4, n=2, title='RULE #2', text='ONLY A BLESS YOU FOR THE REAL PLAYER STOPS IT')])
C('c10', W(42, 8), 'two_shot', 's18_glitch', 'sad', 'Pip turns to Mina, guilty', 'he rubs his neck, she looks away',
  [R('l', 'guilty', 'innocent'), P('mina', 'r', 'disappointed', 'cross')], cap={'y': .825}, camera={'push': 0})
C('c11', W(43, 0), 'mcu', 's18_glitch', 'sad', 'Mina, arms crossed, eyes wet', 'a tear wells',
  [P('mina', 'c', 'sad')], [sym('tears')])
C('c12', W(43, 3), 'ms', 's18_glitch', 'reaction', 'Pip shrinks under the hat', 'his shoulders drop',
  [R('c', 'guilty', 'deflate')])

# ================================================================== 1:44 THE MATHS (wow moment)
C('d01', W(44, 0), 'screen_ui', 's18_maths', 'threat', 'a dark grid and one number: 8', 'the 8 throbs',
  g=[ui('counter', 0, big=True, y=.4, w=.62, label='COPIES', icon='follower', value=8)])
C('d02', W(45, 0), 'group', 's18_glitch', 'threat', 'eight Pips, eight noses', 'every nose twitches at once',
  [R('c', 'nervous')], setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-800, x1=800, scale=.42, faces=['nervous'])})
C('d03', W(45, 4), 'face_cu', 's18_glitch', 'threat', 'one copy\'s nose up close', 'the nostrils flare',
  [CP_(5, 'c', 'nervous', faces=[[.4, 'scream']])], camera={'push': 0})
C('d04', W(46, 0), 'screen_ui', 's18_maths', 'escalation', '10 SNEEZES: the number snaps to 1,024', 'the counter lands on 1,024',
  g=[ui('counter', 0, big=True, y=.38, w=.64, label='10 SNEEZES', icon='follower', value=[[0, 8], [.18, 1024]], gold=True)])
C('d05', W(47, 0), 'crowd_ews', 's18_park', 'escalation', '20 SNEEZES: a million Pips fill the lobby under the number', 'the crowd swells as the number lands on a million',
  [R('c', 'jawdrop')], [ui('counter', 0, big=True, y=.22, w=.54, label='20 SNEEZES', icon='follower', value=[[0, 1024], [.18, 1048576]], gold=True)],
  setO={'clones': [clones(260, 'idle', y0=.46, y1=.64, scale=.11, p=.7), clones(100, 'cheer', y0=.66, y1=.86, scale=.25, appear={'at': 0, 'from': 20, 'dur': .5})]}, camera={'push': -0.02})
C('d06', W(48, 0), 'screen_ui', 's18_maths3', 'reveal', '33 SNEEZES: 8,589,934,592', 'the counter slams to over eight billion',
  g=[ui('counter', 0, big=True, y=.38, w=.68, label='33 SNEEZES', icon='follower', value=[[0, 1048576], [.18, 8589934592]], gold=True)], v=[V('sparks', at=.2, n=30)])
C('d07', W(48, 6), 'high_overview', 's18_glitch', 'reveal', 'eight Pips stare up at the number, EARTH 8.3 billion below it', 'the Earth tag drops in below',
  [R('c', 'jawdrop')], setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-800, x1=800, scale=.42, faces=['shock'])},
  g=[ui('counter', 0, big=True, y=.2, w=.58, label='COPIES OF YOU', icon='follower', value=8589934592),
     ui('label', .2, text='EVERYONE ON EARTH: 8.3 BILLION', y=.35, size=54, color='#4CEB7A')])
C('d08', W(49, 0), 'group', 's18_glitch', 'joke', 'eight Pips puff their cheeks, holding their breath', 'eight faces go red',
  [R('c', 'blank', 'cheeks')], [word('HOLD IT!', style='red')], setO={'clones': clones(7, 'idle', y0=.8, y1=.86, x0=-800, x1=800, scale=.42, faces=['blank'])})
C('d09', W(49, 3), 'ms', 's18_glitch', 'joke', 'the real Pip throws up a palm: no flowers', 'his face hardens',
  [R('c', 'determined', 'stopPalm')], [word('NO FLOWERS!', style='red', size=100)])

# ================================================================== 1:59 CHAPTER 4: SPRING UPDATE (the fix fails)
C('e01', W(50, 0), 'wide_establish', 's18_park', 'setup', 'eight Pips frozen in the lobby, cheeks puffed', 'a timer counts the quiet minute',
  [R('c', 'blank', 'cheeks')], [chapter(4, 'SPRING UPDATE'), ui('timer', 0, secs=0, up=True, rate=30, label='NO SNEEZES', y=.08)],
  setO={'clones': clones(7, 'idle', y0=.76, y1=.84, x0=-900, x1=900, scale=.4, faces=['blank'])})
C('e02', W(51, 2), 'screen_ui', 's18_park', 'threat', 'a loading bar: UPDATING', 'the bar fills',
  g=[ui('loading', 0, progress={'from': 0, 'to': 1, 't0': 0, 't1': 1.2}, title='New update!', full=False)])
C('e03', W(52, 0), 'wide_establish', 's18_park_spring', 'threat', 'flowers burst up all over the lobby', 'thousands of flowers pop out of the ground',
  [R('c', 'jawdrop')], [word('SPRING UPDATE!', style='pink', size=104, y=.16)], setO={'flowers': {'n': 90, 'y0': .64, 'y1': .98, 'scale': 38, 'grow': [[0, 0], [1.2, 1]]},
  'clones': clones(7, 'idle', y0=.76, y1=.84, x0=-900, x1=900, scale=.4, faces=['shock'])}, transition='whip')
C('e04', W(52, 2), 'high_overview', 's18_park_spring', 'threat', 'from above: flowers to the horizon', 'the camera drifts over the field',
  [R('c', 'shock')], [ui('label', .1, text='+10,000,000 FLOWERS', y=.15, size=56, color='#FF6FA8')])
C('e05', W(53, 0), 'face_cu', 's18_park_spring', 'shock', 'Pip, pollen on his nose', 'panic, then the scream starts',
  [R('c', 'panic', faces=[[.6, 'scream']])], [sym('sweat')])
C('e06', W(54, 0), 'group', 's18_park_spring', 'escalation', 'SIXTEEN: Pips sneeze in a chain', 'clouds pop along the row',
  [R('c', 'scream')], [word('16', style='yellow', size=170)], fx18=SNEEZE_FX,
  setO={'clones': clones(15, 'panic', y0=.7, y1=.84, x0=-1000, x1=1000, scale=.38, appear={'at': 0, 'from': 7, 'dur': .4})})
C('e07', W(54, 1), 'full_body', 's18_park_spring', 'escalation', 'SIXTY-FOUR: the lobby fills', 'rows of Pips pop in behind',
  [R('c', 'scream')], [word('64', style='orange', size=170)],
  setO={'clones': clones(63, 'panic', y0=.6, y1=.86, scale=.32, appear={'at': 0, 'from': 15, 'dur': .5}, real=None)})
C('e08', W(54, 2), 'crowd_ews', 's18_park_spring', 'escalation', 'TWO HUNDRED FIFTY-SIX: a wall of Pips', 'the wall grows to the back fence',
  [R('c', 'panic')], [word('256', style='red', size=170)],
  setO={'clones': clones(255, 'panic', y0=.52, y1=.86, scale=.26, appear={'at': 0, 'from': 63, 'dur': .7})})
C('e09', W(55, 0), 'high_overview', 's18_park_spring', 'escalation', 'four thousand Pips from above', 'the crowd ripples like a field',
  [R('c', 'shock')], setO={'clones': [clones(420, 'cheer', y0=.45, y1=.64, scale=.13, p=.8), clones(120, 'cheer', y0=.66, y1=.9, scale=.3, real=[.48, .5])]})
C('e10', W(55, 3), 'screen_ui', 's18_park_spring', 'reveal', 'SERVER FULL', 'the toast slides in, the player list fills',
  g=[ui('toast', 0, title='SERVER FULL', text='4,096 / 4,096 players'),
     ui('players', .2, title='Players', stat='', list=['Pip', 'Pip', 'Pip', 'Pip', 'Pip', 'Pip', 'Pip', 'Pip'], count=4096)])
C('e11', W(56, 3), 'ms', 's18_park_spring', 'joke', 'the real Pip shrugs in a sea of himself', 'he grins at the camera',
  [R('c', 'grin', 'shrugGrin')], setO={'clones': clones(60, 'idle', y0=.64, y1=.86, scale=.36)})
C('e12', W(57, 0), 'screen_ui', 's18_park_spring', 'joke', 'the leaderboard: Pip, Pip, Pip', 'rows slide in one by one',
  g=[ui('players', 0, title='Leaderboard', stat='Cash', list=[{'name': 'Pip', 'val': '1st', 'you': True}, {'name': 'Pip', 'val': '2nd'}, {'name': 'Pip', 'val': '3rd'},
     {'name': 'Pip', 'val': '4th'}, {'name': 'Pip', 'val': '5th'}], x=.5, w=.36, y=.18, rows=5)])
C('e13', W(57, 5), 'mcu', 's18_park_spring', 'joke', 'copy number one gloats', 'he flexes',
  [CP_(2, 'c', 'smugmax', 'gloat')], [ui('label', 0, text='#1', y=.14, size=72, color='#FFD23F')])
C('e14', W(58, 0), 'ms', 's18_park_spring', 'joke', 'copy number two gloats the same way', 'the same flex, one beat later',
  [CP_(3, 'c', 'smug', 'gloat')], [ui('label', 0, text='#2', y=.14, size=72, color='#C9D2DE')])
C('e15', W(58, 3), 'face_cu', 's18_park_spring', 'joke', 'copy number three, also gloating', 'a third identical flex',
  [CP_(4, 'c', 'smug', 'gloat')], [ui('label', 0, text='#3', y=.14, size=72, color='#E8955A')])
C('e16', W(59, 0), 'ms', 's18_park_spring', 'joke', 'the real Pip cheers, the crowd cheers with him', 'confetti bursts',
  [R('c', 'starry', 'victory')], v=[V('confetti', at=.2)], setO={'clones': clones(70, 'cheer', y0=.64, y1=.86, scale=.36)})
C('e17', W(60, 3), 'crowd_ews', 's18_park_spring', 'escalation', 'a MILLION Pips: the crowd fills the whole map', 'the camera pulls back and back',
  [R('c', 'shock')], [word('1,000,000', style='yellow', size=120, y=.16)],
  setO={'clones': [clones(320, 'idle', y0=.46, y1=.64, scale=.11, p=.7), clones(130, 'idle', y0=.66, y1=.86, scale=.26, real=[.3, .6])]}, camera={'push': -0.025})
C('e18', W(61, 0), 'ms', 's18_park_spring', 'joke', 'the real Pip stuck mid-step, stuttering', 'the picture freezes and jumps',
  [R('c', 'confused', 'run')], [ui('label', 0, text='LAG 9,999 ms', y=.13, size=60, color='#FF5A6E')], fx18={'glitch': .55}, allow={'vfx-face': 'lag glitch on purpose'})
C('e19', W(62, 0), 'two_shot', 's18_park_spring', 'joke', 'a copy yells the answer in his face', 'the real Pip leans back',
  [CP_('pip', 'r', 'yell', 'point'), Rq('l', 'confused', 'recoil')], fx18={'glitch': .25}, allow={'vfx-face': 'lag glitch on purpose'})

# ================================================================== 2:30 SUBSCRIBE GAG (about 57 %)
C('f01', W(63, 0), 'ms', 's18_homework', 'cta', 'in a real bedroom, a Pip copy does homework at a desk', 'his pencil flies across the page',
  [CP_(2, 'desk', 'determined', 'think')], [word('QUICK BREAK', style='blue', size=88, y=.12)], transition='whip', camera={'push': 0})
C('f02', W(63, 2), 'screen_ui', 's18_homework', 'cta', 'the subscribe button gets pressed', 'it flips to SUBSCRIBED',
  g=[dict(type='subscribe', y=.5, press=.5)])
C('f03', W(63, 6), 'mcu', 's18_homework', 'cta', 'the copy holds up finished homework', 'he grins, an A+ pops',
  [CP_(2, 'desk', 'grin', 'present')], [ui('label', .2, text='A+', y=.2, size=90, color='#4CEB7A')])
C('f04', W(64, 0), 'ms', 's18_snacks', 'cta', 'in a kitchen, another copy raids the snacks', 'his cheeks balloon',
  [CP_(3, 'counter', 'happy', 'cheeks')], [sym('hearts')])
C('f05', W(64, 6), 'split_screen', 's18_homework', 'joke', 'split: homework copy vs snack copy', 'VS slams between them',
  split=[{'place': 's18_homework', 'cast': [CP_(2, 'desk', 'determined', 'think')]}, {'place': 's18_snacks', 'cast': [CP_(3, 'counter', 'happy', 'cheeks')]}],
  cast=[CP_(2, 'desk', 'determined'), CP_(3, 'counter', 'happy')])

# ================================================================== 2:38 CHAPTER 5: LOST IN THE CROWD (stakes get personal)
RUN = clones(240, 'run', y0=.56, y1=.88, scale=.3, real=[.7, .62], dir=1, speed=260)
C('g01', W(65, 2), 'crowd_ews', 's18_park_evening', 'threat', 'the crowd surges and sweeps the real Pip along', 'the hat bobs away across the frame',
  [P('mina', 'll', 'worried')], [chapter(5, 'LOST IN THE CROWD')], setO={'clones': RUN})
C('g02', W(65, 5), 'ms', 's18_park_evening', 'threat', 'the real Pip shoved between copies', 'he tumbles out of shot',
  [R('c', 'panic', 'scared')], setO={'clones': clones(60, 'run', y0=.66, y1=.88, scale=.4, speed=320)})
C('g03', W(66, 0), 'ms', 's18_park_evening', 'sad', 'Mina alone at the edge of the crowd, calling', 'she cups her hands',
  [P('mina', 'c', 'worried', 'cheeks')], setO={'clones': clones(40, 'idle', y0=.62, y1=.8, scale=.3)})
C('g04', W(67, 0), 'crowd_ews', 's18_park_evening', 'joke', 'a thousand Pips answer ME', 'every arm shoots up',
  [P('mina', 'c', 'shock')], [word('ME!', style='red', size=170)], [V('shake', at=.02, amp=12)], setO={'clones': clones(260, 'shout', y0=.55, y1=.88, scale=.3, real=[.15, .75])})
C('g05', W(68, 1), 'wide_establish', 's18_park_evening', 'reveal', 'a spawn beam: Mom joins the game', 'Mom drops in on the beam',
  [P('mom', 'c', 'determined', 'hips'), P('mina', 'r', 'relieved')], [ui('toast', .2, title='Mom joined the game', text='Player 1,048,577')],
  setO={'spawn': [[0, 1], [1.2, 0]], 'clones': clones(120, 'idle', y0=.6, y1=.8, scale=.28)})
C('g06', W(69, 0), 'ms', 's18_park_evening', 'setup', 'Mom, hands on hips, the interrogation face', 'one eyebrow goes up',
  [P('mom', 'c', 'suspicious', 'hips')])
C('g07', W(69, 7), 'two_shot', 's18_park_evening', 'setup', 'Mom and Mina face the crowd', 'Mina nods: good question',
  [P('mom', 'l', 'determined', 'point'), P('mina', 'r', 'curious', 'nod')], setO={'clones': clones(60, 'idle', y0=.62, y1=.8, scale=.3)}, cap={'y': .825}, camera={'push': 0})
C('g08', W(70, 0), 'crowd_ews', 's18_park_evening', 'joke', 'CEREAL! a million voices', 'the crowd jumps as one',
  [P('mom', 'c', 'jawdrop')], [word('CEREAL!', style='yellow', size=140, y=.18)], setO={'clones': clones(180, 'shout', y0=.56, y1=.84, scale=.28, real=[.82, .5])})
C('g09', W(71, 0), 'two_shot', 's18_park_evening', 'reaction', 'Mom facepalms, Mina sags', 'two sighs at once',
  [P('mom', 'l', 'disappointed', 'facepalm'), P('mina', 'r', 'sad', 'deflate')], setO={'clones': clones(60, 'idle', y0=.62, y1=.8, scale=.3)}, hold=True, cap={'y': .825}, camera={'push': 0})
C('g10', W(72, 3), 'crowd_ews', 's18_park_evening', 'escalation', 'A BILLION: Pips to the edge of the world', 'the camera rises over the crowd',
  [P('mom', 'c', 'panic')], [word('1,000,000,000', style='red', size=104, y=.16)],
  setO={'clones': [clones(360, 'idle', y0=.46, y1=.64, scale=.1, p=.6), clones(130, 'idle', y0=.66, y1=.86, scale=.25, real=[.6, .4])]}, camera={'push': -0.025})
C('g11', W(73, 0), 'screen_ui', 's18_maths2', 'threat', 'the counter: 1,073,741,824, three sneezes from the end', 'three red sneeze icons appear',
  g=[ui('counter', 0, big=True, y=.38, w=.68, label='COPIES OF YOU', icon='follower', value=1073741824), ui('label', .3, text='3 MORE SNEEZES', y=.6, size=60, color='#FF5A6E')])
C('g12', W(73, 5), 'high_overview', 's18_park_evening', 'threat', 'YOU 8.6 BILLION vs EARTH 8.3 BILLION over a sea of Pips', 'the YOU number overtakes the EARTH tag',
  [P('mom', 'c', 'shock')], [ui('counter', 0, big=True, y=.16, w=.58, label='YOU', icon='follower', value=[[0, 1073741824], [.22, 8589934592]], gold=True),
     ui('label', .2, text='EARTH: 8,300,000,000', y=.31, size=54, color='#4CEB7A')],
  setO={'clones': [clones(320, 'idle', y0=.46, y1=.64, scale=.1, p=.6), clones(120, 'idle', y0=.66, y1=.86, scale=.25, real=[.45, .5])]}, camera={'push': -0.02})

# ================================================================== 2:58 CHAPTER 6: GO AFK (false win, then rehook)
C('h01b', W(74, 0), 'ms', 's18_park_evening', 'reveal', 'Dad spawns in with a finger in the air', 'a lightbulb pops over his head',
  [P('dad', 'c', 'curious', 'point')], [chapter(6, 'GO AFK'), sym('bulb')], [V('sparks', at=.05)])
C('h02b', W(74, 1), 'two_shot', 's18_park_evening', 'setup', 'Dad explains to Mom', 'a fact card slides in',
  [P('dad', 'l', 'determined', 'point'), P('mom', 'r', 'curious')], [ui('toast', .3, title='REAL FACT', text='You can\'t sneeze while asleep')])
C('h03b', W(75, 0), 'mcu', 's18_park_evening', 'setup', 'Mom gives the order', 'she points at the crowd',
  [P('mom', 'c', 'determined', 'point')])
C('h04b', W(75, 4), 'crowd_ews', 's18_park_night', 'payoff', 'night falls, a billion Pips lie down', 'zzz rises over the crowd',
  [P('mom', 'c', 'relieved')], setO={'clones': clones(300, 'sleep', y0=.55, y1=.88, scale=.26, real=[.5, .7])}, transition='dip')
C('h05b', W(76, 3), 'ms', 's18_park_night', 'payoff', 'copies asleep in a pile, snoring', 'their eyes close one by one',
  [CP_(2, 'c', 'sleepy', 'idle')], [sym('zzz', who='pip2')], setO={'clones': clones(50, 'sleep', y0=.66, y1=.88, scale=.4)})
C('h06b', W(76, 7), 'screen_ui', 's18_park_night', 'payoff', 'the copy counter freezes: PAUSED', 'the number stops rolling and goes grey',
  g=[ui('counter', 0, big=True, y=.4, w=.62, label='PAUSED', icon='follower', value=1073741824, col='#5B6478')])
C('h07b', W(77, 0), 'two_shot', 's18_park_night', 'joke', 'Dad cheers, Mom sighs with relief', 'Dad does a tiny dance',
  [P('dad', 'l', 'laugh', 'dance'), P('mom', 'r', 'relieved')])
C('h08b', W(78, 0), 'ms', 's18_park_night', 'threat', 'Mina tugs Mom\'s sleeve', 'her face goes pale',
  [P('mina', 'c', 'worried', 'reach')])
C('h09b', W(78, 2), 'screen_ui', 's18_park_night', 'threat', 'the idle warning: you will be kicked', 'the error box shakes',
  g=[ui('error', 0, title='Disconnected', text='You were idle for 20 minutes', code='Error Code: 278', button='Reconnect', button2='Leave', y=.38, scale=.95)], hold=True, cap={'y': .825})
C('h10b', W(79, 2), 'ms', 's18_park_night', 'threat', 'the real Pip asleep somewhere in the crowd, the hat glowing', 'a ring pulses round the hat',
  [R('c', 'sleepy')], v=[V('rings', at=.1, r=260, color='#FFD23F')], setO={'clones': clones(60, 'sleep', y0=.64, y1=.88, scale=.38)})
C('h11b', W(79, 6), 'mcu', 's18_park_night', 'shock', 'Mom realises', 'her jaw drops',
  [P('mom', 'c', 'shock', faces=[[.3, 'jawdrop']])])

# ================================================================== 3:18 CHAPTER 7: 20 MINUTES (the search, D: deliver)
SLEEP = lambda n=60, **kw: clones(n, 'sleep', y0=kw.pop('y0', .64), y1=kw.pop('y1', .88), scale=kw.pop('scale', .36), **kw)
C('i01', W(80, 0), 'screen_ui', 's18_park_night', 'threat', 'a huge countdown: 20:00', 'the seconds start ticking',
  g=[chapter(7, '20 MINUTES'), ui('timer', 0, secs=1200, rate=1, style='big', fmt='mm:ss', y=.42)])
C('i02', W(80, 3), 'crowd_ews', 's18_park_night', 'threat', 'a billion sleeping Pips under the moon', 'zzz drifts across',
  [P('mina', 'c', 'worried')], setO={'clones': [clones(700, 'sleep', y0=.44, y1=.64, scale=.1, p=.7), SLEEP(200, y0=.66, y1=.9, scale=.26, real=[.12, .3])]})
C('i03', W(81, 0), 'mcu', 's18_park_night', 'setup', 'Mina makes a fist', 'her worry turns to determination',
  [P('mina', 'c', 'worried', 'fist', faces=[[.4, 'determined']])])
C('i04', W(82, 1), 'wide_establish', 's18_tycoon_night', 'chase', 'Mina runs through the tycoon past sleeping copies', 'she checks each hat as she passes',
  [P('mina', 'l', 'determined', 'run', params={'toDx': 420})], setO={'clones': SLEEP(40, y0=.7, y1=.84, scale=.34)})
C('i05', W(82, 4), 'ms', 's18_tycoon_night', 'sad', 'no hats here, just Pips', 'Mina shakes her head',
  [P('mina', 'c', 'disappointed', 'shake')], setO={'clones': SLEEP(30, y0=.74, y1=.86, scale=.4)})
C('i06', W(83, 1), 'wide_establish', 's18_lava', 'chase', 'the lava island at night, copies asleep on the edge', 'Mina hops between them',
  [P('mina', 'c', 'determined', 'run', params={'toDx': 300})], setO={'clones': SLEEP(36, y0=.7, y1=.84, scale=.32)})
C('i07', W(83, 4), 'mcu', 's18_lava', 'sad', 'Mina, sweating, the timer at 10:00', 'a sweat drop falls',
  [P('mina', 'c', 'worried')], [sym('sweat')])
C('i08', W(84, 1), 'high_overview', 's18_island_night', 'chase', 'the whole map from above, copies on every island', 'tiny Mina runs along the edge',
  [P('mina', 'c', 'determined', 'run', params={'toDx': 260})], setO={'clones': [clones(260, 'sleep', y0=.5, y1=.7, scale=.12, p=.8), SLEEP(80, y0=.72, y1=.9, scale=.26)]})
C('i09', W(84, 5), 'face_cu', 's18_island_night', 'sad', 'Mina close, tears building', 'her eyes fill',
  [P('mina', 'c', 'sad', faces=[[.5, 'sob']])], [sym('tears')])
C('i10', W(85, 0), 'wide_establish', 's18_door_night', 'setup', 'Mina walks back to the last door', 'the gate looms in the dark',
  [P('mina', 'r', 'sad', 'walk', params={'toDx': -180})], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('i11', W(85, 6), 'full_body', 's18_door_night', 'reveal', 'the last door, P1 glowing green', 'a small shape sits on P1',
  [R('l', 'sleepy', speaks=False)], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('i12', W(86, 0), 'ms', 's18_door_night', 'reveal', 'Mina gasps', 'her hands fly to her mouth',
  [P('mina', 'c', 'shock', 'cheeks')], [sym('exclaim')])
C('i13', W(86, 4), 'ms', 's18_door_night', 'payoff', 'ONE STRAWBERRY HAT: the real Pip, asleep on his pad', 'the hat glows warm',
  [R('c', 'sleepy', speaks=False)], v=[V('glow', r=380, color='#FFD9A8'), V('motes', n=14, color='#FFE9A8')])
C('i14', W(87, 1), 'full_body', 's18_door_night', 'payoff', 'Pip asleep on P1, zzz rising', 'he snores, the pad hums green',
  [R('l', 'sleepy', speaks=False)], [sym('zzz')], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('i15', W(88, 4), 'wide_establish', 's18_door_night', 'sad', 'P2 empty beside him, waiting', 'the empty pad blinks slowly',
  [R('l', 'sleepy', speaks=False), P('mina', 'rr', 'shock')], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}}, hold=True)
C('i16', W(89, 0), 'mcu', 's18_door_night', 'sad', 'Mina, touched, eyes shining', 'a tear runs, she smiles',
  [P('mina', 'c', 'cry', faces=[[.6, 'smile']])], [sym('tears')])
C('i17', W(90, 0), 'screen_ui', 's18_door_night', 'reveal', 'patch notes: Unequip fixed, 5 hours ago', 'the note pops up front and center',
  g=[ui('modal', 0, title='PATCH NOTES', text='Unequip button fixed - 5 hours ago', y=.36, buttons=[{'label': 'OK', 'col': '#4CEB7A'}])])
C('i18', W(90, 5), 'two_shot', 's18_door_night', 'payoff', 'Mina kneels beside sleeping Pip and his hat', 'she smiles at the hat',
  [R('l', 'sleepy', speaks=False), P('mina', 'r', 'love')], [sym('hearts', who='mina')], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('i19', W(91, 0), 'mcu', 's18_door_night', 'joke', 'one of Pip\'s eyes opens, cheeks pink', 'he mumbles, embarrassed',
  [R('c', 'embarrassed')])
C('i20', W(92, 0), 'screen_ui', 's18_door_night', 'threat', 'the countdown: 0:10, red', 'it shakes on every second',
  g=[ui('timer', 0, secs=10, rate=1, style='big', y=.42, urgent=10)])
C('i21', W(92, 3), 'face_cu', 's18_door_night', 'threat', 'Pip\'s nose twitches', 'his face scrunches',
  [R('c', 'nervous')], v=[V('speedLines', kind='radial', alpha=.3)], camera={'push': 0})
C('i22', W(93, 0), 'face_cu', 's18_door_night', 'threat', 'Pip winds up the last sneeze', 'eyes squeeze, head back',
  [R('c', 'nervous', faces=[[.6, 'scream']])])
C('i23', W(94, 0), 'two_shot', 's18_door_dawn', 'payoff', 'sunrise: Mina steps onto P2 and says it', 'P2 turns green under her feet',
  [R('l', 'scream', 'recoil'), P('mina', 'r', 'love', 'wave')], v=[V('glow', r=500, color='#FFE2A8')],
  setO={'door2': {'open': 0, 'p1': 1, 'p2': [[0, 0], [.4, 1]]}}, hold=True, transition='dip')
C('i24', W(95, 0), 'mcu', 's18_door_dawn', 'payoff', 'Pip, awake, smiling softly', 'his grin melts to warm',
  [R('c', 'relieved', faces=[[.5, 'smile']])])

# ================================================================== 3:58 THE PAYOFF: the copies pop
C('j01', W(96, 0), 'crowd_ews', 's18_park_dawn', 'payoff', 'POP: half the crowd vanishes', 'Pips blink out in waves',
  [P('mom', 'c', 'shock')], [word('POP!', style='pink', size=120, y=.18)],
  setO={'clones': clones(200, 'idle', y0=.56, y1=.86, scale=.26, vanish={'at': .05, 'to': 100, 'dur': .8})}, camera={'push': -0.02}, transition='whip')
C('j02', W(97, 0), 'high_overview', 's18_island_night', 'payoff', 'Pips vanish island by island', 'the islands empty out',
  [P('mina', 'c', 'happy')], [word('POP!', style='pink')], setO={'time': 'morning', 'clones': clones(240, 'idle', y0=.5, y1=.88, scale=.16, vanish={'at': 0, 'to': 20, 'dur': .7})})
C('j03', W(97, 3), 'wide_establish', 's18_tycoon', 'payoff', 'the tycoon empties: A MILLION gone', 'copies pop off the buttons',
  [P('dad', 'c', 'shock')], setO={'clones': clones(60, 'idle', y0=.7, y1=.86, scale=.32, vanish={'at': 0, 'to': 0, 'dur': .5})})
C('j04', W(97, 5), 'wide_establish', 's18_lava', 'payoff', 'the lava island: A THOUSAND gone', 'the last sleepers pop',
  [P('mina', 'c', 'happy')], setO={'time': 'morning', 'clones': clones(40, 'sleep', y0=.7, y1=.84, scale=.32, vanish={'at': 0, 'to': 0, 'dur': .4})})
C('j05', W(97, 6), 'two_shot', 's18_door_dawn', 'payoff', 'TWO: the real Pip and one last copy', 'the copy waves and pops',
  [R('l', 'relieved'), CP_(2, 'r', 'happy', 'wave')], [poof(.25, 'pip2', r=200)], setO={'door2': {'open': 0, 'p1': 1, 'p2': 1}})
C('j06', W(98, 0), 'ms', 's18_door_dawn', 'payoff', 'ONE: just Pip, in his hat', 'the copy counter lands on 1',
  [R('c', 'smile')], [word('1', style='yellow', size=170)], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('j07', W(99, 2), 'screen_ui', 's18_tycoon', 'joke', 'the cash board crashes to zero', 'the number rolls all the way down',
  g=[ui('counter', 0, big=True, y=.38, w=.6, label='CASH', icon='coin', value=[[0, 9999999], [.3, 0]])])
C('j08', W(100, 4), 'full_body', 's18_door_dawn', 'joke', 'the gate SLAMS shut', 'the leaves bang closed, dust jumps',
  [R('l', 'shock', 'recoil'), P('mina', 'r', 'shock')], [word('SLAM!', style='orange', y=.16, size=110)], [V('shake', at=.25, amp=14)],
  hit=True, setO={'door2': {'open': [[0, 1], [.25, 0]], 'p1': 1, 'p2': 0}})
C('j09', W(101, 0), 'two_shot', 's18_door_dawn', 'payoff', 'Pip turns to Mina, smiling', 'he waves her over',
  [R('l', 'smile', 'wave'), P('mina', 'r', 'curious')], setO={'door2': {'open': 0, 'p1': 1, 'p2': 0}})
C('j10', W(101, 5), 'full_body', 's18_door_dawn', 'payoff', 'Mina hops onto P2, the gate opens', 'both lamps go green, gold light spills out',
  [R('l', 'grin', 'cheer'), P('mina', 'r', 'laugh', 'jump')], [word('PLAYER 2!', style='green')], [V('sparks', at=1.0, n=26)],
  setO={'door2': {'open': [[.4, 0], [1.6, 1]], 'p1': 1, 'p2': [[0, 0], [.3, 1]]}})
C('j11', W(102, 0), 'mcu', 's18_door_dawn', 'joke', 'Mina, teasing', 'a cheeky grin',
  [P('mina', 'c', 'mischief')])
C('j12', W(103, 0), 'two_shot', 's18_door_dawn', 'payoff', 'Pip hugs his sister in the doorway', 'hearts pop over them',
  [R('l', 'smile', 'hug'), P('mina', 'r', 'love', 'hug')], [sym('hearts', who='mina')], setO={'door2': {'open': 1, 'p1': 1, 'p2': 1}}, hold=True)
C('j13', W(104, 0), 'two_shot', 's18_door_dawn', 'payoff', 'the two of them in the open door, a comment box below', 'HAT types into the comments',
  [R('l', 'grin', 'wave'), P('mina', 'r', 'happy', 'wave')],
  [dict(type='comments', word='HAT', comments=[{'user': '@BlockFan', 'text': 'HAT! found him at 0:12'}], y=.05)],
  setO={'door2': {'open': 1, 'p1': 1, 'p2': 1}}, hold=True)
C('j14', W(105, 2), 'full_body', 's18_door_dawn', 'loop', 'Mina sneezes and a second Mina pops out', 'a cloud, then two Minas',
  [P('mina', 'l', 'scream', 'recoil'), P('mina2', 'r', 'grin', 'cheer'), R('ll', 'jawdrop')], [word('ACHOO!', style='pink')],
  [poof(0, 'mina2', r=200)], fx18=SNEEZE_FX, setO={'door2': {'open': 1, 'p1': 1, 'p2': 1}})
C('j15', W(106, 0), 'two_shot', 's18_door_dawn', 'loop', 'two Minas cheer: Player three!', 'they bounce together',
  [P('mina2', 'l', 'laugh', 'cheer'), P('mina', 'r', 'laugh', 'jump')], [ui('label', .1, text='PLAYER 3', y=.16, size=64)])
C('j16', W(107, 0), 'mcu', 's18_door_dawn', 'loop', 'Pip shouting bless you in a panic', 'he shouts louder each time',
  [R('c', 'panic', 'stopPalm', faces=[[.6, 'yell']])], [word('BLESS YOU!', style='red', at=.1, y=.12, size=100)])
C('j17', W(107, 4), 'face_cu', 's18_door_dawn', 'loop', 'Pip\'s face, yelling, fills the frame', 'the scream, then the rewind',
  [R('c', 'scream')], [word('BLESS YOU!!', style='red', size=106, y=.13)], camera={'push': 0})

# ------------------------------------------------------------------ HUD keyed to the voice
COUNT = [[W(24, 0), 2], [W(31, 1), 4], [W(39, 0), 8], [W(54, 0), 16], [W(54, 1), 64], [W(54, 2), 256], [W(55, 0), 4096],
         [W(60, 3), 1048576], [W(72, 3), 1073741824], [W(96, 0), 536870912], [W(97, 3), 1048576], [W(97, 5), 1024], [W(97, 6), 2], [W(98, 0), 1]]
HIDE = [[W(40, 1), W(41, 0)], [W(41, 2), W(42, 8)], [W(44, 0), W(45, 1)], [W(46, 0), W(49, 0)], [W(63, 0), W(65, 2)], [W(73, 0), W(74, 0)],
        [W(76, 7), W(77, 0)], [W(78, 2), W(79, 2)], [W(90, 0), W(90, 5)], [W(99, 2), W(100, 4)], [W(104, 0), W(105, 2)]]
PLAN = {
    'schema': 'cp-studio/1', 'episode': 'long01_sneeze', 'format': 'long',
    'v16': {'version': 16, 'acting': {}, 'framing': {}}, 'sound': 'off',
    'caption': {'maxWords': 3, 'maxChars': 16, 'size': 104,
                'colors': {'sneeze': '#FF7EB6', 'choo': '#FF7EB6', 'achoo': '#FF7EB6', 'hat': '#FF5A6E', 'strawberry': '#FF5A6E', 'real': '#FFD23F',
                           'two': '#5CE1FF', 'four': '#5CE1FF', 'eight': '#5CE1FF', 'million': '#FFB627', 'billion': '#FF4D4D', 'thousand': '#FFB627',
                           'noob': '#C9D2DE', 'door': '#C58BFF', 'cash': '#4CEB7A', 'money': '#4CEB7A', 'tycoon': '#4CEB7A', 'dragon': '#C58BFF',
                           'glitch': '#FF4D4D', 'flower': '#FF7EB6', 'flowers': '#FF7EB6', 'earth': '#4CEB7A', 'afk': '#5CB8FF', 'twenty': '#FF4D4D',
                           'minutes': '#FF4D4D', 'bless': '#FFD23F', 'brother': '#FFD23F', 'subscribers': '#FF4D4D', 'comment': '#FFD23F', 'pop': '#FF7EB6'},
                'upper': ['hat', 'achoo', 'choo', 'pop', 'afk', 'noob', 'glitch']},
    'counter': {'label': 'COPIES OF YOU', 'icon': 'follower', 'start': 1, 'from': W(24, 0), 'x': .025, 'align': 'left', 'y': .065, 'scale': 1.25,
                'values': COUNT, 'hideDuring': HIDE},
    'hud': [
        {'fn': 'meter', 'from': W(24, 0), 'until': W(104, 0), 'hideDuring': HIDE,
         'opts': {'label': 'YOU', 'side': 'right', 'badge': 'x2', 'log': [1, 9000000000],
                  'marks': [{'v': 2, 'label': '2'}, {'v': 1024, 'label': '1K'}, {'v': 1048576, 'label': '1M'}, {'v': 1073741824, 'label': '1B'}, {'v': 8300000000, 'label': 'EARTH'}]},
         'keys': {'value': [[W(24, 0), 1], *COUNT]}, 'badgeAt': [r for r, v in COUNT[:9]]},
        {'fn': 'timer', 'from': W(78, 6), 'until': W(96, 0), 'hideDuring': [[W(80, 0), W(80, 3)], [W(92, 0), W(92, 3)]],
         'opts': {'label': 'AFK KICK', 'fmt': 'mm:ss', 'rate': 0, 'x': .68, 'align': 'center', 'y': .065, 'scale': 1.2, 'urgent': 10},
         'keys': {'secs': [[W(78, 6), 1200], [W(80, 0), 1196], [W(82, 4), 900], [W(83, 4), 600], [W(84, 5), 120], [W(88, 4), 60], [W(92, 0), 10], [W(94, 0), 2]]}},
    ],
    'rewind': {'at': W(107, -1), 'dur': .9},
    'edit': {'lead': 1},
    'scenes': SCENES, 'cards': CARDS,
    'missing_parts': [
        {'part': 'sound bed', 'where': 'whole video', 'need': 'the competitor runs music and SFX under every second (-28 dB between words); studio rule is voice only, owner to decide'},
        {'part': 'clone lip sync', 'where': 'crowd shouts (ME!, CEREAL!)', 'need': 'crowd copies are sprites with open-mouth faces, not lip-synced'},
        {'part': 'opening rewind montage', 'where': 'h16', 'need': 'the competitor scrubs back through later scenes; we use a 1 s rewind look on the crowd'},
    ],
}


def main():
    ids = [c['id'] for c in CARDS]
    assert len(ids) == len(set(ids)), 'duplicate card ids'
    out = os.path.join(EP, 'studio.json')
    json.dump(PLAN, open(out, 'w'), indent=1)
    print(f'{out}: {len(CARDS)} cards, {len(SCENES)} scenes')


if __name__ == '__main__':
    main()
