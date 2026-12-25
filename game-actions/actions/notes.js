'use strict';

const HEAVY_ENEMY_HIT_POSE_MS=120,HEAVY_ENEMY_HIT_RECOVERY_MS=110;

function showHeavyEnemyHitPose(enemy,now){
 // Rapid hits still deal damage during the pose and the following recovery.
 if(!enemy.flashUntil||now>=enemy.flashUntil+HEAVY_ENEMY_HIT_RECOVERY_MS){
  enemy.flashUntil=now+HEAVY_ENEMY_HIT_POSE_MS;
 }
}

// Image order matches the projectile types in state.js.
const noteSprites=[
 'whole.png?v=57b154251331',
 'half.png?v=8805015348d0',
 'quarter.png?v=497c6ede91f5',
 'eighth.png?v=11e60b3a543a',
 'sixteenth.png?v=fea6c906f1cc'
].map(file=>{
 const image=new Image();
 image.src='assets/notes/'+file;
 return image;
});

// Creativity, note power, and automatic firing cadence
function allowedNoteIndex(){if(mazeActive)return ((typeof gauntletAutoBoost==='function'&&gauntletAutoBoost())||(typeof recordTwoAutoBoost==='function'&&recordTwoAutoBoost()))?4:2;return creativity>=7?4:creativity>=5?3:creativity>=3?2:creativity>=2?1:0}
function autoNoteIndex(){return allowedNoteIndex()}
function noteDamageForEnemy(baseHits,power=creativity){if(mazeActive)return 1;const loss=MAX_CREATIVITY-Math.max(0,Math.min(MAX_CREATIVITY,power));return baseHits/(baseHits+loss)}
function noteTierLabel(){return ['whole notes only','half notes or slower','quarter notes or slower','eighth notes or slower','all note values'][allowedNoteIndex()]}
function syncFireCadence(){if(mazeActive||!fireHeld)return;clearInterval(fireTimer);currentNote=fireLocked?autoNoteIndex():Math.min(currentNote,allowedNoteIndex());const cadence=fireLocked?noteTypes[currentNote].interval:Math.max(noteTypes[currentNote].interval,noteTypes[allowedNoteIndex()].interval);fireTimer=setInterval(()=>{if(fireHeld)fire(gameNow(),null,mouseAutoFiring?mouseFirePoint:null,true)},cadence)}

// Hidden street-game lock-on. The crosshair center has to be inside the
// enemy's existing depth-scaled hit zone; the projectile radius is not added.
// Keep object identity in a WeakMap so reinforcements/wrapping work without
// accidentally retargeting a replacement enemy or serializing an actor.
const bcbHomingTargets=new WeakMap();
function selectBcbHomingEnemy(point){
 if(!bcbRewardMode()||!point?.mouse||(!point.gamepad&&!matchMedia('(pointer:fine) and (hover:hover)').matches))return null;
 // A click on Barbie remains a perfectly ordinary whole note, even when
 // another sprite overlaps her hit zone.
 if(mazeSegmentHitsDot(point.x,point.y,point.x,point.y))return null;
 const extra=bcbExtras();
 let selected=null,best=Infinity;
 for(const actor of mazeEnemyActors()){
  if(isYouBoughtRobot(actor)||actor.sumonsterGoblin||actor.recordWithdrawn)continue; // Boss notes remain manually aimed, so evasion matters.
  const radius=spiders.includes(actor)?actor.radius:
   actor.nextShot!=null?arenaRobotRadius(actor):43.5;
  if(!(radius>0))continue;
  const d=Math.hypot(point.x-actor.x,point.y-streetY(actor))/(radius*streetDepth(actor));
  if(d<=1&&d<best){selected=actor;best=d}
 }
 return selected;
}
function applySpiderNoteDamage(s,n,now){
 if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return;
 const damage=typeof recordSpiderNoteDamage==='function'?recordSpiderNoteDamage(s,n.spiderDamage,now):n.spiderDamage;
 if(!(damage>0))return; // An expired guardian window cannot take another hit.
 s.hp=Math.max(0,s.hp-damage);if(s.hp<1e-6)s.hp=0;
 showSpiderHitPose(s,now);if(s.hp<=0)burstSpider(s,now,true);
}
function advanceBcbHomingNote(n,dt,now){
 // If the original enemy has been destroyed (or a saved mid-flight note
 // was restored), retire the shot; never transfer it to a different target.
 const actor=bcbHomingTargets.get(n);
 if(!bcbRewardMode()||!actor||actor.sumonsterGoblin||actor.recordWithdrawn||!mazeEnemyActors().includes(actor))return true;
 const extra=bcbExtras(),spider=spiders.includes(actor);
 const radius=spider?actor.radius:actor.nextShot!=null?arenaRobotRadius(actor):43.5;
 const dx=actor.x-n.x,dy=streetY(actor)-n.y,d=Math.hypot(dx,dy),step=420*dt;
 if(d>0){n.dx=dx/d;n.dy=dy/d}
 if(d>step+radius*streetDepth(actor)+n.contactRadius){
  n.x+=n.dx*step;n.y+=n.dy*step;
  return false;
 }
 // The lock changes guidance, not damage or score. Only its selected enemy
 // is eligible for the impact; Barbie and intervening enemies are untouched.
 if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating()){bcbHomingTargets.delete(n);return true}
 if(spider){
  applySpiderNoteDamage(actor,n,now);
 }else{
  const impact=()=>{
   if(actor===robot){
    applyRobotNoteDamage(n,now);
   }else if(actor===goblin){
    goblin.hits=Math.max(0,goblin.hits-n.goblinDamage);if(goblin.hits<1e-6)goblin.hits=0;
    showHeavyEnemyHitPose(goblin,now);if(goblin.hits<=0)boomGoblin(now);
   }
  };
  if(actor===robot||actor===goblin)impact();else withBcbExtras(impact);
 }
 bcbHomingTargets.delete(n);
 return true;
}

// Aim and fire a note or start and stop autofire
function fire(now=gameNow(),direction=null,targetPoint=null,automatic=false,stickTier=null){
 if(mazeActive&&automatic&&!continuousFireEnabled())return false;
 if(stickTier===null&&fireStickState.id!==null&&!(mazeActive&&direction))return false;
 if((typeof gauntletCutscene==='function'&&gauntletCutscene())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful())||playerDead||roundWon||bcbProtected()||(typeof badAppleControlsLocked==='function'&&badAppleControlsLocked())||now<nextAllowedShotAt)return false;
 let aimed;
 if(targetPoint)aimed=facePoint(targetPoint);
 else if(direction){setFacing(direction.x,direction.y);aimed={origin:muzzlePoint(),dx:hero.dx,dy:hero.dy}}
 else {aim();aimed={origin:muzzlePoint(),dx:hero.dx,dy:hero.dy}}
 const autoIndex=autoNoteIndex();
 const delta=fireLocked?noteTypes[autoIndex].interval:(lastFireInput?now-lastFireInput:1000);
 firePace=fireLocked?autoIndex:(delta>800?0:delta>400?1:delta>205?2:delta>95?3:4);
 currentNote=stickTier??(fireLocked?autoIndex:Math.min(firePace,allowedNoteIndex()));
 if(mazeActive)currentNote=automatic?allowedNoteIndex():Math.min(currentNote,allowedNoteIndex());
 lastFireInput=now;lastShot=now;
 const shot={x:aimed.origin.x,y:aimed.origin.y,dx:aimed.dx,dy:aimed.dy,age:0,type:currentNote,contactRadius:12,damage:noteDamageForEnemy(ROBOT_MAX_HITS,creativity),spiderDamage:noteDamageForEnemy(SPIDER_MAX_HITS,creativity),goblinDamage:noteDamageForEnemy(GOBLIN_MAX_HITS,creativity)};
 if(targetPoint&&mazeActive&&mazeMode===WALK_SELECTION){
  // facePoint already supplies the unit vector through the tap or cursor.
  shot.life=Math.hypot(W+200,H+200)/(420-MAZE_PLAYER_SPEED)+1;
 }else if(targetPoint){
  shot.targetX=targetPoint.x;shot.targetY=targetPoint.y;
  if(targetPoint.touch)shot.touchAim=true;
  shot.life=Math.hypot(targetPoint.x-shot.x,targetPoint.y-shot.y)/420+.5;
 }
 if(stickTier!==null)shot.touchAim=true;
 if(currentNote===0&&!automatic&&!fireLocked&&stickTier===null&&targetPoint){
  const musician=typeof selectStreetMusician==='function'?selectStreetMusician(targetPoint,now):null;
  const cyclist=typeof selectInterludeCyclist==='function'?selectInterludeCyclist(targetPoint,now):null;
  const gazer=typeof selectYouBoughtGazer==='function'?selectYouBoughtGazer(targetPoint,now):null;
  if(gazer&&(!musician||gazer.feet>=musician.feet)&&(!cyclist||gazer.feet>=cyclist.feet)){
   const p=youboughtPhonePoint(gazer);
   shot.youboughtLock={offerId:gazer.s.offerId,gazerWorld:gazer.s.gazerWorld,startDepth:streetDepth(hero),distance:Math.max(1,Math.hypot(p.x-shot.x,p.y-shot.y))};
  }
  else if(cyclist&&(!musician||cyclist.feet>musician.feet)){
   const p=cyclistBody(cyclist);
   shot.cyclistLock={id:cyclist.id,startDepth:streetDepth(hero),distance:Math.max(1,Math.hypot(p.x-shot.x,p.y-shot.y))};
  }
  else if(musician&&musician.phone){
   const center=musicianBodyCenter(musician);
   shot.musicianRestore={seed:musician.seed,index:musician.index,changedAt:musician.changedAt,
    startDepth:streetDepth(hero),distance:Math.max(1,Math.hypot(center.x-shot.x,center.y-shot.y))};
  }
  else if(!musician&&targetPoint.mouse){
   if(typeof selectBadAppleTarget==='function'&&selectBadAppleTarget(targetPoint,now))shot.appleLock=true;
   else{
    const enemy=selectBcbHomingEnemy(targetPoint);
    if(enemy){shot.homing=true;bcbHomingTargets.set(shot,enemy)}
   }
  }
 }
 trackYouBoughtBossShot(shot);
 if(typeof gauntletTrackRescueShot==='function')gauntletTrackRescueShot(shot);
 if(typeof streetTrackRescueShot==='function')streetTrackRescueShot(shot);
 notes.push(shot);
 const cooldown=noteTypes[fireLocked?autoNoteIndex():allowedNoteIndex()].interval;
 playStrum(now,stickTier===null?cooldown:noteTypes[currentNote].interval,automatic);
 nextAllowedShotAt=now+cooldown;
 return true;
}
function startFire(){
 if(fireStickState.id!==null)return;
 if(playerDead||roundWon||fireHeld)return;
 fireHeld=true;fire();
 syncFireCadence();
}
function stopFire(){fireHeld=false;fireLocked=false;autoStrumThrough=0;clearInterval(fireTimer);clearTimeout(mouseHoldTimer);mouseHoldTimer=0}

// Advance shots, apply hit checks in their original order, and draw flying notes.
function noteHitsActor(n,actor,radius,startX,startY){
 if(!mazeActive)return Math.hypot(n.x-actor.x,n.y-actor.y)<=radius+n.contactRadius;
 return pointSegmentDistance(actor.x,streetY(actor),startX,startY,n.x,n.y)<=radius*streetDepth(actor)+n.contactRadius&&
  mazeTraceClear(n.x,n.y,actor.x,actor.y,1);
}
function advanceGameNote(n,dt){
   if(n.targetX!==undefined){
     const dx=n.targetX-n.x,dy=n.targetY-n.y,distance=Math.hypot(dx,dy),step=420*dt;
     if(distance<=step){n.x=n.targetX;n.y=n.targetY;n.reached=true}
     else if(distance>0){n.x+=dx/distance*step;n.y+=dy/distance*step}
   }else{n.x+=n.dx*420*dt;n.y+=n.dy*420*dt}
}
// Resolve completed boss attempts exactly once, independently of normal note scoring.
function retireGameNote(i,barbieHit=false){
 const n=notes[i];
 if(n){
  resolveYouBoughtBossMiss(n);
  if(typeof gauntletRetireRescueShot==='function')gauntletRetireRescueShot(n,barbieHit);
  if(typeof streetRetireRescueShot==='function')streetRetireRescueShot(n,barbieHit);
 }
 notes.splice(i,1);
}
// Resolve the winning note before enemy collisions on the same frame.
function resolveBcbPayoutHit(dt,now){
 if((life!==1&&!(life===2&&typeof gauntletCombat==='function'&&gauntletCombat()))||playerDead||bcbProtected()||(typeof gauntletKissActive==='function'&&gauntletKissActive()))return;
 // Respect shot order if multiple whole notes reach Barbie on one frame.
 for(let i=0;i<notes.length;i++){
  const n=notes[i];
  if(n.type!==0||n.homing||n.musicianRestore||n.appleLock||n.cyclistLock||n.youboughtLock)continue;
  const end={...n};
  advanceGameNote(end,dt);
  if(!mazeTraceClear(n.x,n.y,end.x,end.y)||!mazeSegmentHitsDot(n.x,n.y,end.x,end.y))continue;
  retireGameNote(i,true);i--;
  liftMazeGirl(now,n);
  if(bcbProtected())return;
 }
}
function updateAndDrawNotes(dt,now){
 if(bcbProtected()){notes.length=0;return}
 for(let i=notes.length-1;i>=0;i--){
   const n=notes[i],startX=n.x,startY=n.y;n.age+=dt;
   if(n.musicianRestore){
    if(typeof advanceMusicianRestore!=='function'||advanceMusicianRestore(n,dt,now)){retireGameNote(i);continue}
   }else if(n.cyclistLock){
    if(typeof advanceCyclistLock!=='function'||advanceCyclistLock(n,dt,now)){retireGameNote(i);continue}
   }else if(n.youboughtLock){
    if(typeof advanceYouBoughtLock!=='function'||advanceYouBoughtLock(n,dt,now)){if(bcbProtected()){notes.length=0;return}retireGameNote(i);continue}
   }else if(n.appleLock){
    if(typeof advanceBadAppleLock!=='function'||advanceBadAppleLock(n,dt,now)){retireGameNote(i);continue}
   }else if(n.homing){
    if(advanceBcbHomingNote(n,dt,now)){retireGameNote(i);continue}
   }else{
    advanceGameNote(n,dt);
    if(mazeActive&&!mazeTraceClear(startX,startY,n.x,n.y)){retireGameNote(i);continue}
    if(typeof resolveOpeningNoteHit==='function'&&resolveOpeningNoteHit(n,startX,startY,now)){retireGameNote(i);continue}
    if(typeof resolveGauntletAppleNote==='function'&&resolveGauntletAppleNote(n,startX,startY,now)){retireGameNote(i);continue}
    if(typeof resolveSumonsterNote==='function'&&resolveSumonsterNote(n,startX,startY,now)){retireGameNote(i);continue}
    if(mazeActive&&n.type===0&&mazeSegmentHitsDot(startX,startY,n.x,n.y)){
     retireGameNote(i,true);
     liftMazeGirl(now,n);
     if(bcbProtected()){notes.length=0;return}
     continue
    }
    if(typeof resolveYouBoughtNoteHit==='function'&&resolveYouBoughtNoteHit(n,startX,startY,now)){if(bcbProtected()){notes.length=0;return}retireGameNote(i);continue}
    if(typeof resolveRoadCarNote==='function'&&resolveRoadCarNote(n,startX,startY,now)){retireGameNote(i);continue}
    if(typeof resolveCyclistNoteHit==='function'&&resolveCyclistNoteHit(n,startX,startY,now)){retireGameNote(i);continue}
    if(!mazeActive&&freePlay)shrinkFartCloud(n,startX,startY,now);
    let hitSpider=false;for(let j=spiders.length-1;j>=0;j--){const spider=spiders[j];if(!spider.recordWithdrawn&&noteHitsActor(n,spider,spider.radius,startX,startY)){applySpiderNoteDamage(spider,n,now);retireGameNote(i);hitSpider=true;break}}if(hitSpider)continue
    if(noteHitsPair(n,startX,startY,now)||(mazeActive&&mazeMode===WALK_SELECTION&&withBcbExtras(()=>noteHitsPair(n,startX,startY,now)))){
     retireGameNote(i);continue;
    }
    if(!(mazeActive&&mazeMode===WALK_SELECTION)&&restoreSheetNote(n,now)){retireGameNote(i);continue}
    if(n.age>(n.life||2.4)||n.x<-100||n.y<-100||n.x>W+100||n.y>H+100){retireGameNote(i);continue}
   }
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.shadowColor='#ffe39b';ctx.shadowBlur=15;ctx.fillStyle='#fff0b9';
   const sprite=noteSprites[n.type];
   if(sprite.complete&&sprite.naturalWidth){
    // The PNGs are rasterized at three times their original display size.
    const guided=n.musicianRestore||n.cyclistLock||n.youboughtLock;
    const depth=guided?(n.restoreDepth??guided.startDepth??1):1;
    const width=sprite.naturalWidth/3*depth,height=sprite.naturalHeight/3*depth;
    if(n.y<=sheetPanelHeight())ctx.filter='drop-shadow(0 0 1px #392b24)';
    ctx.drawImage(sprite,n.x-width/2,n.y-height/2,width,height);
   }
   ctx.restore();
   if(!n.homing&&n.reached){
    if(mazeActive&&n.type!==0&&mazeSegmentHitsDot(n.x,n.y,n.x,n.y)){
     delete n.targetX;delete n.targetY;n.reached=false;n.life=n.age+3;
    }else retireGameNote(i);
   }
 }
}

function noteHitsPair(n,startX,startY,now){
   if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return !!((robot&&noteHitsActor(n,robot,arenaRobotRadius(robot),startX,startY))||(goblin&&noteHitsActor(n,goblin,43.5,startX,startY)));
   if(robot&&(!isYouBoughtRobot(robot)||n.type===0||n.type===1)&&noteHitsActor(n,robot,mazeActive?arenaRobotRadius(robot):60,startX,startY)){return applyRobotNoteDamage(n,now)}
   if(goblin&&!goblin.sumonsterGoblin&&noteHitsActor(n,goblin,mazeActive?43.5:58,startX,startY)){goblin.hits=Math.max(0,goblin.hits-n.goblinDamage);if(goblin.hits<1e-6)goblin.hits=0;showHeavyEnemyHitPose(goblin,now);if(goblin.hits<=0)boomGoblin(now);return true}
 return false;
}
