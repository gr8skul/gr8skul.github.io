'use strict';
// One scripted street rescue, separate from the ordinary Gauntlet roster.
const FACTORY_AT_MS=90000,FACTORY_FLOOD_MS=14500,FACTORY_FLOOD_LIMIT=34,FACTORY_SWEEP_MS=5200;
const FACTORY_SPAWN_MS=170,FACTORY_DOOR_BATCH=3,FACTORY_NOTE_MS=75,FACTORY_HEAVY_BASE=2;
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
 for(const a of [...notes,...robotBolts,...mazeGoblinSmokeShots,...bcbExtraPairs().flatMap(e=>[...e.robotBolts,...e.mazeGoblinSmokeShots,e.robotBurst,e.goblinBurst]),...spiderBursts,robotBurst,goblinBurst,...pointAwards]){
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
  const d=shopDoor(i);if(d.x>=40&&d.x<=W-40)doors.push(d);
 }
 return doors.sort((a,b)=>Math.abs(a.x+mazeDot.scroll-factoryDoorWorld(f))-Math.abs(b.x+mazeDot.scroll-factoryDoorWorld(f)));
}
// Inside the locked scene every spawn is placed visibly, with enough room
// for its full depth-scaled sprite. No offscreen queues can fill the cap.
function factoryVisibleX(x){const margin=Math.min(84,W*.19);return recordClamp(x,margin,W-margin)}
function factoryVisibleActor(a){a.x=factoryVisibleX(a.x);a.y=recordClamp(a.y,bcbMinY(a),H-streetOffset(a))}
function factoryKeepCastVisible(g){
 for(const a of mazeEnemyActors()){
  if(a.x<0||a.x>W){factoryVisibleActor(a);mazePlans.delete(a);delete a.evade}
  delete a.gauntletRetreat;delete a.bcbApproach;delete a.retreat;
 }
 if(g.apple&&(g.apple.worldX-mazeDot.scroll<0||g.apple.worldX-mazeDot.scroll>W)){
  g.apple.worldX=mazeDot.scroll+factoryVisibleX(g.apple.worldX-mazeDot.scroll);delete g.apple.approach;
 }
}
// The normal street collision solver requires wide gaps between enemies.
// A hundred enemies deadlock that solver, so use the proven record-shop
// crowd steering instead, which allows the swarm to pack into this arena.
function factoryUpdateSpiders(dt,now){
 if(!factoryActive())return false;
 const grid=recordCrowdGrid(spiders);
 for(const s of spiders){s.phase+=dt*9;recordCrowdStep(s,dt,grid)}
 updateRecordBurstEffects(dt,now);return true;
}
function factoryMoveHeavy(a,dt,speed){
 if(!factoryActive()||!a||spiders.includes(a))return false;
 const x=a.x,y=a.y,slot=a.factorySlot??0,side=a.factorySide??(a.x<hero.x?-1:1);
 const range=Math.min(W*.32,112+slot%3*38);
 const tx=factoryVisibleX(hero.x+side*range),ty=recordClamp(hero.y+streetOffset(hero)-streetOffset(a)+(slot%4-1.5)*42,bcbMinY(a),H-streetOffset(a));
 const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy),step=Math.min(d,speed*1.55*dt);
 if(d>1){a.x=x+dx/d*step;a.y=y+dy/d*step;factoryVisibleActor(a);advanceEnemyWalk(a,x,y)}
 else a.walking=false;
 return true;
}
function factorySpawnSpider(x,y,side=0){
 const s={id:nextSpiderId++,reinforcement:false,x,y,hp:SPIDER_MAX_HITS,radius:39.375,flashUntil:0,phase:Math.random()*Math.PI*2};
 factoryVisibleActor(s);
 spiders.push(s);
}
function factorySpawnHeavy(g,now,kind,x,y,side,slot=0){
 if(kind==='robot'&&!robot){spawnRobot(now);Object.assign(robot,{x,y,factorySide:side,factorySlot:slot,nextShot:now+350+slot*80});factoryVisibleActor(robot)}
 if(kind==='goblin'&&!goblin){spawnGoblin(now);Object.assign(goblin,{x,y,factorySide:side,factorySlot:slot});factoryVisibleActor(goblin);mazeNextSmokeAt=now+350+slot*80;}
 if(kind==='apple'&&!g.apple){
  g.apple={worldX:factoryVisibleX(x)+mazeDot.scroll,feet:BCB_SHOP_HEIGHT+75,enterAt:now,entranceDone:true,walkClock:0,walking:true,facing:-side,hp:BAD_APPLE_MAX_HITS,hitUntil:0,nextAttackAt:now+900};
 }
}
function factoryPair(){return {robot:null,goblin:null,robotBolts:[],robotBurst:null,goblinBurst:null,mazeGoblinSmokeShots:[],mazeNextSmokeAt:0}}
function factoryFlood(g,f,dt,now){
 f.doors??=[];
 const multiplier=now-f.floodAt>=FACTORY_FLOOD_MS/2?3:2;
 const spiderLimit=FACTORY_FLOOD_LIMIT*multiplier,heavyLimit=FACTORY_HEAVY_BASE*multiplier;
 f.extraPairs??=[];
 while(f.extraPairs.length<heavyLimit-1)f.extraPairs.push(factoryPair());
 for(const d of f.doors){
  if(d.spawned||now<d.start+380)continue;
  d.spawned=true;
  if(!factoryIsShop(d.index)){
   const x=shopDoor(d.index).x;
   for(let j=0;j<(d.count??1)&&spiders.length<spiderLimit;j++)
    factorySpawnSpider(x+(j-1)*18,BCB_SHOP_HEIGHT-11+j*19);
  }
 }
 f.doors=f.doors.filter(d=>now<d.start+1200);
 if(now>=f.nextSpawnAt){
  f.nextSpawnAt=now+FACTORY_SPAWN_MS/multiplier;
  const i=f.spawnSerial++,side=i%2?1:-1;
  const pending=f.doors.filter(d=>!d.spawned).reduce((n,d)=>n+(d.count??1),0);
  if(spiders.length+pending<spiderLimit){
   const candidates=factoryEnemyDoors(f).filter(d=>!f.doors.some(q=>q.index===d.index));
   let slots=spiderLimit-spiders.length-pending;
   if(i%2===0&&candidates.length){
    const count=Math.min(FACTORY_DOOR_BATCH*multiplier,slots);
    f.doors.push({index:candidates[0].index,start:now,spawned:false,count});slots-=count;
   }
   // Both edges keep spilling spiders into the street even while doors open.
   for(let j=0;j<Math.min(2*multiplier,slots);j++){
    const edge=j%2===0?side:-side;
    const inset=Math.min(W*.34,84+(j%3)*35+Math.random()*28);
    factorySpawnSpider(edge>0?W-inset:inset,BCB_SHOP_HEIGHT+20+((i+j*2)%5)*35,edge);
   }
  }
  // Every pair fights independently and is replenished during the flood.
  const fillHeavy=(slot)=>{
   const spawnSide=(i+slot)%2?1:-1;
   const inset=Math.min(W*.36,84+(slot%3)*48);
   const x=spawnSide>0?W-inset:inset;
   if(!robot)factorySpawnHeavy(g,now,'robot',x,BCB_SHOP_HEIGHT+30+(slot%4)*48,spawnSide,slot);
   if(!goblin)factorySpawnHeavy(g,now,'goblin',W-x,BCB_SHOP_HEIGHT+45+(slot%4)*45,-spawnSide,slot);
  };
  fillHeavy(0);
  for(const [slot,e] of f.extraPairs.entries())withBcbPair(e,()=>fillHeavy(slot+1));
  if(i%5===4&&!g.apple)factorySpawnHeavy(g,now,'apple',side>0?W+90:-90,0,side);
 }
 gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
 if(now-f.floodAt>=FACTORY_FLOOD_MS){
  f.phase='sweep';f.sweepAt=now;f.nextNoteAt=now+70;f.doors=[];f.notes=[];
 }
}
function factoryTargets(g){
 const targets=spiders.map(s=>({kind:'spider',id:s.id}));
 if(robot)targets.push({kind:'robot'});
 if(goblin)targets.push({kind:'goblin'});
 for(const [slot,e] of (g.factory.extraPairs||[]).entries()){
  if(e.robot)targets.push({kind:'robot',id:slot+1});
  if(e.goblin)targets.push({kind:'goblin',id:slot+1});
 }
 if(g.apple)targets.push({kind:'apple'});
 return targets;
}
function factoryTarget(g,n){
 if(n.kind==='hero')return {worldX:hero.x+mazeDot.scroll,y:streetY(hero),depth:streetDepth(hero)};
 if(n.kind==='apple'){
  const v=gauntletAppleView(gameNow());if(!v)return null;
  const p=badAppleCenter(v);return {actor:g.apple,worldX:p.x+mazeDot.scroll,y:p.y,depth:v.depth};
 }
 const pair=n.id>0&&n.kind!=='spider'?g.factory.extraPairs?.[n.id-1]:null;
 const a=n.kind==='spider'?spiders.find(s=>s.id===n.id):n.kind==='robot'?(n.id?pair?.robot:robot):n.kind==='goblin'?(n.id?pair?.goblin:goblin):null;
 return a?{actor:a,worldX:a.x+mazeDot.scroll,y:streetY(a),depth:streetDepth(a)}:null;
}
function factoryKill(g,n,now){
 const t=factoryTarget(g,n);if(!t)return;
 if(n.kind==='spider'){t.actor.hp=0;burstSpider(t.actor,now)}
 else if(n.kind==='robot'||n.kind==='goblin'){
  const kill=()=>{if(n.kind==='robot'&&robot){robot.hits=0;hitRobot(now)}else if(n.kind==='goblin'&&goblin)boomGoblin(now)};
  if(n.id)withBcbPair(g.factory.extraPairs[n.id-1],kill);else kill();
 }
 else if(n.kind==='apple')gauntletDamageApple(now,Infinity);
}
function factoryNewNote(f,now,target,delay=0){
 const origin=factoryDoorOrigin(f);
 return {...target,originX:origin.worldX,originY:origin.y,worldX:origin.worldX,y:origin.y,depth:streetScaleAt(0,false),
  start:now+delay,duration:target.kind==='hero'?790:1100+Math.random()*650,type:1+Math.floor(Math.random()*4),angle:Math.random()*Math.PI*2,
  turns:1.3+Math.random()*1.3,spread:60+Math.random()*130};
}
function factoryAdvanceNotes(g,f,now){
 for(let i=f.notes.length-1;i>=0;i--){
  const n=f.notes[i];if(now<n.start)continue;
  const live=factoryTarget(g,n);
  if(live&&n.kind!=='hero')n.destination={worldX:live.worldX,y:live.y,depth:live.depth};
  const target=live||n.destination;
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
  f.nextNoteAt=now+FACTORY_NOTE_MS;
  const targets=factoryTargets(g);
  // Each live foe gets a tracking stream, interleaved with the wide swirl.
  for(const [i,t] of targets.entries()){
   if(!f.notes.some(n=>n.kind===t.kind&&n.id===t.id)){
    const live=factoryTarget(g,t);
    if(!live)continue;
    const destination={worldX:live.worldX,y:live.y,depth:live.depth};
    for(let j=0;j<5;j++)f.notes.push(factoryNewNote(f,now,{...t,destination},(i%8)*65+j*85));
   }
  }
  for(let j=0;j<9;j++){
   const destination={worldX:mazeDot.scroll+Math.random()*W,y:BCB_SHOP_HEIGHT+Math.random()*(H-BCB_SHOP_HEIGHT),depth:streetScaleAt(Math.random(),false)};
   f.notes.push(factoryNewNote(f,now,{kind:'decorative',destination},j*8));
  }
 }
 factoryAdvanceNotes(g,f,now);
 gauntletScheduleFire(g,now);updateGauntletApple(g,dt,now);
 if(now-f.sweepAt>=FACTORY_SWEEP_MS&&!factoryTargets(g).length){
  g.shots=[];robotBolts.length=0;mazeGoblinSmokeShots.length=0;
  withBcbExtras(()=>{robotBolts.length=0;mazeGoblinSmokeShots.length=0});
  gauntletClearFire(g);
  f.phase='heal';f.healAt=now;f.notes=[];
  // One impact per Joy point, even when GS dodged the onslaught.
  for(let i=0;i<MAX_LIFE;i++)f.notes.push(factoryNewNote(f,now,{kind:'hero'},i*125));
 }
}
function updateMusicFactory(g,dt,now){
 if(g.phase!=='combat')return false;
 // Use the very same active full-assault timer as the Gauntlet victory.
 // The escalation and inactive/paused time never count toward the rescue.
 if(!g.factory&&g.wave===7&&(g.fullAssaultMs??0)>=FACTORY_AT_MS){
  // Set aside the next unseen facade; never replace a building in view.
  const shopIndex=Math.max(2,Math.floor((mazeDot.scroll+W-1)/BCB_SHOP_WIDTH)+1);
  g.factory={phase:'queued',shopIndex};
 }
 const f=g.factory;if(!f||f.phase==='done')return false;
 if(f.phase==='queued'){
  if(bcbProtected()||mazeWave.sweepLoot||g.kiss)return false;
  if(mazeDot.scroll>=factoryCenterScroll(f)-.5){
   f.phase='flood';f.floodAt=now;f.nextSpawnAt=now;f.spawnSerial=0;f.doors=[];f.notes=[];
   // The music factory, not Barbie, performs this rescue.
   mazeDot.rescueUntil=0;mazeDot.rings=[];delete g.kissPrimedAt;delete g.autoUntil;
   mazeWave.arrivals=[];mazeWave.doors=[];g.appleAt=null;
  }else return false;
 }
 // Suppress routine replacement during the set piece; the flood is explicit.
 factoryKeepCastVisible(g);mazeDot.rescueUntil=0;mazeDot.rings=[];
 robotRespawnAt=goblinRespawnAt=0;g.appleAt=null;
 if(f.phase==='flood')factoryFlood(g,f,dt,now);
 else if(f.phase==='sweep')factorySweep(g,f,dt,now);
 else if(f.phase==='heal'){
  factoryAdvanceNotes(g,f,now);
  if(!f.notes.length){
   restoreBonusJoy();hurtUntil=0;nextDamageAt=now+1000;whiteFlashUntil=now+170;
   f.phase='done';f.completedAt=now;f.extraPairs=[];g.refillAt=now+1500;g.nextAttackAt=now+1500;g.fullAssaultLastAt=now;
   saveRunProgress(true);
  }
 }
 return true;
}
function drawMusicFactoryNotes(now){
 const f=factoryState();if(!f||!['sweep','heal'].includes(f.phase))return;
 if(f.phase==='sweep'){
  const elapsed=now-f.sweepAt;
  // Localized, overlapping golden-white ignition flashes at the actual door.
  // Keep them off GS and the HUD: this is a door eruption, not a global flash.
  if(elapsed>=0&&elapsed<1750){
   const origin=factoryDoorOrigin(f),x=origin.worldX-mazeDot.scroll,y=origin.y;
   const pulse=Math.max(...[40,340,740,1190].map(at=>Math.max(0,1-Math.abs(elapsed-at)/210)));
   if(pulse>0){
    const radius=65+105*pulse;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.24+.56*pulse;
    const glow=ctx.createRadialGradient(x,y,2,x,y,radius);
    glow.addColorStop(0,'#fffef1');glow.addColorStop(.17,'#fffac6');glow.addColorStop(.48,'#ffbc33aa');glow.addColorStop(1,'#ffbc3300');
    ctx.fillStyle=glow;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    ctx.restore();
   }
  }
 }
 for(const n of f.notes){
  if(now<n.start)continue;
  const sprite=noteSprites[n.type];if(!sprite?.naturalWidth)continue;
  const x=n.worldX-mazeDot.scroll,y=n.y,k=n.depth*1.02,w=sprite.naturalWidth/3*k,h=sprite.naturalHeight/3*k;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(n.angle+(now-n.start)/160)*.38);
  ctx.shadowColor='#ffda65';ctx.shadowBlur=n.type===1||n.kind==='hero'?18*k:0;
  ctx.drawImage(sprite,-w/2,-h/2,w,h);ctx.restore();
 }
}
