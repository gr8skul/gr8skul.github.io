'use strict';
// Interlude 3 and Sumonster are confined to the main street story.
const sumonsterFrames=['sad-1','sad-2','happy-1','happy-2','code-eighth','code-quarter'].map(name=>{
 const a=new Image();a.src='assets/characters/sumonster/'+name+'.png?v=gr8-sum1';return a;
});
const SUMONSTER_HITS=10,SUMONSTER_GOBLIN_HITS=10;
const SUM_CODE_LIFE=12500,SUM_CODE_LIMIT=18,SUM_ERUPTION_MS=720,SUM_LANDING_MS=550;
function interludeThreeState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.interludeThree:null}
function sumonsterState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.sumonster:null}
function sumonsterLocked(){return ['fight','glitch','eruption','goblin','victory'].includes(sumonsterState()?.phase)}
function sumonsterCombat(){return ['fight','glitch','goblin'].includes(sumonsterState()?.phase)}
function recordInterludeThreeSave(now,kind){
 const s=interludeThreeState();if(!s||mazeWave.preludeFour||sumonsterState())return;
 if(kind==='kid')s.kids++;else if(kind==='cyclist')s.cyclists++;else return;
 if(s.car?.phase==='done')queueSumonster(now);
 else if(!s.car&&s.kids+s.cyclists>=4){s.carDue=now;startRoadCar(now)}
}
function updateInterludeThree(now){
 const s=interludeThreeState();if(!s||sumonsterState()||s.car||s.carDue==null||bcbProtected())return;
 startRoadCar(now);
}
function sumonsterShopOverride(index){return sumonsterState()?.shopIndex===index?'music':null}
function queueSumonster(now){
 if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())return false;
 if(sumonsterState())return false;
 const b=mazeDot,shopIndex=Math.max(0,Math.floor((b.scroll+W-1)/BCB_SHOP_WIDTH)+1);
 const s=mazeWave.sumonster={phase:'waiting',shopIndex,midWorld:(shopIndex+.5)*BCB_SHOP_WIDTH,start:now,hits:0,music:[],attacks:[],particles:[]};
 const door=shopDoor(shopIndex);s.doorWorld=door.x+b.scroll;
 s.trioWorld=s.midWorld-180;s.computerWorld=s.midWorld+170;
 delete mazeWave.sidewalkChild;delete mazeWave.sidewalkDepartures;delete mazeWave.nextSidewalkChildAt;
 if(mazeWave.interludeOne){mazeWave.interludeOne.rider=null;mazeWave.interludeOne.flurry=null}
 captureStoryRoundCheckpoint('sumonster-approach',now);return true;
}
function sumonsterObserverWalking(){return !!sumonsterState()?.observerWalk}
function sumonsterLockScroll(s){return Math.max(0,s.midWorld-W*(s.lockFraction??.5))}
function startSumonster(s,now,direct=false){
 const b=mazeDot,old=b.scroll,world=hero.x+old;
 if(direct){b.scroll=sumonsterLockScroll(s);hero.x=recordClamp(world-b.scroll,27,W-27);shiftYouBoughtCamera(b.scroll-old)}
 s.lockFraction=(s.midWorld-b.scroll)/W;
 s.phase='fight';s.fightAt=now;s.nextMusicAt=now+250;
 beginStreetObserverWalk(s,b.scroll+recordClamp(s.midWorld+310-b.scroll,68,W-68),bcbWalkY(),direct);
 restoreBonusJoy();clearInputs();notes.length=0;nextDamageAt=now+1000;
 captureStoryRoundCheckpoint('sumonster',now);
}
function sumTrioView(now){
 const s=sumonsterState();if(!s)return null;
 const depth=streetScaleAt(0,false),size=239*depth,feet=BCB_SHOP_HEIGHT+4;
 const happy=['victory','done'].includes(s.phase),frame=(happy?2:0)+Math.floor(now/(happy?220:370))%2;
 return {x:s.trioWorld-mazeDot.scroll,feet,size,depth,frame,happy};
}
function sumComputerView(now){
 const s=sumonsterState();if(!s||!['waiting','fight','glitch'].includes(s.phase))return null;
 const depth=streetScaleAt(.45,false),pulse=.91+.19*(1+Math.sin((now-s.start)/470))/2;
 const w=225*depth*pulse,h=w*406/428,feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.45;
 return {x:s.computerWorld-mazeDot.scroll,feet,w,h,depth,pulse,s};
}
// Pull GS's smoke into the disk-drive slot beneath the display.
function sumComputerSwallowTarget(now){
 const a=sumComputerView(now);if(!a)return null;
 return {x:a.x+a.w*.17,y:a.feet-a.h*.336};
}
function sumPlayerFloorY(x){
 const a=sumTrioView(gameNow());
 return a&&sumonsterLocked()?a.feet+18-streetOffset(hero):-Infinity;
}
function drawSumTrio(a){
 if(!a||a.x<-a.size||a.x>W+a.size)return;
 const img=sumonsterFrames[a.frame];if(!img.complete||!img.naturalWidth)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.25)';ctx.beginPath();ctx.ellipse(a.x,a.feet,a.size*.40,6*a.depth,0,0,Math.PI*2);ctx.fill();
 ctx.drawImage(img,a.x-a.size/2,a.feet-a.size,a.size,a.size);ctx.restore();
}
function drawSumComputer(a,now){
 if(!a||a.x<-a.w||a.x>W+a.w)return;
 const art=trophyArtwork.computer.image;if(!art.complete||!art.naturalWidth)return;
 const x=a.x-a.w/2,y=a.feet-a.h,glitch=a.s.phase==='glitch'||now-(a.s.glitchAt??-10000)<520,glow=recordClamp((1-a.pulse)/.10,0,1);
 ctx.save();ctx.fillStyle='rgba(22,13,25,.30)';ctx.beginPath();ctx.ellipse(a.x,a.feet,a.w*.45,8*a.depth,0,0,Math.PI*2);ctx.fill();
 ctx.shadowColor='#70ff3c';ctx.shadowBlur=glow*32*a.depth;
 ctx.drawImage(art,x,y,a.w,a.h);ctx.shadowBlur=0;
 // Replace only the old CRT text, leaving the original trophy artwork intact.
 ctx.fillStyle='#002b03';ctx.fillRect(x+a.w*.243,y+a.h*.18,a.w*.475,a.h*.228);
 ctx.fillStyle=glitch&&Math.floor(now/70)%2?'#ffffff':'#aaff4e';
 ctx.font='bold '+Math.max(6,a.w*.044)+'px monospace';ctx.textAlign='left';ctx.textBaseline='middle';
 const lines=['SUNO is prompted:','SLOP-TUNES','delivered'];
 for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],x+a.w*.255,y+a.h*(.215+i*.067),a.w*.452);
 if(glitch){for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#dfff8d':'#001000';ctx.fillRect(x+a.w*.25,y+a.h*(.17+(Math.sin(now/53+i)*.5+.5)*.26),a.w*.45,2*a.depth)}}
 if(a.s.phase==='fight'||glitch){const hp=Math.max(0,1-a.s.hits/SUMONSTER_HITS);ctx.fillStyle='#2b252b';ctx.fillRect(a.x-a.w*.31,y-12,a.w*.62,6);ctx.fillStyle='#9be94e';ctx.fillRect(a.x-a.w*.31,y-12,a.w*.62*hp,6)}
 ctx.restore();
}
function sumSparks(s,a,now,count,burst=false){
 for(let i=0;i<count;i++){
  const angle=Math.random()*Math.PI*2,v=(45+Math.random()*(burst?230:115))*a.depth;
  s.particles.push({x:a.x+mazeDot.scroll,y:a.feet-a.h*.6,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-50*a.depth,life:.35+Math.random()*(burst?1.1:.65),size:(2+Math.random()*6)*a.depth,color:['#f4e999','#73ff34','#ff9732','#eaf6fb'][i%4]});
 }
}
function emitSumMusic(s,now,happy=false){
 const a=sumTrioView(now),angle=Math.random()*Math.PI*2;
 const from=a.x+mazeDot.scroll+(Math.random()-.5)*a.size*.68;
 s.music.push({x:from,y:a.feet-a.size*(.38+Math.random()*.35),born:now,depth:a.depth,happy,angle,kind:Math.random()<.5?2:3});
}
function sumCodeHeight(p){return (p.kind===0?68:82)*p.depth}
function sumCodeWidth(p){return sumCodeHeight(p)*(p.kind===0?151:104)/180}
function sumCodeRadius(p){return Math.min(sumCodeHeight(p)*.34,sumCodeWidth(p)*.44)}
function emitCodeNote(s,now,kind=null){
 const a=sumComputerView(now);if(!a)return;
 const x=a.x+mazeDot.scroll,y=a.feet-a.h*.55,dx=hero.x+mazeDot.scroll-x,dy=streetY(hero)-y,d=Math.hypot(dx,dy)||1;
 const type=kind??(Math.random()<.5?0:1),speed=(type===0?152:120)*a.depth;
 if(s.attacks.length>=SUM_CODE_LIMIT)s.attacks.shift();
 s.attacks.push({x,y,vx:dx/d*speed,vy:dy/d*speed,kind:type,depth:a.depth,born:now});
}
// Both a fatal rush and a fatal smoke shot use the existing goblin
// swallow animation. Clear live shots so a late note cannot win the fight
// after GS has already been swallowed.
function sumGoblinConsume(now){
 const s=sumonsterState();
 if(playerDead||life>0||!goblin?.sumonsterGoblin||s?.phase!=='goblin')return false;
 notes.length=0;mazeGoblinSmokeShots.length=0;s.attacks=[];
 delete goblin.contactStrike;goblin.flashUntil=now;goblin.walking=false;
 consumePlayer(now,true);return true;
}
function sumComputerConsume(now){
 const s=sumonsterState();
 if(playerDead||life>0||!s||!['fight','glitch'].includes(s.phase)||!sumComputerSwallowTarget(now))return false;
 notes.length=0;s.attacks=[];mazeGoblinSmokeShots.length=0;
 consumePlayer(now,true,'computer');return playerDead;
}
function sumDamage(now,source='computer'){
 if(playerDead||bcbProtected()||now<nextDamageAt)return false;
 loseJoy();hurtUntil=now+850;whiteFlashUntil=now+420;nextDamageAt=now+1050;updateLifeDisplay();
 if(life<=0&&!(source==='goblin'?sumGoblinConsume(now):sumComputerConsume(now)))killPlayer(now,'contact');
 return true;
}
function updateSumMusic(s,dt,now){
 const a=sumComputerView(now),happy=s.phase==='victory'||s.phase==='done';
 if(now>=(s.nextMusicAt??now)){
  emitSumMusic(s,now,happy||!a);if(happy)emitSumMusic(s,now,true);
  s.nextMusicAt=now+(happy?220:650+Math.random()*350);
 }
 for(let i=s.music.length-1;i>=0;i--){
  const p=s.music[i];
  if(p.happy||happy||!a){p.happy=true;p.x+=Math.cos(p.angle)*100*p.depth*dt;p.y+=(Math.sin(p.angle)*90-40)*p.depth*dt;if(now-p.born>3500||p.x-mazeDot.scroll<-180||p.x-mazeDot.scroll>W+180)s.music.splice(i,1);continue}
  const dx=a.x+mazeDot.scroll-p.x,dy=a.feet-a.h*.55-p.y,dist=Math.hypot(dx,dy),step=145*p.depth*dt;
  if(dist<=step+5){s.music.splice(i,1);if(sumonsterCombat())emitCodeNote(s,now);continue}
  p.x+=dx/dist*step;p.y+=dy/dist*step;
 }
 for(let i=s.attacks.length-1;i>=0;i--){
  const p=s.attacks[i],x=p.x-mazeDot.scroll,y=p.y,r=sumCodeRadius(p);
  if(now-p.born>=SUM_CODE_LIFE){s.attacks.splice(i,1);continue}
  // Slow, oversized code notes ricochet through the arena rather than
  // harmlessly drifting off the first edge. Bound their lifetime and count.
  let nx=x+p.vx*dt,ny=y+p.vy*dt;
  const halfW=sumCodeWidth(p)/2,halfH=sumCodeHeight(p)/2;
  const left=halfW,right=Math.max(left,W-halfW),top=BCB_SHOP_HEIGHT-70+halfH,bottom=H-halfH;
  if(nx<left||nx>right){p.vx=nx<left?Math.abs(p.vx):-Math.abs(p.vx);nx=recordClamp(nx,left,right)}
  if(ny<top||ny>bottom){p.vy=ny<top?Math.abs(p.vy):-Math.abs(p.vy);ny=recordClamp(ny,top,bottom)}
  p.x=nx+mazeDot.scroll;p.y=ny;
  if(pointSegmentDistance(hero.x,streetY(hero),x,y,nx,ny)<=arenaBodyRadius()*streetDepth(hero)+r){if(s.phase==='eruption')continue;s.attacks.splice(i,1);sumDamage(now,s.phase==='goblin'?'goblin':'computer');if(playerDead)return}
 }
 for(let i=s.particles.length-1;i>=0;i--){const p=s.particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;p.life-=dt;if(p.life<=0)s.particles.splice(i,1)}
}
function drawSumonsterEffects(){
 const s=sumonsterState();if(!s)return;
 // A brief fiery flash from the CRT, followed by its existing spark debris.
 // The goblin carries the remaining embers as he lands.
 const age=gameNow()-(s.blastAt??-10000);
 if(s.blast&&age>=0&&age<1000){
  const b=s.blast,t=age/1000,x=b.worldX-mazeDot.scroll,y=b.feet-b.h*.53,r=(36+120*Math.sqrt(t))*b.depth;
  const flare=ctx.createRadialGradient(x,y,0,x,y,r);
  flare.addColorStop(0,'rgba(255,250,180,.95)');flare.addColorStop(.25,'rgba(255,145,34,.8)');flare.addColorStop(.65,'rgba(255,75,18,.38)');flare.addColorStop(1,'rgba(255,60,0,0)');
  ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle=flare;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 for(const p of s.music){
  const img=noteSprites[p.kind];if(!img?.complete||!img.naturalWidth)continue;
  const h=30*p.depth,w=h*img.naturalWidth/img.naturalHeight;ctx.save();ctx.shadowColor='#ffdc5d';ctx.shadowBlur=9;ctx.drawImage(img,p.x-mazeDot.scroll-w/2,p.y-h/2,w,h);ctx.restore();
 }
 for(const p of s.attacks){
  const img=sumonsterFrames[4+p.kind];if(!img.complete||!img.naturalWidth)continue;
  const h=sumCodeHeight(p),w=h*img.naturalWidth/img.naturalHeight;
  ctx.drawImage(img,p.x-mazeDot.scroll-w/2,p.y-h/2,w,h);
 }
 for(const p of s.particles){ctx.save();ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=5;ctx.fillRect(p.x-mazeDot.scroll,p.y,p.size,p.size*2);ctx.restore()}
}
// Generic real-shop retreat path. It is visual only, no enemy collision or damage.
function createStoreRetreat(a,now,excluded=null){
 const world=a.x+mazeDot.scroll,feet=streetFeet(a),doors=youboughtNearbyDoors(world).filter(d=>d.index!==excluded);
 const door=doors.sort((x,y)=>Math.abs(x.worldX-world)-Math.abs(y.worldX-world))[0];
 if(!door)return null;
 const walkMs=Math.max(900,Math.hypot(door.worldX-world,feet-BCB_SHOP_HEIGHT)/(120*streetDepth(a))*1000);
 const walkAt=now+450,enterAt=walkAt+walkMs,insideAt=enterAt+500;
 return {startWorld:world,startFeet:feet,doorIndex:door.index,doorWorldX:door.worldX,walkAt,enterAt,insideAt,doorAt:enterAt-450,closeAt:insideAt+400};
}
function retreatDoorEvent(route,index,now){
 if(!route||route.doorIndex!==index||now<route.doorAt||now>=route.closeAt)return null;
 return {start:route.doorAt,openness:recordClamp(Math.min((now-route.doorAt)/390,(route.closeAt-now)/400),0,1)};
}
function updateStoreRetreat(a,r,now,dt){
 const progress=recordClamp((now-r.walkAt)/(r.enterAt-r.walkAt),0,1);
 const x=r.startWorld+(r.doorWorldX-r.startWorld)*progress-mazeDot.scroll,feet=r.startFeet+(BCB_SHOP_HEIGHT+4-r.startFeet)*progress;
 const oldX=a.x,oldY=a.y;a.x=x;a.y=feet-streetOffset(a);
 a.retreatFacing=r.doorWorldX>=r.startWorld?1:-1;a.walking=progress>0&&progress<1;
 if(a.walking)advanceEnemyWalk(a,oldX,oldY);
 a.phase=(a.phase||0)+dt*4;
 if(now>=r.walkAt&&Math.floor((now-r.walkAt)/280)%2===0)a.flashUntil=now+100;
 r.alpha=1-recordClamp((now-r.enterAt)/500,0,1);
 return now>=r.insideAt;
}
function resizeSumonsterArena(ratio){
 const s=sumonsterState();if(!s||!sumonsterLocked())return false;if(ratio===1)return true;
 const b=mazeDot,old=b.scroll,world=hero.x+old;b.scroll=sumonsterLockScroll(s);b.x=b.worldX-b.scroll;hero.x=recordClamp(world-b.scroll,27,W-27);shiftYouBoughtCamera(b.scroll-old);delete s.dodge;return true;
}
function sumonsterDoorEvent(index,now){return retreatDoorEvent(sumonsterState()?.retreat,index,now)}
// The CRT is already gone when its captive erupts from the burning wreck.
function startSumGoblin(s,now){
 const b=s.blast;if(!b)return;
 const x=b.worldX-mazeDot.scroll;
 spawnGoblin(now);goblin.sumonsterGoblin=true;
 Object.assign(goblin,{x,y:b.feet-b.h*.48,hits:SUMONSTER_GOBLIN_HITS,sumonsterMaxHits:SUMONSTER_GOBLIN_HITS,flashUntil:now+260,nextEatAt:now+10000000});
 s.goblinAt=now;s.goblinLanding={y:recordClamp(b.feet+20-streetOffset(goblin),bcbMinY(goblin),H-streetOffset(goblin)),fromY:goblin.y};
 s.nextRushAt=now+SUM_LANDING_MS+800;s.nextDodgeAt=now+SUM_LANDING_MS;s.burnUntil=now+2600;
 mazeNextSmokeAt=now+SUM_LANDING_MS+350;goblinRespawnAt=0;s.phase='goblin';
}
function sumGoblinReady(s,now){return s?.phase==='goblin'&&now-s.goblinAt>=SUM_LANDING_MS}
function sumGoblinCanFire(now){return sumGoblinReady(sumonsterState(),now)}
function sumGoblinThreat(a){
 let threat=null,soon=.36;
 for(const n of notes){
  if(n.homing||n.musicianRestore||n.cyclistLock||n.youboughtLock||n.appleLock)continue;
  const dx=n.targetX!=null?n.targetX-n.x:n.dx,dy=n.targetY!=null?n.targetY-n.y:n.dy,d=Math.hypot(dx,dy);
  if(!d)continue;
  const ux=dx/d,uy=dy/d,rx=a.x-n.x,ry=streetY(a)-n.y;
  const t=(rx*ux+ry*uy)/420,miss=Math.abs(rx*uy-ry*ux);
  if(t>0&&t<soon&&miss<43.5*streetDepth(a)+(n.contactRadius??12)+8){soon=t;threat={ux,uy,rx,ry}}
 }
 return threat;
}
function sumGoblinBounds(a,x,y){
 return {x:recordClamp(x,48,W-48),y:recordClamp(y,bcbMinY(a),H-streetOffset(a))};
}
function sumGoblinDodge(a,threat,s,now){
 const k=streetDepth(a),reach=112*k;
 const left=sumGoblinBounds(a,a.x-threat.uy*reach,a.y+threat.ux*reach);
 const right=sumGoblinBounds(a,a.x+threat.uy*reach,a.y-threat.ux*reach);
 const score=p=>Math.abs((threat.rx+p.x-a.x)*threat.uy-(threat.ry+p.y-a.y)*threat.ux)+Math.hypot(p.x-a.x,p.y-a.y)*.16;
 s.dodge=score(left)>score(right)?left:right;s.dodgeUntil=now+290;s.nextDodgeAt=now+530;
}
function sumGoblinEmbers(s,a,now){
 if(now>=s.burnUntil||now<(s.nextEmberAt??0))return;
 s.nextEmberAt=now+45;const k=streetDepth(a);
 for(let i=0;i<3;i++)s.particles.push({x:a.x+mazeDot.scroll+(Math.random()-.5)*65*k,y:streetY(a)+(Math.random()-.5)*50*k,vx:(Math.random()-.5)*45*k,vy:-65*k,life:.3+Math.random()*.45,size:(2+Math.random()*5)*k,color:i===0?'#fff49d':i===1?'#ff9e35':'#ff491e'});
}
function updateSumGoblin(s,dt,now){
 if(!goblin||!goblin.sumonsterGoblin)return;
 const a=goblin;
 if(s.phase==='victory'){
  if(!s.retreat||updateStoreRetreat(a,s.retreat,now,dt)){goblin=null;goblinRespawnAt=0}
  return;
 }
 if(s.phase!=='goblin')return;
 sumGoblinEmbers(s,a,now);
 const p=recordClamp((now-s.goblinAt)/SUM_LANDING_MS,0,1);
 if(p<1&&s.goblinLanding){a.y=s.goblinLanding.fromY+(s.goblinLanding.y-s.goblinLanding.fromY)*p;a.phase+=dt*7;return}
 if(s.goblinLanding){a.y=s.goblinLanding.y;delete s.goblinLanding}
 const dx=hero.x-a.x,dy=streetFeet(hero)-streetFeet(a),d=Math.hypot(dx,dy)||1;
 // Commit to short sidesteps perpendicular to real incoming projectiles.
 // A finite cooldown and committed lunges give the player counterattack windows.
 if(now>=(s.nextDodgeAt??0)&&now>=(s.rushUntil??0)){
  const threat=sumGoblinThreat(a);if(threat)sumGoblinDodge(a,threat,s,now);
 }
 let target,speed;
 if(s.dodge&&now<s.dodgeUntil){target=s.dodge;speed=315}
 else {
  delete s.dodge;
  if(now>=(s.nextRushAt??0)&&d<235){s.rushUntil=now+520;s.nextRushAt=now+1750;s.rushHit=false}
  if(now<(s.rushUntil??0)){target=sumGoblinBounds(a,hero.x,streetFeet(hero)-streetOffset(a));speed=225}
  else {
   const orbit=105+Math.sin(now/570)*20,k=streetDepth(a),side=Math.sin(now/720)>=0?1:-1;
   const radial=d>orbit?1:-.35;
   target=sumGoblinBounds(a,a.x+(dx/d*radial-dy/d*.85*side)*100*k,a.y+(dy/d*radial+dx/d*.85*side)*100*k);
   speed=d>orbit?178:138;
  }
 }
 const ox=a.x,oy=a.y,dist=Math.hypot(target.x-ox,target.y-oy)||1,step=Math.min(dist,speed*dt*streetDepth(a));
 a.x+=(target.x-ox)/dist*step;a.y+=(target.y-oy)/dist*step;a.phase+=dt*7;advanceEnemyWalk(a,ox,oy);
 if(now<(s.rushUntil??0)&&!s.rushHit&&Math.abs(a.x-hero.x)<54*streetDepth(a)&&Math.abs(streetFeet(a)-streetFeet(hero))<29*streetDepth(a)){
  if(sumDamage(now,'goblin')){s.rushHit=true;if(!playerDead)a.contactStrike={start:now,dx:Math.sign(hero.x-a.x)||1,dy:Math.sign(hero.y-a.y)||0};s.rushUntil=now;s.nextRushAt=now+1250}
 }
}
function finishSumGoblin(s,now){
 s.phase='victory';s.victoryAt=now;s.attacks=[];s.nextMusicAt=now;
 mazeGoblinSmokeShots.length=0;s.clearNotes=true;goblinRespawnAt=0;
 s.retreat=createStoreRetreat(goblin,now);
 recordScore('Goblins',goblin.x,streetY(goblin),now);restoreBonusJoy();
}
function resolveSumonsterNote(n,x0,y0,now){
 const s=sumonsterState();if(!s||!sumonsterCombat())return false;
 const a=sumComputerView(now);
 if(s.phase==='goblin'){
  if(!sumGoblinReady(s,now)||!goblin?.sumonsterGoblin||!noteHitsActor(n,goblin,43.5,x0,y0))return false;
  const damage=[1,.75,.5,.25,.125][n.type]??.5;
  goblin.hits=Math.max(0,goblin.hits-damage);showHeavyEnemyHitPose(goblin,now);
  if(goblin.hits===0)finishSumGoblin(s,now);
  return true;
 }
 if(!a)return false;
 const dx=n.x-x0,dy=n.y-y0,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/7));
 for(let i=0;i<=steps;i++){
  const x=x0+dx*i/steps,y=y0+dy*i/steps;
  if(Math.abs(x-a.x)>a.w*.46||y<a.feet-a.h*.96||y>a.feet)continue;
  if(n.type!==0){emitCodeNote(s,now,n.type===1?1:0);sumSparks(s,a,now,5);return true}
  s.hits++;sumSparks(s,a,now,10);
  if(s.hits===3){s.glitchAt=now;sumSparks(s,a,now,38)}
  if(s.hits>=SUMONSTER_HITS){
   sumSparks(s,a,now,100,true);s.phase='eruption';s.blastAt=now;
   s.blast={worldX:a.x+mazeDot.scroll,feet:a.feet,h:a.h,depth:a.depth};
   s.clearNotes=true;mazeGoblinSmokeShots.length=0;goblinRespawnAt=0;
  }
  return true;
 }
 return false;
}
function updateSumonster(dt,now){
 const s=sumonsterState();if(!s)return false;
 if(s.phase==='waiting'){
  if(hero.x+mazeDot.scroll<s.midWorld){updateSumMusic(s,dt,now);return false}
  startSumonster(s,now);return true;
 }
 if(s.phase==='done'){
  // Happy music remains only for the visible storefront, not the whole infinite street.
  const a=sumTrioView(now);if(a.x>-a.size&&a.x<W+a.size)updateSumMusic(s,dt,now);else{s.music=[];s.particles=[]}
  return false;
 }
 if(sumonsterLocked()&&!playerDead)hero.y=Math.max(hero.y,sumPlayerFloorY(hero.x));
 if(s.observerWalk&&sumonsterLocked()&&!bcbProtected())updateStreetObserverWalk(s,dt);
 // Upgrade old mid-computer saves: the goblin belongs to phase two only.
 if(s.phase==='fight'||s.phase==='glitch'){
  if(goblin?.sumonsterGoblin){goblin=null;goblinRespawnAt=0;mazeGoblinSmokeShots.length=0}
  if(s.phase==='glitch')s.phase='fight';
 }
 if(s.clearNotes){notes.length=0;delete s.clearNotes}
 if(s.phase==='eruption'&&now-s.blastAt>=SUM_ERUPTION_MS)startSumGoblin(s,now);
 updateSumMusic(s,dt,now);if(playerDead)return true;updateSumGoblin(s,dt,now);
 if(s.phase==='victory'&&!goblin&&now>=Math.max(s.victoryAt+1800,s.retreat?.closeAt??0)){
  delete s.observerWalk;s.phase='done';
  if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress()){mazeDot.walking=true;saveRunProgress(true);return false}
  mazeWave.preludeFour={startedAt:now,kids:0,cyclists:0};
  mazeDot.walking=true;mazeDot.stride=0;delete mazeWave.sidewalkChild;scheduleSidewalkChild(now,true);
  if(mazeWave.interludeOne){mazeWave.interludeOne.rider=null;scheduleCyclist(mazeWave.interludeOne,now,true)}
  captureStoryRoundCheckpoint('prelude-4',now);saveRunProgress(true);return false;
 }
 return true;
}
