'use strict';
// The final street barrage reuses the existing door queues, normal actors,
// dodge/punch/laser/smoke behavior and full Breast Defense reward sweep.
const GAUNTLET_DEFENSES=7,GAUNTLET_INTENSITY_MS=7000;
const rotaryPhoneArt=new Image();rotaryPhoneArt.src='assets/trophies/rotary-phone.png?v=gr8-gauntlet1';
trophyArtwork.phone={name:'Rotary phone',width:142,height:104,image:rotaryPhoneArt};
trophyPoints.phone=100;trophyCounts.phone=0;trophyTallyIds.phone='totalScore';trophyKinds.push('phone');
score.BadApples=0;actionPoints.BadApples=100;
let gauntletLeaving=false;
function gauntletState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.gauntlet:null}
function gauntletCombat(){return gauntletState()?.phase==='combat'}
function gauntletLocked(){return false} // the barrage is a scrolling chase, not an arena
function gauntletCutscene(){return ['walkout','handoff'].includes(gauntletState()?.phase)}
function roadPreludeFourState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.preludeFour:null}
function recordPreludeFourSave(now,kind){
 const p=roadPreludeFourState();if(!p||p.car||gauntletState())return;
 if(kind==='kid')p.kids++;else if(kind==='cyclist')p.cyclists++;else return;
 if(p.kids+p.cyclists>=4)startRoadCar(now);
}
function startGauntlet(now){
 if(gauntletState())return false;
 mazeWave.gauntlet={phase:'combat',startedAt:now,wave:0,defenses:0,shots:[],bursts:[],nextWaveAt:now+500};
 delete mazeWave.sidewalkChild;delete mazeWave.nextSidewalkChildAt;
 if(mazeWave.interludeOne){mazeWave.interludeOne.rider=null;mazeWave.interludeOne.flurry=null}
 mazeWave.arrivals=[];mazeWave.doors=[];mazeWave.nextDoor=0;
 spiders=[];robot=goblin=null;robotRespawnAt=goblinRespawnAt=0;robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 // Preserve the actual street position, pace, input, Joy, and notes.
 mazeDot.walking=true;mazeDot.facing=1;
 captureStoryRoundCheckpoint('gauntlet',now);return true;
}
function gauntletRoster(wave){
 return {spiders:wave<=3?wave:2*SPIDER_LIMIT,robot:wave>=5,goblin:wave>=6,apple:wave>=7};
}
function gauntletQueued(kind,extra=false){
 return [...(mazeWave.arrivals||[]),...(mazeWave.doors||[]).filter(d=>!d.done)].filter(d=>d.kind===kind&&!!d.extra===extra).length;
}
function gauntletFill(g,now){
 const roster=gauntletRoster(g.wave);
 for(const extra of [false,true]){
  const target=extra?Math.max(0,roster.spiders-SPIDER_LIMIT):Math.min(SPIDER_LIMIT,roster.spiders);
  const live=spiders.filter(s=>!!s.reinforcement===extra).length;
  for(let i=live+gauntletQueued('spider',extra);i<target;i++)requestDoor('spider',extra);
 }
 if(roster.robot&&!robot&&!gauntletQueued('robot'))requestDoor('robot');
 if(roster.goblin&&!goblin&&!gauntletQueued('goblin'))requestDoor('goblin');
 if(roster.apple&&!g.apple&&g.appleAt==null)g.appleAt=now+1200;
}
function startGauntletWave(g,now){
 g.wave=Math.min(7,g.wave+1);g.nextWaveAt=null;g.refillAt=now+1800;
 g.intensityAt=g.wave<7?now+GAUNTLET_INTENSITY_MS:null;
 gauntletFill(g,now);
}
function gauntletAppleView(now){
 const a=gauntletState()?.apple;if(!a)return null;
 const depth=badAppleDepth(a.feet),size=BAD_APPLE_SPRITE_SIZE*depth;
 const punch=a.punch&&now<a.punch.endAt?a.punch:null;
 const frame=now<(a.hitUntil||0)?5:now<(a.attackUntil||0)?4:a.walking?Math.floor(a.walkClock/150)%4:1;
 return {...a,x:a.worldX-mazeDot.scroll,depth,size,frame,punchFrame:punch?(now<punch.strikeAt?0:now<punch.strikeAt+APPLE_PUNCH_STRIKE?1:2):null,retreatAlpha:1};
}
function spawnGauntletApple(g,now){
 const doors=youboughtNearbyDoors(hero.x+mazeDot.scroll).filter(d=>d.x>=70&&d.x<=W-70);
 const d=doors.sort((a,b)=>Math.abs(b.x-hero.x)-Math.abs(a.x-hero.x))[0];
 const x=d?.x??(hero.x<W/2?W-100:100);
 g.apple={worldX:x+mazeDot.scroll,feet:BCB_SHOP_HEIGHT+4,enterAt:now,entranceDone:false,walkClock:0,walking:true,facing:hero.x<x?-1:1,hp:BAD_APPLE_MAX_HITS,hitUntil:0,nextAttackAt:now+1900};
 g.appleAt=null;if(d)g.appleDoor={index:d.index,start:now-200,closeAt:now+850};
}
function gauntletCounterattack(dir){
 const a=gauntletState()?.apple;if(!gauntletCombat()||!a||!dir)return;
 const margin=BAD_APPLE_SPRITE_SIZE*badAppleDepth(a.feet)*.6;
 const x=a.worldX-mazeDot.scroll;
 if(dir>0?x>=-margin:x<=W+margin)return;
 if(dir<0&&mazeDot.scroll<margin)return;
 a.worldX=mazeDot.scroll+(dir>0?W+margin:-margin);
 a.approach=dir;a.facing=-dir;a.walking=true;
 delete a.punch;delete a.fireAt;delete a.recoil;delete a.evade;delete a.part;
 a.hitUntil=0;a.attackUntil=0;
}
function gauntletDoorEvent(index,now){
 const d=gauntletState()?.appleDoor;
 if(!d||d.index!==index||now<d.start||now>=d.closeAt)return null;
 return {start:d.start,openness:recordClamp(Math.min((now-d.start)/220,(d.closeAt-now)/250),0,1)};
}
function gauntletDamageApple(now,damage=1,sweep=false){
 const g=gauntletState(),a=g?.apple;if(!a)return false;
 const v=gauntletAppleView(now);a.hp=sweep?0:Math.max(0,a.hp-damage);
 if(a.hp>0){beginBadAppleRecoil(a,now,true);return true}
 const p=badAppleCenter(v);
 if(sweep)dropBcbReward('phone',{x:v.x,y:v.feet-20*MAZE_SPIDER_SCALE,id:-100},now);
 for(let i=0;i<38;i++){const angle=Math.random()*Math.PI*2,speed=(65+Math.random()*160)*v.depth;g.bursts.push({x:p.x+mazeDot.scroll,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-60,life:.6+Math.random()*.7,size:(3+Math.random()*7)*v.depth,color:['#b6fa55','#eaed9c','#e27249','#f3c358'][i%4]})}
 g.apple=null;g.appleAt=g.wave>=7?now+3500:null;g.shots=[];recordScore('BadApples',p.x,p.y,now);return true;
}
function resolveGauntletAppleNote(n,x0,y0,now){
 const a=gauntletAppleView(now);if(!gauntletCombat()||!a?.entranceDone)return false;
 const p=badAppleCenter(a),r=(n.contactRadius||0)*.55;
 if(openingSegmentHit(x0,y0,n.x,n.y,p.x,p.y,.29*a.size+r,.40*a.size+r)===Infinity)return false;
 return gauntletDamageApple(now,1);
}
function gauntletPartApple(now){
 const g=gauntletState(),a=g?.apple;if(!a)return;g.shots=[];
 const mid=mazeDot.scroll+W/2,side=a.worldX<mid?-1:1;
 a.part={from:a.worldX,to:mazeDot.scroll+recordClamp(a.worldX-mazeDot.scroll+side*120,65,W-65)};
 delete a.punch;delete a.fireAt;delete a.recoil;delete a.evade;
}
function gauntletUpdateApplePart(t){
 const a=gauntletState()?.apple;if(!a?.part)return;
 a.worldX=a.part.from+(a.part.to-a.part.from)*t;
}
function gauntletMarkAura(now){const g=gauntletState();if(g?.apple)g.apple.sweepAt=now;if(g)g.shots=[]}
function gauntletSweepApple(reached,now){
 const a=gauntletState()?.apple;if(!a)return;
 if(reached({x:a.worldX-mazeDot.scroll,y:a.feet-20*MAZE_SPIDER_SCALE,sweepAt:a.sweepAt}))gauntletDamageApple(now,Infinity,true);
}
function gauntletDefenseAwarded(now){
 const g=gauntletState();if(!g||g.phase!=='combat'||g.lastDefenseAt===now)return;
 g.lastDefenseAt=now;g.defenses=Math.min(GAUNTLET_DEFENSES,g.defenses+1);
}
function damageGauntletApplePlayer(now){
 if(playerDead||bcbProtected()||now<nextDamageAt)return false;
 loseJoy();hurtUntil=now+850;nextDamageAt=now+1050;updateLifeDisplay();
 if(life>0)return true;
 const g=gauntletState(),depth=streetDepth(hero);
 addAppleZap(hero.x+mazeDot.scroll,streetY(hero),depth,frameHeight*SPRITE_SCALE*arenaHeroScale()*depth*.95,now,g);
 return startGsPhoneDeath(g,now);
}
function updateGauntletApple(g,dt,now){
 if(g.zaps)g.zaps=g.zaps.filter(z=>now-z.start<APPLE_ZAP_MS);
 const a=g.apple;
 if(a){
  if(!a.entranceDone){
   a.feet=BCB_SHOP_HEIGHT+4+44*recordClamp((now-a.enterAt)/500,0,1);a.walkClock+=dt*1000;
   if(now-a.enterAt>=750){a.entranceDone=true;a.walking=false}
  }else if(a.approach){
   const depth=badAppleDepth(a.feet),margin=BAD_APPLE_SPRITE_SIZE*depth*.47;
   const x=a.worldX-mazeDot.scroll,target=a.approach>0?W-margin:margin;
   const step=260*depth*dt,dx=target-x;
   a.worldX+=Math.sign(dx)*Math.min(Math.abs(dx),step);
   a.walkClock+=dt*1000;a.walking=true;a.facing=-a.approach;
   if(Math.abs(dx)<=step){delete a.approach;a.nextAttackAt=now+800}
  }else{
   const recoil=advanceBadAppleRecoil(a,now)||now<a.hitUntil,punch=!recoil&&updateBadApplePunch(a,now);
   if(playerDead)return;
   if(!recoil&&!punch)steerBadApple(a,dt,now);
   if(!recoil&&a.fireAt!=null&&now>=a.fireAt){
    const v=gauntletAppleView(now),origin=badAppleWandPoint(v),dx=hero.x+mazeDot.scroll-origin.worldX,dy=streetY(hero)-origin.y,d=Math.hypot(dx,dy)||1;
    g.shots.push({worldX:origin.worldX,y:origin.y,depth:v.depth,startDepth:v.depth,targetDepth:streetDepth(hero),angle:Math.atan2(dy,dx),dx:dx/d,dy:dy/d,distance:d,travel:0,start:now});delete a.fireAt;
   }
   if(!recoil&&!punch&&a.fireAt==null&&now>=a.nextAttackAt&&now>=(a.attackUntil||0)){
    a.facing=hero.x+mazeDot.scroll<a.worldX?-1:1;a.fireAt=now+285;a.attackUntil=now+560;a.nextAttackAt=now+1600+Math.random()*300;
   }
  }
 }
 for(let i=g.shots.length-1;i>=0;i--){
  const p=g.shots[i],x=p.worldX-mazeDot.scroll,y=p.y,step=APPLE_BEAM_SPEED*dt;
  p.worldX+=p.dx*step;p.y+=p.dy*step;p.travel+=step;p.depth=p.startDepth+(p.targetDepth-p.startDepth)*Math.min(1,p.travel/p.distance);
  const depth=streetDepth(hero);
  if(openingSegmentHit(x,y,p.worldX-mazeDot.scroll,p.y,hero.x,streetY(hero),22*depth+6*p.depth,61*depth+6*p.depth)<Infinity){g.shots.splice(i,1);damageGauntletApplePlayer(now);if(playerDead)return;continue}
  if(now-p.start>4000||p.worldX-mazeDot.scroll<-100||p.worldX-mazeDot.scroll>W+100||p.y<-100||p.y>H+100)g.shots.splice(i,1);
 }
}
function updateGauntletBursts(g,dt){for(let i=g.bursts.length-1;i>=0;i--){const p=g.bursts[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=170*dt;p.life-=dt;if(p.life<=0)g.bursts.splice(i,1)}}
function drawGauntletEffects(){
 const g=gauntletState();if(!g)return;
 for(const p of g.bursts){ctx.save();ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x-mazeDot.scroll,p.y,p.size,p.size);ctx.restore()}
 const a=gauntletAppleView(gameNow());if(a){ctx.fillStyle='#302331';ctx.fillRect(a.x-a.size*.3,a.feet-a.size-9,a.size*.6,6);ctx.fillStyle='#b5f34a';ctx.fillRect(a.x-a.size*.3,a.feet-a.size-9,a.size*.6*a.hp/BAD_APPLE_MAX_HITS,6)}
}
function startGauntletWalkout(g,now){
 g.phase='walkout';g.walkAt=now;g.walkElapsed=0;g.apple=null;g.shots=[];g.appleAt=null;
 spiders=[];goblin=robot=null;robotRespawnAt=goblinRespawnAt=0;mazeWave.arrivals=[];mazeWave.doors=[];robotBolts.length=0;mazeGoblinSmokeShots.length=0;notes.length=0;
 mazeDot.walking=true;mazeDot.facing=1;clearInputs();captureStoryRoundCheckpoint('gauntlet-cleared',now);
}
function handoffDiddler(g,now){
 if(gauntletLeaving)return true;gauntletLeaving=true;
 g.phase='handoff';saveRunProgress(true);
 try{sessionStorage.setItem('gr8skul.diddler-story',JSON.stringify({score:{...score},trophies:{...trophyCounts},total:totalGameScore(),runId:hiScoreRunId}))}catch{}
 location.assign('/game-actions/diddler.html?story=1');return true;
}
function updateGauntlet(dt,now){
 const g=gauntletState();if(!g)return false;
 updateGauntletBursts(g,dt);
 if(g.phase==='handoff')return handoffDiddler(g,now);
 if(g.phase==='walkout'){
  g.walkElapsed=(g.walkElapsed||0)+dt;const advance=108*dt;
  mazeDot.scroll+=advance;mazeDot.worldX+=advance;mazeDot.x=mazeDot.worldX-mazeDot.scroll;mazeDot.stride=(mazeDot.stride+advance*8)%1040;mazeDot.walking=true;
  setFacing(1,0);hero.phase+=advance*15/215;
  if(g.walkElapsed>=2.3)return handoffDiddler(g,now);
  return true;
 }
 if(g.phase!=='combat')return false;
 robotRespawnAt=goblinRespawnAt=0;
 if(bcbProtected()||mazeDot.auraStart!=null){updateMazeAura(now);updateBcbCycle(dt,now);return true}
 // Barbie's normal gait and world position advance even while the player
 // collects trophies or the next enemy group is waiting to enter.
 updateBcbCycle(dt,now);
 if(mazeWave.sweepLoot)return true;
 if(g.defenses>=GAUNTLET_DEFENSES){startGauntletWalkout(g,now);return true}
 // Shorten any deadline saved by the earlier, slower intensity build.
 if(g.wave>0&&g.wave<7){
  const deadline=(Number.isFinite(g.refillAt)?g.refillAt-1800:now)+GAUNTLET_INTENSITY_MS;
  g.intensityAt=Math.min(g.intensityAt??Infinity,deadline);
 }
 // Destruction or seven seconds of game time, whichever comes first. Never
 // replace living foes: gauntletFill adds only the missing roster members.
 if((g.nextWaveAt!=null&&now>=g.nextWaveAt)||(g.wave>0&&g.wave<7&&now>=g.intensityAt)){
  startGauntletWave(g,now);
 }
 stepDoors(now);
 if(g.appleAt!=null&&now>=g.appleAt&&g.wave>=7&&!g.apple)spawnGauntletApple(g,now);
 updateGauntletApple(g,dt,now);
 if(playerDead)return true;
 const pending=mazeWave.arrivals.length||mazeWave.doors.some(d=>!d.done)||g.appleAt!=null;
 if(g.wave<7&&!pending&&!spiders.length&&!robot&&!goblin&&!g.apple&&g.nextWaveAt==null)g.nextWaveAt=now+850;
 if(g.wave===7&&now>=g.refillAt){gauntletFill(g,now);g.refillAt=now+1800}
 return true;
}
