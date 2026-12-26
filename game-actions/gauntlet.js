'use strict';
// The final street barrage reuses the existing door queues, normal actors,
// dodge/punch/laser/smoke behavior and full Breast Defense reward sweep.
const GAUNTLET_RESCUES=4,GAUNTLET_INTENSITY_MS=7000,GAUNTLET_SURVIVAL_MS=3*60*1000;
const GAUNTLET_SHOOTERS=['robot','goblin','apple'],GAUNTLET_MAX_SHOOTERS=2;
const rotaryPhoneArt=new Image();rotaryPhoneArt.src='assets/trophies/rotary-phone.png?v=gr8-gauntlet1';
trophyArtwork.phone={name:'Rotary phone',width:142,height:104,image:rotaryPhoneArt};
trophyPoints.phone=100;trophyCounts.phone=0;trophyTallyIds.phone='totalScore';trophyKinds.push('phone');
score.BadApples=0;actionPoints.BadApples=100;
function gauntletState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.gauntlet:null}
function gauntletCombat(){return ['combat','cleanup'].includes(gauntletState()?.phase)}
function gauntletSpawnsStopped(){const g=gauntletState();return ['cleanup','walkout','handoff','diddler'].includes(g?.phase)||g?.factory?.phase==='queued'}
function gauntletLocked(){const g=gauntletState();return (!!g?.directDuel&&g.phase==='walkout')||(typeof factoryActive==='function'&&factoryActive())} // factory locks the view, not GS
// Shared street kiss: only the approach and pair animation lock GS.
function streetKissOwner(){
 const g=gauntletState();if(g?.kiss)return g;
 const r=typeof recordState==='function'?recordState():null;
 return r?.chapter===2&&r.kiss?r:null;
}
function gauntletKissActive(){return !!streetKissOwner()}
// Once the Music Factory salvation concludes, the street can only advance.
function gauntletPastClosed(){const g=gauntletState();return !!g&&(g.pastClosed===true||g.factory?.phase==='done'&&['walkout','handoff','diddler'].includes(g.phase))}
function gauntletPeaceful(){return ['walkout','handoff'].includes(gauntletState()?.phase)}
function gauntletCutscene(){const k=streetKissOwner()?.kiss;return !!k&&k.phase!=='departure'}
function gauntletEnemyFade(){return 1} // Live foes never fade away at the ending.
function gauntletAutoBoost(now=gameNow()){return gauntletCombat()&&now<(gauntletState().autoUntil||0)}
function roadPreludeFourState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.preludeFour:null}
function recordPreludeFourSave(now,kind){
 const p=roadPreludeFourState();if(!p||p.car||gauntletState())return;
 if(kind==='kid')p.kids++;else if(kind==='cyclist')p.cyclists++;else return;
 if(p.kids+p.cyclists>=4)startRoadCar(now);
}
function startGauntlet(now){
 if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())return false;
 if(gauntletState())return false;
 mazeWave.gauntlet={phase:'combat',startedAt:now,factoryElapsedMs:0,factoryLastAt:now,wave:0,defenses:0,kissRescues:0,shots:[],bursts:[],nextWaveAt:now+500};
 delete mazeWave.sidewalkChild;delete mazeWave.sidewalkDepartures;delete mazeWave.nextSidewalkChildAt;
 if(mazeWave.interludeOne){mazeWave.interludeOne.rider=null;mazeWave.interludeOne.flurry=null}
 mazeWave.arrivals=[];mazeWave.doors=[];mazeWave.nextDoor=0;delete mazeWave.extra;
 spiders=[];robot=goblin=null;robotRespawnAt=goblinRespawnAt=0;robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 // Preserve the actual street position, pace, input, Joy, and notes.
 mazeDot.walking=true;mazeDot.facing=1;
 captureStoryRoundCheckpoint('gauntlet',now);return true;
}
function gauntletRoster(wave){
 return {spiders:Math.min(wave,SPIDER_LIMIT),robot:wave>=5,goblin:wave>=6,apple:wave>=7};
}
function gauntletQueued(kind,extra=false){
 return [...(mazeWave.arrivals||[]),...(mazeWave.doors||[]).filter(d=>!d.done)].filter(d=>d.kind===kind&&!!d.extra===extra).length;
}
function gauntletFill(g,now){
 if(gauntletSpawnsStopped())return;
 const roster=gauntletRoster(g.wave);
 const live=spiders.filter(s=>!s.gauntletRetreat).length;
 for(let i=live+gauntletQueued('spider')+gauntletQueued('spider',true);i<roster.spiders;i++)requestDoor('spider');
 if(roster.robot&&!robot&&!gauntletQueued('robot'))requestDoor('robot');
 if(roster.goblin&&!goblin&&!gauntletQueued('goblin'))requestDoor('goblin');
 if(roster.apple&&!g.apple&&g.appleAt==null)g.appleAt=now+1200;
}
// Keep the closest three attackers. Excess spiders from old saves/door
// queues visibly retreat; no wrapping or attacking while they withdraw.
function gauntletLimitSpiders(){
 if(!gauntletCombat()||(typeof factoryActive==='function'&&factoryActive()))return;
 const active=spiders.filter(s=>!s.gauntletRetreat).sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y));
 for(const s of active.slice(SPIDER_LIMIT)){
  s.gauntletRetreat=s.x<hero.x?-1:1;delete s.bcbApproach;delete s.contactStrike;delete s.evade;
 }
 const remaining=SPIDER_LIMIT-Math.min(SPIDER_LIMIT,active.length);
 let slots=remaining;
 mazeWave.arrivals=(mazeWave.arrivals||[]).filter(q=>q.kind!=='spider'||slots-->0);
 mazeWave.doors=(mazeWave.doors||[]).filter(q=>q.done||q.kind!=='spider'||slots-->0);
}
function gauntletRetreatSpider(s,dt){
 if(!s.gauntletRetreat)return false;
 const old=s.x;s.x+=s.gauntletRetreat*185*dt;s.walking=true;advanceEnemyWalk(s,old,s.y);
 if(s.x < -120||s.x>W+120)spiders=spiders.filter(a=>a!==s);
 return true;
}
// Two independent attack slots, each reserved from aim/wind-up until its
// projectile clears. Select distinct eligible enemies without replacement.
function gauntletShotBusy(g,kind){
 return kind==='robot'?robotBolts.length>0:kind==='goblin'?mazeGoblinSmokeShots.length>0:g.shots.length>0;
}
function gauntletClearFire(g){
 if(!g)return;
 delete g.fireTurns;delete g.fireBusyKinds;delete g.fireTurn;delete g.fireWaiting;delete g.turnUntil;
 if(g.apple)delete g.apple.fireAt;
}
function gauntletCanFire(kind){
 if(typeof factoryActive==='function'&&factoryActive())return factoryAssaultActive()&&factoryShooterReady(kind);
 const g=gauntletState();if(!gauntletCombat())return true;
 return g.fireTurns?.[kind]!=null&&!gauntletShotBusy(g,kind)&&
  GAUNTLET_SHOOTERS.filter(k=>k!==kind&&gauntletShotBusy(g,k)).length<GAUNTLET_MAX_SHOOTERS;
}
function gauntletFired(kind,now){
 if(typeof factoryActive==='function'&&factoryActive())return;
 const g=gauntletState();if(!gauntletCombat()||g.fireTurns?.[kind]==null)return;
 delete g.fireTurns[kind];
 g.fireBusyKinds=[...new Set([...(g.fireBusyKinds||[]),kind])];
 g.nextAttackAt=now+500+Math.random()*650;
}
function gauntletScheduleFire(g,now){
 const turns=g.fireTurns??={};
 // Preserve a single-turn save, including an Apple already winding up.
 if(GAUNTLET_SHOOTERS.includes(g.fireTurn))turns[g.fireTurn]??=g.turnUntil??now+900;
 delete g.fireTurn;delete g.turnUntil;delete g.fireWaiting;
 const busy=GAUNTLET_SHOOTERS.filter(kind=>gauntletShotBusy(g,kind));
 if((g.fireBusyKinds||[]).some(kind=>!busy.includes(kind))){
  g.nextAttackAt=Math.max(g.nextAttackAt||0,now+450+Math.random()*750);
 }
 g.fireBusyKinds=busy;
 const visible=a=>a&&a.x>=0&&a.x<=W;
 const available={robot:!!visible(robot),goblin:!!visible(goblin)&&!goblin.retreat,
  apple:!!g.apple?.entranceDone&&!!visible({x:g.apple.worldX-mazeDot.scroll})&&!g.apple.approach};
 for(const kind of GAUNTLET_SHOOTERS){
  if(turns[kind]==null)continue;
  if(busy.includes(kind)||!available[kind]||(now>=turns[kind]&&!(kind==='apple'&&g.apple?.fireAt!=null))){
   delete turns[kind];if(kind==='apple'&&g.apple)delete g.apple.fireAt;
  }
 }
 const occupied=new Set([...busy,...Object.keys(turns)]);
 if(now<(g.nextAttackAt||0)||occupied.size>=GAUNTLET_MAX_SHOOTERS)return;
 const ready=[];
 if(available.robot&&!occupied.has('robot')&&now>=robot.nextShot)ready.push('robot');
 if(available.goblin&&!occupied.has('goblin')&&now>=mazeNextSmokeAt)ready.push('goblin');
 if(available.apple&&!occupied.has('apple')&&!g.apple.punch&&now>=g.apple.nextAttackAt&&now>=(g.apple.attackUntil||0))ready.push('apple');
 while(ready.length&&occupied.size<GAUNTLET_MAX_SHOOTERS){
  const kind=ready.splice(Math.floor(Math.random()*ready.length),1)[0];
  turns[kind]=now+900;occupied.add(kind);
 }
}
// Number actual fired shots, including shorter notes. A valid rescue
// pair is consecutive in shot order, not merely two hits eventually.
function gauntletTrackRescueShot(note){
 const g=gauntletState();if(!gauntletCombat()||g.kiss||(typeof factoryActive==='function'&&factoryActive()))return;
 note.gauntletShotId=g.rescueShotId=(g.rescueShotId??0)+1;
}
function gauntletRetireRescueShot(note,barbieHit){
 const g=gauntletState(),p=g?.rescuePrime;
 if(barbieHit||!p||!Number.isSafeInteger(note.gauntletShotId)||note.gauntletShotId<=p.shot)return;
 // A shot that landed elsewhere or expired cannot be part of the pair.
 delete g.rescuePrime;mazeDot.rescueUntil=0;
}
function gauntletRescuePair(now,note){
 const g=gauntletState();if(!gauntletCombat()||life>2||life<1||g.kiss||(typeof factoryActive==='function'&&factoryActive()))return false;
 const id=note?.gauntletShotId,p=g.rescuePrime;
 // Preserve the first hit when Joy falls from two to one. The current
 // Joy on the second hit decides which rescue is awarded.
 const paired=Number.isSafeInteger(id)&&p&&id===p.shot+1&&life<=p.joy;
 delete g.kissPrimedAt;
 if(paired){delete g.rescuePrime;mazeDot.rescueUntil=0;return true}
 g.rescuePrime=Number.isSafeInteger(id)?{shot:id,joy:life}:null;
 return false;
}
function startStreetKiss(g,now,record=false){
 if(gauntletKissActive())return false;
 const b=mazeDot,feet=streetFeet(hero),world=hero.x+b.scroll;
 g.kiss={phase:'approach',record,startedAt:now,worldX:recordClamp(b.worldX,b.scroll-100,b.scroll+W+100),feet:b.y+85,walkClock:0,facing:1,
  heroGoalFeet:feet,barbieGoalX:world-victoryBarbieGap(feet),endX:record?b.worldX:b.scroll+recordClamp(hero.x+100,75,W-75),endY:record?recordTwoWatchY():bcbWalkY()};
 b.rings=[];notes.length=0;robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 if(!record){g.shots=[];gauntletClearFire(g)}
 // Keep held controls intact; the animation itself locks movement and fire.
 hero.phase=0;hurtUntil=whiteFlashUntil=0;stopBarbieWalk();return true;
}
function awardStreetKiss(g,k,now){
 if(k.rewarded)return;
 k.rewarded=true;k.releasedAt=now;
 life=Math.min(MAX_LIFE,life+1);
 if(k.record)g.kissBoost=true;
 else g.autoUntil=now+6000;
 nextAllowedShotAt=now;hurtUntil=whiteFlashUntil=0;updateLifeDisplay();
}
function updateGauntletKiss(g,dt,now){
 const k=g.kiss;
 if(k.phase==='approach'){
  if(moveVictoryBarbie(k,k.barbieGoalX,k.heroGoalFeet,dt,210)){k.phase='kiss';k.kissAt=now;setFacing(0,1)}
 }else if(k.phase==='kiss'){
  if(now-k.kissAt>=VICTORY_KISS_ENDS.at(-1)){k.phase='departure';awardStreetKiss(g,k,now)}
 }else{
  // Also recover old saves captured during the return walk.
  awardStreetKiss(g,k,now);
  const endY=k.endY??bcbWalkY();
  if(moveVictoryBarbie(k,k.endX,endY+85,dt,210)&&now-k.releasedAt>=750){
   Object.assign(mazeDot,{worldX:k.worldX,x:k.worldX-mazeDot.scroll,y:endY,walking:!k.record,facing:1,stride:0});
   if(k.record){recordTwoResumeAfterKiss(g,k,now);stopBarbieWalk()}
   else{gauntletRescueAwarded(g,'kissRescues');g.nextAttackAt=now+700}
   delete g.kiss;nextDamageAt=now+650;saveRunProgress(true);
  }
 }
}
function gauntletKissView(){
 const k=streetKissOwner()?.kiss;if(!k)return null;
 const depth=badAppleDepth(k.feet);
 return {...k,x:k.worldX-mazeDot.scroll,depth,size:VICTORY_GS_HEIGHT*depth,pair:k.phase==='kiss'&&victoryKissArt.complete&&victoryKissArt.naturalWidth>0,visible:true};
}
function startGauntletWave(g,now){
 g.wave=Math.min(7,g.wave+1);g.nextWaveAt=null;g.refillAt=now+1800;
 g.intensityAt=g.wave<7?now+GAUNTLET_INTENSITY_MS:null;
 if(g.wave===7){g.fullAssaultMs??=0;g.fullAssaultLastAt=now;}
 gauntletFill(g,now);
}
function gauntletAppleView(now){
 const a=gauntletState()?.apple;if(!a)return null;
 const depth=badAppleDepth(a.feet),size=BAD_APPLE_SPRITE_SIZE*depth;
 const punch=a.punch&&now<a.punch.endAt?a.punch:null;
 const frame=now<(a.hitUntil||0)?5:now<(a.attackUntil||0)?4:a.walking?Math.floor(a.walkClock/150)%4:1;
 return {...a,x:a.worldX-mazeDot.scroll,depth,size,frame,punchFrame:punch?(now<punch.strikeAt?0:now<punch.strikeAt+APPLE_PUNCH_STRIKE?1:2):null,retreatAlpha:typeof gauntletEnemyFade==='function'?gauntletEnemyFade(now):1};
}
function spawnGauntletApple(g,now){
 const doors=youboughtNearbyDoors(hero.x+mazeDot.scroll).filter(d=>d.x>=70&&d.x<=W-70&&!(typeof factoryIsShop==='function'&&factoryIsShop(d.index)));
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
 if(!sweep&&typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return true;
 const v=gauntletAppleView(now);a.hp=sweep?0:Math.max(0,a.hp-damage);
 if(a.hp>0){beginBadAppleRecoil(a,now,true);return true}
 const p=badAppleCenter(v);
 if(sweep)dropBcbReward('phone',{x:v.x,y:v.feet-20*MAZE_SPIDER_SCALE,id:-100},now);
 for(let i=0;i<38;i++){const angle=Math.random()*Math.PI*2,speed=(65+Math.random()*160)*v.depth;g.bursts.push({x:p.x+mazeDot.scroll,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-60,life:.6+Math.random()*.7,size:(3+Math.random()*7)*v.depth,color:['#b6fa55','#eaed9c','#e27249','#f3c358'][i%4]})}
 g.apple=null;g.appleAt=g.phase==='combat'&&g.wave>=7?now+3500:null;g.shots=[];recordScore('BadApples',p.x,p.y,now);return true;
}
function resolveGauntletAppleNote(n,x0,y0,now){
 const a=gauntletAppleView(now);if(!gauntletCombat()||!a?.entranceDone)return false;
 if(typeof factoryAssaultActive==='function'&&factoryAssaultActive()&&(a.x<0||a.x>W))return false;
 const p=badAppleCenter(a),r=(n.contactRadius||0)*.55;
 if(openingSegmentHit(x0,y0,n.x,n.y,p.x,p.y,.29*a.size+r,.40*a.size+r)===Infinity)return false;
 return gauntletDamageApple(now,1);
}
function gauntletPartApple(now){
 const g=gauntletState(),a=g?.apple;gauntletClearFire(g);if(!a)return;g.shots=[];
 const mid=mazeDot.scroll+W/2,side=a.worldX<mid?-1:1;
 a.part={from:a.worldX,to:mazeDot.scroll+recordClamp(a.worldX-mazeDot.scroll+side*120,65,W-65)};
 delete a.punch;delete a.fireAt;delete a.recoil;delete a.evade;
}
function gauntletUpdateApplePart(t){
 const a=gauntletState()?.apple;if(!a?.part)return;
 a.worldX=a.part.from+(a.part.to-a.part.from)*t;
}
function gauntletMarkAura(now){const g=gauntletState();if(g?.apple)g.apple.sweepAt=now;if(g){g.shots=[];gauntletClearFire(g)}}
function gauntletSweepApple(reached,now){
 const a=gauntletState()?.apple;if(!a)return;
 if(reached({x:a.worldX-mazeDot.scroll,y:a.feet-20*MAZE_SPIDER_SCALE,sweepAt:a.sweepAt}))gauntletDamageApple(now,Infinity,true);
}
// Older saves already have a defense count; a missing kiss count is zero.
function gauntletRescueCount(g=gauntletState()){return (g?.defenses??0)+(g?.kissRescues??0)}
function gauntletRescueAwarded(g,kind){
 if(!g||g.phase!=='combat'||(gauntletRescueCount(g)>=GAUNTLET_RESCUES&&!(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())))return false;
 g[kind]=(g[kind]??0)+1;return true;
}
function gauntletDefenseAwarded(now){
 const g=gauntletState();if(!g||g.phase!=='combat'||g.lastDefenseAt===now)return;
 g.lastDefenseAt=now;gauntletRescueAwarded(g,'defenses');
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
   const showdown=typeof factoryAssaultActive==='function'&&factoryAssaultActive();
   const recoil=advanceBadAppleRecoil(a,now)||now<a.hitUntil;
   // Prioritize a real incoming-note sidestep ahead of starting a new
   // punch or bolt tell, while honoring existing committed attacks.
   const dodging=!recoil&&!a.punch&&!(showdown&&a.factoryIngress)&&dodgeBadApple(a,dt,now,showdown?(x,y)=>factoryCanStep(a,x,y,g):null);
   const punch=!recoil&&!dodging&&!(showdown&&a.factoryIngress)&&updateBadApplePunch(a,now);
   if(playerDead)return;
   if(!recoil&&!punch&&!dodging){if(showdown)factoryAssaultMove(a,dt,now);else steerBadApple(a,dt*.92,now,false)}
   if(!recoil&&a.fireAt!=null&&now>=a.fireAt&&gauntletCanFire('apple')){
    const v=gauntletAppleView(now),origin=badAppleWandPoint(v),dx=hero.x+mazeDot.scroll-origin.worldX,dy=streetY(hero)-origin.y,d=Math.hypot(dx,dy)||1;
    g.shots.push({worldX:origin.worldX,y:origin.y,depth:v.depth,startDepth:v.depth,targetDepth:streetDepth(hero),angle:Math.atan2(dy,dx),dx:dx/d,dy:dy/d,distance:d,travel:0,start:now});delete a.fireAt;gauntletFired('apple',now);
   }
   if(!recoil&&!punch&&!dodging&&a.fireAt==null&&gauntletCanFire('apple')&&now>=a.nextAttackAt&&now>=(a.attackUntil||0)){
    a.facing=hero.x+mazeDot.scroll<a.worldX?-1:1;a.fireAt=now+285;a.attackUntil=now+560;a.nextAttackAt=now+(typeof factoryAssaultActive==='function'&&factoryAssaultActive()?1000:1800+Math.random()*300);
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
 const a=gauntletAppleView(gameNow());if(a&&!gauntletPeaceful()&&!(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())){ctx.fillStyle='#302331';ctx.fillRect(a.x-a.size*.3,a.feet-a.size-9,a.size*.6,6);ctx.fillStyle='#b5f34a';ctx.fillRect(a.x-a.size*.3,a.feet-a.size-9,a.size*.6*a.hp/(a.factoryMaxHits??BAD_APPLE_MAX_HITS),6)}
}
function gauntletHasEnemies(g){return !!(spiders.length||robot||goblin||g.apple)}
function startGauntletCleanup(g,now){
 // Qualification stops every pending reinforcement, but leaves the
 // existing enemies, projectiles, HP and movement completely intact.
 g.phase='cleanup';g.cleanupAt=now;g.appleAt=null;g.nextWaveAt=null;g.intensityAt=null;g.refillAt=null;
 robotRespawnAt=goblinRespawnAt=0;mazeWave.arrivals=[];
 // Let doors that were already open close naturally, with no new arrivals.
 for(const door of mazeWave.doors||[])door.done=true;
 for(const a of mazeEnemyActors()){delete a.gauntletRetreat;delete a.retreat}
 delete g.diddlerWorld;delete g.duel;
}
function startGauntletWalkout(g,now){
 // This only runs after the last foe and projectile have been cleared,
 // or for a direct chapter selection that starts with no enemies.
 if(g.factory?.phase==='done')g.pastClosed=true;
 g.phase='walkout';g.walkAt=now;g.faded=true;g.shots=[];g.appleAt=null;gauntletClearFire(g);
 g.diddlerWorld=mazeDot.scroll+W+Math.max(210,W*.30);
 robotRespawnAt=goblinRespawnAt=0;mazeWave.arrivals=[];mazeWave.doors=[];
 mazeDot.walking=true;captureStoryRoundCheckpoint('gauntlet-cleared',now);
}
function updateGauntletWalkout(g,dt,now){
 // Old saves may have entered the fade-out without defeating their foes.
 // Resume them as a real cleanup fight instead of deleting the actors.
 if(gauntletHasEnemies(g)&&!g.directDuel){startGauntletCleanup(g,now);return true}
 if(g.phase==='handoff'||!Number.isFinite(g.diddlerWorld))startGauntletWalkout(g,now);
 if(!g.directDuel)updateBarbieWalk(dt,now);
 const x=g.diddlerWorld-mazeDot.scroll;
 if((g.directDuel||x<=W+123)&&typeof startStreetDiddler==='function')startStreetDiddler(g,now);
 return true;
}
// Use elapsed gameplay-clock time at normal and low frame rates. A
// suspended tab/long frame gap contributes only its simulated frame,
// never minutes spent away from the fight.
function gauntletSurvivalTick(g,dt,now,active){
 if(g.wave!==7)return;
 const previous=g.fullAssaultLastAt;
 g.fullAssaultLastAt=now;g.fullAssaultMs??=0;
 if(!active||(typeof document!=='undefined'&&document.hidden))return;
 const delta=Number.isFinite(previous)?now-previous:0;
 const elapsed=delta>=0&&delta<=250?delta:Math.max(0,dt)*1000;
 g.fullAssaultMs=Math.min(GAUNTLET_SURVIVAL_MS,g.fullAssaultMs+elapsed);
}
function updateGauntlet(dt,now){
 const g=gauntletState();if(!g)return false;
 updateGauntletBursts(g,dt);
 if(gauntletPeaceful())return updateGauntletWalkout(g,dt,now);
 if(g.phase==='diddler'){if(typeof startStreetDiddler==='function')startStreetDiddler(g,now);return true}
 if(!gauntletCombat())return false;
 // Migrate a queued old finale without retiring a single live foe.
 if(g.phase==='combat'&&g.factory?.phase==='queued'){delete g.factory;startGauntletCleanup(g,now)}
 if(g.phase==='combat'){
  gauntletSurvivalTick(g,dt,now,!g.kiss&&!bcbProtected()&&mazeDot.auraStart==null&&!mazeWave.sweepLoot&&!['sweep','heal'].includes(g.factory?.phase));
  if((gauntletRescueCount(g)>=GAUNTLET_RESCUES||(g.wave===7&&(g.fullAssaultMs??0)>=GAUNTLET_SURVIVAL_MS-1e-6))&&!(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())&&!(typeof factoryActive==='function'&&factoryActive()))startGauntletCleanup(g,now);
 }
 if(g.kiss){updateGauntletKiss(g,dt,now);return true}
 if(typeof factoryActive==='function'&&factoryActive())return updateMusicFactory(g,dt,now);
 delete g.kissPrimedAt; // pre-bridge saves did not record consecutive shots
 if(life>2||life<1)delete g.rescuePrime;
 delete mazeWave.extra;
 robotRespawnAt=goblinRespawnAt=0;
 if(bcbProtected()||mazeDot.auraStart!=null){updateMazeAura(now);updateBcbCycle(dt,now);return true}
 // Barbie's normal gait and world position advance even while the player
 // collects trophies or the next enemy group is waiting to enter.
 updateBcbCycle(dt,now);
 if(mazeWave.sweepLoot)return true;
 if(typeof updateMusicFactory==='function'&&updateMusicFactory(g,dt,now))return true;
 if(g.phase==='cleanup'){
  // Keep the same back-pressure and two-shooter rules while GS clears
  // the remaining attackers. No refills, no fade, no forced camera shift.
  mazeWave.doors=(mazeWave.doors||[]).filter(d=>now-d.start<1100);
  gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
  if(!playerDead&&!gauntletHasEnemies(g)&&!g.shots.length&&!robotBolts.length&&!mazeGoblinSmokeShots.length){
   if(g.factory?.phase==='done')startGauntletWalkout(g,now);else queueFactoryClosing(g,now);
  }
  return true;
 }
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
 gauntletLimitSpiders();stepDoors(now);gauntletLimitSpiders();
 if(g.appleAt!=null&&now>=g.appleAt&&g.wave>=7&&!g.apple)spawnGauntletApple(g,now);
 gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
 if(playerDead)return true;
 const pending=mazeWave.arrivals.length||mazeWave.doors.some(d=>!d.done)||g.appleAt!=null;
 if(g.wave<7&&!pending&&!spiders.length&&!robot&&!goblin&&!g.apple&&g.nextWaveAt==null)g.nextWaveAt=now+850;
 if(g.wave===7&&now>=g.refillAt){gauntletFill(g,now);g.refillAt=now+1800}
 return true;
}
