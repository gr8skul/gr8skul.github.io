/* GR8SKUL Free Play maze mode */
'use strict';

let mazeGrid=[], mazeLeft=20, mazeTop=10, mazeCell=40, mazeCols=23, mazeRows=13;
let mazeDot={x:480,y:270,stage:0,lowerAt:0,boomUntil:0};
const MAZE_GIRL_HIT_RADIUS=26.25,MAZE_GIRL_BOOM_MS=3000;
const liftSteps=new Image();
liftSteps.src='assets/characters/girl/lift-steps.png';
const mazeGirlSprite=new Image();
mazeGirlSprite.src='assets/characters/girl/blonde-lift.png?v=20261214-girl-target';
const MAZE_PLAYER_SPEED=190, MAZE_PLAYER_RADIUS=14;
let nextSmokeDamageAt=0;
let mazeGoblinSmokeShots=[],mazeNextSmokeAt=0;
const mazeGoblinSmokeSprite=new Image();
mazeGoblinSmokeSprite.src='assets/characters/goblin/goblin-smoke.png?v=20261214-smoke-alpha';
const MAZE_GOBLIN_SMOKE_FPS=10;
const mazeOriginal={move,updateSpider,updateRobot,updateGoblin,updateGoblinEffects,drawHero,drawSpider,drawRobot,drawGoblin,drawFieldBackground,checkEnemyContact,startRound,checkRoundProgress,continueRound,roundGoal,roundRules,beginLevel,saveRunProgress,restoreRunProgress,muzzlePoint};

function mazeRandom(){return Math.random()}
const mazeWalls=[];
let laneWidth=40;
const wideTouch=matchMedia('(any-pointer:coarse) and (orientation:landscape)');
function fitArena(){
 const wide=mazeActive&&wideTouch.matches;
 const desktop=mazeActive&&mazeMode===WALK_SELECTION&&matchMedia('(pointer:fine) and (orientation:landscape)').matches;
 gameShell.classList.toggle('city-desktop',desktop);
 const nativeWidth=desktop?2*Math.round(innerWidth*H/innerHeight/2):wide?Math.max(960,Math.min(1440,2*Math.round(innerWidth*H/innerHeight/2))):960;
 // Two neighboring story doors must be visible even in a narrow desktop.
 const width=typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled()?Math.max(960,nativeWidth):nativeWidth;
 gameShell.classList.toggle('wide-maze',wide);
 gameShell.style.setProperty('--arena-ratio',String(width/H));
 if(width===W)return;
 W=width;laneWidth=40*W/960;mazeLeft=20*W/960;
 canvas.width=W*1.5;
}
function resizeMaze(){
 if(!mazeActive)return;
 const old=W,progress=mazeDot;
 fitArena();
 if(old===W){if(gameActive&&typeof syncRecordHelp==='function')syncRecordHelp(gameNow());return}
 buildMaze();
 const center=mazeDot.x;
 mazeDot={...progress,x:mazeMode===WALK_SELECTION?progress.x:center};
 scaleMazePositions(W/old);
 const now=gameNow();drawFieldBackground(now);
 if(mazeMode===WALK_SELECTION){drawBomCast(now);drawBcbForegroundBarbie(now);if(typeof syncRecordHelp==='function')syncRecordHelp(now)}else drawHero();
}
function scaleMazePositions(ratio){
 if(typeof resizeBadAppleArena==='function'&&resizeBadAppleArena())return;
 if(typeof resizeRecordEncounter==='function'&&resizeRecordEncounter(ratio))return;
 if(typeof resizeYouBoughtArena==='function'&&resizeYouBoughtArena(ratio))return;
 if(typeof resizeSumonsterArena==='function'&&resizeSumonsterArena(ratio))return;
 if(typeof resizeFactoryArena==='function'&&resizeFactoryArena(ratio))return;
 const oldScroll=mazeDot.scroll;resizeWalkingTarget(ratio);
 if(typeof shiftRoadCarCamera==='function')shiftRoadCarCamera(mazeDot.scroll-oldScroll,true);
 for(const obj of [hero,robot,goblin,...spiders,...notes,...robotBolts,...mazeGoblinSmokeShots,...bcbExtraPairs().flatMap(e=>[...e.robotBolts,...e.mazeGoblinSmokeShots])]){
  if(!obj||(mazeMode===WALK_SELECTION&&(obj===hero||obj===robot||obj===goblin||spiders.includes(obj))))continue;
  for(const key of ['x','startX','targetX'])if(Number.isFinite(obj[key]))obj[key]*=ratio;
 }
}
addEventListener('resize',resizeMaze);
function buildMaze(){
 fitArena();
 const edge=20;
 mazeWalls.length=0;
 // Keep the outside lane open.
 // The central cross stays clear so the dot has four reliable firing lanes.
 mazeGrid=Array.from({length:mazeRows},(_,y)=>
  Array.from({length:mazeCols},(_,x)=>(x===0||y===0||x===mazeCols-1||y===mazeRows-1)?1:0)
 );
 mazeNavWidth=0;
 if(mazeMode===WALK_SELECTION){
  mazeDot={scroll:0,boomUntil:0};bomScene(0);return;
 }
 const block=(x1,y1,x2=x1,y2=y1)=>{
  // Keep the coarse grid for routing and use inset rectangles for contact and drawing.
  const inset=edge/2;
  mazeWalls.push([mazeLeft+x1*laneWidth+inset,mazeTop+y1*mazeCell+inset,
   (x2-x1+1)*laneWidth-2*inset,(y2-y1+1)*mazeCell-2*inset]);
  for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
   mazeGrid[y][x]=1;
  }
 };
 // Rotational symmetry gives both sides a long bunker, a short wing
 // and a pair of offset screens. Leave the center cross open.
 for(const [x,y,u,v] of [
  [3,2,5,2],[3,3,3,4],[7,4,8,4],[9,1,9,2],
  [2,8,2,9],[5,7,5,8],[7,10,9,10],[9,7,9,7]
 ]){
  block(x,y,u,v);block(22-u,12-v,22-x,12-y);
 }
 const cx=11,cy=6;
 mazeDot={x:mazeLeft+(cx+.5)*laneWidth,y:mazeTop+(cy+.5)*mazeCell,stage:0,lowerAt:0,boomUntil:0};
}
function mazeOpenCell(x,y){return y>=0&&y<mazeRows&&x>=0&&x<mazeCols&&mazeGrid[y]?.[x]===0}
function mazeCellCenter(x,y){return{x:mazeLeft+(x+.5)*laneWidth,y:mazeTop+(y+.5)*mazeCell}}
function mazeNearestOpenCell(x,y){
 const cx=Math.max(0,Math.min(mazeCols-1,Math.floor((x-mazeLeft)/laneWidth)));
 const cy=Math.max(0,Math.min(mazeRows-1,Math.floor((y-mazeTop)/mazeCell)));
 let best=null,bestD=Infinity;
 for(let yy=0;yy<mazeRows;yy++)for(let xx=0;xx<mazeCols;xx++)if(mazeOpenCell(xx,yy)){
  const p=mazeCellCenter(xx,yy),d=(p.x-x)**2+(p.y-y)**2;
  if(d<bestD){bestD=d;best={x:xx,y:yy}}
 }
 return best||{x:1,y:1};
}
// Precompute wall-safe moves once per arena width. Actor plans stay out of saved games.
let mazeNavWidth=0,mazeNodes=[];
const mazePlans=new WeakMap();
function mazeNavigation(){
 if(mazeNavWidth===W)return mazeNodes;
 mazeNavWidth=W;mazeNodes=[];
 const grid=new Map();
 for(let y=20;y<H;y+=30)for(let x=20;x<W-14;x+=30){
  if(mazeMode===WALK_SELECTION&&y<BCB_SHOP_HEIGHT-14)continue;
  if(!mazeCanOccupy(x,y,15))continue;
  const p={x,y,index:mazeNodes.length,edges:[]};
  for(const [dx,dy] of [[-30,0],[-30,-30],[0,-30],[30,-30]]){
   const q=grid.get((y+dy)*W+x+dx);
   if(q&&mazeTraceClear(x,y,q.x,q.y,15)){
    const cost=Math.hypot(dx,dy);
    p.edges.push([q.index,cost]);q.edges.push([p.index,cost]);
   }
  }
  mazeNodes.push(p);grid.set(y*W+x,p);
 }
 return mazeNodes;
}
function mazePlanMove(actor,destination,plan,now){
 const nodes=mazeNavigation(),radius=mazeActorRadius(actor);
 const others=mazeEnemyActors().filter(a=>a!==actor);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 let goal=destination;
 // Estimate motion from real displacement so a stationary player aiming is never leading the chase.
 if(destination===hero&&plan.sample&&now>plan.sample.time&&dist(actor,hero)>150){
  const lead=actor===robot?320:actor===goblin?180:actor.id%2?420:0;
  const scale=lead/(now-plan.sample.time);
  const x=hero.x+Math.max(-85,Math.min(85,(hero.x-plan.sample.x)*scale));
  const y=hero.y+Math.max(-85,Math.min(85,(hero.y-plan.sample.y)*scale));
  if(mazeTraceClear(hero.x,hero.y,x,y,radius))goal={x,y};
 }
 if(mazeMode===WALK_SELECTION&&destination===hero&&spiders.includes(actor)){
  goal={x:goal.x,y:Math.min(H-streetOffset(actor),goal.y+streetOffset(hero)-streetOffset(actor))};
 }
 plan.sample={x:hero.x,y:hero.y,time:now};
 // Circle the predicted position from opposite directions and seek a clear firing lane.
 if(destination===hero&&(actor===robot||actor===goblin)){
  const bot=actor===robot,range=bot?265:205,shotRadius=bot?5:13.5;
  const bearing=Math.atan2(actor.y-goal.y,actor.x-goal.x);
  if(!plan.flank)plan.flank=bot?1:-1;
  if(now<plan.avoidUntil&&now>=(plan.flipAt||0)){plan.flank*=-1;plan.flipAt=now+1300}
  let best=Infinity,position=null;
  for(const turn of [1,2,-1,3,-2,0,4,-4,6,-6,8]){
   const angle=bearing+turn*plan.flank*Math.PI/8;
   const p={x:goal.x+range*Math.cos(angle),y:goal.y+range*Math.sin(angle)};
   if(mazeMode===WALK_SELECTION&&(p.y<bcbMinY(actor)||p.y>H-(bot?40*arenaRobotScale(actor):49*MAZE_GOBLIN_SCALE)))continue;
   if(!mazeCanOccupy(p.x,p.y,radius)||others.some(a=>dist(a,p)<mazeEnemySpacing(actor,a)))continue;
   if(!mazeTraceClear(p.x,p.y,hero.x,hero.y,shotRadius))continue;
   const score=dist(actor,p)+Math.abs(turn-1)*38+(mazeTraceClear(actor.x,actor.y,p.x,p.y,radius)?0:140);
   if(score<best){best=score;position=p}
  }
  if(position)goal=position;
 }
 const clear=p=>mazeTraceClear(actor.x,actor.y,p.x,p.y,radius)&&others.every(a=>{
  const gap=mazeEnemySpacing(actor,a);
  if(dist(actor,a)<gap)return (p.x-actor.x)*(actor.x-a.x)+(p.y-actor.y)*(actor.y-a.y)>=0;
  return pointSegmentDistance(a.x,a.y,actor.x,actor.y,p.x,p.y)>=gap;
 });
 if(mazeMode===WALK_SELECTION&&goal.y<bcbMinY(actor))goal={x:goal.x,y:bcbMinY(actor)};
 if(mazeCanOccupy(goal.x,goal.y,radius)&&clear(goal))return {x:goal.x,y:goal.y};
 // Search reachable lanes, penalizing tight passes and the last blocked approach.
 const cost=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1);
 const penalty=new Float32Array(nodes.length),queued=new Uint8Array(nodes.length),queue=[];
 let best=-1,nearest=Infinity;
 for(const p of nodes){
  const i=p.index,d=dist(actor,p);
  for(const a of others){
   const gap=dist(a,p)-mazeEnemySpacing(actor,a);
   if(gap<0){penalty[i]=Infinity;break}
   if(gap<35)penalty[i]+=(35-gap)*.6;
  }
  if(plan.avoidUntil>now&&dist(p,plan.avoid)<36)penalty[i]+=130;
  if(d<=85&&Number.isFinite(penalty[i])&&clear(p)){
   cost[i]=d+penalty[i];queue.push(i);queued[i]=1;
  }
 }
 for(let k=0;k<queue.length;k++){
  const i=queue[k],p=nodes[i];queued[i]=0;
  const score=dist(p,goal)+cost[i]*.035;
  if(score<nearest){nearest=score;best=i}
  for(const [j,length] of p.edges){
   const next=cost[i]+length+penalty[j];
   if(next>=cost[j])continue;
   cost[j]=next;prev[j]=i;
   if(!queued[j]){queue.push(j);queued[j]=1}
  }
 }
 for(let i=best;i>=0;i=prev[i]){
  const p=nodes[i];
  if(dist(actor,p)>3&&dist(actor,p)<130&&clear(p))return p;
 }
 return null;
}
// Choose an open spot across the arena at the instant the timer expires.
function mazeRespawnPoint(){
 if(mazeMode===WALK_SELECTION||mazeWave?.number===7)return mazeRandomEntry();
 const dx=hero.x/W-.5,dy=hero.y/H-.5;
 const others=mazeEnemyActors();
 let best=null,score=-Infinity;
 for(let col=1;col<mazeCols-1;col++)for(let row=1;row<mazeRows-1;row++){
  if(!mazeOpenCell(col,row))continue;
  const p=mazeCellCenter(col,row),u=p.x/W-.5,v=p.y/H-.5;
  if(Math.abs(dx)>=Math.abs(dy)?dx*u>0:dy*v>0)continue;
  if(dx*u+dy*v>0||Math.hypot(u-dx,v-dy)<.4)continue;
  if(!mazeCanOccupy(p.x,p.y,32))continue;
  if(others.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<Math.max(104,55+(a.radius||0))))continue;
  const rank=Math.hypot(u-dx,v-dy)+Math.random()*.09;
  if(rank>score){score=rank;best=p}
 }
 return best;
}
function mazeActorRadius(actor){return actor===robot||actor===goblin?14*robotBossGrowth(actor):actor?.id!==undefined?11:8}
// A single extra roster shares the street with the pursuers. Store it in
// the wave so saves, game switches and a fresh start follow the same rules.
let bcbOriginals=null,bcbCurrentExtra=null;
function bcbExtras(){
 return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.extra:null;
}
function bcbExtraPairs(){
 const pairs=[bcbExtras(),...(typeof factoryState==='function'?factoryState()?.extraPairs||[]:[])];
 return pairs.filter(Boolean);
}
function mazeEnemyActors(){
 const others=bcbExtraPairs().filter(e=>e!==bcbCurrentExtra);
 return [...new Set([...spiders,robot,goblin,bcbOriginals?.robot,bcbOriginals?.goblin,...others.flatMap(e=>[e.robot,e.goblin])].filter(Boolean))];
}
// The existing enemy routines use one robot and one goblin. Give the second
// pair their own shots, timers and effects for the duration of each call.
function withBcbExtras(fn){
 if(bcbOriginals)return;
 for(const e of bcbExtraPairs())if(withBcbPair(e,fn))return true;
}
function withBcbPair(e,fn){
 if(!e||bcbOriginals)return;
 bcbCurrentExtra=e;
 const primary={robot,goblin,robotBolts,robotBurst,goblinBurst,mazeGoblinSmokeShots,mazeNextSmokeAt,robotRespawnAt,goblinRespawnAt};
 bcbOriginals=primary;
 ({robot,goblin,robotBolts,robotBurst,goblinBurst,mazeGoblinSmokeShots,mazeNextSmokeAt}=e);
 robotRespawnAt=goblinRespawnAt=0;
 try{return fn()}
 finally{
  Object.assign(e,{robot,goblin,robotBolts,robotBurst,goblinBurst,mazeGoblinSmokeShots,mazeNextSmokeAt});
  ({robot,goblin,robotBolts,robotBurst,goblinBurst,mazeGoblinSmokeShots,mazeNextSmokeAt,robotRespawnAt,goblinRespawnAt}=primary);
  bcbOriginals=null;bcbCurrentExtra=null;
 }
}
// A scrolling scene wraps the existing opposition, never clones it or
// schedules a shop door. Project only fully departed actors and keep all HP.
function bcbCounterattack(direction,now){
 if(!bcbRewardMode()||bcbEnemySpawnsPaused()||playerDead||bcbSpawnsLocked()||!mazeDot.walking||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful()))return;
 direction=Math.sign(direction);
 if(!direction)return;
 if(typeof gauntletCounterattack==='function')gauntletCounterattack(direction);
 const right=direction>0,margin=110,actors=mazeEnemyActors();
 const behind=a=>right?a.x < -margin:a.x > W+margin;
 // Project into the approaching street at GS's real ground-contact depth.
 // Stagger horizontally so each enemy has room, even on the bottom lane.
 const feet=streetFeet(hero);
 for(const a of actors.filter(a=>!a.gauntletRetreat&&behind(a)).sort((a,b)=>direction*(a.x-b.x))){
  const radius=mazeActorRadius(a);
  const y=Math.max(BCB_SHOP_HEIGHT+6-streetOffset(a),Math.min(H-streetOffset(a),feet-streetOffset(a)));
  let x=right?W+margin:-margin;
  // The street begins at world x=0; never wrap through that boundary.
  if(!right)x=Math.max(x,radius-mazeDot.scroll);
  for(let attempt=0;attempt<=actors.length;attempt++){
   if(x+mazeDot.scroll<radius||direction*(x-hero.x)<150)break;
   const occupied=actors.some(other=>other!==a&&Math.hypot(other.x-x,streetFeet(other)-(y+streetOffset(a)))<Math.max(115,mazeEnemySpacing(a,other)+12));
   if(!occupied){
    a.x=x;a.y=y;a.walking=false;
    a.bcbApproach=direction;
    // The old movement plan and hit-lunge coordinates belong to the other scene.
    delete a.evade;delete a.contactStrike;delete a.gauntletPunch;delete a.matched;
    mazePlans.delete(a);
    break;
   }
   x+=direction*125;
  }
 }
}
// Discard only obsolete, not-yet-created counterattack door bookings from
// older saves. Normal arrivals (start/defeated-enemy repopulation) still use doors.
function clearLegacyCounterattackDoors(){
 if(typeof gauntletCombat==='function'&&gauntletCombat())return;
 if(!bcbRewardMode()||!mazeWave)return;
 if(mazeWave.arrivals?.some(q=>q.extra))mazeWave.arrivals=mazeWave.arrivals.filter(q=>!q.extra);
 if(mazeWave.doors?.some(q=>q.extra&&!q.done))mazeWave.doors=mazeWave.doors.filter(q=>!q.extra||q.done);
}
function updateBcbExtras(dt,now){
 withBcbExtras(()=>{
  updateRobot(dt,now);
  updateGoblin(dt,now);
  updateMazeGoblinSmoke(dt,now);
  mazeOriginal.updateGoblinEffects(dt,now);
 });
}

function mazeEnemySpacing(actor,other){
 const size=a=>mazeMode===WALK_SELECTION&&a.nextShot!=null?arenaRobotRadius(a):a.hits!=null?49.5:41.25;
 return size(actor)+size(other)+5;
}
function mazeCanEnemyOccupy(actor,x,y){
 const radius=mazeActorRadius(actor);
 if(mazeMode===WALK_SELECTION){
  if(x+mazeDot.scroll<radius||y<bcbMinY(actor)||y>H-streetOffset(actor))return false;
 }else if(!mazeCanOccupy(x,y,radius))return false;
 for(const other of mazeEnemyActors()){
  if(other===actor)continue;
  const min=mazeEnemySpacing(actor,other),next=Math.hypot(x-other.x,y-other.y);
  if(next>=min)continue;
  const current=Math.hypot(actor.x-other.x,actor.y-other.y);
  if(next<=current)return false;
 }
 return true;
}
function mazeDodge(actor,dt){
 if(actor!==robot&&actor!==goblin&&!spiders.includes(actor))return false;
 const now=gameNow();
 if(now>=(actor.evadeAgain||0)){
  const threats=[];
  for(const n of notes){
   const x=actor.x-n.x,y=actor.y-n.y,ahead=x*n.dx+y*n.dy;
   if(ahead<45||ahead>245||Math.abs(y*n.dx-x*n.dy)>75)continue;
   if(n.targetX!==undefined&&Math.hypot(n.targetX-n.x,n.targetY-n.y)<ahead-40)continue;
   if(mazeTraceClear(n.x,n.y,actor.x,actor.y))threats.push({n,ahead});
  }
  if(threats.length){
   threats.sort((a,b)=>a.ahead-b.ahead);
   const first=threats[0].n,heading=Math.atan2(first.dy,first.dx);
   let best=0,choice=null;
   for(const turn of [2,-2,1,-1,3,-3]){
    const angle=heading+turn*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
    const tx=actor.x+dx*68,ty=actor.y+dy*68;
    if(!mazeTraceClear(actor.x,actor.y,tx,ty,mazeActorRadius(actor))||!mazeCanEnemyOccupy(actor,tx,ty))continue;
    let score=0;
    for(const {n,ahead} of threats){
     const side=(actor.y-n.y)*n.dx-(actor.x-n.x)*n.dy;
     const shift=Math.min(68,ahead*240/420)*(dy*n.dx-dx*n.dy);
     score+=(Math.min(80,Math.abs(side+shift))-Math.abs(side))/ahead;
    }
    if(score>best){best=score;choice={dx,dy,until:now+280,speed:240}}
   }
   if(choice){actor.evade=choice;actor.evadeAgain=now+1250+Math.random()*600}
  }
 }
 const step=actor.evade;
 if(!step||now>=step.until)return false;
 const x=actor.x,y=actor.y,nx=x+step.dx*(step.speed||215)*dt,ny=y+step.dy*(step.speed||215)*dt;
 if(!mazeCanEnemyOccupy(actor,nx,ny)){actor.evade=null;return false}
 actor.x=nx;actor.y=ny;advanceEnemyWalk(actor,x,y);return true;
}
// Pursue beyond the camera without routing to a visible maze cell.
// Fan out while distant, then hand control back to normal flanking and dodging.
function pursueBcb(actor,dt,speed){
 const {x,y}=actor;
 mazePlans.delete(actor);
 const lane=actor===robot?-2:actor===goblin?2:((actor.id||0)%3)-1;
 const targetY=actor.bcbApproach&&bcbRewardMode()?
  Math.max(bcbMinY(actor),Math.min(H-streetOffset(actor),streetFeet(hero)-streetOffset(actor))):
  Math.max(BCB_SHOP_HEIGHT,Math.min(H-70,hero.y+lane*100));
 const angle=Math.atan2(targetY-y,hero.x-x);
 const behind=Math.max(0,-x,x-W);
 const pace=speed+(speed*1.35)*Math.min(1,behind/260);
 const step=pace*dt;
 actor.walking=false;
 for(const turn of [0,1,-1,2,-2,3,-3,4,-4]){
  const heading=angle+turn*Math.PI/8;
  const nx=x+Math.cos(heading)*step,ny=y+Math.sin(heading)*step;
  if(!mazeCanEnemyOccupy(actor,nx,ny))continue;
  actor.x=nx;actor.y=ny;actor.walking=true;
  advanceEnemyWalk(actor,x,y);
  break;
 }
}
function mazeMoveActorTo(actor,destination,dt,speed){
 if(!actor||playerDead||!destination)return;
 if(typeof factoryMoveHeavy==='function'&&factoryMoveHeavy(actor,dt,speed))return;
 if(mazeMode===WALK_SELECTION)actor.y=Math.max(bcbMinY(actor),Math.min(actor.y,H-streetOffset(actor)));
 const radius=mazeActorRadius(actor);
 if(mazeMode===WALK_SELECTION&&bcbRewardMode()&&actor.bcbApproach){
  const ahead=actor.bcbApproach*(actor.x-hero.x);
  // Approach in the same ground lane until the encounter. Spiders keep
  // closing for contact; ranged enemies hand back to their normal AI nearby.
  const spider=spiders.includes(actor);
  if(ahead>(spider?-20:105)){
   if(actor.x>=radius&&actor.x<=W-radius&&mazeDodge(actor,dt)){mazePlans.delete(actor);return}
   pursueBcb(actor,dt,speed);return;
  }
  delete actor.bcbApproach;mazePlans.delete(actor);
 }
 if(mazeMode===WALK_SELECTION&&(actor.x<radius||actor.x>W-radius)){
  pursueBcb(actor,dt,speed);return;
 }
 if(!mazeCanOccupy(actor.x,actor.y,radius)){
  const nearest=mazeNearestOpenCell(actor.x,actor.y),cell=mazeCellCenter(nearest.x,nearest.y);
  actor.x=cell.x;actor.y=cell.y;
 }
 if(mazeDodge(actor,dt)){mazePlans.delete(actor);return}
 const now=gameNow(),x=actor.x,y=actor.y;
 let plan=mazePlans.get(actor);
 if(!plan||plan.width!==W){
  plan={width:W,x,y,check:now+600,next:0};
  mazePlans.set(actor,plan);
 }
 if(now>=plan.check){
  if(Math.hypot(x-plan.x,y-plan.y)<9&&Math.hypot(x-destination.x,y-destination.y)>35){
   plan.avoid=plan.target||{x,y};plan.avoidUntil=now+1000;plan.next=0;

  }
  plan.x=x;plan.y=y;plan.check=now+600;
 }
 if(now>=plan.next){
  plan.target=mazePlanMove(actor,destination,plan,now);
  plan.next=now+230;
 }
 const target=plan.target||destination;
 const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
 const step=Math.min(speed*dt,d);
 if(!step){actor.walking=false;return}
 const nx=x+dx/d*step,ny=y+dy/d*step;
 if(plan.target&&mazeCanEnemyOccupy(actor,nx,ny)){
  actor.x=nx;actor.y=ny;
  if(step>=d&&Math.hypot(target.x-destination.x,target.y-destination.y)>3)plan.next=0;
 }else{
  // Try both shoulders and back out if another enemy took the lane.
  if(plan.target){
   plan.avoid=plan.target;plan.avoidUntil=now+800;
   plan.next=now+250;plan.target=null;
  }
  const angle=Math.atan2(dy,dx);
  if(!plan.turn||now>=plan.turnUntil){
   plan.turn=null;
   for(const offset of [0,1,-1,2,-2,3,-3,4]){
    const a=angle+offset*Math.PI/4,tx=x+Math.cos(a)*26,ty=y+Math.sin(a)*26;
    if(!mazeTraceClear(x,y,tx,ty,radius)||!mazeCanEnemyOccupy(actor,tx,ty))continue;
    if(!mazeCanEnemyOccupy(actor,x+Math.cos(a)*step,y+Math.sin(a)*step))continue;
    plan.turn={x:Math.cos(a),y:Math.sin(a)};plan.turnUntil=now+350;break;
   }
  }
  if(plan.turn){
   const tx=x+plan.turn.x*step,ty=y+plan.turn.y*step;
   if(mazeCanEnemyOccupy(actor,tx,ty)){actor.x=tx;actor.y=ty}
   else plan.turn=null;
  }
 }
 actor.walking=Math.hypot(actor.x-x,actor.y-y)>.01;
 if(actor.walking)advanceEnemyWalk(actor,x,y);
}
// In the Gauntlet a melee charge aims at GS's ground lane, not his
// sprite center. Allow a tighter crowd during charges without stacking actors.
function gauntletMeleeStep(a,dt,speed,now){
 if(playerDead||bcbProtected()||gauntletPunchFrozen(a,now)){a.walking=false;return}
 const x=a.x,y=a.y,k=streetDepth(a),side=x<=hero.x?-1:1;
 const tx=hero.x+side*20*k,ty=Math.max(bcbMinY(a),Math.min(H-streetOffset(a),streetFeet(hero)-streetOffset(a)));
 const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
 delete a.bcbApproach;mazePlans.delete(a);
 if(d<3){a.walking=false;return}
 if(now>=(a.contactStrike?.start??-Infinity)+ENEMY_CONTACT_STRIKE_MS&&d>110&&mazeDodge(a,dt))return;
 const step=Math.min(d,speed*dt),heading=Math.atan2(dy,dx);
 a.walking=false;
 const others=mazeEnemyActors().filter(o=>o!==a&&!o.recordSuspended&&!o.gauntletRetreat);
 for(const offset of [0,1,-1,2,-2,3,-3,4,-4]){
  const angle=heading+offset*Math.PI/8;
  const nx=x+Math.cos(angle)*step,ny=y+Math.sin(angle)*step,radius=mazeActorRadius(a);
  if(nx+mazeDot.scroll<radius||ny<bcbMinY(a)||ny>H-streetOffset(a))continue;
  if(typeof factoryActive==='function'&&factoryActive()&&(nx<radius||nx>W-radius))continue;
  if(others.some(o=>{const gap=mazeEnemySpacing(a,o)*.48,next=Math.hypot(nx-o.x,ny-o.y);return next<gap&&next<Math.hypot(x-o.x,y-o.y)}))continue;
  a.x=nx;a.y=ny;a.walking=true;advanceEnemyWalk(a,x,y);return;
 }
}
function mazeMoveActor(actor,dt,speed){
 if(actor===robot&&mazeMode===WALK_SELECTION&&typeof gauntletCombat==='function'&&gauntletCombat()&&!(typeof factoryActive==='function'&&factoryActive())){
  const now=gameNow();
  if(gauntletPunchFrozen(actor,now)){actor.walking=false;return}
  if(now>=(actor.nextGauntletRushAt??0)){actor.gauntletRushUntil=now+2050;actor.nextGauntletRushAt=now+5300+Math.random()*650}
  if(now<(actor.gauntletRushUntil??0)){gauntletMeleeStep(actor,dt,116,now);return}
 }
 mazeMoveActorTo(actor,hero,dt,speed);
}
function mazeCanOccupy(x,y,r=MAZE_PLAYER_RADIUS){
 if(x<r||x>W-r||y<r||y>H-r)return false;
 for(const [left,top,w,h] of mazeWalls){
  const dx=Math.max(left-x,0,x-left-w),dy=Math.max(top-y,0,y-top-h);
  if(dx*dx+dy*dy<=r*r)return false;
 }
 return true;
}
function mazeTraceClear(x1,y1,x2,y2,radius=2){
 const d=Math.hypot(x2-x1,y2-y1),steps=Math.max(1,Math.ceil(d/3));
 for(let i=1;i<=steps;i++){const t=i/steps;if(!mazeCanOccupy(x1+(x2-x1)*t,y1+(y2-y1)*t,radius))return false}
 return true;
}
// Distance between the projectile path and a vertical body segment.
function mazeBodyDistance(x,y,half,ax,ay,bx,by){
 const top=y-half,bottom=y+half;
 if(ax!==bx){
  const t=(x-ax)/(bx-ax),cross=ay+t*(by-ay);
  if(t>=0&&t<=1&&cross>=top&&cross<=bottom)return 0;
 }
 return Math.min(pointSegmentDistance(x,top,ax,ay,bx,by),pointSegmentDistance(x,bottom,ax,ay,bx,by),
  pointSegmentDistance(ax,ay,x,top,x,bottom),pointSegmentDistance(bx,by,x,top,x,bottom));
}
// A projectile must cross the player's lane, even when the sprites overlap vertically.
// Actor coordinates are stable physics anchors. Scale artwork around its ground contact.
function streetOffset(a){
 if(a===hero)return arenaHalfHeight()-2+arenaHeroScale();
 if(a===mazeDot)return 85;
 if(a.nextShot!=null)return 40*arenaRobotScale(a);
 return a.id!=null?20*MAZE_SPIDER_SCALE:49*MAZE_GOBLIN_SCALE;
}
function streetFeet(a){return a.y+streetOffset(a)}
function streetDepth(a){
 if(!mazeActive||mazeMode!==WALK_SELECTION)return 1;
 return streetScaleAt((streetFeet(a)-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),a===mazeDot);
}
function streetY(a,y=a.y){return y+(1-streetDepth(a))*(streetFeet(a)-y)}
function streetPoint(a,x,y){
 if(!mazeActive||mazeMode!==WALK_SELECTION)return {x,y};
 return {x:a.x+(x-a.x)*streetDepth(a),y:streetY(a,y)};
}
function spiderContact(s){
 if(mazeMode!==WALK_SELECTION)return mazeHeroDistance(s.x,s.y)<=s.radius+arenaBodyRadius();
 const dx=(s.x-hero.x)/(s.radius*.85*streetDepth(s)+arenaBodyRadius()*.82*streetDepth(hero));
 const dy=(streetFeet(s)-streetFeet(hero))/(16*streetDepth(s));
 return dx*dx+dy*dy<=1;
}
function arenaShotHits(x,y,nx,ny,r){
 if(mazeMode!==WALK_SELECTION)return mazeHeroDistance(x,y,nx,ny)<=r+arenaBodyRadius();
 return pointSegmentDistance(hero.x,streetY(hero),x,y,nx,ny)<=24*streetDepth(hero)+r;
}
function robotContact(a){
 if(mazeMode!==WALK_SELECTION)return mazeHeroDistance(a.x,a.y)<=arenaRobotRadius(a)+arenaBodyRadius();
 const feet=hero.y+arenaHalfHeight()-2+arenaHeroScale();
 return Math.abs(streetFeet(a)-feet)<=21*streetDepth(a)*robotBossGrowth(a)&&Math.abs(a.x-hero.x)<=arenaRobotRadius(a)*streetDepth(a)+arenaBodyRadius()*streetDepth(hero);
}
function goblinContact(a){
 if(mazeMode!==WALK_SELECTION)return false;
 const k=streetDepth(a),heroK=streetDepth(hero);
 return Math.hypot((a.x-hero.x)/(54*k+arenaBodyRadius()*.72*heroK),(streetFeet(a)-streetFeet(hero))/(28*k))<=1;
}
function mazeHeroDistance(ax,ay,bx=ax,by=ay){
 return mazeBodyDistance(hero.x,hero.y,arenaHalfHeight()-arenaBodyRadius(),ax,ay,bx,by);
}
function barbieStreetPresent(){return !(typeof badAppleOpening==='function'&&badAppleOpening())}
function mazeSegmentHitsDot(x1,y1,x2,y2){
 if(!barbieStreetPresent()||(typeof gauntletKissActive==='function'&&gauntletKissActive()))return false;
 const k=streetDepth(mazeDot);
 return mazeBodyDistance(mazeDot.x,streetY(mazeDot),56.25*k,x1,y1,x2,y2)<=MAZE_GIRL_HIT_RADIUS*k+8;
}
// Order by hand and hem height across both sheets. Skip the two-hand
// waistband pose, which would undo the one-handed lift.
const bomHundred=new Image();
bomHundred.src='assets/characters/girl/bonus-100.webp';
actionPoints.BomBonus=100;
score.BomBonus=0;
const mazeLiftPoses=[
 [mazeGirlSprite,0],[mazeGirlSprite,1],[liftSteps,1],
 [liftSteps,2],[mazeGirlSprite,2],[liftSteps,3],
 [liftSteps,4],[liftSteps,5],[mazeGirlSprite,5]
];
// The walking variant keeps its path and gait phase with the target in the run save.
const barbieWalkSheet=new Image();
barbieWalkSheet.src='assets/characters/girl/walk-right.webp?v=1';
const barbieFrameEnds=[160,260,420,520,680,780,940,1040];
function bomScene(now){
 Object.assign(mazeDot,{x:W*.16+320,worldX:W*.16+320,y:bcbWalkY(),walking:true,facing:1,stride:0,stage:0,
  lowerAt:0,hitCount:0,sequenceStart:now,rings:[],path:null});
}
function updateBarbieWalk(dt,now){
 const b=mazeDot;
 b.walking=true;
 // Patrol a broad sidewalk band around GS, inside both screen edges.
 // Latch the direction until she reaches the opposite end of the band:
 // small camera motions cannot make her alternate direction every frame.
 const reach=Math.max(165,Math.min(350,W*.35)),margin=Math.min(78,W*.16);
 const left=Math.max(margin,Math.min(W-2*margin,hero.x-reach));
 const right=Math.min(W-margin,Math.max(2*margin,hero.x+reach));
 const x=b.worldX-b.scroll;
 let dir=b.walkDirection===-1?-1:b.walkDirection===1?1:b.facing===-1?-1:1;
 if(x<=left)dir=1;
 else if(x>=right)dir=-1;
 b.walkDirection=dir;
 // Walk at the original pace on screen; catch up gently when scrolled
 // behind (or ahead of) GS. The maximum exceeds GS's normal run speed.
 const outside=dir>0?Math.max(0,left-x):Math.max(0,x-right);
 const speed=96+Math.min(174,outside*1.65);
 const old=Number.isFinite(b.walkVelocity)?b.walkVelocity:0;
 // Brake to zero before reversing. Facing follows actual world movement,
 // never just the screen projection or a leftover reveal-facing value.
 const target=old*dir<0?0:dir*speed;
 const change=Math.max(0,dt)*480;
 const velocity=old+Math.sign(target-old)*Math.min(Math.abs(target-old),change);
 const delta=(old+velocity)*.5*Math.max(0,dt);
 const next=Math.max(0,b.worldX+delta),travel=next-b.worldX;
 b.walkVelocity=next===0&&velocity<0?0:velocity;
 b.worldX=next;b.x=next-b.scroll;
 if(Math.abs(travel)>1e-6)b.facing=travel<0?-1:1;
 else if(Math.abs(velocity)<1e-6)b.facing=dir;
 b.stride=((b.stride||0)+Math.abs(travel)*8)%1040;
}
// Enemy x + camera scroll is the persistent street coordinate, including
// when the actor is outside the viewport. Shift cached steering points too.
function shiftBcbEnemies(dx){
 for(const a of mazeEnemyActors()){
  a.x-=dx;
  const plan=mazePlans.get(a);
  if(!plan)continue;
  for(const p of new Set([plan,plan.sample,plan.target,plan.avoid])){
   if(p&&p!==hero&&p!==a&&Number.isFinite(p.x))p.x-=dx;
  }
 }
}
// Reserve space only when the joystick actually overlaps the street.
function stickClearance(){
 if(!joystick.offsetWidth)return 0;
 const pad=joystick.getBoundingClientRect(),field=canvas.getBoundingClientRect();
 if(!pad.width||!field.width||!field.height||pad.right<=field.left||
    pad.left>=field.left+field.width/2||pad.top>=field.bottom||pad.bottom<=field.top)return 0;
 const top=(pad.top-field.top)*H/field.height;
 const right=(pad.right-field.left)*W/field.width;
 // Ease the camera over before the player's feet reach the top of the pad.
 const t=Math.min(1,Math.max(0,(streetFeet(hero)-top+108)/100));
 return Math.min(W*.48,right+64*streetDepth(hero))*t*t*(3-2*t);
}
function scrollBom(oldX){
 if(typeof badAppleArenaLocked==='function'&&badAppleArenaLocked())return;
 if(typeof recordCameraLocked==='function'&&recordCameraLocked())return;
 if(typeof youboughtCameraLocked==='function'&&youboughtCameraLocked())return;
 if(typeof roadCarLocked==='function'&&roadCarLocked())return;
 if(typeof sumonsterLocked==='function'&&sumonsterLocked())return;
 if(typeof gauntletLocked==='function'&&gauntletLocked())return;
 if(typeof streetDefenseActive==='function'&&streetDefenseActive())return;
 const b=mazeDot;
 // Follow either edge of a central window, independently of Barbie.
 const dx=hero.x-oldX;
 if(dx){
  const dir=Math.sign(dx);
  if(mazeWave.runDir&&dir!==mazeWave.runDir)mazeWave.turned=true;
  mazeWave.runDir=dir;
 }
 const safe=stickClearance();
 const leftBoundary=typeof badAppleOpening==='function'&&badAppleOpening()?BAD_APPLE_LEFT_EDGE:27;
 const follow=bcbProtected()?0:dx>0?Math.min(dx,Math.max(0,hero.x-.60*W)):
  Math.max(dx,Math.min(0,-b.scroll),Math.min(0,hero.x-.34*W));
 // Look beyond the first storefront without moving the world's left boundary.
 let d=Math.min(hero.x-safe,Math.max(follow,-b.scroll-Math.max(0,safe-leftBoundary)));
 if(typeof factoryCameraDelta==='function')d=factoryCameraDelta(d,dx);
 if(typeof gauntletPastClosed==='function'&&gauntletPastClosed())d=Math.max(0,d);
 if(!d){
  if(dx)bcbCounterattack(dx,gameNow());
  return;
 }
 hero.x-=d;
 b.scroll+=d;
 b.x=b.worldX-b.scroll;
 shiftBcbEnemies(d);
 if(typeof shiftRoadCarCamera==='function')shiftRoadCarCamera(d);
 // Use GS's actual travel, not the joystick-clearance camera correction.
 if(dx)bcbCounterattack(dx,gameNow());
 for(const a of [...notes,...robotBolts,...mazeGoblinSmokeShots,...bcbExtraPairs().flatMap(e=>[...e.robotBolts,...e.mazeGoblinSmokeShots]),...spiderBursts,robotBurst,goblinBurst,...pointAwards]){
  if(!a)continue;
  if(Number.isFinite(a.x))a.x-=d;
  if(Number.isFinite(a.startX))a.startX-=d;
  if(Number.isFinite(a.targetX))a.targetX-=d;
 }
}
// The sidewalk meets the shop thresholds here. Each facade is a separate
// 5:2 asset. Append a slug to expand the street without changing the renderer.
const BCB_SHOP_HEIGHT=270,BCB_SHOP_WIDTH=675;
// Sidewalk occupies the first 12% of the street. Walking shoes sit 85px below center.
function bcbMinY(a){return BCB_SHOP_HEIGHT+5-(a.nextShot!=null?40*arenaRobotScale(a):a===goblin?49*MAZE_GOBLIN_SCALE:19)}
function bcbWalkY(){return BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.06-85}
// Match 234 visible rows in a 256px walking frame to 342 in a 362px guitar frame.
function arenaHeroScale(){return mazeMode===WALK_SELECTION?1.145:MAZE_HERO_SCALE}
function arenaHalfHeight(){return frameHeight*SPRITE_SCALE*arenaHeroScale()/2}
function arenaBodyRadius(){return 19.5*arenaHeroScale()/MAZE_HERO_SCALE}
function arenaRobotScale(a){return MAZE_ROBOT_SCALE*(mazeMode===WALK_SELECTION?1.25:1)*robotBossGrowth(a)}
function arenaRobotRadius(a){return 45*arenaRobotScale(a)/MAZE_ROBOT_SCALE}
const bcbShopNames=['dive','arcade','films','burgers','music','records','chins'];
// The main scrolling game opts into the expanded shop pool; the boss arena keeps its original title pool.
if(document.getElementById('gameShell')?.hasAttribute('data-electronics-shop'))bcbShopNames.push('electronics','snacks','church');
const bcbShopArt=new Map();
function bcbShopOrder(seed,block){
 let state=(seed+Math.imul(block,0x9e3779b9))>>>0;
 const order=bcbShopNames.slice();
 for(let i=order.length-1;i>0;i--){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const j=Math.floor(state/4294967296*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 return order;
}
function bcbShopAt(seed,index){
 // The factory is a fixed opening landmark and a single later story insertion,
 // never part of the randomized storefront pool.
 if(typeof factoryIsShop==='function'&&factoryIsShop(index))return 'factory';
 const forced=(typeof sumonsterShopOverride==='function'?sumonsterShopOverride(index):null)||(typeof recordShopOverride==='function'?recordShopOverride(index):null);
 if(forced)return forced;
 const n=bcbShopNames.length,block=Math.floor(index/n),order=bcbShopOrder(seed,block);
 // The first electronics shop is a fixed story landmark. The other
 // storefronts still use their original randomized order.
 if(block===0&&typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled()){
  const electronics=order.indexOf('electronics');
  if(electronics>=0)[order[electronics],order[BAD_APPLE_SHOP_INDEX]]=[order[BAD_APPLE_SHOP_INDEX],order[electronics]];
 }
 if(block&&n>2&&order[0]===bcbShopOrder(seed,block-1)[n-1]){
  [order[0],order[1]]=[order[1],order[0]];
 }
 if(index<0){
  const first=bcbShopOrder(seed,0);
  return first[((index%n)+n)%n];
 }
 return order[index%n];
}
// Door rectangles in each 420 x 168 storefront. The first seven use the original atlas.
const bcbJambs=[[183,76,55,91],[186,76,49,91],[206,79,82,88],[189,82,39,85],[182,55,55,112],[285,79,42,88],[186,82,49,85],[184,55,51,113],[183,57,53,111],[177,54,55,114],[184,55,51,113]];
const bcbInteriors=new Image();
bcbInteriors.src='assets/scenery/shops/doors.webp';
const bcbExtraInteriors=new Map();
for(const name of bcbShopNames.slice(7)){
 const art=new Image();art.src='assets/scenery/shops/'+name+'-door.webp';
 bcbExtraInteriors.set(name,art);
}
function shopDoor(index){
 const seed=mazeDot.shopSeed??=Math.floor(Math.random()*4294967296);
 const name=bcbShopAt(seed,index),tile=name==='factory'?bcbJambs.length-1:bcbShopNames.indexOf(name);
 const [left,top,width,height]=bcbJambs[tile],k=BCB_SHOP_WIDTH/420;
 return {index,tile,x:index*BCB_SHOP_WIDTH+(left+width/2)*k-mazeDot.scroll,y:top*k,w:width*k,h:height*k};
}
function drawShopDoor(i,art,shopX,now){
 const event=(typeof factoryDoorEvent==='function'?factoryDoorEvent(i,now):null)||(typeof gauntletDoorEvent==='function'?gauntletDoorEvent(i,now):null)||(typeof sumonsterDoorEvent==='function'?sumonsterDoorEvent(i,now):null)||(typeof youboughtDoorEvent==='function'?youboughtDoorEvent(i,now):null)||(typeof recordDoorEvent==='function'?recordDoorEvent(i,now):null)||mazeWave?.doors?.find(d=>d.index===i)||(typeof badAppleDoorEvent==='function'?badAppleDoorEvent(i,now):null);
 if(!event)return;
 const t=now-event.start;
 if(event.jiggle!=null){
  const {tile,y,w,h}=shopDoor(i),[left,top,width,height]=bcbJambs[tile];
  const x=shopX+left*BCB_SHOP_WIDTH/420,u=art.naturalWidth/420,v=art.naturalHeight/168;
  // Shake the actual closed-door art inside its existing jamb.
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.drawImage(art,left*u,top*v,width*u,height*v,x+event.jiggle-4,y,w+8,h);
  ctx.restore();return;
 }
 const a=event.openness??Math.max(0,Math.min(1,t/390,(1100-t)/350));
 if(!a)return;
 const {tile,y,w,h}=shopDoor(i),[left,top,width,height]=bcbJambs[tile];
 const factory=tile===bcbJambs.length-1&&typeof factoryIsShop==='function'&&factoryIsShop(i);
 const separate=bcbExtraInteriors.get(bcbShopNames[tile]),interior=separate||bcbInteriors;
 if(!factory&&!interior.naturalWidth)return;
 const x=shopX+left*BCB_SHOP_WIDTH/420;
 const u=art.naturalWidth/420,v=art.naturalHeight/168;
 if(factory){
  // The factory is a portal of pure light, not a visible workshop interior.
  ctx.fillStyle='#fffef5';ctx.fillRect(x,y,w,h);
 }else if(separate)ctx.drawImage(interior,x,y,w,h);
 else ctx.drawImage(interior,tile%4*192+2,Math.floor(tile/4)*384+2,188,380,x,y,w,h);
 // Project the actual door panels onto their hinges as they swing inward.
 const span=w*Math.cos(a*Math.PI/2);
 const portal=factory?{x:x+span,y,w:Math.max(0,w-span),h,openness:a}:null;
 if(span<1)return portal;
 const pair=tile===2,hingeRight=tile===6;
 for(let j=0;j<(pair?2:1);j++){
  const part=pair ? .5 : 1,right=hingeRight||j===1;
  ctx.drawImage(art,(left+j*width*part)*u,top*v,width*part*u,height*v,
   right?x+w-span*part:x,y,span*part,h);
 }
 return portal;
}
// Render after the entire street background, so the light reaches the
// pavement without being covered by neighboring storefronts or road tiles.
function drawFactoryKingdomLight(p,now){
 if(!p||p.w<.15||p.openness<=0)return;
 const {x,y,w,h}=p,open=Math.max(0,Math.min(1,p.openness)),strength=Math.pow(open,.57);
 const cx=x+w*.5,cy=y+h*.49,bottom=y+h;
 const radius=h*(.65+1.12*strength),reach=h*(.85+1.6*strength);
 ctx.save();
 // Broad, soft white-gold bloom around the actual exposed door aperture.
 ctx.globalCompositeOperation='screen';
 const bloom=ctx.createRadialGradient(cx,cy,Math.min(w*.15,8),cx,cy,radius);
 bloom.addColorStop(0,'rgba(255,255,249,.94)');bloom.addColorStop(.20,'rgba(255,248,209,.53)');
 bloom.addColorStop(.45,'rgba(255,228,149,.21)');bloom.addColorStop(1,'rgba(255,215,120,0)');
 ctx.globalAlpha=strength;ctx.fillStyle=bloom;ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
 // A pool of illumination on the sidewalk and road, in perspective.
 ctx.save();ctx.translate(cx,bottom+reach*.19);ctx.scale(1,.43);
 const floor=ctx.createRadialGradient(0,0,0,0,0,reach*.77);
 floor.addColorStop(0,'rgba(255,253,224,.65)');floor.addColorStop(.33,'rgba(255,238,171,.36)');floor.addColorStop(1,'rgba(255,230,146,0)');
 ctx.fillStyle=floor;ctx.fillRect(-reach,-reach,reach*2,reach*2);ctx.restore();
 // Long, tapered volumetric rays. Slow angular drift, no flash/strobe.
 const rays=[[-2.9,.09,.78],[-2.44,.12,1],[-1.91,.08,.85],[-1.38,.11,.94],[-.82,.095,.98],[-.29,.11,.94],[.22,.09,1],[.72,.13,.95],[1.17,.075,.8],[1.64,.10,1],[2.14,.12,.88],[2.67,.08,.9]];
 for(let i=0;i<rays.length;i++){
  const [base,width,length]=rays[i],angle=base+Math.sin(now*.00044+i*1.7)*.025,dist=reach*length;
  const ex=cx+Math.cos(angle)*dist,ey=cy+Math.sin(angle)*dist;
  const beam=ctx.createLinearGradient(cx,cy,ex,ey);
  beam.addColorStop(0,'rgba(255,255,250,.92)');beam.addColorStop(.25,'rgba(255,251,221,.44)');beam.addColorStop(.7,'rgba(255,241,188,.13)');beam.addColorStop(1,'rgba(255,235,174,0)');
  // Narrow at the doorway, broadening outward into a cone.
  ctx.fillStyle=beam;ctx.globalAlpha=strength*(i%3===0?.85:.61);
  ctx.beginPath();ctx.moveTo(cx-Math.sin(angle)*Math.min(w*.12,5),cy+Math.cos(angle)*Math.min(w*.12,5));
  ctx.lineTo(cx+Math.cos(angle-width)*dist,cy+Math.sin(angle-width)*dist);
  ctx.lineTo(cx+Math.cos(angle+width)*dist,cy+Math.sin(angle+width)*dist);
  ctx.lineTo(cx+Math.sin(angle)*Math.min(w*.12,5),cy-Math.cos(angle)*Math.min(w*.12,5));ctx.closePath();ctx.fill();
 }
 // Restore an absolutely luminous white core after the scenery tint.
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 const core=ctx.createLinearGradient(x,y,x+w,y+h);
 core.addColorStop(0,'#fff');core.addColorStop(.52,'#fff');core.addColorStop(1,'#fff9da');
 ctx.fillStyle=core;ctx.shadowBlur=Math.min(24,18*strength);ctx.shadowColor='#fff1aa';
 ctx.fillRect(x,y,w,h);
 ctx.restore();
}
function requestDoor(kind,extra=false,direction=0){
 if(typeof gauntletSpawnsStopped==='function'&&gauntletSpawnsStopped())return false;
 if(typeof recordStoryEnabled==='function'&&recordStoryEnabled()&&!(typeof gauntletCombat==='function'&&gauntletCombat()))return false;
 if(bcbEnemySpawnsPaused()||bcbSpawnsLocked())return false;
 if(kind==='spider'&&typeof gauntletCombat==='function'&&gauntletCombat()&&
   spiders.filter(s=>!s.gauntletRetreat).length+[...(mazeWave.arrivals||[]),...(mazeWave.doors||[]).filter(d=>!d.done)].filter(d=>d.kind==='spider').length>=SPIDER_LIMIT)return false;
 if(bcbGentleStreet()&&!(typeof gauntletCombat==='function'&&gauntletCombat())){
  if(kind!=='spider'||extra||spiders.length||
   [...(mazeWave.arrivals||[]),...(mazeWave.doors||[]).filter(d=>!d.done)].some(d=>d.kind==='spider'))return false;
 }
 const queue=mazeWave.arrivals??=[];
 const count=[...queue,...(mazeWave.doors||[]).filter(d=>!d.done)].filter(q=>q.kind===kind&&q.extra===extra).length;
 const heavy=extra?bcbExtras()?.[kind]:kind==='robot'?robot:goblin;
 const current=kind==='spider'?spiders.filter(s=>!!s.reinforcement===extra).length:Number(!!heavy);
 if(current+count>=(kind==='spider'?SPIDER_LIMIT:1))return false;
 queue.push({kind,extra,direction});
 return true;
}
function stepDoors(now){
 if(typeof gauntletSpawnsStopped==='function'&&gauntletSpawnsStopped())return;
 if(bcbEnemySpawnsPaused()||bcbSpawnsLocked())return;
 clearLegacyCounterattackDoors();
 const w=mazeWave,queue=w.arrivals??=[];
 w.doors=(w.doors||[]).filter(d=>now-d.start<1100);
 for(const d of w.doors){
  if(d.done||now-d.start<400)continue;
  d.done=true;
  if(typeof factoryIsShop==='function'&&factoryIsShop(d.index)){requestDoor(d.kind,d.extra,d.direction);continue}
  const {x}=shopDoor(d.index),{kind,extra}=d;
  const y=BCB_SHOP_HEIGHT+10-(kind==='robot'?40*arenaRobotScale():kind==='goblin'?49*MAZE_GOBLIN_SCALE:18);
  if(Math.hypot(hero.x-x,hero.y-y)<135||mazeEnemyActors().some(a=>Math.hypot(a.x-x,a.y-y)<90)){
   requestDoor(kind,extra,d.direction);continue;
  }
  const point={x,y,reinforcement:extra};
  if(kind==='spider'){
   const before=spiders.length;spawnSpider(x,y,extra);
   if(spiders.length>before)Object.assign(spiders[before],point,{radius:39.375});
  }else{
   const enter=()=>{
    if(kind==='robot'&&!robot){spawnRobot(now);Object.assign(robot,point)}
    if(kind==='goblin'&&!goblin){spawnGoblin(now);Object.assign(goblin,point);mazeNextSmokeAt=now+1800}
   };
   if(extra)withBcbPair(bcbExtras(),enter);else enter();
  }
 }
 if(!queue.length||now<(w.nextDoor||0))return;
 const first=Math.max(0,Math.floor(mazeDot.scroll/BCB_SHOP_WIDTH)-1);
 const candidates=[];
 for(let i=first;i<=Math.ceil((mazeDot.scroll+W)/BCB_SHOP_WIDTH)+1;i++){
  if(typeof factoryIsShop==='function'&&factoryIsShop(i))continue;
  const {x}=shopDoor(i);
  if(w.doors.some(d=>d.index===i)||Math.hypot(hero.x-x,hero.y-245)<155)continue;
  if(mazeEnemyActors().some(a=>Math.hypot(a.x-x,a.y-245)<105))continue;
  candidates.push({index:i,x});
 }
 for(let j=0;j<queue.length;j++){
  const q=queue[j],choices=[];
  for(const {index,x} of candidates){
   const outside=Math.max(0,50-x,x-W+50);
   const cost=outside*5+(q.direction&&q.direction*(x-hero.x)<0?1300:0)+Math.random()*80;
   choices.push({index,cost});
  }
  if(!choices.length)continue;
  const {index}=choices.sort((a,b)=>a.cost-b.cost)[0];
  w.doors.push({...queue.splice(j,1)[0],index,start:now});
  w.nextDoor=now+1120;return;
 }
}

function drawBcbShops(){
 const seed=mazeDot.shopSeed??=Math.floor(Math.random()*4294967296);
 const scroll=Math.round(mazeDot.scroll*1.5)/1.5;
 const first=Math.floor(scroll/BCB_SHOP_WIDTH),portals=[];
 ctx.save();
 ctx.fillStyle='#392936';ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 // Prefetch a neighbor on either side for direction changes.
 for(let i=Math.max(-1,first-1);i<=Math.ceil((scroll+W)/BCB_SHOP_WIDTH);i++){
  const name=bcbShopAt(seed,i);
  let art=bcbShopArt.get(name);
  if(!art){
   art=new Image();art.src='assets/scenery/shops/'+name+'.webp'+(name==='burgers'?'?v=soda2':'');
   bcbShopArt.set(name,art);
  }
  const x=i*BCB_SHOP_WIDTH-scroll;
  if(x>=W||x+BCB_SHOP_WIDTH<=0||!art.naturalWidth)continue;
  ctx.drawImage(art,x,0,BCB_SHOP_WIDTH,BCB_SHOP_HEIGHT);
  const portal=drawShopDoor(i,art,x,gameNow());if(portal)portals.push(portal);
 }
 const shade=ctx.createLinearGradient(0,0,0,BCB_SHOP_HEIGHT);
 shade.addColorStop(0,'rgba(40,23,56,.06)');
 shade.addColorStop(.45,'rgba(40,23,56,.13)');
 shade.addColorStop(1,'rgba(30,16,41,.34)');
 ctx.fillStyle=shade;ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 ctx.restore();return portals;
}
const bcbStreet=new Image();
// Brighten the opaque street once, leaving sprite colors and the HUD untouched.
let bcbRoadTexture;
bcbStreet.onload=()=>{
 const tile=document.createElement('canvas');
 tile.width=bcbStreet.naturalWidth;tile.height=bcbStreet.naturalHeight;
 const paint=tile.getContext('2d');
 paint.drawImage(bcbStreet,0,0);
 paint.globalCompositeOperation='lighter';
 paint.globalAlpha=.5;
 paint.drawImage(bcbStreet,0,0);
 bcbRoadTexture=tile;
};
bcbStreet.src='assets/scenery/bcb-street.webp';
function drawBomField(){
 const horizon=BCB_SHOP_HEIGHT;
 const height=H-horizon;
 const portals=drawBcbShops();
 if(!bcbStreet.naturalWidth){
  ctx.drawImage(ground,0,horizon,W,height);
  for(const p of portals)drawFactoryKingdomLight(p,gameNow());
  return;
 }
 // The street is on the same plane as the cast. Anchor every tile to
 // world distance, including when reversing or changing viewport width.
 const width=height*3;
 const offset=(mazeDot.scroll%width+width)%width;
 ctx.save();
 // Snap only the camera, never individual tile edges, to the backing pixels.
 const start=-Math.round(offset*1.5)/1.5;
 for(let x=start;x<W;x+=width){
  ctx.drawImage(bcbRoadTexture||bcbStreet,x,horizon,width,height);
 }
 const shade=ctx.createLinearGradient(0,horizon,0,H);
 shade.addColorStop(0,'rgba(12,8,23,.52)');
 shade.addColorStop(.19,'rgba(25,15,35,.09)');
 shade.addColorStop(.55,'rgba(25,15,35,0)');
 shade.addColorStop(1,'rgba(33,12,28,.12)');
 ctx.fillStyle=shade;ctx.fillRect(0,horizon,W,height);
 ctx.restore();
 for(const p of portals)drawFactoryKingdomLight(p,gameNow());
}
function bomPulse(now,damage){
 if(typeof gauntletCombat==='function'&&gauntletCombat())gauntletDamageApple(now,damage);
 for(const s of [...spiders]){
  // The suspended record-shop guardian is a direct-note challenge.
  // Partial Breast Defense pulses still hit all ordinary spiders.
  if(s.recordSuspended)continue;
  s.hp=Math.max(0,s.hp-damage);showSpiderHitPose(s,now);
  if(!s.hp)burstSpider(s,now);
 }
 bomHeavyPulse(now,damage);
 withBcbExtras(()=>bomHeavyPulse(now,damage));
}
function chargeYouBoughtFromBreast(a,now){
 if(!isYouBoughtRobot(a))return false;
 if(robotBossGrowth(a)<YOUBOUGHT_MAX_SIZE){setYouBoughtBossSize(a,YOUBOUGHT_MAX_SIZE);showHeavyEnemyHitPose(a,now)}
 return true;
}
function bomHeavyPulse(now,damage){
 for(const a of [robot,goblin]){
  if(!a||a.sumonsterGoblin)continue;
  if(chargeYouBoughtFromBreast(a,now))continue; // Rings charge the boss, never remove HP.
  a.hits=Math.max(0,a.hits-damage);showHeavyEnemyHitPose(a,now);
  if(!a.hits){if(a===robot)hitRobot(now);else boomGoblin(now)}
 }
}
function drawBomRings(now){
 const b=mazeDot;
 // Retire old rings, including invalid or future-dated effects in a restored run.
 b.rings=(b.rings||[]).filter(p=>Number.isFinite(p.start)&&Number.isFinite(p.duration)&&now>=p.start&&now-p.start<p.duration);
 for(const p of b.rings){
  const {x,y,gap,r,t}=mazeAuraGeometry(now,p);
  ctx.save();ctx.globalAlpha=(1-t*t)*.78;
  for(const sign of [-1,1])drawGameRing(ctx,'white',x+sign*gap,y,r);
  ctx.restore();
 }
}
function stopBarbieWalk(){
 mazeDot.walking=false;mazeDot.path=null;mazeDot.stride=0;delete mazeDot.walkVelocity;delete mazeDot.walkDirection;
}
function drawBarbieWalk(){
 const b=mazeDot,frame=barbieFrameEnds.findIndex(end=>b.stride<end);
 const w=barbieWalkSheet.naturalWidth/4,h=barbieWalkSheet.naturalHeight/2;
 ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.facing,1);
 ctx.drawImage(barbieWalkSheet,(frame%4)*w,Math.floor(frame/4)*h,w,h,-69,-88,138,184);
 ctx.restore();
}
function resizeWalkingTarget(ratio){
 if(mazeMode!==WALK_SELECTION)return;
 const b=mazeDot;
 const playerWorldX=b.scroll+hero.x;
 if(typeof gauntletPastClosed==='function'&&gauntletPastClosed()){
  // Resizing must not reveal the part of the street already left behind.
  const nextScroll=Math.max(b.scroll,playerWorldX-Math.max(27,Math.min(W-27,hero.x*ratio)));
  shiftBcbEnemies(nextScroll-b.scroll);b.scroll=nextScroll;
  hero.x=Math.max(27,Math.min(W-27,playerWorldX-b.scroll));
 }else{
  hero.x=Math.min(hero.x*ratio,playerWorldX,W-27);
  shiftBcbEnemies(playerWorldX-hero.x-b.scroll);
  b.scroll=playerWorldX-hero.x;
 }
 b.x=b.worldX-b.scroll;
}
// Opaque bounds in each 512px pose, measured from crown to sole.
function revealBox(sheet,frame){
 if(mazeMode!==WALK_SELECTION)return {width:92*1.90125,height:92*1.90125,dy:0};
 const [top,sole]=(sheet===liftSteps?
  [[10,503],[10,503],[10,502],[10,502],[9,502],[9,502]]:
  [[10,503],[10,503],[9,501],[10,501],[8,503],[8,502]])[frame];
 const height=512*CROSS_HEIGHT/(sole-top);
 return {width:height*1.07,height,dy:streetOffset(mazeDot)-(sole-256)*height/512};
}
function drawMazeGirl(now){
 if(mazeMode===WALK_SELECTION&&mazeDot.crossing&&depthSheet.naturalWidth){
  drawDepthStep(ctx,mazeDot.crossing==='back',mazeDot.walkStep||0,mazeDot.x,streetFeet(mazeDot),CROSS_HEIGHT);
  return;
 }
 if(mazeMode===WALK_SELECTION&&mazeDot.walking&&barbieWalkSheet.naturalWidth){drawBarbieWalk();return}
 const win=now<mazeDot.boomUntil;
 let [sheet,frame]=mazeLiftPoses[win?8:Math.min(7,mazeDot.stage)];
 if(sheet===liftSteps&&!sheet.naturalWidth){
  sheet=mazeGirlSprite;
  frame=mazeDot.stage<4?1:mazeDot.stage<6?2:3;
 }
 if(sheet.complete&&sheet.naturalWidth){
  const fw=sheet.naturalWidth/2,fh=sheet.naturalHeight/3;
  const sx=(frame%2)*fw,sy=Math.floor(frame/2)*fh;
  ctx.save();ctx.translate(mazeDot.x,mazeDot.y);
  const box=revealBox(sheet,frame);
  if(mazeMode===WALK_SELECTION){
   ctx.save();ctx.translate(0,streetOffset(mazeDot));drawDepthShadow(ctx,CROSS_HEIGHT);ctx.restore();
  }
  ctx.translate(0,box.dy);
  ctx.drawImage(sheet,sx,sy,fw,fh,-box.width/2,-box.height/2,box.width,box.height);
  if(win){
   // Anchor the burst to the chest in the original 512px victory frame.
   ctx.translate((262/512-.5)*box.width,(144/512-.5)*box.height);
   ctx.scale(box.height/92,box.height/92);
   // Midpoint of the two zero centers is 54.6% across the artwork.
   if(bomHundred.naturalWidth){
    ctx.drawImage(bomHundred,-.546*32,-8.2,32,16);
    ctx.restore();return;
   }
   ctx.beginPath();
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,r=i%2 ? .79 : 1;
    ctx.lineTo(Math.cos(a)*13*r,Math.sin(a)*6.7*r);
   }
   ctx.closePath();ctx.lineJoin='round';ctx.lineWidth=.85;
   ctx.strokeStyle='#55251c';ctx.fillStyle='#ffe477';ctx.fill();ctx.stroke();
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.font='900 4.8px Arial,sans-serif';ctx.fillStyle='#a52210';
   ctx.fillText('BOOM!',0,-2.1,16);
   ctx.font='900 5px Arial,sans-serif';ctx.fillStyle='#261510';
   ctx.fillText('100',0,2.25,15);
  }
  ctx.restore();
 }
}

function mazeDraw(){
 ctx.save();
 if(mazeMode===WALK_SELECTION)drawBomField();
 else{ctx.fillStyle='#d9d0b8';ctx.fillRect(0,0,W,H)}
 // Distinct block obstacles leave broad, open routes around the arena.
 for(const [px,py,w,h] of mazeWalls){
  ctx.fillStyle='#202a30';ctx.fillRect(px,py,w,h);
  ctx.fillStyle='#29353d';ctx.fillRect(px+2,py+2,w-4,h-4);
  ctx.fillStyle='#3e4d55';ctx.fillRect(px+4,py+3,w-8,3);
 }
 const now=gameNow();
 if(mazeMode!==WALK_SELECTION){drawMazeGirl(now);drawMazeAura(now)}
 ctx.restore();
}

drawFieldBackground=function(now){
 if(!mazeActive)return mazeOriginal.drawFieldBackground(now);
 // Start with an empty, full-size backing store. Translucent scenery and
 // sweep effects must never accumulate pixels from a previous frame.
 ctx.setTransform(1,0,0,1,0,0);
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.shadowBlur=0;ctx.shadowColor='transparent';ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.filter='none';
 ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.setTransform(1.5,0,0,1.5,0,0);
 mazeDraw();
};
muzzlePoint=function(){
 const p=mazeOriginal.muzzlePoint();
 if(!mazeActive)return p;
 const x=hero.x+(p.x-hero.x)*arenaHeroScale(),y=hero.y+arenaHalfHeight()-2+(p.y-hero.y)*arenaHeroScale();
 return mazeTraceClear(hero.x,hero.y,x,y)?streetPoint(hero,x,y):{x:hero.x,y:streetY(hero)};
};
move=function(dt){
 if(!mazeActive)return mazeOriginal.move(dt);
 if(playerDead||(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())){hero.phase=0;return}
 if(typeof gauntletCutscene==='function'&&gauntletCutscene())return;
 if(typeof streetDefenseActive==='function'&&streetDefenseActive()&&!(typeof streetDefenseAllowsMove==='function'&&streetDefenseAllowsMove())){hero.phase=0;return}
 if(typeof recordCutsceneActive==='function'&&recordCutsceneActive())return;
 if(typeof youboughtCutsceneActive==='function'&&youboughtCutsceneActive())return;
 if((typeof badAppleControlsLocked==='function'&&badAppleControlsLocked())||mazeWave?.childEvacuation){hero.phase=0;return}
 const target=aim();
 if(target===null){
  if(mazeMode===WALK_SELECTION)scrollBom(hero.x);
  hero.phase=0;
  if(touchAimPointer!==null&&mouseFirePoint)facePoint(mouseFirePoint);
  return;
 }
 const diff=Math.atan2(Math.sin(target-hero.yaw),Math.cos(target-hero.yaw));
 hero.yaw+=diff*Math.min(1,dt*19);
 const strength=Math.hypot(joystickMove.x,joystickMove.y)||1,step=215*dt*strength;
 const startEdge=typeof badAppleOpening==='function'&&badAppleOpening()?BAD_APPLE_LEFT_EDGE:27;
 const locked=(typeof badAppleArenaLocked==='function'&&badAppleArenaLocked())||(typeof recordCameraLocked==='function'&&recordCameraLocked())||(typeof youboughtCameraLocked==='function'&&youboughtCameraLocked())||(typeof roadCarLocked==='function'&&roadCarLocked())||(typeof sumonsterLocked==='function'&&sumonsterLocked())||(typeof gauntletLocked==='function'&&gauntletLocked());
 const pastClosed=typeof gauntletPastClosed==='function'&&gauntletPastClosed();
 const leftEdge=mazeMode===WALK_SELECTION&&!locked&&!pastClosed?startEdge-Math.min(0,mazeDot.scroll):27;
 const gate=typeof badAppleIntroGateX==='function'?badAppleIntroGateX():Infinity;
 const rightEdge=mazeMode===WALK_SELECTION?Math.max(leftEdge,Math.min(W-27,gate-mazeDot.scroll)):W-27;
 const oldX=hero.x,oldY=hero.y,nx=Math.max(leftEdge,Math.min(rightEdge,hero.x+hero.dx*step)),ny=Math.max(mazeMode===WALK_SELECTION?BCB_SHOP_HEIGHT+6-arenaHalfHeight():arenaHalfHeight(),Math.min(H-arenaHalfHeight(),hero.y+hero.dy*step));
 const safeY=typeof sumPlayerFloorY==='function'?Math.max(ny,sumPlayerFloorY(nx)):ny;
 if(mazeCanOccupy(nx,safeY,MAZE_PLAYER_RADIUS)){hero.x=nx;hero.y=safeY}
 else{
  if(mazeCanOccupy(nx,hero.y,MAZE_PLAYER_RADIUS))hero.x=nx;
  if(mazeCanOccupy(hero.x,safeY,MAZE_PLAYER_RADIUS))hero.y=safeY;
 }
 const distance=Math.hypot(hero.x-oldX,hero.y-oldY);
 hero.phase=distance?hero.phase+distance*15/215:0;
 if(mazeMode===WALK_SELECTION)scrollBom(oldX);
 if(touchAimPointer!==null&&mouseFirePoint)facePoint(mouseFirePoint);
};
updateSpider=function(dt,now){if(!mazeActive)return mazeOriginal.updateSpider(dt,now);
 if((typeof streetDefenseActive==='function'&&streetDefenseActive())||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful())){updateRecordBurstEffects(dt,now);return}
 if(typeof factoryUpdateSpiders==='function'&&factoryUpdateSpiders(dt,now))return;
 if(typeof updateRecordSpiders==='function'&&updateRecordSpiders(dt,now))return;
 const old=new Map(spiders.map(s=>[s,{x:s.x,y:s.y}]));
 mazeOriginal.updateSpider(dt,now);
 for(const s of [...spiders]){const p=old.get(s);if(p){s.x=p.x;s.y=p.y}else{const c=mazeNearestOpenCell(s.x,s.y),q=mazeCellCenter(c.x,c.y);s.x=q.x;s.y=q.y}if(typeof gauntletRetreatSpider==='function'&&gauntletRetreatSpider(s,dt))continue;mazeMoveActor(s,dt,86);s.radius=39.375}
};
// Keep the assignment while running so the retreating Goblin cannot
// resume pursuit just because the camera moved past him.
function bcbHoldBack(){
 if((typeof factoryActive==='function'&&factoryActive())||(typeof gauntletCombat==='function'&&gauntletCombat())){if(goblin)goblin.retreat=false;return}
 const other=bcbExtras()?.goblin;
 if(!other||!goblin){
  if(other)other.retreat=false;
  if(goblin)goblin.retreat=false;
  mazeWave.turned=false;
  return;
 }
 const dist=a=>Math.hypot(a.x-hero.x,a.y-hero.y);
 const visible=a=>a.x>=0&&a.x<=W;
 let reserve=goblin.retreat?goblin:other.retreat?other:null;
 if(!reserve||mazeWave.turned){
  const toward=reserve&&mazeWave.turned&&(reserve.x-hero.x)*mazeWave.runDir>0;
  if(toward)reserve=reserve===other?goblin:other;
  else if(visible(goblin)!==visible(other))reserve=visible(goblin)?other:goblin;
  else reserve=dist(goblin)>dist(other)?goblin:other;
 }
 mazeWave.turned=false;
 for(const a of [goblin,other])a.retreat=a===reserve;
}
function retreatGoblin(dt,now){
 mazeNextSmokeAt=now+1400;
 mazePlans.delete(goblin);
 const {x,y}=goblin;
 goblin.walking=false;
 if(playerDead||x<-85||x>W+85)return;
 const step=115*dt,dir=x<hero.x?-1:1;
 for(const slope of [0,1,-1]){
  const dx=dir*step/Math.hypot(1,slope),nx=x+dx,ny=y+slope*Math.abs(dx);
  if(!mazeCanEnemyOccupy(goblin,nx,ny))continue;
  goblin.x=nx;goblin.y=ny;goblin.walking=true;
  advanceEnemyWalk(goblin,x,y);break;
 }
}
updateGoblin=function(dt,now){if(!mazeActive)return mazeOriginal.updateGoblin(dt,now);
 if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return;
 if((typeof streetDefenseActive==='function'&&streetDefenseActive())||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful()))return;
 if(typeof sumonsterLocked==='function'&&sumonsterLocked())return;
 if(!roundWon&&!goblin&&goblinRespawnAt&&now>=goblinRespawnAt){
  const point=mazeRespawnPoint();
  if(!point){goblinRespawnAt=now+250;return}
  spawnGoblin(now);Object.assign(goblin,point);goblinRespawnAt=0;
 }
 if(mazeMode===WALK_SELECTION){
  if(!bcbOriginals)bcbHoldBack();
  if(goblin?.retreat){retreatGoblin(dt,now);return}
 }
 const old=goblin?{x:goblin.x,y:goblin.y}:null,spiderStart=spiders.length;
 mazeOriginal.updateGoblin(dt,now);
 if(!goblin)return;

 if(old){goblin.x=old.x;goblin.y=old.y}else{const c=mazeNearestOpenCell(goblin.x,goblin.y),p=mazeCellCenter(c.x,c.y);goblin.x=p.x;goblin.y=p.y}
 const gauntlet=mazeMode===WALK_SELECTION&&typeof gauntletCombat==='function'&&gauntletCombat();
 if(gauntlet){
  if(typeof factoryAssaultActive==='function'&&factoryAssaultActive())factoryAssaultMove(goblin,dt,now);
  else if(!(typeof factoryActive==='function'&&factoryActive()))gauntletMeleeStep(goblin,dt,132,now);
 }else mazeMoveActorTo(goblin,hero,dt,74);
 const dropX=goblin.x-33,dropY=goblin.y+32;
 for(let i=spiderStart;i<spiders.length;i++){spiders[i].radius=39.375;spiders[i].x=dropX;spiders[i].y=dropY}
};
updateGoblinEffects=function(dt,now){if(!mazeActive)return mazeOriginal.updateGoblinEffects(dt,now);
 updateMazeGoblinSmoke(dt,now);
 mazeOriginal.updateGoblinEffects(dt,now);
};
function mazeGoblinMouth(){
 const mouth=goblinMouth(),scale=MAZE_GOBLIN_SCALE;
 return streetPoint(goblin,goblin.x+(mouth.x-goblin.x)*scale,goblin.y+(mouth.y-goblin.y)*scale);
}
function updateMazeGoblinSmoke(dt,now){
 if(!mazeActive||playerDead||(typeof streetDefenseActive==='function'&&streetDefenseActive())||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful()))return;
 if(goblin&&!goblin.retreat&&!(goblin.sumonsterGoblin&&typeof sumGoblinCanFire==='function'&&!sumGoblinCanFire(now))&&now>=mazeNextSmokeAt&&!(typeof gauntletCanFire==='function'&&!gauntletCanFire('goblin'))){
  const origin=mazeGoblinMouth(),targetX=hero.x,targetY=streetY(hero);
  if(mazeTraceClear(goblin.x,goblin.y,origin.x,origin.y,13.5)&&mazeTraceClear(origin.x,origin.y,targetX,targetY,13.5)){
  const dx=targetX-origin.x,dy=targetY-origin.y,d=Math.hypot(dx,dy)||1;
  mazeGoblinSmokeShots.push({x:origin.x,y:origin.y,dx:dx/d,dy:dy/d,speed:goblin.sumonsterGoblin?330:275,radius:13.5,age:0});
  mazeNextSmokeAt=now+(typeof factoryAssaultActive==='function'&&factoryAssaultActive()?900:goblin.sumonsterGoblin?950+Math.random()*400:typeof gauntletCombat==='function'&&gauntletCombat()?1850:2500);if(typeof gauntletFired==='function')gauntletFired('goblin',now);
  }else mazeNextSmokeAt=now+120;
 }
 for(let i=mazeGoblinSmokeShots.length-1;i>=0;i--){
  const shot=mazeGoblinSmokeShots[i],x=shot.x,y=shot.y,step=shot.speed*dt;
  const nx=x+shot.dx*step,ny=y+shot.dy*step;
  shot.age+=dt;
  if(!mazeTraceClear(x,y,nx,ny,shot.radius)){mazeGoblinSmokeShots.splice(i,1);continue}
  if(arenaShotHits(x,y,nx,ny,shot.radius)){
   mazeGoblinSmokeShots.splice(i,1);
   if(bcbProtected()||now<nextSmokeDamageAt||(goblin?.sumonsterGoblin&&now<nextDamageAt))return;
   nextSmokeDamageAt=now+850;
   loseJoy();
   hurtUntil=now+850;nextDamageAt=now+1050;
   updateLifeDisplay();
   if(life===0&&!(goblin?.sumonsterGoblin&&typeof sumGoblinConsume==='function'&&sumGoblinConsume(now)))consumePlayer(now,true);
   return;
  }
  shot.x=nx;shot.y=ny;
  if(shot.age>4)mazeGoblinSmokeShots.splice(i,1);
 }
}
function drawGoblinSmokeShots(shots){
 const ready=mazeGoblinSmokeSprite.complete&&mazeGoblinSmokeSprite.naturalWidth>0;
 const fw=ready?mazeGoblinSmokeSprite.naturalWidth/2:0,fh=ready?mazeGoblinSmokeSprite.naturalHeight/2:0;
 for(const shot of shots){
  if(!ready)continue;
  const angle=Math.atan2(shot.dy,shot.dx),sideX=-shot.dy,sideY=shot.dx;
  for(let layer=2;layer>=0;layer--){
   const trail=layer*10.5,wave=Math.sin(shot.age*9+layer*2.1)*2.4;
   const x=shot.x-shot.dx*trail+sideX*wave,y=shot.y-shot.dy*trail+sideY*wave;
   const frame=Math.floor((shot.age*MAZE_GOBLIN_SMOKE_FPS+layer*1.35)%4);
   const size=layer===0?37.5:layer===1?30:22.5;
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.globalAlpha=layer===0?.76:layer===1?.48:.28;
   ctx.drawImage(mazeGoblinSmokeSprite,(frame%2)*fw,Math.floor(frame/2)*fh,fw,fh,-size/2,-size/2,size,size);
   ctx.restore();
  }
 }
}
drawHero=function(){if(!mazeActive)return mazeOriginal.drawHero();ctx.save();ctx.translate(hero.x,hero.y+arenaHalfHeight()-2);ctx.scale(arenaHeroScale(),arenaHeroScale());ctx.translate(-hero.x,-hero.y);mazeOriginal.drawHero();ctx.restore()};
function drawArenaSpider(s){
 ctx.save();ctx.translate(s.x,s.y);ctx.scale(MAZE_SPIDER_SCALE,MAZE_SPIDER_SCALE);
 ctx.translate(-s.x,-s.y);mazeOriginal.drawSpider([s]);ctx.restore();
}
drawSpider=function(){
 if(!mazeActive)return mazeOriginal.drawSpider();
 for(const s of spiders)drawArenaSpider(s);
};
function drawBcbEnemy(a,draw){
 const fade=typeof gauntletEnemyFade==='function'?gauntletEnemyFade(gameNow()):1;
 if(fade<=0)return;
 if(fade<1){const original=draw;draw=()=>{ctx.save();ctx.globalAlpha*=fade;original();ctx.restore()}}
 // Canvas clipping keeps the left exit opaque. Retain the right entrance fade.
 const edge=(W-a.x)/(a.nextShot!=null?1.25:1);
 if(edge>=72){draw();return}
 if(edge<=-70)return;
 const opacity=Math.min(1,Math.max(0,(edge+38)/110));
 const close=Math.max(0,Math.min(1,(180-Math.hypot(a.x-hero.x,a.y-hero.y))/90));
 const alpha=Math.max(close,opacity*opacity*(3-2*opacity));
 if(!alpha)return;
 ctx.save();ctx.globalAlpha*=alpha;draw();ctx.restore();
}
function drawBomCast(now){
 const factoryFinale=typeof factoryActive==='function'&&factoryActive();
 drawBcbRewardShadows();
 // Use stable floor contacts, not bobbing, recoil or raised arms.
 const cast=[];
 if(typeof gauntletPeaceful==='function'&&gauntletPeaceful()&&typeof drawStreetDiddlerPreview==='function')cast.push({feet:449,draw:()=>drawStreetDiddlerPreview(gauntletState(),now)});
 const trio=!factoryFinale&&typeof sumTrioView==='function'?sumTrioView(now):null;if(trio)cast.push({feet:BCB_SHOP_HEIGHT-1,draw:()=>drawSumTrio(trio)});
 const computer=!factoryFinale&&typeof sumComputerView==='function'?sumComputerView(now):null;if(computer)cast.push({feet:computer.feet,draw:()=>drawSumComputer(computer,now)});
 const car=typeof roadCarView==='function'?roadCarView(now):null;if(car)cast.push({feet:car.feet,draw:()=>drawRoadCar(car)});
 if(!factoryFinale&&typeof drawRecordWebAndHanging==='function')drawRecordWebAndHanging(now);
 const sax=!factoryFinale&&typeof recordSaxView==='function'?recordSaxView(now):null;
 if(sax)cast.push({feet:sax.feet,draw:()=>drawRecordSaxophone(sax,now)});
 if(!factoryFinale&&bcbMusicianStreetEnabled&&mazeActive&&mazeMode===WALK_SELECTION){
  const performers=visibleStreetMusicians(now);
  drawStreetMusicianShadows(performers);
  for(const a of performers)cast.push({feet:a.feet,draw:()=>drawStreetMusician(a,now)});
 }
 const gazer=typeof youboughtGazerView==='function'?youboughtGazerView(now):null;
 if(gazer&&youboughtGazerVisible(gazer)){
  drawYouBoughtGazerShadow(gazer);cast.push({feet:gazer.feet,draw:()=>drawYouBoughtGazer(gazer)});
 }
 const cyclist=typeof cyclistView==='function'?cyclistView(now):null;
 if(cyclist&&cyclistVisible(cyclist)){
  drawCyclistShadow(cyclist);
  cast.push({feet:cyclist.feet,draw:()=>drawCyclist(cyclist)});
 }
 const apple=typeof badAppleView==='function'?badAppleView(now):null;
 if(apple&&apple.x>=-apple.size&&apple.x<=W+apple.size){
  drawBadAppleShadow(apple);cast.push({feet:apple.feet,draw:()=>drawBadApple(apple,now)});
 }
 const add=(a,draw,sortFeet)=>{if(a)cast.push({a,feet:streetFeet(a),sortFeet,draw})};
 const retreat=typeof youboughtRetreatView==='function'?youboughtRetreatView():null;if(retreat)add(retreat,()=>drawYouBoughtRetreatRobot(retreat));
 const kiss=typeof gauntletKissView==='function'?gauntletKissView():null;
 const victory=kiss||(typeof badAppleVictoryView==='function'?badAppleVictoryView(now):null);
 if(victory?.visible&&!victory.pair)cast.push({feet:victory.feet,draw:()=>drawBadAppleVictory(victory,now)});
 const gsPhone=typeof badAppleZombieView==='function'?badAppleZombieView(now):null;
 if(gsPhone)cast.push({feet:gsPhone.feet,draw:()=>drawBadAppleZombie(gsPhone)});
 else if(!victory?.pair&&!(typeof factoryHideHero==='function'&&factoryHideHero()))add(hero,drawHero);
 for(const s of spiders)if(!s.recordSuspended)add(s,()=>drawBcbEnemy(s,()=>drawArenaSpider(s)));
 add(robot,()=>drawBcbEnemy(robot,drawRobot));
 add(goblin,()=>{ctx.save();if(goblin.sumonsterGoblin&&typeof sumonsterState==='function')ctx.globalAlpha*=sumonsterState()?.retreat?.alpha??1;drawBcbEnemy(goblin,drawGoblin);ctx.restore()});
 for(const e of bcbExtraPairs()){
  add(e.robot,()=>withBcbPair(e,()=>drawBcbEnemy(robot,drawRobot)));
  add(e.goblin,()=>withBcbPair(e,()=>drawBcbEnemy(goblin,drawGoblin)));
 }
 if(!kiss&&barbieStreetPresent()&&!bcbForegroundBarbie()&&mazeDot.x>=-100&&mazeDot.x<=W+100){
  // The second record-shop fight's observer is behind the ground cast.
  // Separate draw order from the actual feet anchor used by perspective.
  add(mazeDot,()=>drawMazeGirl(now),(factoryFinale||(typeof recordObserverActive==='function'&&recordObserverActive()))?BCB_SHOP_HEIGHT-15:undefined);
 }
 cast.sort((a,b)=>(a.sortFeet??a.feet)-(b.sortFeet??b.feet));
 for(const {a,feet,draw} of cast){
  if(!a){draw();continue}
  const k=streetDepth(a);
  ctx.save();ctx.translate(a.x,feet);ctx.scale(k,k);ctx.translate(-a.x,-feet);
  draw();ctx.restore();
 }
 // The kiss is foregrounded among the playing musicians so another sprite cannot obscure it.
 if(victory?.pair)drawBadAppleVictory(victory,now);
 if(victory&&!kiss&&typeof drawBadAppleVictoryLogo==='function')drawBadAppleVictoryLogo(victory,now);
 if(typeof drawBadAppleShots==='function')drawBadAppleShots(now);
 if(typeof drawBadAppleZaps==='function')drawBadAppleZaps(now);
 if(typeof drawCyclistReward==='function')drawCyclistReward(now);
 if(typeof drawYouBoughtEruption==='function')drawYouBoughtEruption(now);
 if(typeof drawRoadParticles==='function')drawRoadParticles();
 if(typeof drawGauntletEffects==='function')drawGauntletEffects();
 if(typeof drawMusicFactoryNotes==='function')drawMusicFactoryNotes(now);
 if(!factoryFinale&&typeof drawSumonsterEffects==='function')drawSumonsterEffects();
 if(typeof drawBadAppleIntroHint==='function')drawBadAppleIntroHint();
 drawMazeAura(now);
 if(!factoryFinale&&typeof drawBadAppleHealth==='function')drawBadAppleHealth();

}
drawRobot=function(){if(!mazeActive)return mazeOriginal.drawRobot();if(!robot)return;ctx.save();ctx.translate(robot.x,robot.y);ctx.scale(arenaRobotScale(robot),arenaRobotScale(robot));ctx.translate(-robot.x,-robot.y);mazeOriginal.drawRobot();ctx.restore()};
drawGoblin=function(){if(!mazeActive)return mazeOriginal.drawGoblin();if(!goblin)return;ctx.save();ctx.translate(goblin.x,goblin.y);ctx.scale(MAZE_GOBLIN_SCALE,MAZE_GOBLIN_SCALE);ctx.translate(-goblin.x,-goblin.y);mazeOriginal.drawGoblin();ctx.restore()};

// Heavy enemies plant their feet, telegraph, and commit to one punch.
// A hit is resolved at the strike, never merely because they enter range.
const GAUNTLET_HEAVY_WINDUP_MS=420,GAUNTLET_HEAVY_PUNCH_INTERVAL=1313;
function gauntletPunchFrozen(a,now){return !!a.gauntletPunch&&now<a.gauntletPunch.endAt}
function gauntletHeavyContact(a,isGoblin){
 return (isGoblin?goblinContact(a):robotContact(a))&&mazeTraceClear(hero.x,hero.y,a.x,a.y);
}
function applyStreetEnemyHit(attacker,now,kind){
 loseJoy();hurtUntil=now+850;nextDamageAt=now+1050;updateLifeDisplay();
 if(life!==0)return;
 if(kind==='goblin'){
  if(attacker===goblin)consumePlayer(now,true);
  else withBcbExtras(()=>{if(goblin!==attacker)return false;consumePlayer(now,true);return true});
  return;
 }
 if(kind==='spider'&&typeof beginRecordRescue==='function'&&beginRecordRescue(now,attacker))return;
 killPlayer(now,kind==='robot'?'youbot':'spider');
}
function updateGauntletGroundPunch(a,isGoblin,now,blocked){
 if(!a)return;
 const p=a.gauntletPunch;
 if(blocked||a.retreat){if(p)delete a.gauntletPunch;return}
 if(p){
  if(now>=p.endAt){delete a.gauntletPunch;return}
  if(!p.resolved&&now>=p.strikeAt){
   p.resolved=true;
   a.contactStrike={start:now,dx:p.dx,dy:p.dy};
   // The punch keeps its original facing and depth lane; GS can move
   // away or step behind the attacker during the windup.
   const facing=(hero.x-a.x)*p.dx>=-10*streetDepth(a);
   if(now>=nextDamageAt&&facing&&gauntletHeavyContact(a,isGoblin)){
    applyStreetEnemyHit(a,now,isGoblin?'goblin':'robot');
   }
  }
  return;
 }
 if(now<nextDamageAt||now<(a.nextGauntletPunchAt??0)||!gauntletHeavyContact(a,isGoblin))return;
 const dx=Math.sign(hero.x-a.x)||1,dy=Math.sign(hero.y-a.y)||0;
 a.gauntletPunch={start:now,strikeAt:now+GAUNTLET_HEAVY_WINDUP_MS,endAt:now+GAUNTLET_HEAVY_WINDUP_MS+ENEMY_CONTACT_STRIKE_MS,dx,dy,resolved:false};
 a.nextGauntletPunchAt=now+GAUNTLET_HEAVY_PUNCH_INTERVAL;
 a.walking=false;delete a.evade;mazePlans.delete(a);
}
checkEnemyContact=function(now){
 if(!mazeActive)return mazeOriginal.checkEnemyContact(now);
 const gauntlet=mazeMode===WALK_SELECTION&&typeof gauntletCombat==='function'&&gauntletCombat();
 const blocked=playerDead||bcbProtected()||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful());
 if(gauntlet){
  const pairs=bcbExtraPairs(),actors=[...new Set([robot,...pairs.map(e=>e.robot)].filter(Boolean))],goblins=[...new Set([goblin,...pairs.map(e=>e.goblin)].filter(Boolean))];
  for(const a of actors)updateGauntletGroundPunch(a,false,now,blocked||playerDead||bcbProtected());
  for(const a of goblins)updateGauntletGroundPunch(a,true,now,blocked||playerDead||bcbProtected());
 }
 if(blocked||playerDead||bcbProtected()||now<nextDamageAt)return;
 const heroCenterY=hero.y;
 const spiderTouch=spiders.find(s=>!s.gauntletRetreat&&!s.recordIngress&&!s.recordSuspended&&spiderContact(s));
 // Outside the Gauntlet preserve classic robot contact behavior.
 const robotTouch=!gauntlet&&[robot,...bcbExtraPairs().map(e=>e.robot)].find(a=>a&&robotContact(a));
 const attacker=robotTouch||spiderTouch;
 if(!attacker||!mazeTraceClear(hero.x,heroCenterY,attacker.x,attacker.y))return;
 attacker.contactStrike={start:now,dx:Math.sign(hero.x-attacker.x)||1,dy:Math.sign(heroCenterY-attacker.y)||0};
 applyStreetEnemyHit(attacker,now,attacker===robotTouch?'robot':'spider');
};

// Internal progression and the main game's collectible sweep rewards.
let mazeWave;
// The fixed Diddler arena and the other modes never opt into this system.
const bcbRewardsEnabled=gameShell.hasAttribute('data-sweep-rewards');
const bcbMusicianStreetEnabled=gameShell.hasAttribute('data-musician-street');
const bcbZeroEnemyPopulation=gameShell.getAttribute('data-enemy-population')==='0';
function bcbRewardMode(){return bcbRewardsEnabled&&mazeActive&&mazeMode===WALK_SELECTION}
// Enemy population is temporarily zero in the main musician street. Keep
// every combat routine and all original timing settings available to reuse.
function bcbGentleStreet(){
 return bcbZeroEnemyPopulation&&mazeActive&&mazeMode===WALK_SELECTION&&!!mazeWave?.appleIntro?.barbieUnlocked;
}
function bcbEnemySpawnsPaused(){return bcbZeroEnemyPopulation&&mazeActive&&mazeMode===WALK_SELECTION&&!bcbGentleStreet()}
function maintainGentleSpider(now){
 const w=mazeWave;
 // Exactly one live or arriving spider; escaped spiders still wrap around
 // through the existing world-space counterattack rule.
 const pending=[...(w.arrivals||[]),...(w.doors||[]).filter(d=>!d.done)].some(d=>d.kind==='spider');
 if(spiders.length||pending){w.gentleSpiderAt=null;w.gentleSpiderStarted=true;return}
 if(w.gentleSpiderAt==null){
  w.gentleSpiderAt=now+(w.gentleSpiderStarted?8000+Math.random()*4000:1200+Math.random()*1100);
 }
 if(now>=w.gentleSpiderAt&&requestDoor('spider'))w.gentleSpiderAt=null;
}
function clearPausedBcbEnemies(){
 if(!bcbEnemySpawnsPaused()||!mazeWave)return;
 spiders.length=0;robot=goblin=null;
 robotRespawnAt=goblinRespawnAt=0;mazeWave.nextDoor=mazeWave.nextSpiderAt=0;
 (mazeWave.arrivals??=[]).length=0;(mazeWave.doors??=[]).length=0;
 delete mazeWave.extra;
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 spiderBursts.length=0;robotBurst=goblinBurst=null;goblinEatenNotes.length=0;
}
function bcbSpawnsLocked(){
 return bcbRewardMode()&&!!(mazeWave?.sweepLoot||bcbProtected()||mazeDot.auraStart!=null);
}
function holdBcbSpawns(){
 if(!bcbRewardMode()||!mazeWave)return;
 if(typeof recordOneRoundActive==='function'&&recordOneRoundActive())delete mazeWave.sweepLoot;
 else mazeWave.sweepLoot??={items:[]};
 // Reopen uncompleted doors only after the bonus and collection interval.
 (mazeWave.arrivals??=[]).length=0;
 (mazeWave.doors??=[]).length=0;
 mazeWave.nextDoor=mazeWave.nextSpiderAt=0;
 robotRespawnAt=goblinRespawnAt=0;
}
// Collectibles stay in world space, never attached to the camera.
function dropBcbReward(kind,a,now){
 if(typeof recordOneRoundActive==='function'&&recordOneRoundActive())return;
 if(!bcbRewardMode()||!mazeWave?.sweepLoot)return;
 const feet=Math.max(BCB_SHOP_HEIGHT+8,Math.min(H-7,streetFeet(a)));
 mazeWave.sweepLoot.items.push({kind,worldX:a.x+mazeDot.scroll,feet,
  originY:streetY(a),start:now,phase:Math.random()*Math.PI*2,pickedAt:null});
}
// Use exactly the street perspective curve shared by the other characters.
// Derive it from the collectible's fixed ground anchor, including older saves.
function bcbRewardDepth(item){
 return streetScaleAt((item.feet-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false);
}
function bcbRewardScale(item){return .68*bcbRewardDepth(item)}
function bcbRewardPosition(item,now){
 const t=Math.max(0,Math.min(1,(now-item.start)/350)),ease=1-(1-t)**2;
 const height=trophyArtwork[item.kind].height*bcbRewardScale(item);
 const rest=item.feet-height/2-4;
 return {x:item.worldX-mazeDot.scroll,
  y:item.originY+(rest-item.originY)*ease-20*Math.sin(t*Math.PI)+3*Math.sin(now/175+item.phase)*t};
}
function updateBcbRewards(now){
 if(!bcbRewardMode()||playerDead||!mazeWave?.sweepLoot||(typeof gauntletKissActive==='function'&&gauntletKissActive()))return;
 // Factory trophies remain visible and untouched while GS is a spirit.
 if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return;
 const items=mazeWave.sweepLoot.items;
 for(let i=items.length-1;i>=0;i--){
  const item=items[i],art=trophyArtwork[item.kind];
  if(item.pickedAt!=null){
   if(now-item.pickedAt>=TROPHY_FLIGHT_MS){
    trophyCounts[item.kind]++;
    updateScore();pulseHud('totalScore');
    items.splice(i,1);
   }
   continue;
  }
  const {x,y}=bcbRewardPosition(item,now),scale=bcbRewardScale(item),half=art.width*scale/2;
  // Only fully offscreen, unclaimed rewards vanish without points.
  if(x+half<0||x-half>W){items.splice(i,1);continue}
  // Let a player already on the shadow collect as soon as the reward pops
  // out, with a forgiving, depth-scaled pickup region at the ground anchor.
  if(now-item.start<100)continue;
  const depth=streetDepth(hero);
  const dx=(hero.x-x)/(half+arenaBodyRadius()*depth+12*bcbRewardDepth(item));
  const dy=(streetFeet(hero)-item.feet)/(45*depth+12*scale);
  if(dx*dx+dy*dy<=1){
   item.pickedAt=now;item.pickupU=x/W;item.pickupV=y/H;
   flashPoints(trophyPoints[item.kind],x,y,now);
  }
 }
 // Both conditions are mandatory, including the last reward's score flight.
 if(items.length||bcbProtected()||mazeDot.auraStart!=null||(!mazeDot.walking&&!(typeof gauntletCombat==='function'&&gauntletCombat())))return;
 delete mazeWave.sweepLoot;
 if(bcbGentleStreet())return;
 // Restore the normal roster through its usual staggered shop doors.
 for(const kind of ['spider','goblin','robot','spider','spider'])requestDoor(kind);
 stepDoors(now);
}
function drawBcbRewardShadows(){
 if(!bcbRewardMode()||!mazeWave?.sweepLoot)return;
 // Paint ground contacts before the depth-sorted cast, not above characters.
 // Shadows remain anchored as the artwork bobs and the camera scrolls.
 ctx.save();
 for(const item of mazeWave.sweepLoot.items){
  if(item.pickedAt!=null)continue;
  const x=item.worldX-mazeDot.scroll,depth=bcbRewardDepth(item);
  const rx=trophyArtwork[item.kind].width*bcbRewardScale(item)*.44,ry=7*depth;
  if(x+rx<0||x-rx>W)continue;
  ctx.fillStyle='rgba(27,15,28,.30)';ctx.beginPath();
  ctx.ellipse(x,item.feet,rx*1.14,ry*1.28,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(21,11,23,.43)';ctx.beginPath();
  ctx.ellipse(x,item.feet,rx,ry,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawBcbRewards(now){
 if(!bcbRewardMode()||!mazeWave?.sweepLoot)return;
 for(const item of mazeWave.sweepLoot.items){
  if(item.pickedAt!=null)continue;
  const {x,y}=bcbRewardPosition(item,now);
  drawTrophy(ctx,item,now,x,y,bcbRewardScale(item));
 }
}
function drawBcbRewardFlights(now){
 if(!bcbRewardMode()||!mazeWave?.sweepLoot)return;
 const field=canvas.getBoundingClientRect(),target=document.getElementById('totalScore').getBoundingClientRect();
 if(!field.width||!field.height||!target.width||!target.height)return;
 for(const item of mazeWave.sweepLoot.items){
  if(item.pickedAt==null)continue;
  const t=Math.max(0,Math.min(1,(now-item.pickedAt)/TROPHY_FLIGHT_MS)),travel=1-(1-t)**2;
  const sx=field.left+item.pickupU*field.width,sy=field.top+item.pickupV*field.height;
  const x=sx+(target.left+target.width/2-sx)*travel,y=sy+(target.top+target.height/2-sy)*travel;
  if(t<.48){
   const ring=t/.48;
   hudFxCtx.save();hudFxCtx.globalAlpha=(1-ring)*.8;
   drawGameRing(hudFxCtx,'reward',sx,sy,(18+42*ring)*field.width/W);hudFxCtx.restore();
  }
  drawTrophy(hudFxCtx,item,now,x,y,field.width/W*bcbRewardScale(item)*(1-.92*t));
 }
}
// Reuse the earlier assets and animation support without changing Free Play.
const bcbOriginalRewardUpdate=updateRoundClearEffects,bcbOriginalRewardDraw=drawRoundClearEffects,bcbOriginalRewardFlight=drawTrophyFlights;
updateRoundClearEffects=function(dt,now){bcbOriginalRewardUpdate(dt,now);updateBcbRewards(now)};
// The celebration is a foreground performance, not a normal depth-sorted
// pedestrian. Render her once, after all world trophies and combat effects.
function bcbForegroundBarbie(){return !(typeof factoryActive==='function'&&factoryActive())&&!(typeof gauntletState==='function'&&gauntletState()?.phase==='diddler')&&bcbRewardMode()&&bcbProtected()&&!(typeof gauntletKissActive==='function'&&gauntletKissActive())&&!(typeof recordObserverActive==='function'&&recordObserverActive())&&!(typeof recordObserverWalking==='function'&&recordObserverWalking())&&!(typeof sumonsterObserverWalking==='function'&&sumonsterObserverWalking())&&!(typeof recordApproachActive==='function'&&recordApproachActive())&&!(typeof youboughtApproachActive==='function'&&youboughtApproachActive())}
function drawBcbForegroundBarbie(now){
 if(!bcbForegroundBarbie()||mazeDot.x < -100||mazeDot.x > W+100)return;
 const feet=streetFeet(mazeDot),k=streetDepth(mazeDot);
 ctx.save();ctx.translate(mazeDot.x,feet);ctx.scale(k,k);ctx.translate(-mazeDot.x,-feet);
 drawMazeGirl(now);ctx.restore();
}
drawRoundClearEffects=function(now){bcbOriginalRewardDraw(now);drawBcbRewards(now);drawBcbForegroundBarbie(now)};
drawTrophyFlights=function(now){bcbOriginalRewardFlight(now);drawBcbRewardFlights(now)};
// Continuous play uses the whole arena, even when the player stays still.
function mazeRandomEntry(){
 const actors=mazeEnemyActors(),recent=mazeWave.recentCells??=[],choices=[];
 for(let col=1;col<mazeCols-1;col++)for(let row=1;row<mazeRows-1;row++){
  if(!mazeOpenCell(col,row))continue;
  const p=mazeCellCenter(col,row),cell=row*mazeCols+col;
  if(mazeMode===WALK_SELECTION&&p.y<BCB_SHOP_HEIGHT-14)continue;
  if(!mazeCanOccupy(p.x,p.y,32)||Math.hypot(p.x-hero.x,p.y-hero.y)<128)continue;
  if(Math.abs(p.x-mazeDot.x)<70&&Math.abs(p.y-mazeDot.y)<105)continue;
  if(recent.includes(cell))continue;
  const space=Math.min(Infinity,...actors.map(a=>Math.hypot(p.x-a.x,p.y-a.y)));
  if(space>=108)choices.push({p,cell,space});
 }
 const spread=choices.filter(c=>c.space>=180);
 const pool=spread.length?spread:choices;
 if(!pool.length)return null;
 const pick=pool[Math.floor(Math.random()*pool.length)];
 mazeWave.recentCells=[...recent,pick.cell].slice(-10);
 return pick.p;
}
function populateContinuousArena(now){
 // Called only at round entry or once the aura has cleared the entire field.
 robotRespawnAt=goblinRespawnAt=0;
 mazeNextSmokeAt=now+1800;
 const g=mazeRandomEntry();
 if(g){spawnGoblin(now);Object.assign(goblin,g)}
 else goblinRespawnAt=now+250;
 const r=mazeRandomEntry();
 if(r){spawnRobot(now);Object.assign(robot,r)}
 else robotRespawnAt=now+250;
 while(spiders.length<SPIDER_LIMIT){
  const p=mazeRandomEntry();
  if(!p)break;
  spawnSpider(p.x,p.y);
  Object.assign(spiders[spiders.length-1],p,{radius:39.375});
 }
}
function mazeAddSpider(){
 if(spiders.filter(s=>!s.reinforcement).length>=SPIDER_LIMIT)return false;
 let p=null;
 if(goblin){
  // Drop near the goblin, with enough room to start moving.
  const angle=Math.atan2(hero.y-goblin.y,hero.x-goblin.x);
  for(const turn of [0,1,-1,2,-2,3,-3,4]){
   const a=angle+turn*Math.PI/4,x=goblin.x+104*Math.cos(a),y=goblin.y+104*Math.sin(a);
   if(mazeMode===WALK_SELECTION&&y<BCB_SHOP_HEIGHT-14)continue;
   if(!mazeTraceClear(goblin.x,goblin.y,x,y,12)||Math.hypot(hero.x-x,hero.y-y)<130)continue;
   if(mazeEnemyActors().some(e=>Math.hypot(e.x-x,e.y-y)<98))continue;
   p={x,y};break;
  }
 }
 p??=mazeRespawnPoint();
 if(!p)return false;
 spawnSpider(p.x,p.y);
 Object.assign(spiders[spiders.length-1],p,{radius:39.375});
 return true;
}
function startMazeWave(number,now){
 mazeWave={number,bonus:false,pending:0,nextDrop:0};
 if(number===7)configureFireControl();
 roundStartedAt=now;overtimeSteps=0;
 robotRespawnAt=goblinRespawnAt=0;
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;notes.length=0;
 mazeNextSmokeAt=now+1800;
 if(mazeMode===WALK_SELECTION){
  bomScene(now);hero.x=W*.16;hero.y=mazeDot.y;
  if(typeof badAppleOpening==='function'&&badAppleOpening())beginBadAppleOpening(now);
 }
 mazeDot.stage=0;mazeDot.lowerAt=0;mazeDot.sequenceStart=now;
 if(mazeMode===WALK_SELECTION){
  for(const kind of ['spider','goblin','robot','spider','spider'])requestDoor(kind);
  stepDoors(now);return;
 }
 if(number===7){populateContinuousArena(now);return}
 if(number>=2){
  const p=mazeRespawnPoint()||mazeCellCenter(21,1);
  spawnGoblin(now);Object.assign(goblin,p);
 }
 if(number>=3){
  const p=mazeRespawnPoint()||mazeCellCenter(1,11);
  spawnRobot(now);Object.assign(robot,p);
 }
 const initial=[0,1,1,1,2,3,3][number];
 for(let i=0;i<initial;i++)if(!mazeAddSpider())mazeWave.pending++;
 if(mazeWave.pending)mazeWave.nextDrop=now+250;
}
// BOM runs one continuous encounter. Refill vacancies on gameplay time,
 // independently of scene changes, bonus progress and the Goblin's survival.
function maintainBomEnemies(now){
 if(typeof recordStoryEnabled==='function'&&recordStoryEnabled())return;
 if(bcbEnemySpawnsPaused()||bcbSpawnsLocked())return;
 if(bcbGentleStreet())return maintainGentleSpider(now);
 const w=mazeWave;
 if(!goblin&&(!goblinRespawnAt||goblinRespawnAt>now+4000))goblinRespawnAt=now+4000;
 if(!robot&&(!robotRespawnAt||robotRespawnAt>now+6000))robotRespawnAt=now+6000;
 if(spiders.filter(s=>!s.reinforcement).length>=SPIDER_LIMIT){w.nextSpiderAt=0;return}
 if(!w.nextSpiderAt)w.nextSpiderAt=now+1600;
 if(now>=w.nextSpiderAt)w.nextSpiderAt=now+(requestDoor('spider')?1600:250);
}
function progressMazeWave(now){
 if(playerDead||!mazeWave)return;
 if(mazeMode===WALK_SELECTION)return maintainBomEnemies(now);
 if(mazeWave.number===7)return;
 // The shared enemy defeat routines schedule respawns for continuous play.
 robotRespawnAt=goblinRespawnAt=0;
 const w=mazeWave;
 // Let the sweep and badge finish before spawning the next wave.
 if(w.bonus&&mazeDot.boomUntil)return;
 if(w.pending){
  if(now>=w.nextDrop){
   const added=mazeAddSpider();
   if(added)w.pending--;
   w.nextDrop=w.pending?now+250:0;
  }
  return;
 }
 if(w.number===6&&goblin&&spiders.length<SPIDER_LIMIT){
  if(!w.nextDrop)w.nextDrop=now+10000;
  if(now>=w.nextDrop)w.nextDrop=now+(mazeAddSpider()?10000:250);
 }else w.nextDrop=0;
 if(w.bonus&&!spiders.length&&!robot&&!goblin)startMazeWave(w.number+1,now);
}
function mazeStartRound(now=gameNow()){
 mazeActive=true;roundStartedAt=now;overtimeSteps=0;roundNumber=1;freePlay=true;roundWon=false;
 buildMaze();const spawn=mazeCellCenter(1,1);hero.x=spawn.x;hero.y=Math.max(spawn.y,arenaHalfHeight());hero.dx=1;hero.dy=0;hero.phase=0;
 notes.length=0;sheetNotes=[];sheetNoteCount=0;notesPlacedThisRound=2;roundChords=[];currentSheetPage=0;sheetFlipStartedAt=0;
 spiders=[];spiderBursts=[];robot=null;robotRespawnAt=0;robotBurst=null;robotBolts.length=0;roundClearEffects=[];roundClearConfetti=[];collectionStartedAt=0;pointAwards.length=0;
 goblin=null;goblinRespawnAt=0;goblinBurst=null;goblinEatCount=0;goblinEatenNotes=[];mazeGoblinSmokeShots=[];mazeNextSmokeAt=now+1800;nextSmokeDamageAt=0;
 startMazeWave(1,now);updateLifeDisplay();
}
startRound=function(now){return mazeActive?mazeStartRound(now):mazeOriginal.startRound(now)};
checkRoundProgress=function(...args){return mazeActive?progressMazeWave(args[0]):mazeOriginal.checkRoundProgress(...args)};
continueRound=function(...args){return mazeActive?undefined:mazeOriginal.continueRound(...args)};
roundGoal=function(){return typeof badAppleOpening==='function'&&badAppleOpening()?'Restore musicians with music notes':mazeActive?'Land whole notes and dodge Goblin smoke':mazeOriginal.roundGoal()};
roundRules=function(){if(!mazeActive)return mazeOriginal.roundRules();return[
 'Tap for whole, half or quarter notes. In continuous play, hold Fire for automatic quarter notes.',
 'Robots and spiders take three hits. Goblins take four.',
 'Only whole notes hit the center. Other notes fly through. Use cover to block the laser and smoke.',
 mazeMode===WALK_SELECTION?'At 7–8 Joy whole notes have no effect on Barbie. At 5–6, 3–4 and 2 Joy they deal ½, 1 and 2 damage to each enemy.':'Each whole note raises her arms one step. After three seconds without a hit she lowers one step, then another every two seconds.',
 mazeMode===WALK_SELECTION?'At 1 Joy land two consecutive whole notes on Barbie with no time limit for 100 points, a double pink sweep and full Joy.':'Complete all eight steps within 10 seconds of the start or reset for an extra 2,000 Rockstar points.',
 mazeMode===WALK_SELECTION?'Finish the rescue within ten seconds of the start or reset for an extra 2,000 Rockstar points.':'Reach eight steps for 100 points and full Joy. After the bonus she resets and you can score again.',
 'You can restart the sequence at any time. Dodge Goblin smoke or take cover behind obstacles. Each smoke hit costs 1 Joy. If it drains your last Joy, the Goblin eats you.',
 'The Goblin can drop spiders until three are on the field.'
]};
beginLevel=function(selection,keepRun=false,storyEntry=null){
 if(!isArenaMode(selection)){mazeActive=false;mazeMode=MAZE_SELECTION;fitArena();return mazeOriginal.beginLevel(selection,keepRun)}
 mazeMode=selection;
 const practice=typeof storyFreePlayActive==='function'&&storyFreePlayActive();
 if(!practice)clearBarbieCheckpoint(selection);
 clearInputs();pausedAt=null;pausedDuration=0;last=0;hudBolts=[];pointAwards.length=0;
 if(!practice){clearRunSave();try{localStorage.removeItem(arenaSaveKey())}catch{}}hiScoreRunId=null;resetPlayer(false);mazeActive=true;
 const now=gameNow();mazeStartRound(now);
 // The pause-only chapter selector may supply a main-story entry point.
 // Build the normal field first, then initialize that chapter before the
 // very first paint, checkpoint, or autosave of the new run.
 if(selection===WALK_SELECTION&&gameShell.hasAttribute('data-bad-apple-intro')&&typeof storyEntry==='function')storyEntry(now);
 enterPlay();saveRunProgress(true);
};
// Draw after the HUD clear, above the header and controls, without intercepting input.
function drawBoobnessBanner(now){
 const left=mazeDot.boomUntil-now;
 if(!(left>0))return;
 const field=canvas.getBoundingClientRect(),hud=hudFx.getBoundingClientRect();
 if(!hud.width||!hud.height||!field.width)return;
 const v=window.visualViewport;
 const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,vw=v?.width??innerWidth;
 const css=getComputedStyle(hudFx);
 const inset=side=>parseFloat(css.getPropertyValue('--cut-'+side))||0;
 // Equal side margins keep the text centered even with a one-sided notch.
 const margin=12+Math.max(inset('left'),inset('right'));
 const x=vx+vw/2;
 const room=2*Math.min(x-hud.left,hud.right-x,vw/2-margin);
 if(room<=0)return;
 const g=hudFxCtx,label='THE BREAST DEFENSE  +100';
 g.save();
 // Account for the HUD backing store and CSS size changing at different times on rotation.
 g.setTransform(hudFx.width/hud.width,0,0,hudFx.height/hud.height,0,0);
 g.font='900 100px system-ui';g.textAlign='center';g.textBaseline='middle';
 const metrics=g.measureText(label);
 const extent=Math.max(metrics.width/2,metrics.actualBoundingBoxLeft||0,metrics.actualBoundingBoxRight||0);
 const size=Math.min(Math.max(22,field.height*32/H),room*100/(2*extent+26));
 const y=Math.max(field.top+field.height*30/H,field.top+size*.8,vy+inset('top')+size*.8);
 g.translate(x-hud.left,y-hud.top);
 g.scale(size/100,size/100);
 g.globalAlpha=Math.min(1,left/250);
 g.lineJoin='round';g.strokeStyle='#421435';g.lineWidth=22;
 g.fillStyle=Math.floor(left/300)%2?'#ff90c8':'#fff8db';
 // Like Sausage Fest, begin oversized and shrink into the landing.
 // Stagger individual glyphs across the existing three-second celebration.
 const elapsed=MAZE_GIRL_BOOM_MS-left,stagger=35,flight=620,settle=175;
 const glyphs=Array.from(label),visible=glyphs.map((ch,i)=>({ch,i})).filter(a=>a.ch!==' ');
 if(elapsed>=flight+settle+(visible.length-1)*stagger){
  g.strokeText(label,0,0);g.fillText(label,0,0);
 }else{
  const travelX=room/size*100*.28,travelY=Math.min(field.height*.45,180)/size*100;
  visible.forEach(({ch,i},order)=>{
   const age=elapsed-order*stagger;if(age<0)return;
   const glyphWidth=g.measureText(ch).width;
   const targetX=g.measureText(glyphs.slice(0,i+1).join('')).width-glyphWidth/2-metrics.width/2;
   const side=order%2===0?-1:1,t=Math.min(1,age/flight),ease=t*t*(3-2*t),remaining=1-ease;
   const bounce=age>=flight&&age<flight+settle?(1-(age-flight)/settle)*Math.sin((age-flight)/settle*Math.PI*2+Math.PI/2):0;
   const startX=side*travelX*(.65+.1*(order%4));
   g.save();
   g.globalAlpha*=Math.min(1,age/100);
   g.translate(targetX+(startX-targetX)*remaining,travelY*(.75+.08*(order%3))*remaining-24*Math.sin(Math.PI*t));
   g.rotate(side*.32*remaining);
   const zoom=1+1.65*remaining;
   g.scale(zoom*(1+.13*bounce),zoom*(1-.16*bounce));
   g.strokeText(ch,0,0);g.fillText(ch,0,0);g.restore();
  });
 }
 g.restore();
}
function drawRockstarBonus(now){
 const boobness=mazeMode===WALK_SELECTION&&now<mazeDot.boomUntil;
 if(!(now<mazeDot.rockstarUntil))return;
 const remaining=mazeDot.rockstarUntil-now;
 ctx.save();ctx.translate(W/2,boobness?68:28);
 ctx.globalAlpha=Math.min(1,remaining/300);
 ctx.font='900 26px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineJoin='round';ctx.strokeStyle='#362031';ctx.lineWidth=6;
 const label='ROCKSTAR BONUS  +2,000';
 ctx.fillStyle=Math.floor(remaining/300)%2?'#ffda52':'#fff8db';
 ctx.strokeText(label,0,0);ctx.fillText(label,0,0);ctx.restore();
}
const MAZE_AURA_MS=1250;
function startMazeAura(now){
 mazeDot.auraStart=now;
 if(mazeMode===MAZE_SELECTION&&mazeWave.number===7)mazeDot.refillAfterSweep=true;
 // A newly arrived enemy was never part of this payout.
 if(mazeMode===WALK_SELECTION){
  if(bcbRewardMode())holdBcbSpawns();
  mazeWave.bomRoster=true;
  for(const enemy of mazeEnemyActors())enemy.sweepAt=now;
  if(typeof gauntletMarkAura==='function')gauntletMarkAura(now);
 }
 // Clear incoming fire and keep the new bonus health safe during the sweep.
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 const end=now+MAZE_AURA_MS;
 nextDamageAt=Math.max(nextDamageAt,end);
 mazeNextSmokeAt=Math.max(mazeNextSmokeAt,end);
 if(robot)robot.nextShot=Math.max(robot.nextShot,end);
 withBcbExtras(()=>{
  robotBolts.length=0;mazeGoblinSmokeShots.length=0;
  mazeNextSmokeAt=Math.max(mazeNextSmokeAt,end);
  if(robot)robot.nextShot=Math.max(robot.nextShot,end);
 });
}
function mazeAuraGeometry(now,pulse){
 if(mazeMode===WALK_SELECTION&&pulse){
  const t=Math.max(0,Math.min(1,(now-(pulse?.start??mazeDot.auraStart))/(pulse?.duration??MAZE_AURA_MS)));
  const x=(pulse.worldX==null?mazeDot.x:pulse.worldX-mazeDot.scroll)+2,y=streetY(mazeDot,mazeDot.y-38);
  const r=16+Math.hypot(Math.max(x,W-x),Math.max(y,H-y))*t**1.45;
  return {x,y,t,r,gap:10+r*.28};
 }
 const t=Math.min(1,Math.max(0,(now-mazeDot.auraStart)/MAZE_AURA_MS));
 // Use the same victory-frame coordinates as the BOOM badge.
 const box=revealBox(mazeGirlSprite,5);
 const x=mazeDot.x+(262/512-.5)*box.width*streetDepth(mazeDot),y=streetY(mazeDot,mazeDot.y+box.dy+(144/512-.5)*box.height);
 const reach=Math.hypot(Math.max(x,W-x),Math.max(y,H-y))+55;
 const r=15+reach*t**1.35;
 return {x,y,t,r,gap:10*streetDepth(mazeDot)+.31*r};
}
function updateMazeAura(now){
 if(mazeDot.auraStart==null)return;
 const {x,y,gap,t,r}=mazeAuraGeometry(now);
 const reached=a=>(mazeMode!==WALK_SELECTION||a.sweepAt===mazeDot.auraStart)&&
  (t>=1||Math.hypot(Math.abs(a.x-x)-gap,a.y-y)<=r);
 for(const s of [...spiders])if(reached(s)&&!(s.recordSuspended&&typeof recordSecond==='function'&&recordSecond())){dropBcbReward('record',s,now);burstSpider(s,now)}
 const sweepPair=()=>{
  if(robot&&reached(robot)&&!chargeYouBoughtFromBreast(robot,now)){dropBcbReward('book',robot,now);hitRobot(now)}
  if(goblin&&!goblin.sumonsterGoblin&&reached(goblin)){dropBcbReward('computer',goblin,now);boomGoblin(now)}
 };
 sweepPair();withBcbExtras(sweepPair);
 if(typeof gauntletSweepApple==='function')gauntletSweepApple(reached,now);
 if(t>=1){
  delete mazeDot.auraStart;

 }
}
function drawMazeAura(now){
 if(!barbieStreetPresent())return;
 if(mazeMode===WALK_SELECTION&&mazeDot.auraStart==null)return drawBomRings(now);
 if(mazeDot.auraStart==null)return;
 const age=now-mazeDot.auraStart;
 // A completed sweep is mechanically retired by updateMazeAura. Never
 // paint remnants from its two pink rings or sparks after its visual life.
 if(!Number.isFinite(age)||age<0||age>=MAZE_AURA_MS)return;
 const {x,y,gap,t,r}=mazeAuraGeometry(now);
 ctx.save();
 const fade=Math.min(1,(1-t)*7);
 for(const cx of gap>0?[x-gap,x+gap]:[x]){
  ctx.globalAlpha=fade;
  drawGameRing(ctx,'pink',cx,y,r);
 }
 ctx.translate(x,y);ctx.fillStyle='#fffbe3';
 for(let i=0;i<42;i++){
  const angle=i*2.39996+t*.24,d=r*(.72+.26*Math.sin(i*37)**2);
  const size=(2+3*Math.sin(i+t*12)**2)*Math.min(1,r/110);
  ctx.save();ctx.translate(d*Math.cos(angle),d*Math.sin(angle));
  ctx.beginPath();
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,s=j%2?size*.27:size;
   ctx.lineTo(Math.cos(a)*s,Math.sin(a)*s);
  }
  ctx.closePath();ctx.fill();ctx.restore();
 }
 ctx.restore();
}
// Walking progress is independent of the pose shown during the celebration.
const BCB_FRAME_MS=120;
function awardMazeBonus(now,hitAt){
  mazeDot.boomUntil=now+MAZE_GIRL_BOOM_MS;
  if(mazeMode!==WALK_SELECTION){
   mazeWave.bonus=true;
   mazeWave.pending=0;
   mazeWave.nextDrop=0;
  }
  startMazeAura(now);
  if(typeof gauntletDefenseAwarded==='function')gauntletDefenseAwarded(now);
  score.BomBonus++;
  if(!(typeof recordRescueActive==='function'&&recordRescueActive())&&hitAt-mazeDot.sequenceStart<=10000){
   score.Rockstar++;
   mazeDot.rockstarUntil=mazeDot.boomUntil;
  }
  updateScore();
  if(mazeMode===WALK_SELECTION&&mazeDot.bonusHitAt!=null)return;
  restoreBonusJoy();
}
function restoreBonusJoy(){
  life=MAX_LIFE;
  updateLifeDisplay();syncFireCadence();
  pulseHud('lifeBar');
}
function bcbProtected(){
 return barbieStreetPresent()&&mazeActive&&mazeMode===WALK_SELECTION&&
  ((typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())||(typeof gauntletCutscene==='function'&&gauntletCutscene())||(typeof streetDefenseActive==='function'&&streetDefenseActive())||(typeof recordCutsceneActive==='function'&&recordCutsceneActive())||(typeof youboughtCutsceneActive==='function'&&youboughtCutsceneActive())||!!mazeWave?.childEvacuation||!!mazeDot.crossing||mazeDot.revealAt!=null||!!mazeDot.boomUntil||mazeDot.reverseAt!=null);
}
// Other scrolling encounters still use their original one-Joy rescue,
// but their two-hit chain also has no deadline. Track shot order, as in
// the Gauntlet, without changing the other encounters' reward conditions.
function streetTrackRescueShot(note){
 if(!mazeActive||mazeMode!==WALK_SELECTION||(typeof gauntletCombat==='function'&&gauntletCombat()))return;
 note.streetRescueShotId=mazeDot.streetRescueShotId=(mazeDot.streetRescueShotId??0)+1;
}
function streetRetireRescueShot(note,barbieHit){
 const b=mazeDot,p=b.streetRescuePrime;
 if(barbieHit||p==null||!Number.isSafeInteger(note.streetRescueShotId)||note.streetRescueShotId<=p)return;
 delete b.streetRescuePrime;b.rescueUntil=0;
}
function streetRescuePair(note){
 const b=mazeDot,id=note?.streetRescueShotId,p=b.streetRescuePrime;
 const paired=!!b.rescueUntil&&Number.isSafeInteger(id)&&p!=null&&id===p+1;
 if(paired)delete b.streetRescuePrime;
 else b.streetRescuePrime=Number.isSafeInteger(id)?id:null;
 return paired;
}
function liftMazeGirl(now,note){
 if(!barbieStreetPresent()||(typeof factoryActive==='function'&&factoryActive()))return;
 const b=mazeDot;
 if(playerDead||bcbProtected()||(typeof gauntletKissActive==='function'&&gauntletKissActive())||b.crossing||b.boomUntil||b.revealAt!=null||b.reverseAt!=null)return;
 if(mazeMode===WALK_SELECTION){
  if(life!==1){b.rescueUntil=0;delete b.streetRescuePrime;}
  // YouBought's charge mechanic must work from the first shot, even at
  // full Joy. The special ring charges growth, not robot HP.
  if(life>=1&&chargeYouBoughtFromBreast(robot,now)&&life>=7){
   b.rings.push({start:now,duration:820,worldX:b.worldX});return;
  }
  if(life<1||life>=7||(life===1&&typeof recordWaveActive==='function'&&recordWaveActive()&&!(typeof recordSecond==='function'&&recordSecond())))return;
  if(life===1&&typeof factoryActive==='function'&&factoryActive())return;
  const gauntletRescue=life<=2&&typeof gauntletCombat==='function'&&gauntletCombat();
  const rescuePair=gauntletRescue?gauntletRescuePair(now,note):life===1&&streetRescuePair(note);
  if(life>1){
   if(life===2&&rescuePair&&startStreetKiss(gauntletState(),now))return;
   const damage=life>=5 ? .5:life>=3?1:2;
   b.rings.push({start:now,duration:820,worldX:b.worldX});
   bomPulse(now,damage);
  }else if(!rescuePair){
   // Retain the existing reset flag, not a real deadline.
   b.rescueUntil=Number.MAX_SAFE_INTEGER;
   b.rings.push({start:now,duration:820,worldX:b.worldX});
   chargeYouBoughtFromBreast(robot,now);
  }else{
   b.rescueUntil=0;
   if(typeof recordSecond==='function'&&recordSecond()&&recordWaveActive()){beginRecordRescue(now,null,true);return}
   if(typeof startStreetDefense==='function'&&startStreetDefense(now))return;
   stopBarbieWalk();
   b.bonusHitAt=now;b.stage=0;b.lowerAt=0;
   // Let everyone already on the sidewalk leave before the full reveal.
   if(!(bcbGentleStreet()&&typeof beginChildEvacuation==='function'&&beginChildEvacuation(now))){
    b.crossing='out';b.walkAt=now;b.walkStep=0;
   }
   if(bcbRewardMode())holdBcbSpawns();
   b.rings=[];
   hurtUntil=whiteFlashUntil=0;
  }
  return;
 }
 const cleared=mazeWave.number>=1&&mazeWave.number<=6&&!mazeWave.pending&&
  !mazeWave.bonus&&!spiders.length&&!robot&&!goblin;
 b.stage=cleared?8:Math.min(8,b.stage+1);
 if(b.stage===8)awardMazeBonus(now,now);
 else b.lowerAt=now+3000;
}
const BCB_CROSS_MS=2600;
function updateBcbCycle(dt,now){
 const b=mazeDot;
 if(mazeWave?.childEvacuation){
  if(!advanceChildEvacuation(now))return;
  b.crossing='out';b.walkAt=now;b.walkStep=0;
 }
 if(b.crossing){
  const back=b.crossing==='back';
  const t=Math.min(1,Math.max(0,(now-b.walkAt)/BCB_CROSS_MS));
  const progress=back?1-t:t;
  // Equal strides in street space project farther apart near the camera.
  const near=H-30-85,far=bcbWalkY();
  b.y=far+(near-far)*progress*(.86+.14*progress);
  b.walkStep=Math.min(19,Math.floor(t*20));
  if(t<1)return;
  delete b.crossing;delete b.walkAt;delete b.walkStep;
  if(!back){b.revealAt=now;return}
  b.y=far;b.stage=0;b.hitCount=0;b.sequenceStart=now;b.lowerAt=0;
  delete b.bonusHitAt;
  restoreBonusJoy();
  b.walking=true;b.stride=0;delete b.walkVelocity;delete b.walkDirection;
  return;
 }
 if(b.revealAt!=null){
  b.stage=Math.min(8,Math.floor((now-b.revealAt)/BCB_FRAME_MS));
  if(b.stage===8){
   const hitAt=b.bonusHitAt??b.revealAt;
   delete b.revealAt;
   b.rings=[];
   awardMazeBonus(now,hitAt);
  }
  return;
 }
 if(b.boomUntil){
  if(now<b.boomUntil)return;
  b.reverseAt=b.boomUntil;b.boomUntil=0;
 }
 if(b.reverseAt!=null){
  const frame=Math.floor((now-b.reverseAt)/BCB_FRAME_MS);
  if(frame<8){b.stage=7-frame;return}
  delete b.reverseAt;
  if(b.bonusHitAt!=null){
   b.crossing='back';b.walkAt=now;b.walkStep=0;b.stage=0;
   return;
  }
  b.stage=0;b.hitCount=0;b.sequenceStart=now;b.lowerAt=0;
 }
 if(life!==1){b.rescueUntil=0;delete b.streetRescuePrime;}
 updateBarbieWalk(dt,now);
}
function updateMazeDot(dt,now){
 if(!mazeActive||roundWon||playerDead)return;
 if(typeof syncStoryFreePlayProgress==='function')syncStoryFreePlayProgress();
 if(typeof badAppleOpening==='function'&&badAppleOpening()){
  clearPausedBcbEnemies();updateBadAppleOpening(dt,now);return;
 }
 if(typeof updateStreetDefense==='function'&&updateStreetDefense(dt,now))return;
 if(typeof updateGauntlet==='function'&&updateGauntlet(dt,now))return;
 if(typeof updateRecordEncounter==='function'&&updateRecordEncounter(dt,now))return;
 if(typeof updateYouBought==='function'&&updateYouBought(dt,now))return;
 if(typeof updateSumonster==='function'&&updateSumonster(dt,now))return;
 if(typeof updateInterludeThree==='function')updateInterludeThree(now);
 if(typeof updateRoadCar==='function'&&updateRoadCar(dt,now))return;
 if(typeof updateInterludeOne==='function'&&!(typeof sumonsterState==='function'&&sumonsterState()?.phase==='waiting'))updateInterludeOne(now);
 if(bcbEnemySpawnsPaused()){
  clearPausedBcbEnemies();updateMazeAura(now);return updateBcbCycle(dt,now);
 }
 // Before and after the aura: kills schedule respawn timers, which must not
 // leak into the protected return walk or the collectible-only interval.
 if(bcbSpawnsLocked())holdBcbSpawns();
 updateMazeAura(now);
 if(mazeMode===WALK_SELECTION){
  if(bcbSpawnsLocked()){holdBcbSpawns();return updateBcbCycle(dt,now)}
  if(bcbGentleStreet()&&!(typeof sumonsterState==='function'&&sumonsterState()?.phase==='waiting')&&!(typeof recordState==='function'&&recordState()?.phase==='waiting')&&typeof updateSidewalkChild==='function')updateSidewalkChild(now);
  if(!robot&&robotRespawnAt&&now>=robotRespawnAt-400){robotRespawnAt=0;requestDoor('robot')}
  if(!goblin&&goblinRespawnAt&&now>=goblinRespawnAt-400){goblinRespawnAt=0;requestDoor('goblin')}
  stepDoors(now);
  return updateBcbCycle(dt,now);
 }
 if(mazeDot.refillAfterSweep&&now<mazeDot.boomUntil){
  robotRespawnAt=goblinRespawnAt=0;
  if(goblin)goblin.nextEatAt=mazeDot.boomUntil;
 }
 if(mazeDot.boomUntil){
  if(now<mazeDot.boomUntil)return;
  if(mazeWave.number===7&&mazeDot.refillAfterSweep){
   delete mazeDot.refillAfterSweep;
   populateContinuousArena(now);
  }
  mazeDot.stage=0;mazeDot.sequenceStart=mazeDot.boomUntil;mazeDot.boomUntil=0;mazeDot.lowerAt=0;
 }
 while(mazeDot.stage>0&&now>=mazeDot.lowerAt){
  mazeDot.stage--;
  mazeDot.lowerAt=mazeDot.stage>0?mazeDot.lowerAt+2000:0;
 }
}
function readMazeRun(mode=mazeMode){
 try{const saved=JSON.parse(localStorage.getItem(arenaSaveKey(mode)));return saved?.mazeRun===true&&saved.version===1?saved:null}catch{return null}
}
// Keep the regular autosave and the immutable post-Apple checkpoint
// separate. A checkpoint is only available in the main story game.
function barbieCheckpointKey(mode=WALK_SELECTION){
 if(typeof storyFreePlayActive==='function'&&storyFreePlayActive())return null;
 return mode===WALK_SELECTION&&gameShell.hasAttribute('data-bad-apple-intro')?arenaSaveKey(mode)+'.barbie-checkpoint':null;
}
function readBarbieCheckpoint(mode=WALK_SELECTION){
 const key=barbieCheckpointKey(mode);if(!key)return null;
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  return saved?.mazeRun===true&&saved.version===1&&saved.mazeWave?.appleIntro?.barbieUnlocked?saved:null;
 }catch{return null}
}
function clearBarbieCheckpoint(mode=WALK_SELECTION){
 const key=barbieCheckpointKey(mode);if(key)try{localStorage.removeItem(key)}catch{}
}
function mazeRunSnapshot(now=gameNow()){
 return {
  mazeRun:true,mazeMode,mazeWave,combatRules:2,version:1,time:now,freePlay:true,roundNumber:1,
  arenaWidth:W,coverArena:true,largeCast:true,mazeGrid,mazeDot,hero,life,score,trophyCounts,hiScoreRunId,
  roundStartedAt,spiders,nextSpiderId,spiderBursts,robot,robotRespawnAt,robotBurst,robotBolts,
  goblin,goblinRespawnAt,goblinEatCount,goblinBurst,goblinEatenNotes,mazeGoblinSmokeShots,mazeNextSmokeAt,
  notes,currentNote,lastFireInput,lastShot,firePace,nextAllowedShotAt,hurtUntil,whiteFlashUntil,nextDamageAt
 };
}
function captureBarbieCheckpoint(now=gameNow(),legacy=false){
 const key=barbieCheckpointKey(mazeMode);
 if(!key||!mazeActive||!mazeWave?.appleIntro?.barbieUnlocked||readBarbieCheckpoint(mazeMode))return false;
 try{
  // Deep copy before preparing the retry; the original victory retains
  // exactly the Joy and field state the player actually earned.
  const saved=JSON.parse(JSON.stringify(mazeRunSnapshot(now)));
  saved.life=MAX_LIFE;saved.hiScoreRunId=null;
  saved.notes=[];saved.currentNote=0;saved.lastFireInput=0;saved.lastShot=0;saved.firePace=0;
  saved.nextAllowedShotAt=0;saved.hurtUntil=0;saved.whiteFlashUntil=0;saved.nextDamageAt=0;
  if(legacy){
   // Pre-checkpoint saved games cannot recover the exact original marker.
   // Restore the original electronic-shop arena and first sidewalk position
   // instead, retaining that save's earned score.
   const arena=saved.mazeWave.appleIntro.arena;
   if(arena){
    saved.arenaWidth=arena.width;
    Object.assign(saved.hero,{x:arena.width*.5,y:BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.55-streetOffset(hero),phase:0,frame:0,dx:0,dy:1,yaw:0});
    const x=Math.min(arena.width-75,saved.hero.x+85);
    Object.assign(saved.mazeDot,{scroll:arena.scroll,x,worldX:arena.scroll+x,y:bcbWalkY(),walking:true,facing:1,stride:0,stage:0,lowerAt:0,hitCount:0,sequenceStart:now,rings:[],path:null,boomUntil:0});
    for(const name of ['crossing','auraStart','bonusHitAt','rockstarUntil','refillAfterSweep','nextBoostAt'])delete saved.mazeDot[name];
    saved.mazeWave.doors=[];saved.mazeWave.arrivals=[];saved.mazeWave.nextDoor=0;saved.mazeWave.nextSpiderAt=0;
    delete saved.mazeWave.sweepLoot;delete saved.mazeWave.extra;
    for(const name of ['gentleSpiderAt','gentleSpiderStarted','sidewalkChild','nextSidewalkChildAt','nextSidewalkChildIndex','childEvacuation','dismissedMusicians','recordEncounter','interludeOne','youbought'])delete saved.mazeWave[name];
    saved.spiders=[];saved.robot=null;saved.goblin=null;saved.robotBolts=[];saved.mazeGoblinSmokeShots=[];
    saved.spiderBursts=[];saved.robotBurst=null;saved.goblinBurst=null;
    saved.robotRespawnAt=0;saved.goblinRespawnAt=0;saved.goblinEatenNotes=[];
   }
  }
  localStorage.setItem(key,JSON.stringify(saved));
  return true;
 }catch{return false}
}
function captureStoryRoundCheckpoint(id,now=gameNow()){
 const key=barbieCheckpointKey(mazeMode);if(!key||!mazeActive||!mazeWave?.appleIntro?.barbieUnlocked)return false;
 try{
  if(readBarbieCheckpoint(mazeMode)?.storyRound===id)return false;
  const saved=JSON.parse(JSON.stringify(mazeRunSnapshot(now)));
  Object.assign(saved,{storyRound:id,life:MAX_LIFE,hiScoreRunId:null,notes:[],currentNote:0,lastFireInput:0,lastShot:0,firePace:0,nextAllowedShotAt:0,hurtUntil:0,whiteFlashUntil:0,nextDamageAt:0});
  // A Diddler retry must not recreate an unclaimed Showdown trophy.
  if(id==='diddler')delete saved.mazeWave.sweepLoot;
  localStorage.setItem(key,JSON.stringify(saved));return true;
 }catch{return false}
}
// A checkpoint records world coordinates, including a Barbie who has
// already walked beyond the viewport. On retry (not an ordinary resume),
// put her back on the visible sidewalk without moving GS or the camera.
function restoreRetryBarbie(){
 if(mazeMode!==WALK_SELECTION||!mazeWave?.appleIntro?.barbieUnlocked)return false;
 const b=mazeDot,r=mazeWave.recordEncounter,y=mazeWave.youbought;
 // Preserve the intentional entrance and reveal choreography.
 if(y?.phase==='eruption'||b.crossing||b.revealAt!=null||b.boomUntil||b.reverseAt!=null||
    mazeWave.streetDefense||['help','defense'].includes(r?.phase))return false;
 const x=b.worldX-b.scroll,margin=Math.min(84,W*.18);
 if(Number.isFinite(x)&&x>=margin&&x<=W-margin){b.x=x;return false}
 const ahead=hero.x+155,behind=hero.x-155;
 b.x=Math.max(margin,Math.min(W-margin,ahead<=W-margin?ahead:behind));
 b.worldX=b.scroll+b.x;b.y=typeof recordTwoObserverActive==='function'&&recordTwoObserverActive()?recordTwoWatchY():bcbWalkY();b.stride=0;
 // The record intro interpolates from the checkpoint's original position.
 if(r?.phase==='approach'&&!r.elapsed)r.fromBarbie=b.worldX;
 return true;
}
function prepareBarbieCheckpointRetry(){
 if(!barbieCheckpointKey(mazeMode)||!mazeActive||!mazeWave?.appleIntro?.barbieUnlocked)return;
 // Remove the street autosave as soon as the death starts, not only
 // after its animation. Reloading during a death still uses the checkpoint.
 if(readBarbieCheckpoint(mazeMode))try{localStorage.removeItem(arenaSaveKey())}catch{}
}
const checkpointOriginalKillPlayer=killPlayer,checkpointOriginalConsumePlayer=consumePlayer;
killPlayer=function(...args){
 const alive=!playerDead,result=checkpointOriginalKillPlayer(...args);
 if(alive&&playerDead)prepareBarbieCheckpointRetry();
 return result;
};
consumePlayer=function(...args){
 const alive=!playerDead,result=checkpointOriginalConsumePlayer(...args);
 if(alive&&playerDead)prepareBarbieCheckpointRetry();
 return result;
};
saveRunProgress=function(...args){
 if(!mazeActive)return mazeOriginal.saveRunProgress(...args);
 if(!gameActive||playerDead)return;
 if(typeof storyFreePlayActive==='function'&&storyFreePlayActive()){storeFreePlayScore();return}
 try{localStorage.setItem(arenaSaveKey(),JSON.stringify(mazeRunSnapshot()))}catch{}
};
restoreRunProgress=function(saved){
 if(!saved?.mazeRun){mazeMode=MAZE_SELECTION;mazeActive=false;fitArena();return mazeOriginal.restoreRunProgress(saved)}
 mazeMode=saved.mazeMode===WALK_SELECTION?WALK_SELECTION:MAZE_SELECTION;
 mazeActive=true;
 // Runs from before progression have no earned wave. Keep the score and start at one.
 if(!saved.mazeWave){
  pausedAt=null;pausedDuration=performance.now()-saved.time;last=0;
  resetPlayer(false);
  Object.assign(score,saved.score??{});
  Object.assign(trophyCounts,saved.trophyCounts??{});
  hiScoreRunId=saved.hiScoreRunId??null;
  mazeStartRound(saved.time);
  updateScore();
  return;
 }
 buildMaze();
 mazeWave=saved.mazeWave;
 // Migrate existing Diddler checkpoints too, without changing earned score.
 if(saved.storyRound==='diddler')delete mazeWave.sweepLoot;
 if(mazeMode===WALK_SELECTION&&saved.mazeDot?.auraStart!=null){
  for(const a of [saved.robot,saved.goblin,...(saved.spiders||[])])if(a&&a.sweepAt==null&&!mazeWave.bomRoster)a.sweepAt=saved.mazeDot.auraStart;
 }
 if(saved.mazeDot){
  Object.assign(mazeDot,saved.mazeDot);
  if(mazeMode===WALK_SELECTION&&mazeDot.bonusHitAt==null&&!mazeWave.recordEncounter?.observerWalk&&!mazeWave.sumonster?.observerWalk)mazeDot.y=typeof recordTwoObserverActive==='function'&&recordTwoObserverActive()?recordTwoWatchY():bcbWalkY();
  if(mazeMode===WALK_SELECTION){
   // Older saves stored only the last screen position and camera offset.
   mazeDot.worldX=saved.mazeDot.worldX??(mazeDot.scroll+mazeDot.x);
  }else mazeDot.x=W/2;
 }
 if(saved.mazeDot?.stage==null){
  mazeDot.stage=Math.min(7,Math.round((saved.mazeDot?.lift||0)*7));
  mazeDot.boomUntil=0;mazeDot.lowerAt=mazeDot.stage?saved.time+3000:0;
 }
 if(mazeMode===WALK_SELECTION&&saved.mazeDot?.hitCount==null){
  mazeDot.hitCount=0;
  mazeDot.stage=mazeDot.boomUntil?8:0;
  mazeDot.walking=!mazeDot.boomUntil;
 }
 mazeDot.sequenceStart??=saved.roundStartedAt??saved.time;
 if(saved.hero)Object.assign(hero,saved.hero);
 life=saved.life;freePlay=true;roundNumber=1;roundWon=false;
 roundStartedAt=Number.isFinite(saved.roundStartedAt)?saved.roundStartedAt:saved.time;
 overtimeSteps=overtimeStepCount(saved.time);hiScoreRunId=saved.hiScoreRunId??null;
 spiders=(saved.spiders??[]).slice(0,(typeof recordCameraLocked==='function'&&recordCameraLocked())?Infinity:mazeMode===WALK_SELECTION?2*SPIDER_LIMIT:SPIDER_LIMIT);nextSpiderId=saved.nextSpiderId??1;spiderBursts=saved.spiderBursts??[];
 robot=saved.robot??null;if(robot&&!restoreYouBoughtRobot(robot))robot.hits=Math.min(robot.factoryMaxHits??3,mazeMode===WALK_SELECTION?robot.hits:Math.ceil(robot.hits));robotRespawnAt=saved.robotRespawnAt??0;robotBurst=saved.robotBurst??null;robotBolts=saved.robotBolts??[];
 goblin=saved.goblin??null;if(goblin)goblin.hits=Math.min(goblin.factoryMaxHits??goblin.sumonsterMaxHits??4,mazeMode===WALK_SELECTION?goblin.hits:Math.ceil(goblin.hits));goblinRespawnAt=saved.goblinRespawnAt??0;goblinEatCount=saved.goblinEatCount??0;
 goblinBurst=saved.goblinBurst??null;goblinEatenNotes=saved.goblinEatenNotes??[];nextSmokeDamageAt=0;mazeGoblinSmokeShots=saved.mazeGoblinSmokeShots??[];mazeNextSmokeAt=saved.mazeNextSmokeAt??gameNow()+1000;
 if(!saved.largeCast){
  for(const shot of mazeGoblinSmokeShots)shot.radius=18;
 }
 if(!saved.coverArena){
  for(const shot of mazeGoblinSmokeShots)shot.radius=13.5;
 }
 for(const spider of spiders)spider.radius=39.375;
 notes.length=0;notes.push(...(saved.notes??[]));
 scaleMazePositions(W/(saved.arenaWidth||960));
 if(mazeMode===WALK_SELECTION&&saved.mazeDot?.scroll==null){
  hero.x=W*.16;hero.y=mazeDot.y=bcbWalkY();mazeDot.x=mazeDot.worldX=hero.x+320;mazeDot.facing=1;
  mazeDot.walking=!mazeDot.stage&&!mazeDot.boomUntil;
 }
 if(mazeMode===WALK_SELECTION)hero.y=Math.max(Math.min(hero.y,H-arenaHalfHeight()),BCB_SHOP_HEIGHT+6-arenaHalfHeight());
 if(!mazeCanOccupy(hero.x,hero.y)){
  const cell=mazeNearestOpenCell(hero.x,hero.y);
  Object.assign(hero,mazeCellCenter(cell.x,cell.y));
 }
 notesPlacedThisRound=2;
 if(saved.combatRules!==2){
  for(const s of spiders)s.hp=Math.min(3,Math.ceil(s.hp));
  for(const n of notes){n.type=Math.min(2,n.type);n.damage=n.spiderDamage=n.goblinDamage=1}
 }
 currentNote=Math.min(2,saved.currentNote??0);lastFireInput=saved.lastFireInput??0;lastShot=saved.lastShot??0;firePace=saved.firePace??0;
 nextAllowedShotAt=Math.min(saved.nextAllowedShotAt??0,lastShot+noteTypes[2].interval);hurtUntil=saved.hurtUntil??0;whiteFlashUntil=saved.whiteFlashUntil??0;nextDamageAt=saved.nextDamageAt??0;
 Object.assign(score,{Clouds:0,Rockstar:0,BomBonus:0},saved.score??{});
 Object.assign(trophyCounts,saved.trophyCounts??{});pausedAt=null;pausedDuration=performance.now()-saved.time;last=0;
 if(bcbEnemySpawnsPaused())clearPausedBcbEnemies();
 if(barbieCheckpointKey(mazeMode)&&mazeWave.appleIntro?.barbieUnlocked){
  // Already-finished pre-update runs receive the kiss award exactly once.
  if(!mazeWave.appleIntro.kissBonusAwarded){mazeWave.appleIntro.kissBonusAwarded=true;score.BarbieKiss=Math.max(1,score.BarbieKiss||0)}
  if(!readBarbieCheckpoint(mazeMode))captureBarbieCheckpoint(saved.time,true);
 }
 updateScore();updateLifeDisplay();
};
const mazeOriginalShowGameMenu=showGameMenu;
showGameMenu=function(message,level,finished=false){
 if(finished&&mazeActive){if(typeof storyFreePlayActive==='function'&&storyFreePlayActive())storeFreePlayScore();else try{localStorage.removeItem(arenaSaveKey())}catch{}}
 mazeOriginalShowGameMenu(message,mazeActive?mazeMode:level,finished);
};

let titleShop;
function chooseTitleStreet(){
 let previous=titleShop?.name;
 try{previous??=sessionStorage.getItem('gr8skul.lastShop')}catch{}
 const pool=bcbShopNames.filter(name=>name!==previous);
 const name=pool[Math.floor(Math.random()*pool.length)];
 try{sessionStorage.setItem('gr8skul.lastShop',name)}catch{}
 const art=new Image();
 titleShop={name,art};
 art.onload=paintTitleStreet;
 art.src='assets/scenery/shops/'+name+'.webp'+(name==='burgers'?'?v=soda2':'');
 paintTitleStreet();
}
function paintTitleStreet(){
 if(titleStreet.hidden||!titleShop)return;
 const w=titleStreet.clientWidth,h=titleStreet.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 titleStreet.width=Math.round(w*dpr);titleStreet.height=Math.round(h*dpr);
 const g=titleStreet.getContext('2d'),portrait=h>=w;
 g.scale(dpr,dpr);
 g.fillStyle='#241624';g.fillRect(0,0,w,h);
 const horizon=portrait?Math.min(.395*h,.53*w):Math.min(.65*h,.49*w);
 const {art}=titleShop;
 if(art.naturalWidth){
  const width=horizon*2.5;
  for(let x=Math.min(0,(w-width)/2);x<w;x+=width)g.drawImage(art,x,0,width+1,horizon);
 }
 if(bcbStreet.naturalWidth){
  const roadHeight=Math.max(w/3,h-horizon);
  g.drawImage(bcbStreet,(w-roadHeight*3)/2,horizon,roadHeight*3,roadHeight);
 }
 g.fillStyle='#23132840';g.fillRect(0,0,w,h);
 const shade=portrait?g.createLinearGradient(0,h*.34,0,h*.82):g.createLinearGradient(w*.38,0,w*.97,0);
 shade.addColorStop(0,'rgba(20,8,29,0)');shade.addColorStop(.57,'rgba(20,8,29,.80)');shade.addColorStop(1,'#150c20');
 g.fillStyle=shade;g.fillRect(0,0,w,h);
 const center=w*(portrait ? .5:.276),feet=h*(portrait ? .535:.91);
 const size=portrait?Math.min(h*.355,w*.8):Math.min(h*.61,w*.435);
 // Anchor the Start row to Barbie's lower leg/knee height on wider screens.
 gameShell.style.setProperty('--title-knee-y',`${feet-size*.30}px`);
 g.shadowColor='#100715b0';g.shadowBlur=9*dpr;
 for(const x of [center-size*.265,center+size*.265]){
  g.fillStyle='#140b1a99';g.beginPath();g.ellipse(x,feet,size*.20,size*.035,0,0,2*Math.PI);g.fill();
 }
 if(playerSprite.naturalWidth){
  const fw=playerSprite.naturalWidth/6,fh=playerSprite.naturalHeight,k=size/(fh*341/362);
  g.drawImage(playerSprite,0,0,fw,fh,center-size*.265-fw*k/2,feet-fh*k*351/362,fw*k,fh*k);
 }
 if(mazeGirlSprite.naturalWidth){
  const side=size*512/493;
  g.drawImage(mazeGirlSprite,0,0,512,512,center+size*.265-side/2,feet-side*503/512,side,side);
 }
}
for(const art of [playerSprite,mazeGirlSprite,bcbStreet])art.addEventListener('load',paintTitleStreet);
addEventListener('resize',paintTitleStreet);
showGameMenu(startMessage,WALK_SELECTION);
syncFullscreenLayout();
updateLifeDisplay();
requestAnimationFrame(frame);
document.getElementById('startupStatus').hidden=true;
