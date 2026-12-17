'use strict';
// This adapter loads only on diddler.html, after the normal BCB scripts.
(()=>{
const rules={hits:3,prize:12,window:5000,interval:660,speed:375};
const title='Boss 01 · The Diddler';
const hint=document.getElementById('bossHint');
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
 normalMenu(message,WALK_SELECTION,finished);
 document.title=title;
 gameMessage.textContent=finished?message:'The Diddler';
 startButton.textContent=finished?'Replay':'Start';
 hint.hidden=false;
 hint.textContent=finished?'Camera first. Then one whole note to the guitar.':'Stop him landing 12 notes on Barbie. Hit the cameraman, then the white guitar with a whole note. Three rounds to win.';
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
 duel={hp:rules.hits,prize:0,phase:'live',since:now,next:now+1200,shots:[],hint:'',until:0,flash:0,width:W};
};
function setPhase(name,now){
 duel.phase=name;duel.since=now;duel.next=now+620;duel.shots=[];duel.until=0;
}
function say(text,now){duel.hint=text;duel.until=now+850}
function end(message){
 duel.phase='done';notes.length=0;duel.shots=[];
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
updateBarbieWalk=function(dt){
 const b=mazeDot;b.walking=true;
 b.worldX+=96*dt*b.facing;
 if(b.worldX>=W*.56)b.facing=-1;
 if(b.worldX<=W*.25)b.facing=1;
 b.x=b.worldX;b.stride=(b.stride+768*dt)%1040;
};
progressMazeWave=()=>{};
updateMazeDot=function(dt,now){
 if(!duel||playerDead)return;
 duel.dt=dt;
 updateMazeAura(now);updateBcbCycle(dt,now);
 if(bcbProtected()){
  duel.shots=[];duel.since+=dt*1000;duel.next=now+900;
  return;
 }
 const d=duel,age=now-d.since;
 if(d.phase==='shock'&&age>=1550){
  if(!d.hp){end('Gr8skul wins!');return}
  setPhase('live',now);
 }
 if(d.phase==='quiet'&&age>=rules.window)setPhase('live',now);
 if(d.phase==='live'&&now>=d.next){
  const {gx,gy}=spots();
  d.shots.push({x:gx,y:gy});
  d.next=now+rules.interval;
 }
};
// Process the final rescue note before incoming damage, as in BCB.
checkEnemyContact=function(now){
 if(!duel||duel.phase!=='live'||playerDead||!gameActive||bcbProtected())return;
 const d=duel,dt=d.dt||0;
 for(let i=d.shots.length-1;i>=0;i--){
  const n=d.shots[i],dx=mazeDot.x-n.x,dy=streetY(mazeDot)-n.y;
  const dist=Math.hypot(dx,dy)||1,k=Math.min(1,rules.speed*dt/dist);
  const x=n.x+dx*k,y=n.y+dy*k;
  if(arenaShotHits(n.x,n.y,x,y,9)){
   d.shots.splice(i,1);
   if(now>=nextDamageAt){
    loseJoy();updateLifeDisplay();hurtUntil=now+650;nextDamageAt=now+900;
    if(!life){end('Out of Joy');return}
   }
  }else if(dist<=22+rules.speed*dt){
   d.shots.splice(i,1);d.prize++;d.flash=now+230;
   if(d.prize>=rules.prize){end('The Diddler stole the prize!');return}
  }else{n.x=x;n.y=y}
 }
};
updateSpider=()=>{};
updateGoblin=updateRobot=updateGoblinEffects=updateBcbExtras=()=>{};
// At full Joy Barbie has no note effect. Keep the exposed guitar reachable.
const hitsBarbie=mazeSegmentHitsDot;
mazeSegmentHitsDot=function(...args){
 if(life>=7&&duel?.phase==='quiet')return false;
 return hitsBarbie(...args);
};
noteHitsPair=function(n,x,y,now){
 const d=duel,{gx,gy,cx,cy}=spots();
 if(!d||d.phase==='done'||bcbProtected())return false;
 const hit=(u,v,w,h)=>pointSegmentDistance(0,0,(x-u)/w,(y-v)/h,(n.x-u)/w,(n.y-v)/h)<=1;
 if(d.phase==='live'&&hit(cx,cy,72,92)){
  setPhase('quiet',now);return true;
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
  [449,()=>drawSprite(elf,pose,bossX,449,328,live?.012*Math.sin(now/150):shock?.05*Math.sin(age/40)*Math.exp(-age/430):0)],
  [514,()=>drawSprite(crew,live?(Math.sin(now/520)>.55?1:0):quiet&&age<430?2:3,camX,514,220,0)]
 ];
 for(const actor of [hero,mazeDot]){
  const feet=streetFeet(actor);
  cast.push([feet,()=>{
   ctx.save();ctx.translate(actor.x,feet);const k=streetDepth(actor);ctx.scale(k,k);ctx.translate(-actor.x,-feet);
   if(actor===hero)drawHero();else drawMazeGirl(now);ctx.restore()
  }]);
 }
 cast.sort((a,b)=>a[0]-b[0]);for(const item of cast)item[1]();
 drawMazeAura(now);
 if(bcbProtected()||d.phase==='done')return;
 for(const n of d.shots)label('♪',n.x,n.y+10,38,'#ff67b3');
 if(live)mark(cx,cy,84);else if(quiet)mark(gx,gy,48);
 if(shock)label(age<425?'?!':'−1 HP',bossX,110,27,'#ffbe62');
 if(now<d.flash)label('+1',mazeDot.x,mazeDot.y-82,25,'#ff8cbd');
 const action=now<d.until?d.hint:live?'Hit the cameraman':quiet?'Whole note → white guitar':'Raging confusion!';
 ctx.fillStyle='#170f23dd';ctx.fillRect(W/2-254,59,508,61);
 label('THE DIDDLER   '+d.hp+' / '+rules.hits+' HP      •      PRIZE   '+d.prize+' / '+rules.prize,W/2,83,21,'#ffe6aa');
 label(action,W/2,110,20,quiet?'#7fffc5':'#fff6e1');
 if(quiet){ctx.fillStyle='#79ffc8';ctx.fillRect(W/2-254,117,508*Math.max(0,1-age/rules.window),3)}
};
showGameMenu(title,WALK_SELECTION);
startButton.disabled=true;
Promise.all([loadArt('assets/diddler/elf.webp',2),loadArt('assets/diddler/crew.webp',1)]).then(images=>{
 [elf,crew]=images;startButton.disabled=false;
}).catch(()=>{hint.textContent='Boss artwork failed to load. Refresh to retry.'});
})();