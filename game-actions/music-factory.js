'use strict';
// One scripted street rescue, separate from the ordinary Gauntlet roster.
const FACTORY_FREEZE_MS=1400,FACTORY_BURST_MS=1000,FACTORY_FLIGHT_MS=4800,FACTORY_INSIDE_MS=1300;
const FACTORY_TRANSFORM_MS=FACTORY_FREEZE_MS+FACTORY_BURST_MS+FACTORY_FLIGHT_MS+FACTORY_INSIDE_MS;
const FACTORY_SWEEP_MS=8500,FACTORY_NOTE_MS=100,FACTORY_REBUILD_MS=4600;
function factoryState(){return typeof gauntletState==='function'?gauntletState()?.factory:null}
function factoryActive(){const f=factoryState();return !!f?.closing&&['assault','transform','sweep','rebuild'].includes(f.phase)}
function factoryInvincible(){return factoryActive()&&factoryState().phase==='assault'}
function factoryRescueAnimating(){return factoryActive()&&!factoryInvincible()}
function factoryHideHero(){return factoryRescueAnimating()}
function factoryJoyFloor(){return factoryActive()?1:0}
function factoryJoyHit(){
 if(!factoryActive())return false;
 if(!factoryInvincible())return true;
 if(life>1)return false;
 const f=factoryState(),now=gameNow();
 if(now<(f.nextExtraHitAt??0))return true;
 f.nextExtraHitAt=now+750;
 f.extraHits=(f.extraHits??0)+1;
 if(f.extraHits>=5)startFactoryTransform(gauntletState(),f,now);
 return true;
}
// Center the actual facade (not its offset doorway) at arrival.
function factoryCenterScroll(f){return Math.max(0,(f.shopIndex+.5)*BCB_SHOP_WIDTH-W/2)}
function factoryChooseApproach(f,direction){
 const dir=Math.sign(direction)||1;
 f.approachDir=dir;
 // Reserve the first fully unseen facade in the direction of travel.
 // At the beginning of the street, use the leftmost available storefront.
 f.shopIndex=dir>0?Math.max(2,Math.floor((mazeDot.scroll+W-1)/BCB_SHOP_WIDTH)+1):
  Math.max(0,Math.floor(mazeDot.scroll/BCB_SHOP_WIDTH)-1);
}
function factoryAtTrigger(f){
 const target=factoryCenterScroll(f),scroll=mazeDot.scroll;
 return Math.abs(target-scroll)<=.5||(f.approachDir<0&&target===0&&scroll<=.5);
}
function factoryEnsureApproach(f){
 if(!f.approachDir){factoryChooseApproach(f,mazeWave.runDir||1);return}
 // A device rotation can change the camera center without player travel.
 // Rebook only if that left the reserved facade on the wrong side.
 if(!factoryAtTrigger(f)&&f.approachDir*(factoryCenterScroll(f)-mazeDot.scroll)<-.5)
  factoryChooseApproach(f,f.approachDir);
}
function factoryCameraDelta(delta,travel=0){
 const f=factoryState();if(!f)return delta;
 if(factoryActive())return 0;
 if(f.phase!=='queued'||gauntletState()?.phase!=='combat')return delta;
 const dir=Math.sign(travel);
 // Reversing while the scene is still queued moves the single reservation,
 // even if GS turns around inside the central camera window.
 if(dir&&dir!==f.approachDir)factoryChooseApproach(f,dir);
 else factoryEnsureApproach(f);
 const distance=factoryCenterScroll(f)-mazeDot.scroll;
 if(f.approachDir>0&&delta>0)return Math.min(delta,Math.max(0,distance));
 if(f.approachDir<0&&delta<0)return Math.max(delta,Math.min(0,distance));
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
 if(index===f.shopIndex&&f.phase==='transform'){
  const flight=f.transformAt+FACTORY_FREEZE_MS+FACTORY_BURST_MS,open=flight+FACTORY_FLIGHT_MS*.65,close=flight+FACTORY_FLIGHT_MS;
  if(now>=open&&now<close+650)return {start:open,openness:recordClamp(Math.min((now-open)/550,(close+650-now)/650),0,1)};
 }
 const d=(f.doors||[]).find(d=>d.index===index&&now>=d.start&&now<d.start+1200);
 return d?{start:d.start,openness:Math.max(0,Math.min(1,(now-d.start)/300,(d.start+1200-now)/350))}:null;
}
function factoryDoorWorld(f){return shopDoor(f.shopIndex).x+mazeDot.scroll}
function factoryDoorOrigin(f){return {worldX:factoryDoorWorld(f),y:BCB_SHOP_HEIGHT-42}}
// Center of the Bandcamp poster in the original 840x336 facade artwork.
function factoryPosterOrigin(f){return {worldX:(f.shopIndex+.798)*BCB_SHOP_WIDTH,y:BCB_SHOP_HEIGHT*.494}}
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
 if(factoryInvincible()){
  const grid=recordCrowdGrid(spiders);
  for(const s of spiders){s.phase+=dt*12;recordCrowdStep(s,dt*1.6,grid)}
 }
 updateRecordBurstEffects(dt,now);return true;
}
function factoryMoveHeavy(a,dt,speed){
 if(!factoryActive()||!a||spiders.includes(a))return false;
 if(!factoryInvincible())return true;
 gauntletMeleeStep(a,dt,a.nextShot!=null?132:164,gameNow());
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
// Qualification queues the next unseen music factory once, never mid-round.
function queueFactoryClosing(g,now){
 if(g.factory?.closing)return;
 const f=g.factory={closing:true,phase:'queued',queuedAt:now};
 factoryChooseApproach(f,mazeWave.runDir||1);
}
function clearFactoryFire(g){
 notes.length=0;robotBolts.length=0;mazeGoblinSmokeShots.length=0;g.shots=[];gauntletClearFire(g);
}
function retireFactoryApproach(g,f){
 // Retire the previous wave without scoring; exactly four final foes.
 spiders.length=0;robot=goblin=null;g.apple=null;delete mazeWave.extra;
 f.extraPairs=[];mazeWave.arrivals=[];mazeWave.doors=[];g.appleAt=null;
 clearFactoryFire(g);robotRespawnAt=goblinRespawnAt=0;
}
function startFactoryAssault(g,f,now){
 retireFactoryApproach(g,f);
 restoreBonusJoy();hurtUntil=whiteFlashUntil=0;nextDamageAt=nextSmokeDamageAt=now+800;
 stopBarbieWalk();mazeDot.stage=0;mazeDot.rescueUntil=0;mazeDot.rings=[];delete g.kissPrimedAt;delete g.autoUntil;
 f.phase='assault';f.assaultAt=now;f.extraHits=0;f.notes=[];f.doors=[];
 factorySpawnSpider(W*.78,BCB_SHOP_HEIGHT+95);
 factorySpawnHeavy(g,now,'robot',W*.2,BCB_SHOP_HEIGHT+50,-1);
 factorySpawnHeavy(g,now,'goblin',W*.78,BCB_SHOP_HEIGHT+110,1);
 factorySpawnHeavy(g,now,'apple',W*.42,0,-1);
}
function startFactoryTransform(g,f,now){
 if(f.phase!=='assault')return;
 f.phase='transform';f.transformAt=now;
 f.heroFrom={worldX:hero.x+mazeDot.scroll,y:streetY(hero),feet:streetFeet(hero),depth:streetDepth(hero),facing:hero.dx,frame:hero.frame};
 stopBarbieWalk();
 for(const a of [...spiders,robot,goblin,g.apple].filter(Boolean)){
  delete a.gauntletPunch;delete a.contactStrike;delete a.punch;delete a.evade;
  a.attackUntil=0;a.walking=false;
 }
 f.millAt=null;
 f.rebuildFeet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.63;
 clearInputs();hero.phase=0;clearFactoryFire(g);f.notes=[];
}
// Each invincible foe gets a stable, separate patrol lane. Preserve their
// left-to-right order so they never cross or pile on top of one another.
function factoryMillEnemies(g,f,dt,now){
 const cast=[...spiders,robot,goblin,g.apple].filter(Boolean);
 const xOf=a=>a===g.apple?a.worldX-mazeDot.scroll:a.x;
 const feetOf=a=>a===g.apple?a.feet:streetFeet(a);
 if(f.millAt==null||cast.some(a=>a.factoryMillSlot==null)){
  f.millAt=now;
  cast.sort((a,b)=>xOf(a)-xOf(b)).forEach((a,i)=>{
   a.factoryMillSlot=i;a.factoryMillStart={x:xOf(a)/W,feet:feetOf(a)};
  });
 }
 const elapsed=(now-f.millAt)/1000,spread=recordEase(recordClamp(elapsed/1.8,0,1));
 const lanes=[.14,.38,.62,.86],desired=cast.map(a=>{
  const i=a.factoryMillSlot,dir=i%2?1:-1,wiggle=Math.sin(elapsed*.66+i*1.8)*Math.min(W*.014,19);
  const x=(a.factoryMillStart.x*W*(1-spread)+W*lanes[i]*spread)+wiggle*spread;
  const feet= a.factoryMillStart.feet*(1-spread)+(BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*(i%2?.35:.72)+Math.sin(elapsed*.81+i)*15*dir)*spread;
  return {a,x,feet};
 }).sort((a,b)=>a.a.factoryMillSlot-b.a.factoryMillSlot);
 // Hard separation even if the combatants finished the fight in a pile.
 const gap=Math.min(178,W*.205),margin=Math.min(105,W*.115);
 for(let i=0;i<desired.length;i++)desired[i].x=Math.max(margin+(desired[i].a.factoryMillSlot)*gap,desired[i].x,i?desired[i-1].x+gap:margin);
 for(let i=desired.length-1;i>=0;i--)desired[i].x=Math.min(W-margin-(3-desired[i].a.factoryMillSlot)*gap,desired[i].x,i<desired.length-1?desired[i+1].x-gap:W-margin);
 for(const {a,x,feet} of desired){
  const ox=xOf(a),oy=feetOf(a),nextFeet=recordClamp(feet,BCB_SHOP_HEIGHT+38,H-25);
  if(a===g.apple){a.worldX=x+mazeDot.scroll;a.feet=nextFeet;a.walking=Math.hypot(x-ox,nextFeet-oy)>.03;a.walkClock+=dt*1000;if(Math.abs(x-ox)>.04)a.facing=x<ox?-1:1}
  else{const oldY=a.y;a.x=x;a.y=nextFeet-streetOffset(a);a.phase=(a.phase||0)+dt*3;advanceEnemyWalk(a,ox,oldY)}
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
 if(n.kind==='rebuild')return {worldX:mazeDot.scroll+W/2,y:fRebuildY(g.factory),depth:streetDepth(hero)};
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
 const origin=factoryPosterOrigin(f);
 return {...target,originX:origin.worldX,originY:origin.y,worldX:origin.worldX,y:origin.y,depth:streetScaleAt(0,false),
  start:now+delay,duration:target.kind==='hero'?790:target.kind==='rebuild'?2050+Math.random()*630:1800+Math.random()*650,type:1+Math.floor(Math.random()*4),angle:Math.random()*Math.PI*2,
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
  else if(n.kind!=='decorative'&&n.kind!=='rebuild')factoryKill(g,n,now);
 }
}
function factorySweep(g,f,dt,now){
 if(now>=f.nextNoteAt){
  f.nextNoteAt=now+FACTORY_NOTE_MS;
  const targets=f.sweepTargets??=factoryTargets(g);
  // The poster erupts first, then each enemy is swept away in succession.
  for(const [i,t] of targets.entries()){
   if(now-f.sweepAt>=650+i*1100&&!f.notes.some(n=>n.kind===t.kind&&n.id===t.id)){
    const live=factoryTarget(g,t);
    if(!live)continue;
    const destination={worldX:live.worldX,y:live.y,depth:live.depth};
    for(let j=0;j<5;j++)f.notes.push(factoryNewNote(f,now,{...t,destination},(i%8)*65+j*85));
   }
  }
  for(let j=0;j<12;j++){
   const destination={worldX:mazeDot.scroll+Math.random()*W,y:BCB_SHOP_HEIGHT+Math.random()*(H-BCB_SHOP_HEIGHT),depth:streetScaleAt(Math.random(),false)};
   f.notes.push(factoryNewNote(f,now,{kind:'decorative',destination},j*8));
  }
 }
 factoryAdvanceNotes(g,f,now);
 if(now-f.sweepAt>=FACTORY_SWEEP_MS&&!factoryTargets(g).length){
  clearFactoryFire(g);f.phase='rebuild';f.rebuildAt=now;f.notes=[];
  hero.x=W/2;hero.y=f.rebuildFeet-streetOffset(hero);
  for(let i=0;i<80;i++)f.notes.push(factoryNewNote(f,now,{kind:'rebuild'},(i%20)*75));
 }
}
function fRebuildY(f){return f.rebuildFeet-streetOffset(hero)*streetDepth(hero)}
function updateMusicFactory(g,dt,now){
 if(g.phase!=='combat')return false;
 // Retire old mid-round factory saves; the new factory happens only at victory.
 if(g.factory&&!g.factory.closing){delete g.factory;delete mazeWave.extra}
 const f=g.factory;if(!f||f.phase==='done')return false;
 if(f.phase==='queued'){
  if(bcbProtected()||mazeWave.sweepLoot||g.kiss)return false;
  if(!f.approachCleared){retireFactoryApproach(g,f);f.approachCleared=true}
  factoryEnsureApproach(f);
  if(!factoryAtTrigger(f))return true;
  startFactoryAssault(g,f,now);
 }
 factoryKeepCastVisible(g);stopBarbieWalk();mazeDot.stage=0;mazeDot.rescueUntil=0;mazeDot.rings=[];
 robotRespawnAt=goblinRespawnAt=0;g.appleAt=null;
 if(f.phase==='assault'){
  updateGauntletApple(g,dt,now);
 }else if(f.phase==='transform'){
  if(now-f.transformAt>=FACTORY_FREEZE_MS+FACTORY_BURST_MS)factoryMillEnemies(g,f,dt,now);
  if(now-f.transformAt>=FACTORY_TRANSFORM_MS){f.phase='sweep';f.sweepAt=now;f.nextNoteAt=now;f.notes=[];f.sweepTargets=factoryTargets(g)}
 }else if(f.phase==='sweep'){factoryMillEnemies(g,f,dt,now);factorySweep(g,f,dt,now)}
 else if(f.phase==='rebuild'){
  hero.x=W/2;hero.y=f.rebuildFeet-streetOffset(hero);
  factoryAdvanceNotes(g,f,now);
  if(now-f.rebuildAt>=FACTORY_REBUILD_MS&&!f.notes.length){
   restoreBonusJoy();hurtUntil=0;nextDamageAt=now+1000;whiteFlashUntil=now+170;
   f.phase='done';f.completedAt=now;f.extraPairs=[];startGauntletWalkout(g,now);saveRunProgress(true);
  }
 }
 return true;
}
// Use the actual hit sprite for the held frame, then the original GS
// guitar sprite as a translucent angel with feathered wings and a halo.
function drawFactoryHitPose(f,alpha=1){
 const h=f.heroFrom,k=h.depth,feet=h.feet??(h.y+streetOffset(hero)*k),height=frameHeight*SPRITE_SCALE*1.05*arenaHeroScale()*k;
 if(!playerHitSprite.naturalWidth)return;
 const width=height*playerHitSprite.naturalWidth/playerHitSprite.naturalHeight;
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(h.worldX-mazeDot.scroll,feet);if(h.facing<0)ctx.scale(-1,1);
 ctx.drawImage(playerHitSprite,-width*.25,-height,width,height);ctx.restore();
}
function drawFactoryAngel(f,x,y,scale,alpha,age){
 if(alpha<=0)return;
 const h=f.heroFrom,height=frameHeight*SPRITE_SCALE*arenaHeroScale()*h.depth;
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha=alpha;
 ctx.shadowColor='#d9f5ff';ctx.shadowBlur=24;
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);ctx.rotate(Math.sin(age*.0018)*.09);
  const grad=ctx.createLinearGradient(0,0,-height*.85,-height*.46);grad.addColorStop(0,'#c2e7ffbb');grad.addColorStop(.55,'#f8ffffe8');grad.addColorStop(1,'#e8f8ff60');
  ctx.fillStyle=grad;
  for(let i=0;i<6;i++){
   const reach=height*(.78-i*.065),tipY=-height*(.58-i*.145);
   ctx.beginPath();ctx.moveTo(-height*.06,-height*.12);ctx.bezierCurveTo(-reach*.36,-height*.43,-reach*.84,tipY-height*.15,-reach,tipY);ctx.bezierCurveTo(-reach*.79,tipY+height*.17,-height*.29,height*.22-i*height*.025,-height*.06,-height*.12);ctx.fill();
  }
  ctx.restore();
 }
 if(playerSprite.naturalWidth){
  const sw=playerSprite.naturalWidth/6,w=height*sw/playerSprite.naturalHeight;
  ctx.save();ctx.filter='brightness(1.55) saturate(.45)';ctx.drawImage(playerSprite,((h.frame??0)%6)*sw,0,sw,playerSprite.naturalHeight,-w/2,-height/2,w,height);ctx.restore();
 }
 ctx.shadowBlur=13;ctx.strokeStyle='#fff8cc';ctx.lineWidth=Math.max(2,height*.027);
 ctx.beginPath();ctx.ellipse(0,-height*.55,height*.19,height*.048,0,0,Math.PI*2);ctx.stroke();
 ctx.restore();
}
function drawFactoryTransformation(f,now){
 const age=now-f.transformAt,h=f.heroFrom;
 if(age<FACTORY_FREEZE_MS){drawFactoryHitPose(f);return}
 const burst=recordClamp((age-FACTORY_FREEZE_MS)/FACTORY_BURST_MS,0,1);
 const flight=recordClamp((age-FACTORY_FREEZE_MS-FACTORY_BURST_MS)/FACTORY_FLIGHT_MS,0,1),p=recordEase(flight),origin=factoryDoorOrigin(f);
 const centerY=(h.feet??(h.y+streetOffset(hero)*h.depth))-frameHeight*SPRITE_SCALE*arenaHeroScale()*h.depth/2;
 if(burst<1){
  drawFactoryHitPose(f,Math.max(0,1-burst*4));
  const x=h.worldX-mazeDot.scroll;ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<58;i++){
   const a=i*2.399963,rad=(22+(i*37)%102)*h.depth*burst;
   ctx.globalAlpha=(1-burst)*(.45+(i%5)*.11);ctx.fillStyle=i%3?'#e8faff':'#fff4b2';ctx.shadowColor='#e9faff';ctx.shadowBlur=12;
   ctx.beginPath();ctx.arc(x+Math.cos(a)*rad,centerY+Math.sin(a)*rad-burst*18,1.6+(i%4)*.7,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 if(flight>=1)return;
 const x=h.worldX+(origin.worldX-h.worldX)*p-mazeDot.scroll,y=centerY+(origin.y-centerY)*p-Math.sin(Math.PI*p)*55;
 const scale=1-.58*p,alpha=.78*recordClamp(burst*1.5,0,1)*recordClamp((1-flight)/.2,0,1);
 drawFactoryAngel(f,x,y,scale,alpha,age);
}
function drawMusicFactoryNotes(now){
 const f=factoryState();if(!f||!['transform','sweep','rebuild'].includes(f.phase))return;
 if(f.phase==='transform'){drawFactoryTransformation(f,now);return}
 if(f.phase==='rebuild'){
  const t=recordClamp((now-f.rebuildAt)/FACTORY_REBUILD_MS,0,1),x=W/2,y=fRebuildY(f);
  ctx.save();ctx.globalAlpha=Math.min(1,t*1.5);ctx.translate(x,y);
  const glow=ctx.createRadialGradient(0,0,0,0,0,100*(1-.5*t));glow.addColorStop(0,'#fffde5');glow.addColorStop(.3,'#ffdb6699');glow.addColorStop(1,'#ffda0000');
  ctx.fillStyle=glow;ctx.fillRect(-110,-110,220,220);ctx.restore();
  if(t>.58){ctx.save();ctx.globalAlpha=recordClamp((t-.58)/.42,0,1);const feet=streetFeet(hero),k=streetDepth(hero);ctx.translate(hero.x,feet);ctx.scale(k,k);ctx.translate(-hero.x,-feet);drawHero();ctx.restore()}
 }
 if(f.phase==='sweep'){
  const elapsed=now-f.sweepAt;
  // Localized golden-white ignition flashes on the Bandcamp poster.
  if(elapsed>=0&&elapsed<1750){
   const origin=factoryPosterOrigin(f),x=origin.worldX-mazeDot.scroll,y=origin.y;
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
