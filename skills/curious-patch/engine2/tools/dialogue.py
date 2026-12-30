"""Compile two-person dialogue into a NEW episode. JSON and [set] / Speaker: text are supported."""
import json, math, re, shutil, sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
CAST = {'pip','mina','mom','dad','leo','nana','pops','hollow'}
SETS = set(re.findall(r'SETS\.(\w+)\s*=', '\n'.join(p.read_text() for p in (BASE/'web').glob('sets_*.js'))))
def read(src):
    raw=Path(src).read_text().strip()
    if raw.startswith('[{') or re.match(r'^\[\s*\{',raw) or Path(src).suffix.lower()=='.json':
        return json.loads(raw)
    scenes=[]
    for i,row in enumerate(raw.splitlines(),1):
        row=row.strip()
        if not row: continue
        if row.startswith('[') and row.endswith(']'):
            scenes.append(dict(set=row[1:-1].strip(),lines=[]))
            continue
        name,sep,text=row.partition(':')
        if not sep: raise ValueError(f'Line {i} needs Speaker: text')
        if not scenes: scenes.append(dict(set='livingRoom',lines=[]))
        scenes[-1]['lines'].append(dict(who=name.strip().lower(),text=text.strip()))
    return scenes

def delivery(text):
    # face, movement, listener, tempo multiplier, breath after the line, pitch multiplier
    if re.search(r"\b(sorry|miss you|forgot|lost|missed)\b",text,re.I):
        return 'sad','deflate','worried',.93,.16,.98
    if re.search(r"^(stop|wait|careful|don't|look out)\b",text,re.I):
        return 'worried','stopPalm','shock',1.03,.09,1.02
    if re.search(r"\b(easy|trust me|of course|guaranteed|obviously)\b",text,re.I):
        return 'smug','gloat','suspicious',.975,.09,1
    if text.endswith('?'):return 'curious','lean','confused',.97,.08,1.02
    if text.endswith('!'):return 'grin','fist','shock',1.04,.06,1.025
    return 'happy','talk','curious',1,0,1

def number(value,low,high,label):
    if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value) or not low<=value<=high:
        raise ValueError(f'Invalid {label}: {value}')
    return value

def create(src,fmt,dest):
    if fmt not in ('short','long'): raise ValueError('short or long')
    data=read(src)
    lines=[]; beats=[]; scenes=[]
    for sc in data:
        if sc['set'] not in SETS: raise ValueError('Unknown set '+sc['set'])
        for row in sc['lines']:
            if row.get('who')=='h0llow': row['who']='hollow'
        cast=list(dict.fromkeys(l['who'] for l in sc['lines']))
        if len(cast)!=2 or not set(cast)<=CAST: raise ValueError(f'Need two cast speakers in {sc["set"]}: {cast}')
        scene=dict(set=sc['set'],cast=cast,**{'from':len(lines)},mood=sc.get('mood','happy'),pause={})
        # Script may opt out with action: null or explicitly select a supported insert.
        last=sc['lines'][-1]['text'].strip().lower().rstrip('.!?')
        inferred='toast' if sc['set']=='kitchen' and last.endswith('toast') and any('toaster' in l['text'].lower() for l in sc['lines']) else None
        scene['action']=sc.get('action',inferred)
        if scene['action'] not in (None,'toast','watch'): raise ValueError('Unsupported insert')
        for l in sc['lines']:
            text=l['text'].strip()
            if not text: raise ValueError('Empty line')
            cue=l.get('reactOn')
            if cue is not None:
                if not isinstance(cue,str) or not re.fullmatch('[A-Za-z]+',cue) or cue.lower() not in re.findall('[a-z]+',text.lower()):
                    raise ValueError(f'Invalid reactOn word {cue!r} in {text!r}')
                cue=cue.upper()
            face,move,reply,k,hold,pitch=delivery(text.replace('’',"'"))
            if 'face' in l:
                face=l['face']
                k={'worried':.95,'guilty':.94,'panic':1.08,'sad':.91,'smug':.95,'shock':1.05}.get(face,1)
                hold=0
                pitch=1
            scene['pause'][len(lines)]=number(l.get('hold',hold),0,30,'hold')
            line=dict(text=text,who=l['who'],speed=number(l.get('speed',round((.97 if fmt=='long' else 1.12)*k,3)),.65,1.55,'speed'),
                      inflection=number(l.get('inflection',pitch),.9,1.12,'inflection'))
            if 'voice' in l:line['voice']=l['voice']
            lines.append(line)
            beats.append(dict(reactOn=cue,face=face,reply=l.get('reply',reply),move=l.get('move',move),
                              aside=l.get('aside',False),pair=l.get('pair',False),sound=l.get('sound'),listener=l.get('listener')))
        scenes.append({**scene,'to':len(lines)})
    if not scenes: raise ValueError('Empty script')
    folder=Path(dest);folder.mkdir(parents=True,exist_ok=False)
    web=folder/'web';web.mkdir()
    (folder/'script.json').write_text(json.dumps(lines,indent=2))
    (folder/'direction.json').write_text(json.dumps(dict(format=fmt,dialogue=scenes,beats=beats),indent=2))
    (web/'episode.js').write_text("const EPISODE={format:'"+fmt+"',look:'C',voicePlace:true,cleanSingles:true};const DIAG=false;\nObject.assign(EPISODE,"+json.dumps(dict(dialogue=scenes,beats=beats))+");\n")
    shutil.copyfile(BASE/'templates/dialogue.js',web/'shots.js')
if __name__=='__main__':create(*sys.argv[1:])
