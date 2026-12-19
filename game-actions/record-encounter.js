'use strict';
// Main story chapter, independent of the archived street and Diddler arena.
// All scene and wave clocks live in mazeWave, so pause and resume work.
const RECORD_ENCOUNTER_ENABLED=gameShell.hasAttribute('data-bad-apple-intro');
const recordHelpArt=new Image(),recordBarbieArt=new Image();
recordHelpArt.src='assets/title-text/record-help.png';
recordBarbieArt.src='assets/title-text/record-barbie.png';
const RECORD_JIGGLE_MS=560,RECORD_OPEN_MS=390,RECORD_ENTRY_MS=510,RECORD_SPAWN_MS=280;
function recordStoryEnabled(){
 return RECORD_ENCOUNTER_ENABLED&&mazeActive&&mazeMode===WALK_SELECTION&&!!mazeWave?.appleIntro?.barbieUnlocked;
}
function recordState(){return recordStoryEnabled()?mazeWave.recordEncounter:null}
function recordApproachActive(){return recordState()?.phase==='approach'}
function recordWaveActive(){return recordState()?.phase==='wave'}
function recordRescueActive(){return ['help','defense'].includes(recordState()?.phase)}
function recordCameraLocked(){return recordWaveActive()||recordRescueActive()}
function recordCutsceneActive(){return recordApproachActive()||recordRescueActive()}
function recordShopOverride(index){return recordState()?.shopIndex===index?'records':null}
function recordLockScroll(r){return Math.max(0,r.shopIndex*BCB_SHOP_WIDTH+BCB_SHOP_WIDTH/2-W/2)}
function recordEase(t){return t*t*(3-2*t)}
function recordClamp(n,a,b){return Math.max(a,Math.min(b,n))}
function startRecordEncounter(now){
 if(!recordStoryEnabled()||mazeWave.recordEncounter)return;
 const b=mazeDot;
 // Only overwrite a storefront beyond the already-visible shop art.
 // The electronics shop and Barbie's randomly selected exit stay unchanged.
 const shopIndex=Math.max(2,Math.ceil((b.scroll+W)/BCB_SHOP_WIDTH));
 const startHero=hero.x+b.scroll,heroStartY=hero.y;
 const r=mazeWave.recordEncounter={phase:'approach',shopIndex,start:now,elapsed:0,
  fromBarbie:b.worldX,fromHero:startHero,fromHeroY:heroStartY,fromScroll:b.scroll};
 const door=shopDoor(shopIndex),doorWorld=door.x+b.scroll;
 r.doorWorld=doorWorld;
 r.goalBarbie=doorWorld-142;
 r.goalHero=doorWorld-270;
 r.goalHeroY=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.46-streetOffset(hero);
 r.duration=Math.max(1.65,Math.abs(r.goalBarbie-r.fromBarbie)/145,Math.abs(r.goalHero-r.fromHero)/160);
 // Migration of older post-Apple street saves: clear the superseded
 // ambient enemies/door queues, not earned score or the Apple checkpoint.
 spiders.length=0;spiderBursts.length=0;robot=goblin=null;robotBurst=goblinBurst=null;
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;goblinEatenNotes.length=0;
 robotRespawnAt=goblinRespawnAt=0;
 mazeWave.arrivals=[];mazeWave.doors=[];delete mazeWave.extra;
 delete mazeWave.sidewalkChild;delete mazeWave.nextSidewalkChildAt;
 delete mazeWave.sweepLoot;delete mazeWave.childEvacuation;
 for(const key of ['crossing','walkAt','walkStep','revealAt','reverseAt','auraStart','bonusHitAt','rockstarUntil','refillAfterSweep'])delete b[key];
 b.boomUntil=0;b.stage=0;b.rings=[];b.rescueUntil=0;b.walking=true;b.y=bcbWalkY();b.facing=1;
 notes.length=0;hurtUntil=whiteFlashUntil=0;clearInputs();
}
function startRecordWave(r,now){
 r.phase='wave';r.wave=(r.wave||0)+1;r.spawned=0;r.doorStart=now;
 r.nextSpawnAt=now+RECORD_JIGGLE_MS+RECORD_OPEN_MS;
 delete r.nextWaveAt;delete r.lastSpawnAt;
}
function updateRecordApproach(r,dt,now){
 const b=mazeDot;
 r.elapsed=Math.min(r.duration,(r.elapsed||0)+Math.max(0,dt));
 const t=recordEase(recordClamp(r.elapsed/r.duration,0,1));
 const oldBarbie=b.worldX,oldHero=hero.x+b.scroll;
 b.worldX=r.fromBarbie+(r.goalBarbie-r.fromBarbie)*t;
 const heroWorld=r.fromHero+(r.goalHero-r.fromHero)*t;
 b.scroll=r.fromScroll+(recordLockScroll(r)-r.fromScroll)*t;
 b.x=b.worldX-b.scroll;hero.x=heroWorld-b.scroll;
 hero.y=r.fromHeroY+(r.goalHeroY-r.fromHeroY)*t;
 b.walking=true;b.facing=1;b.stride=(b.stride+Math.abs(b.worldX-oldBarbie)*8)%1040;
 setFacing(heroWorld>=oldHero?1:-1,0);hero.phase+=Math.abs(heroWorld-oldHero)*15/215;
 if(r.elapsed<r.duration)return;
 b.scroll=recordLockScroll(r);b.worldX=r.goalBarbie;b.x=b.worldX-b.scroll;b.y=bcbWalkY();
 hero.x=r.goalHero-b.scroll;hero.y=r.goalHeroY;hero.phase=0;
 stopBarbieWalk();setFacing(0,1);restoreBonusJoy();
 hurtUntil=whiteFlashUntil=0;nextDamageAt=now+1200;notes.length=0;clearInputs();
 b.sequenceStart=now;r.wave=0;startRecordWave(r,now);
}
function recordDoorEvent(index,now){
 const r=recordState();
 if(!r||r.shopIndex!==index||r.doorStart==null)return null;
 if(r.phase==='help')return r.frozenDoor??null;
 if(r.phase==='defense'){
  const openness=(r.frozenDoor?.openness||0)*recordClamp(1-(now-r.defenseAt)/400,0,1);
  return openness>0?{start:r.doorStart,openness}:null;
 }
 if(r.phase!=='wave')return null;
 const age=now-r.doorStart;
 if(age<0)return null;
 if(age<RECORD_JIGGLE_MS)return {start:r.doorStart,jiggle:Math.sin(age/28)*3.5*Math.sin(Math.PI*age/RECORD_JIGGLE_MS),openness:0};
 const opening=recordClamp((age-RECORD_JIGGLE_MS)/RECORD_OPEN_MS,0,1);
 if(r.spawned<r.wave||r.lastSpawnAt==null)return {start:r.doorStart,openness:opening};
 const close=recordClamp(1-(now-r.lastSpawnAt-RECORD_ENTRY_MS)/350,0,1);
 return close>0?{start:r.doorStart,openness:Math.min(close,opening)}:null;
}
function spawnRecordSpider(r,now){
 // Deliberately no ambient SPIDER_LIMIT here: this chapter's wave sizes
 // are exact 1, 2, 3, 4 ... with no arbitrary ceiling.
 const i=r.spawned,door=shopDoor(r.shopIndex),x=door.x;
 const side=i%2===0?-1:1,fan=side*(45+Math.min(95,Math.floor(i/2)*24));
 const s={reinforcement:false,id:nextSpiderId++,x,y:BCB_SHOP_HEIGHT+3-18,
  radius:39.375,hp:SPIDER_MAX_HITS,flashUntil:0,phase:Math.random()*Math.PI*2,recordSpider:true};
 const fromY=BCB_SHOP_HEIGHT-7-streetOffset(s);
 s.y=fromY;
 s.recordIngress={start:now,fromWorld:r.doorWorld,fromY,toWorld:r.doorWorld+fan,
  toY:BCB_SHOP_HEIGHT+46+(i%3)*18-streetOffset(s)};
 spiders.push(s);r.spawned++;r.lastSpawnAt=now;
}
function updateRecordWave(r,now){
 // Keep the door open and emit the entire wave, even if earlier spiders
 // are destroyed before the last arrival. Then wait until every one dies.
 if(r.spawned<r.wave&&now>=r.nextSpawnAt){
  spawnRecordSpider(r,now);r.nextSpawnAt=now+RECORD_SPAWN_MS;
 }
 if(r.spawned===r.wave&&spiders.length===0){
  r.nextWaveAt??=Math.max(now+650,(r.lastSpawnAt||now)+RECORD_ENTRY_MS+400);
  if(now>=r.nextWaveAt)startRecordWave(r,now);
 }
}
function recordSpiderIngress(s,now){
 const e=s.recordIngress;if(!e)return false;
 const t=recordClamp((now-e.start)/RECORD_ENTRY_MS,0,1),oldX=s.x,oldY=s.y;
 s.x=(e.fromWorld+(e.toWorld-e.fromWorld)*t)-mazeDot.scroll;
 s.y=e.fromY+(e.toY-e.fromY)*t;
 advanceEnemyWalk(s,oldX,oldY);s.phase+=.035;
 if(t>=1){delete s.recordIngress;mazePlans.delete(s)}
 return true;
}
function recordClampSpider(s){
 s.x=recordClamp(s.x,Math.max(27,mazeActorRadius(s)),W-Math.max(27,mazeActorRadius(s)));
 s.y=recordClamp(s.y,bcbMinY(s),H-streetOffset(s));
}
// Use the established dodge and lane-aligned pursuit for ordinary waves.
// When the swarm grows, a lighter flocking step keeps dense groups moving
// instead of doing expensive all-pairs maze routing or blocking the door.
function recordCrowdStep(s,dt,snapshot){
 const x=s.x,y=s.y,dx=hero.x-x,dy=streetFeet(hero)-streetFeet(s),d=Math.hypot(dx,dy)||1;
 let vx=dx/d,vy=dy/d;
 for(const a of snapshot){
  if(a.id===s.id)continue;
  const ox=x-a.x,oy=y-a.y,space=Math.hypot(ox,oy);
  if(space>1&&space<57){
   const force=(57-space)/57*1.2;vx+=ox/space*force;vy+=oy/space*force;
  }else if(space<=1){vx+=Math.cos(s.id*2.4)*.35;vy+=Math.sin(s.id*2.4)*.35}
 }
 const speed=86,mag=Math.hypot(vx,vy)||1;
 s.x+=vx/mag*speed*dt;s.y+=vy/mag*speed*dt;
 recordClampSpider(s);advanceEnemyWalk(s,x,y);
}
function updateRecordBurstEffects(dt,now){
 for(let i=spiderBursts.length-1;i>=0;i--){
  const b=spiderBursts[i];
  for(const p of b.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=210*dt;p.angle+=p.spin*dt;p.life-=dt}
  if(now-b.start>1400)spiderBursts.splice(i,1);
 }
}
function updateRecordSpiders(dt,now){
 const r=recordState();
 if(!r||r.phase==='done')return false;
 if(r.phase==='wave'){
  const positions=spiders.map(s=>({id:s.id,x:s.x,y:s.y}));
  for(const s of spiders){
   if(recordSpiderIngress(s,now))continue;
   s.phase+=dt*9;
   if(spiders.length<=4)mazeMoveActor(s,dt,86);
   else if(!mazeDodge(s,dt))recordCrowdStep(s,dt,positions);
   recordClampSpider(s);
  }
  updateRecordBurstEffects(dt,now);return true;
 }
 if(r.phase==='help'){
  // Freeze the fatal pounce at full extension while GS calls for help.
  const attacker=spiders.find(s=>s.id===r.attackerId);
  if(attacker?.contactStrike)attacker.contactStrike.start=now-ENEMY_CONTACT_STRIKE_MS*.34;
  return true;
 }
 if(r.phase==='defense'){
  const t=recordEase(recordClamp((now-r.defenseAt)/1100,0,1));
  for(const s of spiders){
   const p=s.recordPart;
   if(!p)continue;
   const oldX=s.x,oldY=s.y;
   s.x=p.fromWorld+(p.toWorld-p.fromWorld)*t-mazeDot.scroll;
   s.y=p.fromY+(p.toY-p.fromY)*t;
   recordClampSpider(s);advanceEnemyWalk(s,oldX,oldY);
   s.phase+=dt*9;
  }
  updateRecordBurstEffects(dt,now);return true;
 }
 return true;
}
function beginRecordRescue(now,attacker){
 const r=recordState();
 if(r?.phase!=='wave')return false;
 // Collect visible children before switching to the protected rescue phase.
 if(typeof beginChildEvacuation==='function')beginChildEvacuation(now);
 r.frozenDoor=recordDoorEvent(r.shopIndex,now);
 r.phase='help';r.helpAt=now;r.attackerId=attacker?.id;
 if(attacker?.contactStrike)attacker.contactStrike.start=now-ENEMY_CONTACT_STRIKE_MS*.34;
 r.rescueFromWorld=mazeDot.worldX;
 const heroWorld=hero.x+mazeDot.scroll;
 r.rescueGoalWorld=mazeDot.scroll+recordClamp(hero.x+(hero.x<W/2?78:-78),105,W-105);
 r.rescueHeroWorld=heroWorld;
 stopBarbieWalk();mazeDot.rings=[];mazeDot.rescueUntil=0;
 notes.length=0;clearInputs();hero.phase=0;
 // GS remains alive but in his existing struck PNG. No shirt, game-over
 // transition, high-score submission, or checkpoint reset takes place.
 life=0;hurtUntil=now+1000;whiteFlashUntil=0;nextDamageAt=now+12000;
 updateLifeDisplay();
 return true;
}
function startRecordDefense(r,now){
 r.phase='defense';r.defenseAt=now;
 const b=mazeDot;
 b.bonusHitAt=now;b.stage=0;b.lowerAt=0;b.crossing='out';b.walkAt=now;b.walkStep=0;
 // Part the crowd away from the path between her sidewalk mark and GS.
 const low=Math.min(r.rescueFromWorld,r.rescueGoalWorld)-mazeDot.scroll;
 const high=Math.max(r.rescueFromWorld,r.rescueGoalWorld)-mazeDot.scroll;
 const mid=(low+high)/2;
 for(const s of spiders){
  const side=s.x<mid?-1:s.x>mid?1:s.id%2?1:-1;
  const toX=side<0?Math.min(s.x,low-82-(s.id%3)*22):Math.max(s.x,high+82+(s.id%3)*22);
  s.recordPart={fromWorld:s.x+mazeDot.scroll,fromY:s.y,
   toWorld:mazeDot.scroll+recordClamp(toX,40,W-40),
   toY:recordClamp(s.y+(s.id%3-1)*28,bcbMinY(s),H-streetOffset(s))};
  delete s.contactStrike;delete s.recordIngress;delete s.evade;
 }
}
function updateRecordRescue(r,dt,now){
 // Keep GS frozen in the hit pose until the entire defense is over.
 hurtUntil=now+500;hero.phase=0;
 if(r.phase==='help'){
  const kidsDone=!mazeWave.childEvacuation||advanceChildEvacuation(now);
  if(kidsDone&&now-r.helpAt>=1550)startRecordDefense(r,now);
  return;
 }
 const b=mazeDot;
 // The existing cross/reveal/reverse/return sprite cycle is reused, but
 // Barbie crosses diagonally toward GS while the spiders part for her.
 if(b.crossing){
  const t=recordEase(recordClamp((now-b.walkAt)/BCB_CROSS_MS,0,1));
  b.worldX=b.crossing==='back'?
   r.rescueGoalWorld+(r.rescueFromWorld-r.rescueGoalWorld)*t:
   r.rescueFromWorld+(r.rescueGoalWorld-r.rescueFromWorld)*t;
  b.x=b.worldX-b.scroll;
 }
 updateMazeAura(now);
 updateBcbCycle(dt,now);
 if(b.walking&&!b.crossing&&b.revealAt==null&&!b.boomUntil&&b.reverseAt==null&&life===MAX_LIFE){
  r.phase='done';r.completedAt=now;
  delete mazeWave.sweepLoot;delete mazeWave.childEvacuation;
  notes.length=0;clearInputs();hurtUntil=whiteFlashUntil=0;nextDamageAt=now+850;
  b.rescueUntil=0;
  if(typeof saveRunProgress==='function')saveRunProgress(true);
 }
}
function updateRecordEncounter(dt,now){
 if(!recordStoryEnabled())return false;
 if(!recordState())startRecordEncounter(now);
 const r=recordState();
 if(r.phase==='approach')updateRecordApproach(r,dt,now);
 else if(r.phase==='wave')updateRecordWave(r,now);
 else if(recordRescueActive())updateRecordRescue(r,dt,now);
 else return false;
 return true;
}
function resizeRecordEncounter(ratio){
 const r=recordState();
 if(!r||r.phase==='done')return false;
 if(ratio===1)return true;
 const b=mazeDot,oldScroll=b.scroll,heroWorld=hero.x+oldScroll;
 if(r.phase==='approach'){
  const p=recordEase(recordClamp((r.elapsed||0)/r.duration,0,1)),target=recordLockScroll(r);
  const current=recordClamp(heroWorld-W*.5,0,Math.max(0,heroWorld-27));
  r.fromScroll=p<.999?(current-target*p)/(1-p):target;
  b.scroll=current;
 }else b.scroll=recordLockScroll(r);
 const delta=b.scroll-oldScroll;
 b.x=b.worldX-b.scroll;hero.x=recordClamp(heroWorld-b.scroll,27,W-27);
 if(recordRescueActive()){
  r.rescueGoalWorld=b.scroll+recordClamp(hero.x+(hero.x<W/2?78:-78),105,W-105);
 }
 for(const s of spiders){s.x-=delta;if(!s.recordIngress)recordClampSpider(s)}
 for(const note of notes)for(const key of ['x','startX','targetX'])if(Number.isFinite(note[key]))note[key]-=delta;
 if(typeof pointAwards!=='undefined')for(const award of pointAwards)award.x-=delta;
 return true;
}
function drawRecordHelp(now){
 const r=recordState();if(r?.phase!=='help')return;
 const age=now-r.helpAt;
 const total=Math.min(W*.55,390),helpW=total*.39,barbieW=total*.59,gap=8;
 const depth=streetDepth(hero),top=streetFeet(hero)-frameHeight*SPRITE_SCALE*arenaHeroScale()*depth;
 const x=recordClamp(hero.x-total*.48,16,W-total-16);
 const y=recordClamp(top-104,32,Math.min(BCB_SHOP_HEIGHT+25,H-120));
 const draw=(art,start,w,at)=>{
  if(age<start||!art.complete||!art.naturalWidth)return;
  const t=recordClamp((age-start)/180,0,1),scale=.72+.28*(1-(1-t)**3);
  const h=w*art.naturalHeight/art.naturalWidth;
  ctx.save();ctx.translate(at+w/2,y+h/2);ctx.scale(scale,scale);
  ctx.globalAlpha=Math.min(1,t*3);ctx.drawImage(art,-w/2,-h/2,w,h);ctx.restore();
 };
 draw(recordHelpArt,0,helpW,x);
 draw(recordBarbieArt,600,barbieW,x+helpW+gap);
}
