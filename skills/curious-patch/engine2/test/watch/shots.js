// A cardboard rocket made from tape, a cereal box and two paper wings.
function watchBusiness(n,x,y,base){
 const basket=PROP.basket({col:'#4786B9',fill:.65});
 return (c,lt,t)=>{
  const tt=base+lt;
  c.save();c.translate(x,y);
  const line='#492c26';
  function poly(col,pts){
    c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.fillStyle=col;c.fill();c.strokeStyle=line;c.lineWidth=4;c.lineJoin='round';c.stroke();
  }
  function disk(r,col){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=col;c.fill();c.strokeStyle=line;c.lineWidth=3;c.stroke()}
  if(n===0){
   c.translate(0,-196);
   drawSkipWatch(c,tt);
  }else if(n===1||n===3){
   const k=clamp((tt-launch)/(landing-launch)), fly=4*k*(1-k);
   c.save();c.globalAlpha=.26-.18*fly;c.fillStyle='#4D251F';c.beginPath();c.ellipse(n===3?-75+183*k:0,0,88-28*fly,16,0,0,Math.PI*2);c.fill();c.restore();
   const bin=part=>{c.save();c.translate(108,0);basket(c,164,U,4,part);c.restore()};
   if(n===3)bin('back');
   c.save();c.translate(n===3?-75+183*k:0,-74-274*fly-53*k);c.rotate(.43*fly+.21*k);
   if(n===3&&fly>.01){
     const h=51+10*Math.sin(tt*43);
     poly('#F46636',[[-22,54],[0,54+h],[22,54]]);poly('#FFDF77',[[-11,54],[0,54+h*.63],[11,54]]);
   }
   if(tt>66){
     for(const side of [-1,1]){c.save();c.scale(side,1);poly('#309C98',[[32,0],[87,48],[87,70],[32,55]]);c.restore()}
   }
   poly('#EFB66B',[[-43,-53],[43,-53],[43,58],[-43,58]]);
   poly('#F36351',[[-51,-52],[0,-113],[51,-52]]);
   c.fillStyle='#FFE9AB';c.fillRect(-39,33,78,14);
   c.save();c.translate(0,-12);disk(27,'#FFF0BC');disk(20,'#449BAF');c.restore();
   if(tt>66){c.fillStyle='#274858';c.font='900 14px Montserrat';c.textAlign='center';c.fillText('PICKLE',0,29)}
   c.restore();if(n===3)bin('front');
  }
  c.restore();
 };
}
// A two-person dialogue template. Consecutive lines in a room share actor state.
// The author can replace any block with a choreographed action sequence.
// Time take-off to the voiced cue. Before alignment only the line plan is available.
const launch=WORDS.find(w=>w.line===40&&/^blast/i.test(w.w))?.s??144.64, landing=launch+1.68;
const longForm=FORMAT==='long', shotPlan=EP.dialogue;
const music=[], cues=[];
for(const [n,scene] of shotPlan.entries()){
 const entries=LINES.slice(scene.from,scene.to);
 if(!entries.length)throw Error('Generate web/lines.js first');
 const at=[], ids=scene.cast;
 let d=longForm?.36:.16;
 for(const line of entries){at.push(d);d+=line.dur+(longForm?.43:.2)+(scene.pause?.[line.i]||0)}
 d+=longForm?.44:.12;
 BLOCK('D'+n,scene.set,d,base=>{
  const [cx,fy]=SPOTS(scene.set).center;
  const actors=ids.map((id,j)=>{
   const faces=[],moves=[],looks=[],other=ids[1-j];
   for(const [i,l] of entries.entries()){
    const active=l.who===id, b=EP.beats[l.i], start=Math.max(0,at[i]-.14);
    faces.push([active?start:at[i]+l.dur*.64,active?b.face:b.reply]);
    looks.push([start,other]);
    if(active&&b.aside)looks.push([at[i]+.25,'cam']);
    moves.push([start,active?b.move:'idle',{dir:j?-1:1,hand:j?'L':'R',watch:n===0}]);
    if(!active && (b.reply!=='happy' || l.dur>3.1) && l.dur>1.7 && ![3,6,11,20,43].includes(l.i))
      moves.push([at[i]+l.dur*.62, l.text.endsWith('?')?'lean':/sad|worried/.test(b.reply)?'deflate':/confused|suspicious/.test(b.reply)?'shake':'nod',{dir:j?-1:1,k:.3,mouth:false}]);
   }
   return ACT.make(id,{x:cx+(j?1:-1)*(longForm?275:185)*U,y:fy,face:'happy',faces,looks,do:[[0,'idle'],...moves],speaks:'auto',gesture:false});
  });
  const shots=[],world=watchBusiness(n,cx,fy,base);
  function add(a,b,idx,kind,sub){
    const prop=idx===-2;
    const who=idx<0?actors:[actors[idx]], cam=prop?CAMDIR.shot('insert',{at:[cx,fy-(n===0?196:132)],size:315,frac:.79}):CAMDIR.shot(kind,{actors:who,t0:a,t1:b,lead:idx<0?0:(idx?-1:1)*(longForm?.49:1)});
    // Match reverse angles near the same eye line, maintaining opposite look directions.
    if(longForm && idx>=0 && kind==='dialogue'){
      const atHead=CAMDIR.bounds(who,a,a);
      cam.y=atHead.headY+.134*H/cam.z;
    }
    shots.push([a,b,(tl)=>({set:scene.set,single:idx>=0?ids[idx]:undefined,actors:prop?[]:actors,world:n===0&&!prop?undefined:world,focus:prop?[cx,fy-150]:idx<0?undefined:ids[idx],cam:prop?{...cam,z:cam.z*(1+.05*smooth(clamp((tl-a)/(b-a))))}:cam,setO:{fg:false},fx:{capY:H*(prop?.86:.71)}}),{sub,accent:kind==='reaction'}]);
  }
  for(const [i,l] of entries.entries()){
    const idx=ids.indexOf(l.who),a=i?at[i]-.12:0,b=i+1<at.length?at[i+1]-.12:d;
    if(idx<0)throw Error('Speaker missing from scene '+l.i);
    const beat=EP.beats[l.i];
    if(beat.sound)cues.push([base+at[i]+l.dur,beat.sound,.26]);
    const split=![39,40,41,42,47].includes(l.i)&&b-a>(longForm?3.23:1.65);
    const end=split?b-(longForm?1.23:.63):b;
    const pair=i===0 || beat.pair || [39,40,41,42,47].includes(l.i);
    const object=[3,6,11,20,43].includes(l.i);
    if(object){
      // Keep the question and listener's answer visible around the detail.
      const into=a+.61, out=Math.max(into+.66,Math.min(end-.36,at[i]+l.dur*.64-.08));
      add(a,into,idx,'dialogue',l.text);
      add(into,out,-2,'insert','detail');
      add(out,end,-1,'twoShot','response');
    }else if(l.i===39){
      add(a,a+.57,idx,'reaction',l.text);
      add(a+.57,end,-1,'twoShot','launch');
    }else if(l.i===42){
      add(a,end,idx,'reaction',l.text);
    }else add(a,end,pair?-1:idx,pair?'twoShot':beat.aside?'reaction':'dialogue',l.text);
    if(split)add(end,b,1-idx,'reaction','listener');
  }
  music.push([base,scene.mood||'happy']);
  return {shots,lines:entries.map((l,i)=>[l.i,at[i]]),direct:true};
 });
}
cues.push([20.8,'magic',.4],[66,'magic',.4],[launch,'spring',.36],[landing,'plop',.46]);
const SHOTS=STORY.shots,CUES=cues,MUSIC=music;
window.SUITE=STORY.suite;window.VOICE_AT=STORY.voiceAt;
