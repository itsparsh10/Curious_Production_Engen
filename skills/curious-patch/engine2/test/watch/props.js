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
   c.save();c.scale(.9,.9);
   poly('#895539',[[-32,-111],[32,-111],[32,111],[-32,111]]);
   disk(75,'#F6AE30');disk(62,'#FFF6DA');
   for(let j=0;j<12;j++){c.rotate(Math.PI/6);c.fillStyle=line;c.fillRect(-2,-56,4,9)}
   c.save();c.rotate(.4+tt*.13+Math.PI*2*smooth(clamp((tt-22)/1.25)));
   poly('#FF6A65',[[-4,2],[0,-42],[4,2]]);c.restore();
   c.save();c.rotate(-1+tt*.02);poly('#1E998D',[[-4,2],[0,-25],[4,2]]);c.restore();disk(5,line);
   c.fillStyle='#71401B';c.font='900 15px Montserrat';c.textAlign='center';c.fillText('SKIP',0,31);
   c.restore();
  }else if(n===1||n===3){
   const k=smooth(clamp((tt-142.32)/3.28)), fly=4*k*(1-k);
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
