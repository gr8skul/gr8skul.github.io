'use strict';
// One scripted street rescue, separate from the ordinary Gauntlet roster.
const FACTORY_FREEZE_MS=1400,FACTORY_BURST_MS=1000,FACTORY_FLIGHT_MS=4800,FACTORY_INSIDE_MS=1300;
const FACTORY_TRANSFORM_MS=FACTORY_FREEZE_MS+FACTORY_BURST_MS+FACTORY_FLIGHT_MS+FACTORY_INSIDE_MS;
const FACTORY_NOTE_MS=100,FACTORY_SWEEP_FADE_MS=1400,FACTORY_REBUILD_PAUSE_MS=2000,FACTORY_NOTE_FADE_MS=750,FACTORY_REBUILD_MS=5000;
const factoryAngelUp=new Image(),factoryAngelDown=new Image();
factoryAngelUp.src='assets/characters/player/angel-gs-wings-up.png?v=1';factoryAngelDown.src='assets/characters/player/angel-gs-wings-down.png?v=1';
function factoryState(){return typeof gauntletState==='function'?gauntletState()?.factory:null}
function factoryActive(){const f=factoryState();return !!f?.closing&&['assault','transform','sweep','sweep-fade','pause','rebuild'].includes(f.phase)}
function factoryAssaultActive(){return factoryActive()&&factoryState().phase==='assault'}
function factoryRescueAnimating(){return factoryActive()&&!factoryAssaultActive()}
function factoryHideHero(){return factoryRescueAnimating()}
function factoryJoyFloor(){return factoryActive()?1:0}
function factoryJoyHit(){
 if(!factoryActive())return false;
 if(!factoryAssaultActive())return true;
 if(life>1)return false;
 const f=factoryState(),now=gameNow();
 // Count the extra hits only with the complete, visible quartet. If GS
 // destroys one during the countdown, wait until its replacement enters.
 if(!factoryRosterReady(gauntletState())||now<(f.nextExtraHitAt??0))return true;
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
 if(f.phase!=='queued'||!gauntletCombat())return delta;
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
function factoryBarbieStand(f,dt=0){
 // Walk to the right-hand poster on the background sidewalk; never jump there.
 const b=mazeDot,poster=factoryPosterOrigin(f).worldX-b.scroll,margin=Math.min(74,W*.12);
 const target=b.scroll+recordClamp(poster+76,W*.55,W-margin);
 b.stage=0;b.y=bcbWalkY();
 if(!Number.isFinite(b.worldX))b.worldX=b.scroll+b.x;
 const dx=target-b.worldX,step=Math.min(Math.abs(dx),185*Math.max(0,dt));
 if(Math.abs(dx)<=.5){
  stopBarbieWalk();b.worldX=target;b.x=target-b.scroll;return;
 }
 b.walking=true;b.facing=Math.sign(dx);
 b.worldX+=b.facing*step;b.x=b.worldX-b.scroll;
 b.stride=((b.stride||0)+step*8)%1040;
 if(step>=Math.abs(dx)){stopBarbieWalk();b.worldX=target;b.x=target-b.scroll;}
}
function factoryEnemyDoors(f){
 const first=Math.max(0,Math.floor(mazeDot.scroll/BCB_SHOP_WIDTH)-1),last=Math.ceil((mazeDot.scroll+W)/BCB_SHOP_WIDTH)+1,doors=[];
 for(let i=first;i<=last;i++){
  if(factoryIsShop(i))continue;
  const d=shopDoor(i);if(d.x>=40&&d.x<=W-40)doors.push(d);
 }
 return doors.sort((a,b)=>Math.abs(a.x+mazeDot.scroll-factoryDoorWorld(f))-Math.abs(b.x+mazeDot.scroll-factoryDoorWorld(f)));
}
// Actual offscreen entrances, followed by a dispersed, rotating assault.
function factoryVisibleX(x){const margin=Math.min(84,W*.19);return recordClamp(x,margin,W-margin)}
function factoryActorX(a,g=gauntletState()){return a===g.apple?a.worldX-mazeDot.scroll:a.x}
function factoryActorFeet(a,g=gauntletState()){return a===g.apple?a.feet:streetFeet(a)}
function factorySetActor(a,x,feet,dt,g=gauntletState()){
 const ox=factoryActorX(a,g),oy=factoryActorFeet(a,g);
 if(a===g.apple){a.worldX=mazeDot.scroll+x;a.feet=feet;a.walking=Math.hypot(x-ox,feet-oy)>.03;a.walkClock+=dt*1000;if(Math.abs(x-ox)>.04)a.facing=x<ox?-1:1}
 else{const y=a.y;a.x=x;a.y=feet-streetOffset(a);advanceEnemyWalk(a,ox,y)}
}
function factoryKeepCastVisible(g){
 for(const a of [...mazeEnemyActors(),g.apple].filter(Boolean)){
  // An actor entering from outside the screen must walk in, not teleport.
  if(!a.factoryIngress&&(factoryActorX(a,g)<0||factoryActorX(a,g)>W)){
   // After rotation or knockback, recover by walking, not by teleporting.
   if(factoryAssaultActive())a.factoryIngress={at:gameNow()};
   else factorySetActor(a,factoryVisibleX(factoryActorX(a,g)),factoryActorFeet(a,g),0,g);
  }
  delete a.gauntletRetreat;delete a.bcbApproach;delete a.retreat;
 }
}
function factoryShooterReady(kind){
 const g=gauntletState(),a=kind==='robot'?robot:kind==='goblin'?goblin:g.apple;
 return !!a&&!a.factoryIngress&&factoryActorX(a,g)>=0&&factoryActorX(a,g)<=W;
}
function factoryCanStep(a,nx,ny,g=gauntletState()){
 const x=factoryActorX(a,g),feet=factoryActorFeet(a,g),sh=H-BCB_SHOP_HEIGHT,edge=Math.min(42,W*.08);
 // Allow gradual recovery if a resize or recoil already left an actor
 // beyond a boundary. Never snap its position to the boundary.
 if((ny<BCB_SHOP_HEIGHT+28&&ny<=feet)||(ny>H-15&&ny>=feet))return false;
 if(!a.factoryIngress&&((nx<edge&&nx<=x)||(nx>W-edge&&nx>=x)))return false;
 const gapX=Math.min(156,W*.17),gapY=Math.min(115,sh*.32);
 const separation=(px,py,o)=>Math.hypot((px-factoryActorX(o,g))/gapX,(py-factoryActorFeet(o,g))/gapY);
 return ![...spiders,robot,goblin,g.apple].filter(Boolean).some(o=>o!==a&&separation(nx,ny,o)<1&&separation(nx,ny,o)<=separation(x,feet,o));
}
function factoryAssaultMove(a,dt,now){
 const g=gauntletState(),f=g.factory;if(!a||!factoryAssaultActive()||playerDead)return;
 const cast=[...spiders,robot,goblin,g.apple].filter(Boolean);
 // Old saves receive unique formation slots too.
 if(a.factorySlot==null||cast.filter(o=>o.factorySlot===a.factorySlot).length>1)
  cast.sort((p,q)=>factoryActorX(p,g)-factoryActorX(q,g)).forEach((o,i)=>o.factorySlot=i);
 const slot=a.factorySlot??0,x=factoryActorX(a,g),feet=factoryActorFeet(a,g),sh=H-BCB_SHOP_HEIGHT;
 const lanes=[.12,.36,.64,.88],laneFeet=BCB_SHOP_HEIGHT+sh*(slot%2?.76:.30),edge=Math.min(42,W*.08);
 let tx,ty,speed;
 if(a.factoryIngress){
  if(now<a.factoryIngress.at)return;
  tx=W*lanes[slot];ty=laneFeet;speed=235;
  if(Math.hypot(tx-x,ty-feet)<8){delete a.factoryIngress;return}
 }else{
  if(gauntletPunchFrozen(a,now)||a.punch){a.walking=false;return}
  // A rotating ground attacker can close to striking distance. The others
  // patrol widely separated lanes and retain their ranged attacks.
  const turn=Math.max(0,Math.floor((now-f.assaultAt-2500)/3900)),lead=turn%4;
  const melee=slot===lead;
  // Commit to one side of GS for the duration of this charge.
  if(melee&&a.factoryMeleeTurn!==turn){a.factoryMeleeTurn=turn;a.factoryMeleeSide=x<=hero.x?-1:1}
  tx=melee?hero.x+(a.factoryMeleeSide||1)*16:W*lanes[slot]+Math.sin(now*.0011+slot*2)*W*.025;
  ty=melee?streetFeet(hero):laneFeet+Math.sin(now*.0015+slot)*18;
  speed=melee?(a===g.apple?125:a===goblin?158:a===robot?139:180):105;
  tx=recordClamp(tx,edge,W-edge);
 }
 ty=recordClamp(ty,BCB_SHOP_HEIGHT+35,H-20);
 const dx=tx-x,dy=ty-feet,d=Math.hypot(dx,dy);
 if(d<3){delete a.factoryBypass;a.walking=false;return}
 if(now<(a.factoryWaitUntil||0)){a.walking=false;return}
 const step=Math.min(d,speed*Math.max(0,dt)),heading=Math.atan2(dy,dx);
 if(step<=0)return;
 const tryStep=ang=>{
  const nx=x+Math.cos(ang)*step,ny=feet+Math.sin(ang)*step;
  if(!factoryCanStep(a,nx,ny,g))return false;
  factorySetActor(a,nx,ny,dt,g);return true;
 };
 // Maintain a chosen bypass for a short time rather than alternating
 // between opposite sidesteps on consecutive frames.
 const bypass=a.factoryBypass;
 if(bypass&&now<bypass.until&&Math.cos(bypass.heading-heading)>-.2&&tryStep(bypass.heading))return;
 delete a.factoryBypass;
 if(tryStep(heading))return;
 const side=a.factoryTurnSign??(slot%2?1:-1);
 for(const k of [side,-side,2*side,-2*side,3*side,-3*side,4*side,-4*side]){
  const ang=heading+k*Math.PI/8;
  if(!tryStep(ang))continue;
  a.factoryTurnSign=Math.sign(k);a.factoryBypass={heading:ang,until:now+330};return;
 }
 // A blocked attacker plants its feet briefly instead of blinking between
 // two barely valid positions while the other enemy clears the path.
 a.factoryWaitUntil=now+140;a.walking=false;
}
function factoryUpdateSpiders(dt,now){
 if(!factoryActive())return false;
 if(factoryAssaultActive())for(const a of spiders){a.phase+=dt*12;factoryAssaultMove(a,dt,now)}
 updateRecordBurstEffects(dt,now);return true;
}
function factoryMoveHeavy(a,dt,speed){
 if(!factoryActive()||!a||spiders.includes(a))return false;
 if(factoryAssaultActive())factoryAssaultMove(a,dt,gameNow());
 return true;
}
function factorySpawnSpider(x,y,slot,at){
 spiders.push({id:nextSpiderId++,reinforcement:false,x,y,hp:SPIDER_MAX_HITS,radius:39.375,flashUntil:0,phase:0,factorySlot:slot,factoryIngress:{at}});
}
function factorySpawnHeavy(g,now,kind,x,feet,slot,at){
 if(kind==='robot'&&!robot){spawnRobot(now);Object.assign(robot,{x,y:feet-streetOffset(robot),factorySlot:slot,factoryIngress:{at},nextShot:at+1100})}
 if(kind==='goblin'&&!goblin){spawnGoblin(now);Object.assign(goblin,{x,y:feet-streetOffset(goblin),factorySlot:slot,factoryIngress:{at}});mazeNextSmokeAt=at+1100}
 if(kind==='apple'&&!g.apple)g.apple={worldX:x+mazeDot.scroll,feet,enterAt:at,entranceDone:true,walkClock:0,walking:true,facing:x<0?1:-1,hp:BAD_APPLE_MAX_HITS,hitUntil:0,nextAttackAt:at+1100,factorySlot:slot,factoryIngress:{at}};
}
// Double the ordinary health once per actor (including older assault saves).
function factoryStrengthenRoster(g){
 const roster=[...spiders.map(a=>[a,'hp',SPIDER_MAX_HITS]),[robot,'hits',3],[goblin,'hits',4],[g.apple,'hp',BAD_APPLE_MAX_HITS]];
 for(const [a,key,max] of roster){
  if(!a||a.factoryMaxHits!=null)continue;
  a.factoryMaxHits=max*2;a[key]=Math.max(0,Math.min(a.factoryMaxHits,(a[key]??max)*2));
 }
}
// Each of the four slots is occupied by exactly one kind during the fight.
function factoryRosterReady(g){
 const cast=[spiders[0],robot,goblin,g.apple];
 const margin=Math.min(36,W*.08);
 return spiders.length===1&&cast.every(a=>a&&(a.hp??a.hits??0)>0&&
  factoryActorX(a,g)>=margin&&factoryActorX(a,g)<=W-margin);
}
function factoryRefillRoster(g,f,now,initial=false){
 if(f.phase!=='assault')return;
 const upper=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.30,lower=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.76;
 // Initial stagger is unchanged. Replacements enter from beyond the same
 // screen edge, with full health, after each previous actor has exploded.
 const delay=(first)=>now+(initial?first:250);
 if(!robot)factorySpawnHeavy(g,now,'robot',-160,upper,0,delay(250));
 if(!g.apple)factorySpawnHeavy(g,now,'apple',-240,lower,1,delay(650));
 if(!spiders.length)factorySpawnSpider(W+150,lower-20*MAZE_SPIDER_SCALE,2,delay(450));
 if(!goblin)factorySpawnHeavy(g,now,'goblin',W+240,upper,3,delay(850));
 factoryStrengthenRoster(g);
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
 // The ordinary wave has already been defeated. Never remove live foes.
 f.extraPairs=[];mazeWave.arrivals=[];mazeWave.doors=[];g.appleAt=null;
 clearFactoryFire(g);robotRespawnAt=goblinRespawnAt=0;
}
function startFactoryAssault(g,f,now){
 if(gauntletHasEnemies(g))return false;
 retireFactoryApproach(g,f);
 restoreBonusJoy();hurtUntil=whiteFlashUntil=0;nextDamageAt=nextSmokeDamageAt=now+800;
 factoryBarbieStand(f);mazeDot.rescueUntil=0;mazeDot.rings=[];delete g.kissPrimedAt;delete g.autoUntil;
 f.phase='assault';f.assaultAt=now;f.extraHits=0;f.notes=[];f.doors=[];
 factoryRefillRoster(g,f,now,true);
 return true;
}
function startFactoryTransform(g,f,now){
 if(f.phase!=='assault'||!factoryRosterReady(g))return;
 f.phase='transform';f.transformAt=now;
 f.heroFrom={worldX:hero.x+mazeDot.scroll,y:streetY(hero),feet:streetFeet(hero),depth:streetDepth(hero),facing:hero.dx,frame:hero.frame};
 stopBarbieWalk();
 for(const a of [...spiders,robot,goblin,g.apple].filter(Boolean)){
  delete a.gauntletPunch;delete a.contactStrike;delete a.punch;delete a.evade;delete a.factoryIngress;delete a.recoil;
  a.attackUntil=0;a.walking=false;
 }
 f.millAt=null;
 f.rebuildFeet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.63;
 clearInputs();hero.phase=0;clearFactoryFire(g);f.notes=[];
}
// Each surviving foe gets a stable, separate patrol lane. Preserve their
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
 // The factory sweep uses exactly the same collectible rewards as Barbie's
 // Breast Defense. Make the loot holder before an enemy bursts.
 mazeWave.sweepLoot??={items:[]};
 if(n.kind==='spider'){dropBcbReward('record',t.actor,now);t.actor.hp=0;burstSpider(t.actor,now)}
 else if(n.kind==='robot'||n.kind==='goblin'){
  const kill=()=>{if(n.kind==='robot'&&robot){dropBcbReward('book',robot,now);robot.hits=0;hitRobot(now)}else if(n.kind==='goblin'&&goblin){dropBcbReward('computer',goblin,now);boomGoblin(now)}};
  if(n.id)withBcbPair(g.factory.extraPairs[n.id-1],kill);else kill();
 }
 // The native sweep flag both bursts the apple and creates its phone.
 else if(n.kind==='apple')gauntletDamageApple(now,Infinity,true);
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
  // Arrival completes the gameplay action once, but its art dissolves
  // over the following frames instead of being removed at impact.
  if(n.arrivedAt!=null){if(now-n.arrivedAt>=FACTORY_NOTE_FADE_MS)f.notes.splice(i,1);continue}
  const live=factoryTarget(g,n);
  if(live&&n.kind!=='hero')n.destination={worldX:live.worldX,y:live.y,depth:live.depth};
  const target=live||n.destination;
  if(!target){f.notes.splice(i,1);continue}
  const t=Math.min(1,(now-n.start)/n.duration),a=n.angle+t*Math.PI*2*n.turns,swirl=Math.sin(t*Math.PI)*n.spread;
  n.worldX=n.originX+(target.worldX-n.originX)*t+Math.cos(a)*swirl;
  n.y=n.originY+(target.y-n.originY)*t+Math.sin(a)*swirl*.62;
  n.depth=streetScaleAt(0,false)+(target.depth-streetScaleAt(0,false))*t;
  if(t<1)continue;
  n.arrivedAt=now;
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
 if(!factoryTargets(g).length){
  // Stop the stream when the last enemy bursts. Keep every visible note
  // traveling as the entire remaining wave dissolves together.
  f.phase='sweep-fade';f.sweepFadeAt=now;
  f.notes=f.notes.filter(n=>n.start<=now);
  clearFactoryFire(g);
 }
}
function factoryBeginRebuild(f,now){
 f.phase='rebuild';f.rebuildAt=now;f.notes=[];
 hero.x=W/2;hero.y=f.rebuildFeet-streetOffset(hero);
 for(let i=0;i<80;i++)f.notes.push(factoryNewNote(f,now,{kind:'rebuild'},(i%20)*75));
}
function factoryNoteOpacity(n,f,now){
 const arrival=n.arrivedAt==null?1:1-recordEase(recordClamp((now-n.arrivedAt)/FACTORY_NOTE_FADE_MS,0,1));
 const sweep=f.phase==='sweep-fade'?1-recordEase(recordClamp((now-f.sweepFadeAt)/FACTORY_SWEEP_FADE_MS,0,1)):1;
 return arrival*sweep;
}
function fRebuildY(f){return f.rebuildFeet-streetOffset(hero)*streetDepth(hero)}
function updateMusicFactory(g,dt,now){
 if(!gauntletCombat())return false;
 // Retire old mid-round factory saves; the new factory happens only at victory.
 if(g.factory&&!g.factory.closing){delete g.factory;delete mazeWave.extra}
 const f=g.factory;if(!f||f.phase==='done')return false;
 if(f.phase==='queued'){
  if(bcbProtected()||mazeWave.sweepLoot||g.kiss)return false;
  if(gauntletHasEnemies(g)||g.shots.length||robotBolts.length||mazeGoblinSmokeShots.length)return false;
  if(!f.approachCleared){retireFactoryApproach(g,f);f.approachCleared=true}
  factoryEnsureApproach(f);
  if(!factoryAtTrigger(f))return true;
  if(!startFactoryAssault(g,f,now))return false;
 }
 factoryKeepCastVisible(g);factoryBarbieStand(f,dt);mazeDot.rescueUntil=0;mazeDot.rings=[];
 robotRespawnAt=goblinRespawnAt=0;g.appleAt=null;
 if(f.phase==='assault'){
  factoryRefillRoster(g,f,now);
  updateGauntletApple(g,dt,now);
 }else if(f.phase==='transform'){
  if(now-f.transformAt>=FACTORY_FREEZE_MS+FACTORY_BURST_MS)factoryMillEnemies(g,f,dt,now);
  if(now-f.transformAt>=FACTORY_TRANSFORM_MS){f.phase='sweep';f.sweepAt=now;f.nextNoteAt=now;f.notes=[];f.sweepTargets=factoryTargets(g)}
 }else if(f.phase==='sweep'){factoryMillEnemies(g,f,dt,now);factorySweep(g,f,dt,now)}
 else if(f.phase==='sweep-fade'){
  factoryAdvanceNotes(g,f,now);
  if(now-f.sweepFadeAt>=FACTORY_SWEEP_FADE_MS){f.notes=[];f.phase='pause';f.pauseAt=now}
 }else if(f.phase==='pause'){
  if(now-f.pauseAt>=FACTORY_REBUILD_PAUSE_MS)factoryBeginRebuild(f,now);
 }else if(f.phase==='rebuild'){
  hero.x=W/2;hero.y=f.rebuildFeet-streetOffset(hero);
  factoryAdvanceNotes(g,f,now);
  if(now-f.rebuildAt>=FACTORY_REBUILD_MS&&!f.notes.length){
   restoreBonusJoy();hurtUntil=whiteFlashUntil=0;nextDamageAt=now+1000;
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
 const h=f.heroFrom,height=frameHeight*SPRITE_SCALE*arenaHeroScale()*h.depth*1.25;
 // Two matched transparent PNG poses; alternate the wing stroke, with
 // gently synchronized body lift instead of crossfading duplicate bodies.
 const beat=Math.sin(age*Math.PI*2/850),sprite=beat>=0?factoryAngelUp:factoryAngelDown;
 const ready=sprite.naturalWidth?sprite:(factoryAngelUp.naturalWidth?factoryAngelUp:factoryAngelDown);
 if(!ready.naturalWidth){
  if(playerSprite.naturalWidth){const sw=playerSprite.naturalWidth/6,w=height*sw/playerSprite.naturalHeight;ctx.save();ctx.globalAlpha=alpha*.7;ctx.drawImage(playerSprite,((h.frame??0)%6)*sw,0,sw,playerSprite.naturalHeight,x-w*scale/2,y-height*scale/2,w*scale,height*scale);ctx.restore()}
  return;
 }
 const width=height*ready.naturalWidth/ready.naturalHeight;
 ctx.save();ctx.translate(x,y+beat*3.5*scale);ctx.scale(scale,scale);
 if(factoryDoorWorld(f)<h.worldX)ctx.scale(-1,1);
 ctx.globalAlpha=alpha;ctx.shadowColor='#e8faff';ctx.shadowBlur=14;
 ctx.drawImage(ready,-width/2,-height/2,width,height);ctx.restore();
}
// Brief and unmistakable final-hit flash, then the frozen hit pose.
function drawFactoryFinalImpact(x,y,k,age){
 const t=recordClamp(age/370,0,1);if(t>=1)return;
 const radius=(15+72*recordEase(t))*k,alpha=Math.pow(1-t,1.6);
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
 const light=ctx.createRadialGradient(x,y,0,x,y,radius);
 light.addColorStop(0,'rgba(255,255,255,.92)');light.addColorStop(.23,'rgba(255,232,160,.84)');light.addColorStop(.56,'rgba(255,99,44,.30)');light.addColorStop(1,'rgba(255,100,30,0)');
 ctx.fillStyle=light;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
 ctx.strokeStyle='#fff4b6';ctx.lineWidth=3*k;ctx.lineCap='round';
 for(let i=0;i<11;i++){const a=i*Math.PI*2/11,inner=(10+25*t)*k,outer=(30+55*t+(i%3)*9)*k;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);ctx.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);ctx.stroke()}
 ctx.restore();
}
// Break the actual held GS sprite into drifting luminous pieces. Each
// fragment fades into the existing haze, rather than switching art abruptly.
function drawFactoryBreakingGS(f,t){
 const h=f.heroFrom,art=playerHitSprite;if(!art.naturalWidth||t>=.72)return;
 const k=h.depth,Hs=frameHeight*SPRITE_SCALE*1.05*arenaHeroScale()*k,Ws=Hs*art.naturalWidth/art.naturalHeight;
 const feet=h.feet??(h.y+streetOffset(hero)*k),spread=recordEase(recordClamp(t/.72,0,1));
 const c=5,r=6,sw=art.naturalWidth/c,sh=art.naturalHeight/r,dw=Ws/c,dh=Hs/r;
 ctx.save();ctx.translate(h.worldX-mazeDot.scroll,feet);if(h.facing<0)ctx.scale(-1,1);
 ctx.globalAlpha=Math.pow(1-recordClamp(t/.72,0,1),1.35);
 for(let j=0;j<r;j++)for(let i=0;i<c;i++){
  const n=j*c+i,dx=(i+.5)*dw-Ws*.25,dy=(j+.5)*dh-Hs;
  const ang=Math.atan2(dy+Hs*.5,dx-Ws*.25)+(Math.sin(n*8.33)*.36),distance=(25+(n*29)%75)*k*spread;
  ctx.save();ctx.translate(dx+Math.cos(ang)*distance,dy+Math.sin(ang)*distance-18*k*spread);
  ctx.rotate(Math.sin(n*15.2)*spread*.9);
  ctx.drawImage(art,i*sw,j*sh,sw,sh,-dw*.5,-dh*.5,dw+.25,dh+.25);ctx.restore();
 }
 ctx.restore();
}
function drawFactoryExplosion(x,y,k,t){
 if(t>=1)return;
 // A fast-expanding, softly decaying white-gold core with a corona of
 // incandescent sparks. Only the player is illuminated, not the entire HUD.
 const growth=1-Math.pow(1-t,3),radius=(22+142*growth)*k,alpha=Math.pow(1-t,1.8);
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
 const flare=ctx.createRadialGradient(x,y,0,x,y,radius);
 flare.addColorStop(0,'rgba(255,255,255,1)');flare.addColorStop(.13,'rgba(255,255,235,.98)');flare.addColorStop(.34,'rgba(255,217,125,.76)');flare.addColorStop(.59,'rgba(255,147,48,.28)');flare.addColorStop(1,'rgba(255,160,65,0)');
 ctx.fillStyle=flare;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
 for(let i=0;i<28;i++){
  const a=i*2.399963,inner=(13+growth*(36+(i*13)%70))*k,outer=inner+(11+((i*7)%25))*k*(1-t);
  const sx=x+Math.cos(a)*inner,sy=y+Math.sin(a)*inner,ex=x+Math.cos(a)*outer,ey=y+Math.sin(a)*outer;
  const streak=ctx.createLinearGradient(sx,sy,ex,ey);streak.addColorStop(0,'rgba(255,244,177,0)');streak.addColorStop(1,'#fffdf1');
  ctx.strokeStyle=streak;ctx.lineWidth=(1.5+i%3)*k;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(ex,ey);ctx.stroke();
 }
 ctx.restore();
}
function drawFactoryTransformation(f,now){
 const age=now-f.transformAt,h=f.heroFrom;
 const centerY=(h.feet??(h.y+streetOffset(hero)*h.depth))-frameHeight*SPRITE_SCALE*arenaHeroScale()*h.depth/2;
 if(age<FACTORY_FREEZE_MS){drawFactoryHitPose(f);drawFactoryFinalImpact(h.worldX-mazeDot.scroll,centerY,h.depth,age);return}
 const burst=recordClamp((age-FACTORY_FREEZE_MS)/FACTORY_BURST_MS,0,1);
 const flight=recordClamp((age-FACTORY_FREEZE_MS-FACTORY_BURST_MS)/FACTORY_FLIGHT_MS,0,1),p=recordEase(flight),origin=factoryDoorOrigin(f);
 if(burst<1){
  drawFactoryBreakingGS(f,burst);
  drawFactoryExplosion(h.worldX-mazeDot.scroll,centerY,h.depth,burst);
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
 const f=factoryState();if(!f||!['transform','sweep','sweep-fade','rebuild'].includes(f.phase))return;
 if(f.phase==='transform'){drawFactoryTransformation(f,now);return}
 if(f.phase==='rebuild'){
  const t=recordClamp((now-f.rebuildAt)/FACTORY_REBUILD_MS,0,1),x=W/2,y=fRebuildY(f);
  ctx.save();ctx.globalAlpha=Math.min(1,t*1.5)*(1-recordEase(recordClamp((t-.68)/.32,0,1)));ctx.translate(x,y);
  const glow=ctx.createRadialGradient(0,0,0,0,0,100*(1-.5*t));glow.addColorStop(0,'#fffde5');glow.addColorStop(.3,'#ffdb6699');glow.addColorStop(1,'#ffda0000');
  ctx.fillStyle=glow;ctx.fillRect(-110,-110,220,220);ctx.restore();
  if(t>.52){ctx.save();ctx.globalAlpha=recordEase(recordClamp((t-.52)/.48,0,1));const feet=streetFeet(hero),k=streetDepth(hero);ctx.translate(hero.x,feet);ctx.scale(k,k);ctx.translate(-hero.x,-feet);drawHero();ctx.restore()}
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
  const sprite=noteSprites[n.type],alpha=factoryNoteOpacity(n,f,now);if(!sprite?.naturalWidth||alpha<=0)continue;
  const x=n.worldX-mazeDot.scroll,y=n.y,k=n.depth*1.02,w=sprite.naturalWidth/3*k,h=sprite.naturalHeight/3*k;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(Math.sin(n.angle+(now-n.start)/160)*.38);
  ctx.shadowColor='#ffda65';ctx.shadowBlur=n.type===1||n.kind==='hero'?18*k:0;
  ctx.drawImage(sprite,-w/2,-h/2,w,h);ctx.restore();
 }
}
