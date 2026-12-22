'use strict';
// One scripted street rescue, separate from the ordinary Gauntlet roster.
const FACTORY_AT_MS=180000,FACTORY_FLOOD_MS=14500,FACTORY_FLOOD_LIMIT=16,FACTORY_SWEEP_MS=4500;
function factoryState(){return typeof gauntletState==='function'?gauntletState()?.factory:null}
function factoryActive(){return ['flood','sweep','heal'].includes(factoryState()?.phase)}
function factoryJoyFloor(){return factoryActive()?1:0}
// Center the actual facade (not its offset doorway) before the flood.
// Movement/aiming remain live inside the screen for the full set piece.
function factoryCenterScroll(f){return Math.max(0,(f.shopIndex+.5)*BCB_SHOP_WIDTH-W/2)}
function factoryCameraDelta(delta){
 const f=factoryState();if(!f)return delta;
 if(factoryActive())return 0;
 if(f.phase==='queued'&&gauntletState()?.phase==='combat'&&delta>0)return Math.min(delta,Math.max(0,factoryCenterScroll(f)-mazeDot.scroll));
 return delta;
}
function resizeFactoryArena(ratio){
 const f=factoryState();if(!factoryActive()||!f)return false;
 const b=mazeDot,oldScroll=b.scroll,heroWorld=b.scroll+hero.x;
 b.scroll=factoryCenterScroll(f);const d=b.scroll-oldScroll;
 hero.x=recordClamp(heroWorld-b.scroll,27,W-27);b.x=b.worldX-b.scroll;
 shiftBcbEnemies(d);
 for(const a of [...notes,...robotBolts,...mazeGoblinSmokeShots,...spiderBursts,robotBurst,goblinBurst,...pointAwards]){
  if(!a)continue;
  for(const key of ['x','startX','targetX'])if(Number.isFinite(a[key]))a[key]-=d;
 }
 return true;
}
function factoryShopOverride(index){return factoryState()?.shopIndex===index?'factory':null}
function factoryIsShop(index){return index===BAD_APPLE_SHOP_INDEX+1&&badAppleStreetEnabled()||factoryShopOverride(index)==='factory'}
function factoryDoorEvent(index,now){
 const f=factoryState();if(!f)return null;
 if(index===f.shopIndex&&f.phase==='done'&&now<f.completedAt+500)return {start:f.completedAt,openness:Math.max(0,1-(now-f.completedAt)/500)};
 if(index===f.shopIndex&&['sweep','heal'].includes(f.phase)){
  return {start:f.sweepAt,openness:Math.min(1,Math.max(0,(now-f.sweepAt)/430))};
 }
 const d=(f.doors||[]).find(d=>d.index===index&&now>=d.start&&now<d.start+1200);
 return d?{start:d.start,openness:Math.max(0,Math.min(1,(now-d.start)/300,(d.start+1200-now)/350))}:null;
}
function factoryDoorWorld(f){return shopDoor(f.shopIndex).x+mazeDot.scroll}
function factoryDoorOrigin(f){return {worldX:factoryDoorWorld(f),y:BCB_SHOP_HEIGHT-42}}
function factoryEnemyDoors(f){
 const first=Math.max(0,Math.floor(mazeDot.scroll/BCB_SHOP_WIDTH)-1),last=Math.ceil((mazeDot.scroll+W)/BCB_SHOP_WIDTH)+1,doors=[];
 for(let i=first;i<=last;i++){
  if(factoryIsShop(i))continue;
  const d=shopDoor(i);doors.push(d);
 }
 return doors.sort((a,b)=>Math.abs(a.x+mazeDot.scroll-factoryDoorWorld(f))-Math.abs(b.x+mazeDot.scroll-factoryDoorWorld(f)));
}
function factorySpawnSpider(x,y,side=0){
 const s={id:nextSpiderId++,reinforcement:false,x,y,hp:SPIDER_MAX_HITS,radius:39.375,flashUntil:0,phase:Math.random()*Math.PI*2};
 if(side)s.bcbApproach=side;
 spiders.push(s);
}
function factorySpawnHeavy(g,now,kind,x,y,side){
 if(kind==='robot'&&!robot){spawnRobot(now);Object.assign(robot,{x,y,bcbApproach:side});}
 if(kind==='goblin'&&!goblin){spawnGoblin(now);Object.assign(goblin,{x,y,bcbApproach:side});mazeNextSmokeAt=now+600;}
 if(kind==='apple'&&!g.apple){
  g.apple={worldX:x+mazeDot.scroll,feet:BCB_SHOP_HEIGHT+75,enterAt:now,entranceDone:true,walkClock:0,walking:true,facing:-side,hp:BAD_APPLE_MAX_HITS,hitUntil:0,nextAttackAt:now+900,approach:side};
 }
}
function factoryFlood(g,f,dt,now){
 f.doors??=[];
 for(const d of f.doors){
  if(d.spawned||now<d.start+380)continue;
  d.spawned=true;
  if(spiders.length<FACTORY_FLOOD_LIMIT&&!factoryIsShop(d.index))factorySpawnSpider(shopDoor(d.index).x,BCB_SHOP_HEIGHT+8-19);
 }
 f.doors=f.doors.filter(d=>now<d.start+1200);
 if(now>=f.nextSpawnAt){
  f.nextSpawnAt=now+420;
  const i=f.spawnSerial++,side=i%2?1:-1;
  const pending=f.doors.filter(d=>!d.spawned).length;
  if(spiders.length+pending<FACTORY_FLOOD_LIMIT){
   const candidates=factoryEnemyDoors(f).filter(d=>!f.doors.some(q=>q.index===d.index));
   if(i%3===0&&candidates.length)f.doors.push({index:candidates[0].index,start:now,spawned:false});
   else factorySpawnSpider(side>0?W+45:-45,BCB_SHOP_HEIGHT+20+(i%5)*35,side);
  }
  // The other normal enemies join again if GS defeats them in the flood.
  if(i%3===1&&!robot)factorySpawnHeavy(g,now,'robot',side>0?W+75:-75,BCB_SHOP_HEIGHT+55,side);
  if(i%3===2&&!goblin)factorySpawnHeavy(g,now,'goblin',side>0?W+75:-75,BCB_SHOP_HEIGHT+75,side);
  if(i%5===4&&!g.apple)factorySpawnHeavy(g,now,'apple',side>0?W+90:-90,0,side);
 }
 gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
 if(now-f.floodAt>=FACTORY_FLOOD_MS){
  f.phase='sweep';f.sweepAt=now;f.nextNoteAt=now+220;f.doors=[];f.notes=[];
 }
}
function factoryTargets(g){
 const targets=spiders.map(s=>({kind:'spider',id:s.id}));
 if(robot)targets.push({kind:'robot'});
 if(goblin)targets.push({kind:'goblin'});
 if(g.apple)targets.push({kind:'apple'});
 return targets;
}
function factoryTarget(g,n){
 if(n.kind==='hero')return {worldX:hero.x+mazeDot.scroll,y:streetY(hero),depth:streetDepth(hero)};
 if(n.kind==='apple'){
  const v=gauntletAppleView(gameNow());if(!v)return null;
  const p=badAppleCenter(v);return {actor:g.apple,worldX:p.x+mazeDot.scroll,y:p.y,depth:v.depth};
 }
 const a=n.kind==='spider'?spiders.find(s=>s.id===n.id):n.kind==='robot'?robot:n.kind==='goblin'?goblin:null;
 return a?{actor:a,worldX:a.x+mazeDot.scroll,y:streetY(a),depth:streetDepth(a)}:null;
}
function factoryKill(g,n,now){
 const t=factoryTarget(g,n);if(!t)return;
 if(n.kind==='spider'){t.actor.hp=0;burstSpider(t.actor,now)}
 else if(n.kind==='robot'){robot.hits=0;hitRobot(now)}
 else if(n.kind==='goblin')boomGoblin(now);
 else if(n.kind==='apple')gauntletDamageApple(now,Infinity);
}
function factoryNewNote(f,now,target,delay=0){
 const origin=factoryDoorOrigin(f);
 return {...target,originX:origin.worldX,originY:origin.y,worldX:origin.worldX,y:origin.y,depth:streetScaleAt(0,false),
  start:now+delay,duration:target.kind==='hero'?790:950+Math.random()*450,type:1+Math.floor(Math.random()*4),angle:Math.random()*Math.PI*2,
  turns:1.2+Math.random()*.8,spread:36+Math.random()*100};
}
function factoryAdvanceNotes(g,f,now){
 for(let i=f.notes.length-1;i>=0;i--){
  const n=f.notes[i];if(now<n.start)continue;
  const target=factoryTarget(g,n)||n.destination;
  if(!target){f.notes.splice(i,1);continue}
  const t=Math.min(1,(now-n.start)/n.duration),a=n.angle+t*Math.PI*2*n.turns,swirl=Math.sin(t*Math.PI)*n.spread;
  n.worldX=n.originX+(target.worldX-n.originX)*t+Math.cos(a)*swirl;
  n.y=n.originY+(target.y-n.originY)*t+Math.sin(a)*swirl*.62;
  n.depth=streetScaleAt(0,false)+(target.depth-streetScaleAt(0,false))*t;
  if(t<1)continue;
  f.notes.splice(i,1);
  if(n.kind==='hero'){life=Math.min(MAX_LIFE,life+1);whiteFlashUntil=now+165;updateLifeDisplay();}
  else if(n.kind!=='decorative')factoryKill(g,n,now);
 }
}
function factorySweep(g,f,dt,now){
 if(now>=f.nextNoteAt){
  f.nextNoteAt=now+115;
  const targets=factoryTargets(g);
  // Each live foe gets a tracking stream, interleaved with the wide swirl.
  for(const [i,t] of targets.entries()){
   if(!f.notes.some(n=>n.kind===t.kind&&n.id===t.id))for(let j=0;j<3;j++)f.notes.push(factoryNewNote(f,now,t,i*105+j*95));
  }
  for(let j=0;j<3;j++){
   const destination={worldX:mazeDot.scroll+Math.random()*W,y:BCB_SHOP_HEIGHT+Math.random()*(H-BCB_SHOP_HEIGHT),depth:streetScaleAt(Math.random(),false)};
   f.notes.push(factoryNewNote(f,now,{kind:'decorative',destination}));
  }
 }
 factoryAdvanceNotes(g,f,now);
 gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
 if(now-f.sweepAt>=FACTORY_SWEEP_MS&&!factoryTargets(g).length){
  g.shots=[];robotBolts.length=0;mazeGoblinSmokeShots.length=0;gauntletClearFire(g);
  f.phase='heal';f.healAt=now;f.notes=[];
  // One impact per Joy point, even when GS dodged the onslaught.
  for(let i=0;i<MAX_LIFE;i++)f.notes.push(factoryNewNote(f,now,{kind:'hero'},i*125));
 }
}
function updateMusicFactory(g,dt,now){
 if(g.phase!=='combat')return false;
 const previous=g.factoryLastAt;
 g.factoryLastAt=now;
 g.factoryElapsedMs??=Math.max(0,now-(g.startedAt??now)); // migrate older live saves
 if(!g.factory&&!(typeof document!=='undefined'&&document.hidden)){
  const elapsed=now-previous;
  g.factoryElapsedMs+=Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=250?elapsed:Math.max(0,dt)*1000;
 }
 if(!g.factory&&g.factoryElapsedMs>=FACTORY_AT_MS){
  // Set aside the next unseen facade; never replace a building in view.
  const shopIndex=Math.max(2,Math.floor((mazeDot.scroll+W-1)/BCB_SHOP_WIDTH)+1);
  g.factory={phase:'queued',shopIndex};
 }
 const f=g.factory;if(!f||f.phase==='done')return false;
 if(f.phase==='queued'){
  if(bcbProtected()||mazeWave.sweepLoot||g.kiss)return false;
  if(mazeDot.scroll>=factoryCenterScroll(f)-.5){
   f.phase='flood';f.floodAt=now;f.nextSpawnAt=now;f.spawnSerial=0;f.doors=[];f.notes=[];
   // Cancel only pending entries. Existing enemies stay in their positions.
   mazeWave.arrivals=[];mazeWave.doors=[];g.appleAt=null;
   for(const s of spiders)delete s.gauntletRetreat;
  }else return false;
 }
 // Suppress routine replacement during the set piece; the flood is explicit.
 robotRespawnAt=goblinRespawnAt=0;g.appleAt=null;
 if(f.phase==='flood')factoryFlood(g,f,dt,now);
 else if(f.phase==='sweep')factorySweep(g,f,dt,now);
 else if(f.phase==='heal'){
  factoryAdvanceNotes(g,f,now);
  if(!f.notes.length){
   restoreBonusJoy();hurtUntil=0;nextDamageAt=now+1000;whiteFlashUntil=now+170;
   f.phase='done';f.completedAt=now;g.refillAt=now+1500;g.nextAttackAt=now+1500;g.fullAssaultLastAt=now;
   saveRunProgress(true);
  }
 }
 return true;
}
function drawMusicFactoryNotes(now){
 const f=factoryState();if(!f||!['sweep','heal'].includes(f.phase))return;
 for(const n of f.notes){
  if(now<n.start)continue;
  const sprite=noteSprites[n.type];if(!sprite?.naturalWidth)continue;
  const x=n.worldX-mazeDot.scroll,y=n.y,k=n.depth*1.02,w=sprite.naturalWidth/3*k,h=sprite.naturalHeight/3*k;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(n.angle+(now-n.start)/160)*.38);
  ctx.shadowColor='#ffda65';ctx.shadowBlur=18*k;ctx.drawImage(sprite,-w/2,-h/2,w,h);ctx.restore();
 }
}
