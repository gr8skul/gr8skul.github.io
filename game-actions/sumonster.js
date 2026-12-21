'use strict';
// Interlude 3 and Sumonster are confined to the main street story.
const sumonsterFrames=['sad-1','sad-2','happy-1','happy-2','code-eighth','code-quarter'].map(name=>{
 const a=new Image();a.src='assets/characters/sumonster/'+name+'.png?v=gr8-sum1';return a;
});
const SUMONSTER_HITS=10,SUMONSTER_GOBLIN_AT=3;
function interludeThreeState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.interludeThree:null}
function sumonsterState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.sumonster:null}
function sumonsterLocked(){return ['fight','glitch','victory'].includes(sumonsterState()?.phase)}
function sumonsterCombat(){return ['fight','glitch'].includes(sumonsterState()?.phase)}
function recordInterludeThreeSave(now,kind){
 const s=interludeThreeState();if(!s||mazeWave.preludeFour||sumonsterState())return;
 if(kind==='kid')s.kids++;else if(kind==='cyclist')s.cyclists++;else return;
 if(s.car?.phase==='done'){
  s.afterCar=(s.afterCar||0)+1;
  if(s.afterCar>=2)queueSumonster(now);
 }else if(!s.car&&s.kids+s.cyclists>=4&&s.carDue==null)s.carDue=now+1600+Math.random()*2400;
}
function updateInterludeThree(now){
 const s=interludeThreeState();if(!s||sumonsterState()||s.car||s.carDue==null||now<s.carDue||bcbProtected())return;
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
 delete mazeWave.sidewalkChild;delete mazeWave.nextSidewalkChildAt;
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
 const depth=streetScaleAt(.10,false),size=239*depth,feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.10;
 const happy=['victory','done'].includes(s.phase),frame=(happy?2:0)+Math.floor(now/(happy?220:370))%2;
 return {x:s.trioWorld-mazeDot.scroll,feet,size,depth,frame,happy};
}
function sumComputerView(now){
 const s=sumonsterState();if(!s||s.phase==='victory'||s.phase==='done')return null;
 const depth=streetScaleAt(.45,false),pulse=.91+.19*(1+Math.sin((now-s.start)/470))/2;
 const w=225*depth*pulse,h=w*406/428,feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.45;
 return {x:s.computerWorld-mazeDot.scroll,feet,w,h,depth,pulse,s};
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
 const x=a.x-a.w/2,y=a.feet-a.h,glitch=a.s.phase==='glitch',glow=recordClamp((1-a.pulse)/.10,0,1);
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
 if(a.s.phase==='fight'||glitch){const hp=1-a.s.hits/SUMONSTER_HITS;ctx.fillStyle='#2b252b';ctx.fillRect(a.x-a.w*.31,y-12,a.w*.62,6);ctx.fillStyle='#9be94e';ctx.fillRect(a.x-a.w*.31,y-12,a.w*.62*hp,6)}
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
function emitCodeNote(s,now,kind=null){
 const a=sumComputerView(now);if(!a)return;
 const x=a.x+mazeDot.scroll,y=a.feet-a.h*.55,dx=hero.x+mazeDot.scroll-x,dy=streetY(hero)-y,d=Math.hypot(dx,dy)||1;
 const type=kind??(Math.random()<.5?0:1),speed=(type===0?240:185)*a.depth;
 s.attacks.push({x,y,vx:dx/d*speed,vy:dy/d*speed,kind:type,depth:a.depth,born:now});
}
function sumDamage(now){
 if(playerDead||bcbProtected()||now<nextDamageAt)return;
 loseJoy();hurtUntil=now+850;whiteFlashUntil=now+420;nextDamageAt=now+1050;updateLifeDisplay();
 if(life<=0)killPlayer(now,'contact');
}
function updateSumMusic(s,dt,now){
 const a=sumComputerView(now),happy=s.phase==='victory'||s.phase==='done';
 if(now>=(s.nextMusicAt??now)){
  emitSumMusic(s,now,happy);if(happy)emitSumMusic(s,now,true);
  s.nextMusicAt=now+(happy?220:650+Math.random()*350);
 }
 for(let i=s.music.length-1;i>=0;i--){
  const p=s.music[i];
  if(p.happy||happy){p.happy=true;p.x+=Math.cos(p.angle)*100*p.depth*dt;p.y+=(Math.sin(p.angle)*90-40)*p.depth*dt;if(now-p.born>3500||p.x-mazeDot.scroll<-180||p.x-mazeDot.scroll>W+180)s.music.splice(i,1);continue}
  if(!a){s.music.splice(i,1);continue}
  const dx=a.x+mazeDot.scroll-p.x,dy=a.feet-a.h*.55-p.y,dist=Math.hypot(dx,dy),step=145*p.depth*dt;
  if(dist<=step+5){s.music.splice(i,1);if(sumonsterCombat())emitCodeNote(s,now);continue}
  p.x+=dx/dist*step;p.y+=dy/dist*step;
 }
 for(let i=s.attacks.length-1;i>=0;i--){
  const p=s.attacks[i],x=p.x-mazeDot.scroll,y=p.y;p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(now-p.born>8000||p.x-mazeDot.scroll<-100||p.x-mazeDot.scroll>W+100||p.y<-100||p.y>H+100){s.attacks.splice(i,1);continue}
  if(pointSegmentDistance(hero.x,streetY(hero),x,y,p.x-mazeDot.scroll,p.y)<=arenaBodyRadius()*streetDepth(hero)+11*p.depth){s.attacks.splice(i,1);sumDamage(now)}
 }
 for(let i=s.particles.length-1;i>=0;i--){const p=s.particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;p.life-=dt;if(p.life<=0)s.particles.splice(i,1)}
}
function drawSumonsterEffects(){
 const s=sumonsterState();if(!s)return;
 for(const p of s.music){
  const img=noteSprites[p.kind];if(!img?.complete||!img.naturalWidth)continue;
  const h=30*p.depth,w=h*img.naturalWidth/img.naturalHeight;ctx.save();ctx.shadowColor='#ffdc5d';ctx.shadowBlur=9;ctx.drawImage(img,p.x-mazeDot.scroll-w/2,p.y-h/2,w,h);ctx.restore();
 }
 for(const p of s.attacks){
  const img=sumonsterFrames[4+p.kind];if(!img.complete||!img.naturalWidth)continue;
  const h=(p.kind===0?36:43)*p.depth,w=h*img.naturalWidth/img.naturalHeight;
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
 const b=mazeDot,old=b.scroll,world=hero.x+old;b.scroll=sumonsterLockScroll(s);b.x=b.worldX-b.scroll;hero.x=recordClamp(world-b.scroll,27,W-27);shiftYouBoughtCamera(b.scroll-old);return true;
}
function sumonsterDoorEvent(index,now){return retreatDoorEvent(sumonsterState()?.retreat,index,now)}
function startSumGoblin(s,now){
 const a=sumComputerView(now);sumSparks(s,a,now,40,true);spawnGoblin(now);goblin.sumonsterGoblin=true;
 Object.assign(goblin,{x:a.x,y:a.feet-a.h*.48,flashUntil:now+260,nextEatAt:now+10000000});
 s.goblinAt=now;s.goblinLanding={x:a.x,y:recordClamp(a.feet+20,bcbMinY(goblin),H-streetOffset(goblin)),fromY:goblin.y};
 mazeNextSmokeAt=now+1200;s.phase='fight';
}
function updateSumGoblin(s,dt,now){
 if(!goblin||!goblin.sumonsterGoblin)return;
 const a=goblin;
 if(s.phase==='victory'){
  if(!s.retreat||updateStoreRetreat(a,s.retreat,now,dt)){goblin=null;goblinRespawnAt=0}
  return;
 }
 const c=sumComputerView(now);if(!c)return;
 const p=recordClamp((now-s.goblinAt)/550,0,1);
 if(p<1&&s.goblinLanding){a.y=s.goblinLanding.fromY+(s.goblinLanding.y-s.goblinLanding.fromY)*p;a.phase+=dt*7;return}
 const dx=hero.x-c.x,dy=streetFeet(hero)-c.feet,d=Math.hypot(dx,dy)||1;
 // Interpose between GS and the CRT, then sidestep approaching projectiles.
 let tx=c.x+dx/d*112,ty=c.feet+dy/d*82-streetOffset(a);
 const incoming=notes.find(n=>Math.hypot(n.x-a.x,n.y-streetY(a))<115&&((a.x-n.x)*n.dx+(streetY(a)-n.y)*n.dy)>0);
 const dodge=incoming?Math.sign(Math.sin(now/350))||1:Math.sin(now/650)*.45;
 tx+=-dy/d*dodge*85;ty+=dx/d*dodge*58;
 tx=recordClamp(tx,45,W-45);ty=recordClamp(ty,bcbMinY(a),H-streetOffset(a));
 const ox=a.x,oy=a.y,dist=Math.hypot(tx-ox,ty-oy)||1,step=Math.min(dist,(incoming?160:106)*dt*streetDepth(a));
 a.x+= (tx-ox)/dist*step;a.y+=(ty-oy)/dist*step;a.phase+=dt*5;advanceEnemyWalk(a,ox,oy);
}
function resolveSumonsterNote(n,x0,y0,now){
 const s=sumonsterState();if(!s||!sumonsterCombat())return false;
 const a=sumComputerView(now);
 if(goblin?.sumonsterGoblin&&noteHitsActor(n,goblin,43.5,x0,y0)){showHeavyEnemyHitPose(goblin,now);return true}
 if(!a)return false;
 const dx=n.x-x0,dy=n.y-y0,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/7));
 for(let i=0;i<=steps;i++){
  const x=x0+dx*i/steps,y=y0+dy*i/steps;
  if(Math.abs(x-a.x)>a.w*.46||y<a.feet-a.h*.96||y>a.feet)continue;
  if(n.type!==0){emitCodeNote(s,now,n.type===1?1:0);sumSparks(s,a,now,5);return true}
  if(s.phase==='glitch')return true;
  s.hits++;sumSparks(s,a,now,10);
  if(s.hits===SUMONSTER_GOBLIN_AT){s.phase='glitch';s.glitchAt=now;sumSparks(s,a,now,38)}
  if(s.hits>=SUMONSTER_HITS){
   sumSparks(s,a,now,85,true);s.phase='victory';s.victoryAt=now;s.attacks=[];s.nextMusicAt=now;
   mazeGoblinSmokeShots.length=0;s.clearNotes=true;
   if(goblin?.sumonsterGoblin)s.retreat=createStoreRetreat(goblin,now);
   recordScore('Goblins',a.x,a.feet-a.h/2,now);restoreBonusJoy();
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
 if(s.observerWalk&&sumonsterLocked()&&!bcbProtected())updateStreetObserverWalk(s,dt);
 if(s.clearNotes){notes.length=0;delete s.clearNotes}
 if(s.phase==='glitch'&&now-s.glitchAt>=850)startSumGoblin(s,now);
 updateSumMusic(s,dt,now);updateSumGoblin(s,dt,now);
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
