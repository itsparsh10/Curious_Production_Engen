#!/usr/bin/env python3
"""V12 Phase 5.5: three ORIGINAL Day-structure Shorts written on the story template, as plan + script fixtures.
    python3 build_stories.py            -> <id>/plan.json, <id>/script.json, <id>/voice/ (delivery sheet + manifest)
Premises are our own (checked against the 14 competitor titles: respawn, NPC, trade family, robux blink, never stop
playing, dad / mom / teacher plays, shrinking, good-night time skip, egg steal, sucked in, mom owns, school becomes):
  CP-S-0002 sticky-notes   every sticky note Dad writes comes true
  CP-S-0003 early-shadow   Pip's shadow does everything before he does, a little earlier every day
  CP-S-0004 nana-pause     Nana's game controller pauses real life
Each story: hook rule in line 0, five days in five places, a kicker per day, the mid-roll reward at ~60 %, a twist
that turns the power against its owner, one warm beat, a comment CTA at ~90 %, a button, a story counter.
"""
import hashlib, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'tools')

# (who, text, emotion, kind)  kind: s = speech, n = nonverbal (narrator sound line, a caption for the SFX word)
STORIES = {
 'CP-S-0002_sticky-notes': dict(
  title='Every Sticky Note Comes True', counter=('NOTES', 'coin'), cast=['pip', 'dad', 'mom', 'mina'],
  lines=[('pip', 'What if every sticky note Dad writes... comes true?', 'curious, a secret', 's'),
   ('dad', 'Note one: breakfast makes itself.', 'proud, showing off', 's'),
   ('narrator', 'Day one. The kitchen.', 'storyteller', 's'),
   ('narrator', '(pancakes flip themselves onto every plate)', 'comic', 'n', 'FLIP!'),
   ('pip', 'Dad, the pancakes are flipping themselves!', 'amazed', 's'),
   ('dad', 'Told you. Notes work.', 'smug', 's'),
   ('narrator', 'Day two. The street.', 'storyteller', 's'),
   ('dad', 'Note two: the car washes itself.', 'proud', 's'),
   ('pip', "It's washing the mailman too!", 'panic, laughing', 's'),
   ('narrator', 'Day three. The backyard.', 'storyteller', 's'),
   ('dad', 'Note three: the grass cuts itself.', 'confident', 's'),
   ('mina', 'Dad, it cut a giant smiley face!', 'delight', 's'),
   ('dad', 'Art. Pure art.', 'proud', 's'),
   ('narrator', 'Day four. The living room.', 'storyteller', 's'),
   ('dad', 'Note four: the toys clean up.', 'confident', 's'),
   ('pip', 'Everyone who subscribes gets one free sticky note!', 'excited, to the camera', 's'),
   ('narrator', '(the toys march into the toy box like a parade)', 'comic', 'n', 'MARCH!'),
   ('narrator', 'Day five. Bedtime.', 'storyteller, quieter', 's'),
   ('mom', "Pip, did you see Dad's notes?", 'suspicious', 's'),
   ('pip', 'I wrote one too. Dad does my homework.', 'mischief', 's'),
   ('dad', "Wait. Who wrote 'Dad sleeps standing up'?", 'shock', 's'),
   ('mina', 'Me. Goodnight, Daddy.', 'sweet, sly', 's'),
   ('narrator', '(Dad snores, standing up, like a flamingo)', 'comic', 'n', 'ZZZ!'),
   ('mom', 'Notes are fun. Hugs are better.', 'warm', 's'),
   ('dad', 'Note five: family hug.', 'warm, sleepy', 's'),
   ('pip', "Comment NOTE if you'd write one too!", 'excited, to the camera', 's'),
   ('pip', "Wait... who wrote 'Pip cleans his room'?", 'busted, horrified', 's')],
  days=[(2, 'kitchen', 'pancakes flip themselves', 'a meal'), (6, 'street', 'the car washes itself and the mailman', 'a whole car, and a person'),
        (9, 'backyard', 'the lawn cuts a smiley face', 'the whole yard'), (13, 'livingRoom', 'the toys march away', 'every toy in the house'),
        (17, 'bedroom', 'Mina writes a note about Dad', 'the notes turn on the man who writes them')],
  kickers=[5, 8, 12], midroll=15, twist=(21, "Dad's own power (notes come true) is used on him by Mina"), warm=23, cta=(25, 'NOTE'),
  button=26, plants=[('the first note: breakfast makes itself', 1, 24)], catchphrase='Note ',
  steps=[(1, 1), (7, 2), (10, 3), (14, 4), (24, 5)]),
 'CP-S-0003_early-shadow': dict(
  title="Pip's Shadow Is Always First", counter=('SECONDS AHEAD', 'heart'), cast=['pip', 'zoe', 'mina', 'mom'],
  lines=[('pip', 'What if my shadow did everything one second before me?', 'curious', 's'),
   ('narrator', '(a whoosh: the shadow waves before Pip does)', 'eerie, comic', 'n', 'WHOOSH!'),
   ('narrator', 'Day one. The classroom.', 'storyteller', 's'),
   ('pip', 'My shadow raised its hand before I did!', 'amazed', 's'),
   ('zoe', 'Teacher picked your shadow, Pip.', 'deadpan', 's'),
   ('narrator', 'Day two. The hallway. Two seconds ahead.', 'storyteller', 's'),
   ('pip', "It's dodging the dodgeball before it's thrown!", 'excited', 's'),
   ('zoe', 'Then why did you get hit?', 'smug', 's'),
   ('narrator', 'Day three. The park. Five seconds.', 'storyteller', 's'),
   ('pip', 'My shadow is already down the big slide!', 'excited, then worried', 's'),
   ('mina', 'Your shadow is winning tag, Pip.', 'delight', 's'),
   ('narrator', 'Day four. The school gate. Ten seconds.', 'storyteller', 's'),
   ('pip', 'My shadow got to school before I woke up!', 'panic', 's'),
   ('pip', 'Everyone who subscribes gets a shadow that waits!', 'excited, to the camera', 's'),
   ('narrator', 'Day five. Home. A whole minute ahead.', 'storyteller, bigger', 's'),
   ('mom', 'Pip, your shadow already ate your dessert.', 'deadpan', 's'),
   ('pip', 'Hey! That was my dessert!', 'outrage', 's'),
   ('narrator', '(the shadow pats its full shadow tummy)', 'comic', 'n', 'BURP!'),
   ('mina', "Now it's eating MY dessert!", 'shock', 's'),
   ('pip', 'Shadow, please wait for me this time.', 'humble, kind', 's'),
   ('narrator', '(the shadow stops, and holds out half a cookie)', 'tender', 'n', 'AWW!'),
   ('pip', 'We share, shadow. Same time. Together.', 'warm', 's'),
   ('pip', 'Comment SHADOW if yours is slow too!', 'excited, to the camera', 's'),
   ('narrator', '(the shadow winks... one second early)', 'comic', 'n', 'WINK!')],
  days=[(2, 'classroom', 'the shadow answers first', 'a raised hand'), (5, 'hallway', 'the shadow dodges early', 'a whole game'),
        (8, 'patchPark', 'the shadow wins tag', 'the playground'), (11, 'schoolExterior', 'the shadow arrives first', 'the whole morning'),
        (14, 'livingRoom', 'the shadow eats the desserts', 'the head start takes his things first')],
  kickers=[4, 7, 10], midroll=13, twist=(18, 'the head start that won every game now takes everything first, even from Mina'),
  warm=21, cta=(22, 'SHADOW'), button=23, plants=[('the shadow waves first', 1, 23)], catchphrase='My shadow',
  steps=[(0, 1), (5, 2), (8, 5), (11, 10), (14, 60)]),
 'CP-S-0004_nana-pause': dict(
  title="Nana's Controller Pauses Real Life", counter=('PAUSES', 'gem'), cast=['pip', 'nana', 'mina', 'bean', 'mom'],
  lines=[('pip', "What if Nana's game controller could pause real life?", 'curious', 's'),
   ('nana', "Press start, sweetie. Grandma's got this one.", 'proud, playful', 's'),
   ('narrator', 'Day one. The kitchen.', 'storyteller', 's'),
   ('narrator', '(the milk freezes mid-spill, hanging in the air)', 'comic', 'n', 'PAUSE!'),
   ('pip', 'Nana! You paused the milk in the air!', 'amazed', 's'),
   ('nana', 'And saved the floor. Speedrun.', 'smug', 's'),
   ('narrator', 'Day two. The street. The rain.', 'storyteller', 's'),
   ('pip', 'The raindrops are just hanging there, like glitter!', 'delight', 's'),
   ('nana', 'Umbrellas are for beginners.', 'smug', 's'),
   ('narrator', 'Day three. The backyard. Pause the bee.', 'storyteller', 's'),
   ('mina', "The bee is stuck in the air! It's waving!", 'amazed, a little scared', 's'),
   ('nana', "Bees can wait. Lemonade can't.", 'proud', 's'),
   ('narrator', "Day four. Pip's class. Pop quiz.", 'storyteller', 's'),
   ('pip', 'Nana paused the quiz! I have forever to finish!', 'excited, greedy', 's'),
   ('pip', 'Everyone who subscribes gets one free pause!', 'excited, to the camera', 's'),
   ('narrator', 'Day five. Movie night. Bean finds the controller.', 'storyteller, building', 's'),
   ('narrator', '(a tiny click, and Nana freezes mid-dance)', 'comic', 'n', 'CLICK!'),
   ('pip', 'Bean paused Nana! Mid-dance!', 'panic', 's'),
   ('mina', 'Bean, press it again! Gently, please!', 'worried', 's'),
   ('pip', 'Nana, blink twice if you can hear us!', 'worried, kind', 's'),
   ('narrator', '(Bean presses every button at once)', 'comic', 'n', 'BEEP BOOP!'),
   ('nana', 'Pause is fun. Hugs are better unpaused.', 'warm', 's'),
   ('mom', 'Group hug, everybody. No pausing allowed.', 'warm', 's'),
   ('pip', "Comment PAUSE if you'd pause your homework!", 'excited, to the camera', 's'),
   ('narrator', '(Bean presses rewind... and everyone walks backwards)', 'comic', 'n', 'REWIND!')],
  days=[(2, 'kitchen', 'the spilled milk hangs in the air', 'one glass'), (6, 'street', 'the rain stops in mid-air', 'the whole sky'),
        (9, 'backyard', 'the bee is paused', 'a living thing'), (12, 'classroom', 'the quiz is paused', 'time itself, for Pip'),
        (15, 'livingRoom', 'Bean pauses Nana', 'the pause power turns on the person who holds it')],
  kickers=[5, 8, 11], midroll=14, twist=(17, 'the pause power turns on Nana, its owner'), warm=21, cta=(23, 'PAUSE'), button=24,
  plants=[('Press start', 1, 24)], catchphrase='pause', steps=[(3, 1), (6, 2), (9, 3), (12, 4), (16, 5)])}

WHY = {'establish': 'the day card names the new place', 'dialogue': 'the line lands on the face that says it',
       'reaction': 'the sound is shown as it happens', 'comedy': 'the gag needs the whole body and the room',
       'emotion': 'the feeling reads on the face', 'insert': 'the object proves the rule'}


def intent(S, i):
    """one camera intent per beat, varied the way the competitor varies it: day lines establish, sound lines react,
    the warm beat is an emotion close-up, kickers are comedy two-shots, the rest alternate dialogue / insert"""
    w, t, _, k = S['lines'][i][:4]
    if any(d[0] == i for d in S['days']): return 'establish'
    if k == 'n': return 'reaction'
    if i == S['warm']: return 'emotion'
    if i in S['kickers']: return 'comedy'
    return 'insert' if i % 3 == 2 else 'dialogue'


def build(sid, S):
    d = os.path.join(HERE, sid); os.makedirs(d, exist_ok=True)
    script = [{'id': f'L{i + 1:03d}', 'who': L[0], 'text': L[1], 'emotion': L[2]} for i, L in enumerate(S['lines'])]
    json.dump(script, open(os.path.join(d, 'script.json'), 'w'), indent=1, ensure_ascii=False)
    sha = hashlib.sha256(open(os.path.join(d, 'script.json'), 'rb').read()).hexdigest()
    n, days = len(script), S['days']
    bounds = [(0, days[0][0], 'H', 'Hook', days[0][1])] + [(days[i][0], days[i + 1][0] if i + 1 < len(days) else S['cta'][0], f'D{i + 1}', f'Day {i + 1}', days[i][1]) for i in range(len(days))] + [(S['cta'][0], n, 'E', 'Comment and button', days[-1][1])]
    words = [max(1, len(L[1].split())) if L[3] == 's' else 1.5 for L in S['lines']]
    tot = sum(words)
    scenes = []
    for a, b, sc, name, loc in bounds:
        dur = round(55 * sum(words[a:b]) / tot, 2)
        cast = sorted({S['lines'][i][0] for i in range(a, b) if S['lines'][i][0] != 'narrator'} or {S['cast'][0]})
        scenes.append({'id': sc, 'name': name, 'dur': dur, 'location': loc,
                       'characters': {c: {'wants': 'to see what the rule does next' if c == 'pip' else 'to keep up with the rule'} for c in cast},
                       'beats': [{'id': f'{sc}.B{j + 1}', 't': 0, 'what': S['lines'][i][1][:60], 'line': i,
                                  'camera': {'intent': intent(S, i), 'why': WHY[intent(S, i)]}}
                                 for j, i in enumerate(range(a, b))],
                       'continuity': {'note': f'{name} ends where the next scene starts'}, 'cause': f'the rule, applied in {name.lower()}', 'consequence': 'the next use of the rule is bigger'})
    plan = {'schema': 'cp-plan/11',
            'episode': {'id': sid.split('_', 1)[1].replace('-', '_') + '_short', 'title': S['title'], 'format': 'short', 'profile': 'profiles/SHORT.md',
                        'target_s': 55, 'look': 'C', 'mode': 'A', 'script_revision': sha, 'voice': {'mode': 'pending', 'revision': ''}},
            'premise': S['lines'][0][1], 'objective': 'enjoy the rule, then learn its cost', 'stakes': 'the rule turns on its owner',
            'concept': {'selected': 'Day structure (V12 story template)', 'reasons': 'story engine test, mistakes.txt Phase 5.5',
                        'visual_brief': {'theme': S['title'], 'shape_language': 'house Patchwork shapes, rounded R6 cast',
                                         'color_progression': 'warm day looks, a cooler bedtime for day 5, warm gold for the hug',
                                         'motifs': f'the {S["counter"][0].lower()} counter, one prop per day', 'camera_approach': 'V12 energy: push, punches on key words, reframes',
                                         'lighting_progression': 'day 1-4 bright, day 5 evening, warm finish', 'final_impression': 'the rule was fun, the family is better'}},
            'rules': [{'rule': S['lines'][0][1], 'established_in': 'H', 'shown_by': 'the first demonstration in the hook'}],
            'script': [{'line': i, 'emotion': L[2], 'kind': 'speech' if L[3] == 's' else 'nonverbal', **({'caption': L[4]} if L[3] == 'n' else {}),
                        'pause_after': 0.0} for i, L in enumerate(S['lines'])],
            'assets': [], 'environments': [],
            'requirements': [{'id': f'R{k + 1}', 'event': sc['name'], 'importance': 'major', 'scene': sc['id'], 'resolution': 'existing',
                              'uses': ['env.home_sets' if sc['location'] in ('kitchen', 'livingRoom', 'bedroom', 'backyard', 'classroom', 'hallway') else 'env.game_worlds', 'char.gestures', 'fx.symbols_words']}
                             for k, sc in enumerate(scenes)],
            'scenes': scenes,
            'story': {'structure': 'days', 'rule': {'line': 0, 'text': S['lines'][0][1]},
                      'days': [{'day': k + 1, 'line': ln, 'location': loc, 'gag': gag, **({'escalates': esc} if k else {'escalates': 'first use'})} for k, (ln, loc, gag, esc) in enumerate(days)],
                      'kickers': S['kickers'], 'midroll': {'line': S['midroll'], 'reward': S['lines'][S['midroll']][1]},
                      'twist': {'line': S['twist'][0], 'reverses': S['twist'][1]}, 'warm': {'line': S['warm']},
                      'cta': {'line': S['cta'][0], 'word': S['cta'][1]}, 'button': {'line': S['button']},
                      'plants': [{'what': w, 'line': a, 'payoff_line': b} for w, a, b in S['plants']], 'catchphrase': S['catchphrase']},
            'dress': {'counter': {'label': S['counter'][0], 'icon': S['counter'][1], 'from_line': 0, 'start': 0,
                                  'steps': [{'line': a, 'value': v} for a, v in S['steps']]}},
            'verification': ['plan_check: density + story engine PASS', 'gap_report.py after a render']}
    json.dump(plan, open(os.path.join(d, 'plan.json'), 'w'), indent=1, ensure_ascii=False)
    subprocess.run([sys.executable, os.path.join(TOOLS, 'delivery_sheet.py'), d], check=True, stdout=subprocess.DEVNULL)
    return d


if __name__ == '__main__':
    for sid, S in STORIES.items():
        d = build(sid, S)
        r = subprocess.run([sys.executable, os.path.join(TOOLS, 'plan_check.py'), d], capture_output=True, text=True)
        tail = [x for x in r.stdout.splitlines() if x.startswith(('ERROR', 'plan_check')) or 'density' in x or 'story:' in x]
        print(f'== {sid}: plan_check exit {r.returncode}'); print('\n'.join('   ' + x for x in tail))
