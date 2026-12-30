// Small library of motivated insert shots. Transitions are driven by the same line clock.
function toastAction(c,t){
 const u=clamp((t+.035)/.55), h=4*u*(1-u);
 const box=(x,y,w,d,r,color,ink='#452939')=>{
  c.beginPath();c.roundRect(x,y,w,d,r);c.fillStyle=color;c.fill();
  if(ink){c.strokeStyle=ink;c.lineWidth=4;c.stroke()}
 };
 c.save();c.lineJoin='round';
 box(-260,89,520,100,12,'#e3a562');
 box(-260,89,520,21,8,'#ffe0a9');
 box(-77,74,30,15,4,'#37304a');box(47,74,30,15,4,'#37304a');
 box(-109,-16,218,97,24,'#ee5a51');
 box(-101,-13,202,18,9,'#fff2c2');
 box(-73,-10,146,12,6,'#372335');
 c.save();c.translate(0,-23-96*h+31*(1-u));c.rotate(h*-.19);
 box(-43,-51,86,91,14,'#be642d');box(-52,-68,104,37,17,'#be642d');
 box(-36,-43,72,78,9,'#ffd77c',null);box(-45,-60,90,31,11,'#ffd77c',null);
 for(let i=0;i<8;i++)box(-30+(i*19)%57,-50+(i*27)%48,6,4,2,'#e7a346',null);
 c.restore();
 box(-109,0,218,78,15,'#ff7463');box(-99,8,198,7,3,'#ffad88',null);
 box(-59,20,118,43,11,'#233441');c.font='900 32px Montserrat';c.fillStyle='#f9f9b5';c.textAlign='center';
 c.fillText(t>=0?'POP!':String(Math.min(3,Math.ceil(-t/.4))),0,53);
 box(109,47-30*u,24,11,4,'#ffe36f');
 c.restore();
}
// A two-person dialogue template. Consecutive lines in a room share actor state.
// The author can replace any block with a choreographed action sequence.
const longForm=FORMAT==='long', shotPlan=EP.dialogue;
const music=[], cues=[];
for(const [n,scene] of shotPlan.entries()){
 const entries=LINES.slice(scene.from,scene.to);
 if(!entries.length)throw Error('Generate web/lines.js first');
 const at=[], ids=scene.cast;
 let d=longForm?.36:.16;
 for(const line of entries){at.push(d);d+=line.dur+(longForm?.43:.2)+(scene.pause?.[line.i]||0)}
 d+=longForm?.44:.12;
 if(scene.action)d+=longForm?.85:.74;
 BLOCK('D'+n,scene.set,d,base=>{
  const [cx,fy]=SPOTS(scene.set).center;
  // Keep placement independent of word alignment. Once aligned, sync the reveal to the noun
  // and give the listener a real, visible reaction on returning from the insert.
  const insert=scene.action && (()=>{
    const i=entries.length-1,l=entries[i],a=at[i]-.12,time=at[i]+l.dur;
    const keyword=scene.action==='toast'?'TOAST':'WATCH';
    const hit=WORD_IN(l.i,keyword,base)??(time-.2);
    const reveal=Math.max(a+.34,Math.min(time-.1,hit-.19));
    const onset=Math.max(reveal+.12,Math.min(d-.96,hit));
    const out=Math.min(d-.35,onset+.60);
    return {reveal,onset,out};
  })();
  // Word alignment changes acting and coverage only, never line placement.
  const replies=entries.map((l,i)=>{
    const word=EP.beats[l.i].reactOn;
    const hit=word?WORD_IN(l.i,word,base):null;
    return hit==null?null:Math.max(at[i],Math.min(at[i]+l.dur*.88,hit+.09));
  });
  const actors=ids.map((id,j)=>{
   const faces=[],moves=[],looks=[],other=ids[1-j];
   for(const [i,l] of entries.entries()){
    const active=l.who===id, b=EP.beats[l.i], start=Math.max(0,at[i]-.14);
    const returning=!active && insert && i===entries.length-1;
    faces.push([active?start:returning?insert.out:(replies[i]??at[i]+l.dur*.64),active?b.face:b.reply]);
    looks.push([start,other]);
    if(active&&b.aside)looks.push([at[i]+.25,'cam']);
    const opts={dir:j?-1:1,hand:j?'L':'R',mouth:false};
    const move=active ? b.move : 'idle';
    if(!ACT.CLIPS[move])throw Error('Unknown movement '+move+' at '+l.i);
    moves.push([start,move,opts]);
    if(returning){
      moves.push([insert.out,'lean',{...opts,k:.42}]);
    }else if(!active && l.dur>.95){
      const response=b.listener || (/worried|sad/.test(b.reply)?'deflate':l.text.endsWith('?')?'lean':
        /suspicious|confused/.test(b.reply)?'shake':'nod');
      if(!ACT.CLIPS[response])throw Error('Unknown response '+response);
      moves.push([replies[i]??at[i]+l.dur*.59,response,{...opts,k:.38}]);
    }else if(active && move==='talk' && l.dur>1.15){
      moves.push([at[i]+Math.min(.85,l.dur*.36),'nod',opts]);
    }
   }
   return ACT.make(id,{x:cx+(j?1:-1)*(longForm?275:185)*U,y:fy,face:'happy',faces,looks,do:[[0,'idle'],...moves],speaks:'auto',gesture:false});
  });
  const shots=[];
  function add(a,b,idx,kind,sub){
    const who=idx<0?actors:[actors[idx]], cam=CAMDIR.shot(kind,{actors:who,t0:a,t1:b,lead:idx<0?0:(idx?-1:1)*(longForm?.49:1)});
    // Match reverse angles near the same eye line, maintaining opposite look directions.
    if(longForm && idx>=0 && kind==='dialogue'){
      const atHead=CAMDIR.bounds(who,a,a);
      cam.y=atHead.headY+.134*H/cam.z;
    }
    shots.push([a,b,()=>({set:scene.set,single:idx<0?undefined:ids[idx],actors,focus:idx<0?undefined:ids[idx],cam,setO:{fg:false}}),{sub,accent:kind==='reaction'}]);
  }
  for(const [i,l] of entries.entries()){
    const idx=ids.indexOf(l.who),a=i?at[i]-.12:0,b=i+1<at.length?at[i+1]-.12:d;
    if(idx<0)throw Error('Speaker missing from scene '+l.i);
    const beat=EP.beats[l.i];
    if(beat.sound)cues.push([base+at[i]+l.dur,beat.sound,.26]);
    if(scene.action && i===entries.length-1){
      const {reveal,onset,out}=insert;
      add(a,reveal,idx,'reaction',l.text);
      const atPoint=[cx,fy-233*U];
      const size=scene.action==='toast'?335:540;
      const cam=CAMDIR.shot('insert',{at:atPoint,size,frac:longForm?.67:.85});
      const world=(c,tl)=>{c.save();c.translate(...atPoint);
        if(scene.action==='toast')toastAction(c,tl-onset);
        else drawSkipWatch(c,20.69+tl-onset);
        c.restore()};
      shots.push([reveal,out,()=>({set:scene.set,actors:[],world,cam,setO:{fg:false},focus:atPoint}),{sub:'insert '+scene.action}]);
      cues.push([base+onset,scene.action==='toast'?'spring':'magic',.32]);
      add(out,b,1-idx,'reaction','consequence');
      continue;
    }
    const split=b-a>(longForm?3.25:1.72);
    // Cut to the listener just before the stressed clause of an opening question.
    const replyTime=!longForm && i===1 && l.text.endsWith('?')?Math.max(a+.7,at[i]+.51*l.dur):b-.63;
    const end=!split?b:replies[i]!=null?Math.max(a+(longForm?1:.55),Math.min(b-(longForm?.92:.48),replies[i]-.12)):
        longForm?b-1.23:Math.min(b-.48,replyTime);
    const pair=(i===0 && longForm) || beat.pair;
    // A short opens on the speaker. Let a landscape scene establish who's where.
    const returnToPair=i>0 && i%4===0 && !beat.aside && !split;
    if(returnToPair){add(a,b,-1,'twoShot',l.text);continue;}
    add(a,end,pair?-1:idx,pair?'twoShot':beat.aside||(!longForm&&i===0)?'reaction':/shock|sad|panic|smug/.test(beat.face)?'emotion':'dialogue',l.text);
    if(split)add(end,b,1-idx,'reaction','listener');
  }
  music.push([base,scene.mood||'happy']);
  return {shots,lines:entries.map((l,i)=>[l.i,at[i]]),direct:true};
 });
}
const SHOTS=STORY.shots,CUES=cues,MUSIC=music;
window.SUITE=STORY.suite;window.VOICE_AT=STORY.voiceAt;
