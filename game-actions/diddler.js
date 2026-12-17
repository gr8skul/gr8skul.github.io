'use strict';
// This adapter loads only on diddler.html, after the normal BCB scripts.
(()=>{
const rules={hits:3,camera:3,prize:4,window:5000,interval:2350,spacing:330,speed:310};
const title='Boss 01 · The Diddler';
const hint=document.getElementById('bossHint');
let finale,redNote;
function redSprite(sheet){
 const tile=document.createElement('canvas');tile.width=96;tile.height=128;
 const g=tile.getContext('2d');
 g.drawImage(sheet,1152,512,384,512,0,0,96,128);
 const pixels=g.getImageData(0,0,96,128),p=pixels.data;
 for(let i=0;i<p.length;i+=4){
  const light=Math.max(p[i],p[i+1]);
  p[i]=light*1.3;p[i+1]=light*.11;p[i+2]=light*.17;
 }
 g.putImageData(pixels,0,0);return tile;
}
const flames=new Image();
flames.src='assets/diddler/fire.png';
let elf,crew,duel;
function loadArt(url,rows){
 return new Promise((resolve,reject)=>{
  const art=new Image();
  art.onerror=reject;
  art.onload=()=>{
   try{
    const tile=document.createElement('canvas');tile.width=1536;tile.height=512*rows;
    const g=tile.getContext('2d');
    g.drawImage(art,0,art.height*(1-rows/2),art.width,art.height*rows/2,0,0,tile.width,tile.height);
    const image=g.getImageData(0,0,tile.width,tile.height),p=image.data;
    for(let i=0;i<p.length;i+=4){
     const key=Math.min(p[i+1],p[i+2])-p[i];
     if(key>28)p[i+3]=Math.max(0,255-2.3*(key-28));
    }
    g.putImageData(image,0,0);resolve(tile);
   }catch(err){reject(err)}
  };
  art.src=url;
 });
}
arenaSaveKey=()=> 'gr8skul.diddler.sandbox';
readMazeRun=()=>null;
saveRunProgress=()=>{};
showHiScoreEntry=()=>{};
gameTitle=()=>title;
const normalMenu=showGameMenu;
showGameMenu=function(message,level,finished=false){
 if(finished&&duel?.lost)message='Game over · The Diddler wins!';
 normalMenu(message,WALK_SELECTION,finished);
 document.title=title;
 gameMessage.textContent=finished?message:'The Diddler';
 startButton.textContent=finished?'Replay':'Start';
 hint.hidden=false;
 hint.textContent=finished?'Camera first. Then one whole note to the guitar.':'Whole notes pull Barbie toward GS. Shoot down red notes to protect her. Take down the camera, then hit the guitar with a whole note.';
};
startButton.addEventListener('click',()=>{hint.hidden=true});
document.getElementById('bossRetry').onclick=()=>{closePauseMenu();beginLevel(WALK_SELECTION)};
const musicShop=new Image();
musicShop.src='assets/scenery/shops/music.webp';
drawBcbShops=function(){
 ctx.fillStyle='#351e2b';ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 if(musicShop.naturalWidth){
  const width=Math.max(675,W*.74);
  for(let i=-1;i<=1;i++)ctx.drawImage(musicShop,(W-width)/2+i*width,0,width+1,BCB_SHOP_HEIGHT);
  ctx.fillStyle='#1e112b75';ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 }
};
startMazeWave=function(number,now){
 mazeWave={number:1,doors:[],arrivals:[]};
 bomScene(now);mazeDot.x=mazeDot.worldX=W*.36;
 hero.x=W*.19;hero.y=438-streetOffset(hero);
 mazeDot.walking=false;duel={cam:rules.camera,hp:rules.hits,prize:0,phase:'live',since:now,next:now+1200,shots:[],queue:[],hint:'',until:0,flash:0,width:W};
};
function setPhase(name,now){
 if(name==='live')duel.cam=rules.camera;
 duel.phase=name;duel.since=now;duel.next=now+620;duel.shots=[];duel.queue=[];duel.until=0;
}
function say(text,now){duel.hint=text;duel.until=now+850}
function end(message){
 duel.phase='done';notes.length=0;duel.shots=[];duel.queue=[];
 showGameMenu(message,WALK_SELECTION,true);
}
function spots(){
 const bossX=W*.81,camX=W*.46;
 return {bossX,camX,gx:bossX-13,gy:257,cx:camX+8,cy:418};
}
// Fixed arena with the normal street movement, including thumb clearance.
scrollBom=function(){hero.x=Math.max(hero.x,stickClearance())};
resizeWalkingTarget=function(ratio){
 hero.x=Math.max(27,Math.min(W-27,hero.x*ratio));
 mazeDot.x=mazeDot.worldX=mazeDot.x*ratio;
 if(duel){for(const n of duel.shots)n.x*=ratio;duel.width=W}
};
updateBarbieWalk=()=>{mazeDot.walking=false};
progressMazeWave=resolveBcbPayoutHit=()=>{};
const normalMove=move;
move=dt=>{if(!duel?.lost)normalMove(dt)};
function cameraHit(now){
 if(duel.phase==='live'&&!--duel.cam)setPhase('quiet',now);
}
function pull(side,now){
 const d=duel,b=mazeDot;
 if(side>0)d.impact={at:now,x:b.x,y:streetY(b)};
 d.prize+=side;d.flash=now+230;d.side=side;
 if(Math.abs(d.prize)<rules.prize)return;
 stopBarbieWalk();
 Object.assign(b,{bonusHitAt:now,stage:0,lowerAt:0,crossing:'out',walkAt:now,walkStep:0,rings:[]});
 d.lost=side>0;d.shots=[];d.queue=[];d.contact=0;
 if(!d.lost)d.prize=0;
 hurtUntil=whiteFlashUntil=0;
}
function sequence(dt,now){
 const d=duel,b=mazeDot;
 if(d.lost&&b.crossing){
  if(now-b.walkAt<360)return;
  const t=Math.min(1,(now-b.walkAt-360)/BCB_CROSS_MS);
  b.x=b.worldX=W*(.36+.45*Math.min(1,t/.9));
  b.y=bcbWalkY()+(H-115-bcbWalkY())*t;
  b.facing=1;b.stride=(now-b.walkAt)%1040;
  b.walkStep=Math.floor(t*20);
  if(t===1){delete b.crossing;b.revealAt=now;d.turn=0}
 }else if(d.lost&&b.revealAt!=null){
  const elapsed=now-b.revealAt;
  d.turn=elapsed<310?Math.floor(elapsed/155):Math.min(5,2+Math.floor(Math.max(0,elapsed-610)/155));
  if(d.turn===5&&!d.burst){d.burst=true;startMazeAura(now)}
 }else updateBcbCycle(dt,now);
 b.walking=false;
 if(b.auraStart!=null&&!d.contact){
  const {x,y,r,gap}=mazeAuraGeometry(now),{gx,gy,cx,cy}=spots();
  const [u,v]=d.lost?[gx,gy]:[cx,cy];
  if(Math.hypot(Math.abs(x-u)-gap,y-v)<=r+25){
   d.contact=now;
   if(!d.lost)cameraHit(now);
  }
 }
 updateMazeAura(now);
 if(d.lost&&d.contact&&!playerDead&&now-d.contact>=540)killPlayer(now,'duel');
}
updateMazeDot=function(dt,now){
 if(!duel||duel.phase==='done')return;
 const d=duel;d.dt=dt;
 sequence(dt,now);
 if(bcbProtected()||playerDead){
  d.shots=[];d.queue=[];d.since+=dt*1000;d.next=now+900;
  return;
 }
 const age=now-d.since;
 if(d.phase==='shock'&&age>=1550){
  if(!d.hp){end('Gr8skul wins!');return}
  setPhase('live',now);
 }
 if(d.phase==='quiet'&&age>=rules.window)setPhase('live',now);
 if(d.phase==='live')launch(d,now);
};
function launch(d,now){
 if(now>=d.next&&!d.queue.length){
  // Choose one slot per volley, avoiding adjacent reds across the break.
  const choices=[0,1,2,3,4].filter(i=>now+i*rules.spacing-(d.lastRed??-Infinity)>=1700);
  const slot=choices[Math.floor(Math.random()*choices.length)]??4;
  const lanes=[1,2,3,4];
  lanes.splice(slot,0,0);
  d.queue=lanes.map((lane,i)=>({lane,at:now+i*rules.spacing}));
  d.next=now+rules.interval;
 }
 if(!d.queue.length||now<d.queue[0].at)return;
 const {lane}=d.queue.shift(),{gx,gy}=spots();
 const a=lane?[0,-.68,.32,.64,1.04][lane]+.18*Math.sin(now/530):Math.atan2(streetY(mazeDot)-gy,gx-mazeDot.x);
 if(!lane)d.lastRed=now;
 d.shots.push({lane,born:now,x:gx,y:gy,vx:-rules.speed*Math.cos(a),vy:rules.speed*Math.sin(a),until:now+4200});
}
function shotScale(y){
 const depth=Math.max(0,Math.min(1,(y-135)/(H-151)));
 return .86+.44*depth+.27*depth*depth;
}
function steer(n,dt,now,claimed){
 if(!n.lane){
  const dx=mazeDot.x-n.x,dy=streetY(mazeDot)-n.y;
  const speed=rules.speed/Math.max(1,Math.hypot(dx,dy));
  n.vx=dx*speed;n.vy=dy*speed;return;
 }
 if(now-n.born<180)return;
 let x=hero.x,y=streetY(hero),target,nearest=480;
 if(n.lane%2){
  for(const p of notes){
   if(claimed.has(p))continue;
   const dist=Math.hypot(p.x-n.x,p.y-n.y);
   if(dist<nearest){nearest=dist;target=p}
  }
  if(target){
   claimed.add(target);
   const lead=Math.min(90,nearest*.45);
   x=target.x+(target.dx||0)*lead;y=target.y+(target.dy||0)*lead;
  }else y+=n.lane===1?-78:78;
 }
 const angle=Math.atan2(n.vy,n.vx),delta=Math.atan2(y-n.y,x-n.x)-angle;
 const limit=dt*(target?5.2:2.45),turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 const heading=angle+Math.max(-limit,Math.min(limit,turn));
 const speed=target?290:230;
 n.vx=Math.cos(heading)*speed;n.vy=Math.sin(heading)*speed;
}
checkEnemyContact=function(now){
 if(!duel||duel.phase!=='live'||playerDead||!gameActive||bcbProtected())return;
 const d=duel,dt=d.dt||0,claimed=new Set();
 for(let i=d.shots.length-1;i>=0;i--){
  const n=d.shots[i];steer(n,dt,now,claimed);
  const x=n.x+n.vx*dt,y=n.y+n.vy*dt;
  if(now>n.until||x<-28||x>W+28){d.shots.splice(i,1);continue}
  if(arenaShotHits(n.x,n.y,x,y,17*shotScale(y))){
   d.shots.splice(i,1);
   if(now>=nextDamageAt){
    loseJoy();updateLifeDisplay();hurtUntil=now+650;nextDamageAt=now+900;
    if(!life){end('Out of Joy');return}
   }
  }else if(!n.lane&&hitsBarbie(n.x,n.y,x,y)){
   d.shots.splice(i,1);pull(1,now);if(d.lost)return;
  }else{
   n.px=n.x;n.py=n.y;n.x=x;n.y=y;
   if(y<135||y>H-16){n.vy*=-1;n.y=Math.max(135,Math.min(H-16,y))}
  }
 }
};
updateSpider=()=>{};
updateGoblin=updateRobot=updateGoblinEffects=updateBcbExtras=()=>{};
const hitsBarbie=mazeSegmentHitsDot;
mazeSegmentHitsDot=()=>false;
noteHitsPair=function(n,x,y,now){
 const d=duel,{gx,gy,cx,cy}=spots();
 if(!d||d.phase==='done'||bcbProtected())return false;
 const block=d.shots.findIndex(s=>pointSegmentDistance(0,0,x-(s.px??s.x),y-(s.py??s.y),n.x-s.x,n.y-s.y)<10+20*shotScale(s.y));
 if(block>=0){d.shots.splice(block,1);return true}
 if(n.type===0&&d.phase==='live'&&hitsBarbie(x,y,n.x,n.y)){pull(-1,now);return true}
 const hit=(u,v,w,h)=>pointSegmentDistance(0,0,(x-u)/w,(y-v)/h,(n.x-u)/w,(n.y-v)/h)<=1;
 if(d.phase==='live'&&hit(cx,cy,72,92)){
  cameraHit(now);return true;
 }
 if(!hit(gx,gy,40,46))return false;
 if(d.phase==='live')say('Cut the camera first',now);
 else if(d.phase==='quiet'){
  if(n.type!==0)say('Wait a beat • whole notes only',now);
  else{d.hp--;setPhase('shock',now);}
 }
 return true;
};
function drawSprite(sheet,index,x,y,height,turn){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#190c2288';ctx.beginPath();ctx.ellipse(0,0,height*.21,10,0,0,Math.PI*2);ctx.fill();
 ctx.rotate(turn);
 ctx.drawImage(sheet,index%4*384,Math.floor(index/4)*512,384,512,-height*.375,-height,height*.75,height);ctx.restore();
}
function label(text,x,y,size,color){
 ctx.save();ctx.textAlign='center';ctx.font='900 '+size+'px system-ui';ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#211021';ctx.fillStyle=color;
 ctx.strokeText(text,x,y,W*.94);ctx.fillText(text,x,y,W*.94);ctx.restore();
}
function mark(x,y,r){
 ctx.save();ctx.strokeStyle='#ffee89';ctx.lineWidth=3;
 for(let i=0;i<4;i++){ctx.beginPath();let a=i*Math.PI/2+.4;ctx.arc(x,y,r,a,a+.72);ctx.stroke()}
 ctx.restore();
}
drawBomCast=function(now){
 if(!duel||!elf||!crew)return;
 const d=duel,age=now-d.since,live=d.phase==='live',quiet=d.phase==='quiet',shock=d.phase==='shock';
 const {gx,gy,cx,cy,bossX,camX}=spots();
 const pose=live?[0,1,2,3,2,1][Math.floor(age/150)%6]:shock?(age<425?6:7):age<400?4:5;
 const cast=[
  [449,()=>d.lost&&d.contact?drawSprite(finale,6,bossX,449,328,0):drawSprite(elf,pose,bossX,449,328,live?.012*Math.sin(now/150):shock?.05*Math.sin(age/40)*Math.exp(-age/430):0)],
  [514,()=>drawSprite(crew,live?(Math.sin(now/520)>.55?1:0):quiet&&age<430?2:3,camX,514,220,0)]
 ];
 for(const actor of [hero,mazeDot]){
  const feet=streetFeet(actor);
  cast.push([feet,()=>{
   ctx.save();ctx.translate(actor.x,feet);
   if(actor===mazeDot&&d.impact){
    const t=Math.min(1,(now-d.impact.at)/360);
    ctx.rotate(-.19*Math.sin(t*2*Math.PI)*(1-t));
    ctx.translate(0,-12*Math.sin(t*Math.PI));
   }
   const k=streetDepth(actor);ctx.scale(k,k);ctx.translate(-actor.x,-feet);
   if(actor===hero)drawHero();else if(d.lost&&now-mazeDot.walkAt>=360&&mazeDot.crossing&&mazeDot.walkStep<18&&barbieWalkSheet.naturalWidth)drawBarbieWalk();
   else if(d.turn!=null){
    ctx.drawImage(finale,d.turn%4*384,Math.floor(d.turn/4)*512,384,512,actor.x-72,feet-(d.turn<4?175:182),144,192)
   }else drawMazeGirl(now);ctx.restore()
  }]);
 }
 cast.sort((a,b)=>a[0]-b[0]);for(const item of cast)item[1]();
 drawMazeAura(now);
 if(d.impact){
  const {at,x,y}=d.impact,t=(now-at)/580;
  if(t>=1)d.impact=null;
  else{
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=1-t*t;
   const r=18+66*Math.sqrt(t);
   ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5,c=Math.cos(a),s=Math.sin(a);
    ctx.moveTo(c*(r+9),s*(r+9));ctx.lineTo(c*(r+23),s*(r+23));
   }
   ctx.strokeStyle='#b30027';ctx.lineWidth=7;ctx.stroke();
   ctx.strokeStyle='#fff6de';ctx.lineWidth=3;ctx.stroke();
   label('!',49,-49-22*t,42,'#ff4141');ctx.restore();
  }
 }
 if(bcbProtected()||d.phase==='done')return;
 for(const n of d.shots){
  const f=(Math.floor((now-n.born)/85)+n.lane)%4;
  ctx.save();ctx.translate(n.x,n.y);const scale=shotScale(n.y);ctx.scale(scale,scale);
  const glow=ctx.createRadialGradient(0,0,5,0,0,49);
  glow.addColorStop(0,n.lane?'#eeff64ee':'#ffb097ff');glow.addColorStop(1,n.lane?'#abff0000':'#ff002200');
  ctx.fillStyle=glow;ctx.fillRect(-49,-49,98,98);
  if(flames.naturalWidth)ctx.drawImage(flames,f%2*160,Math.floor(f/2)*160,160,160,-46,-49,92,88);
  // A dark center separates the glyph from bright storefronts and flames.
  ctx.beginPath();ctx.ellipse(0,0,23,30,0,0,Math.PI*2);
  ctx.fillStyle=n.lane?'#101022dd':'#210315';ctx.fill();
  if(!n.lane){
   ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();
   ctx.shadowColor='#ff142e';ctx.shadowBlur=7;
   ctx.drawImage(redNote,-27,-36,54,72);
  }
  else ctx.drawImage(finale,1152,512,384,512,-27,-36,54,72);
  ctx.restore();
 }
 if(live)mark(cx,cy,84);else if(quiet)mark(gx,gy,48);
 if(shock)label(age<425?'?!':'−1 HP',bossX,110,27,'#ffbe62');
 if(now<d.flash)label(d.side>0?'D +1':'GS +1',mazeDot.x,mazeDot.y-82,25,'#ff8cbd');
 const action=now<d.until?d.hint:live?'Block red notes • Hit the cameraman':quiet?'Whole note → white guitar':'Raging confusion!';
 ctx.fillStyle='#170f23dd';ctx.fillRect(W/2-254,59,508,61);
 label('GS        CAMERA '+d.cam+'/3     •     BOSS '+d.hp+'/3       DIDDLER',W/2,80,19,'#ffe6aa');
 ctx.fillStyle='#ff79bc';ctx.fillRect(W/2-235,87,235,5);
 ctx.fillStyle='#b0d01d';ctx.fillRect(W/2,87,235,5);
 ctx.fillStyle='white';ctx.fillRect(W/2+235*d.prize/rules.prize-4,84,8,11);
 label(action,W/2,113,18,quiet?'#7fffc5':'#fff6e1');
 if(quiet){ctx.fillStyle='#79ffc8';ctx.fillRect(W/2-254,117,508*Math.max(0,1-age/rules.window),3)}
};
showGameMenu(title,WALK_SELECTION);
startButton.disabled=true;
Promise.all([loadArt('assets/diddler/elf.webp',2),loadArt('assets/diddler/crew.webp',1),loadArt('assets/diddler/finale.webp',2)]).then(images=>{
 [elf,crew,finale]=images;redNote=redSprite(finale);startButton.disabled=false;
}).catch(()=>{hint.textContent='Boss artwork failed to load. Refresh to retry.'});
})();