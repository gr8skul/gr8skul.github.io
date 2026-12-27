'use strict';
// Preload the duel on the story street; install its adapter only at the encounter.
(()=>{
const rules={pause:950,gsGoal:8,bossGoal:4,interval:2350,spacing:330,speed:310};
const title='Boss 01 · The Diddler';
// Desktop-only tuning remains limited to curved projectiles; whole-note scoring works on both inputs.
const desktopRules=()=>matchMedia('(pointer:fine) and (hover:hover)').matches;
const hint=document.getElementById('bossHint');
let finale,greenNote,redNote,defeat,heartNote,tallyBoard,tallyGold,tallyRed,kissArt,sausageFest,kneelArt;
const KISS_ENDS=[190,380,590,1380,1600,1980],KISS_HEIGHT=168,KISS_ANCHOR_X=323,KISS_ANCHOR_Y=494,KISS_SHEET_HEIGHT=474;
const WIN_SCALE_MS=720,KISS_BLEND_MS=150;
const WIN_WALK_BOUNDS=[[9,239],[8,239],[7,238],[7,238],[7,239],[8,239],[8,239],[8,239]];
const GS_VISIBLE_RATIO=340/362,GS_SOLE_PAD=12/362;
const BOSS_READY=.81,BOSS_SLIDE_MS=790,KISS_AURA_MS=1250;
const WIN_FEET=449,SAUSAGE_DROP_MS=900,SAUSAGE_HOLD_MS=3000,SAUSAGE_LOOK_MS=650;
const strikeMs=680;
const noteShakeMs=340,heroShakeMs=420,impactHoldMs=noteShakeMs+heroShakeMs;
const lastJoyGrowMs=220,lastJoyBurstMs=1050,lastJoyHoldMs=lastJoyGrowMs+impactHoldMs+lastJoyBurstMs;
const bossHitWindow=3000,bossFlinchMs=240;
const flames=new Image();
flames.src='assets/diddler/fire.png';
let elf,duel;
const integrated=gameShell.hasAttribute('data-bad-apple-intro');
const storyRoute=new URLSearchParams(location.search).get('story')==='1';
let artReady=false,installed=false,inStreet=false,restoreAdapter=null;
window.gamepadDuelControlsLocked=()=>installed&&(!duel||duel.win||duel.lost||duel.finale||duel.phase==='intro');
let storyCarry=null,storyIntroPlayed=false;
if(storyRoute){try{storyCarry=JSON.parse(sessionStorage.getItem('gr8skul.diddler-story')||'null')}catch{}}
if(storyRoute){score.StoryCarry=0;actionPoints.StoryCarry=1;}
function quitDiddlerStory(event){
 if(!storyRoute||integrated)return;event.stopImmediatePropagation();
 try{localStorage.removeItem('gr8skul.bad-apple-seven-rescues-run');localStorage.removeItem('gr8skul.bad-apple-seven-rescues-run.barbie-checkpoint');sessionStorage.removeItem('gr8skul.diddler-story')}catch{}
 location.assign('/game-actions/game.html');
}
for(const id of ['quitConfirm','endQuit'])document.getElementById(id)?.addEventListener('click',quitDiddlerStory,true);
function loadPng(url){
 return new Promise((resolve,reject)=>{
  const art=new Image();art.onload=()=>resolve(art);art.onerror=reject;
  art.src=url;
 });
}
function loadArt(url,rows,pair=false){
 return new Promise((resolve,reject)=>{
  const art=new Image();
  art.onerror=reject;
  art.onload=()=>{
   try{
    const tile=document.createElement('canvas');tile.width=pair?768:1536;tile.height=512*rows;
    const g=tile.getContext('2d');
    g.drawImage(art,0,pair?0:art.height*(1-rows/2),art.width,pair?art.height:art.height*rows/2,0,0,tile.width,tile.height);
    const image=g.getImageData(0,0,tile.width,tile.height),p=image.data;
    for(let i=0;i<p.length;i+=4){
     const key=Math.min(p[i+1],p[i+2])-p[i];
     if(key>28)p[i+3]=Math.max(0,255-2.3*(key-28));
    }
    g.putImageData(image,0,0);resolve(tile);
   }catch(err){reject(err)}
  };
  art.src=url;
 });
}
function spots(){
 const bossX=(duel?.phase==='approach'||duel?.arrival)&&Number.isFinite(duel.bossWorld)?duel.bossWorld-mazeDot.scroll:W*(duel?.bossFraction??.81);
 return {bossX,gx:bossX-13,gy:257};
}
// Fix Barbie on the left sidewalk during the duel, maximally separated
// from the boss's right-side combat mark without clipping her sprite.
function diddlerBarbieMark(){
 const halfWidth=CROSS_HEIGHT*512/490*1.07*streetDepth(mazeDot)/2;
 return Math.min(W*.30,Math.ceil(halfWidth)+4);
}
function fixedCombatBarbie(d){
 if(!d||d.arrival||d.win||d.lost||!['intro','live'].includes(d.phase))return false;
 const b=mazeDot;
 b.y=bcbWalkY();b.x=diddlerBarbieMark();
 b.worldX=b.scroll+b.x;b.walking=false;b.facing=1;b.stride=0;
 delete b.walkDirection;delete b.walkVelocity;
 return true;
}
function initFlock(d,now){
 const count=24;
 d.flockBorn=now;d.flockTarget='boss';
 // One persistent flock with individual motion phases and note sizes.
 d.flock=Array.from({length:count},(_,i)=>({
  offset:((i*7+11)%24)*Math.PI/12,
  bossOffset:((i*7+7)%count)*2*Math.PI/count,
  drift:Math.random()*Math.PI*2,speed:.002+Math.random()*.002,
  size:23+Math.random()*10,radius:66+Math.random()*21,
  bend:(Math.random()-.5)*155
 }));
}
function flockOrbit(d,p,now){
 const age=now-d.flockBorn,phase=age*p.speed+p.drift;
 const ruffle=.075*Math.sin(phase)+.036*Math.sin(phase*1.63);
 const h=p.size+2.5*Math.sin(phase*1.13),angle=.27*Math.sin(phase);
 if(d.flockTarget==='boss'){
  const {bossX}=spots(),a=p.bossOffset+age*.00095+ruffle;
  const rx=Math.min(112,W*.14)+5*Math.sin(phase*.86),ry=126+13*Math.cos(phase*.64);
  return {x:bossX+rx*Math.cos(a),y:283+ry*Math.sin(a),h:h*.93,angle};
 }
 const kick=Math.max(0,((d.deflect||0)-now)/240);
 const a=(d.flockBearing||0)+p.offset+age*.00085+ruffle;
 const r=p.radius+9*Math.cos(phase*.83)+kick*13;
 return {x:mazeDot.x+r*Math.cos(a),y:streetY(mazeDot)+r*Math.sin(a),h:h+kick*6,angle};
}
function flockLeg(from,to,t,bendX,bendY){
 const u=t*t*(3-2*t),arc=4*u*(1-u);
 return {x:from.x+(to.x-from.x)*u+bendX*arc,
  y:from.y+(to.y-from.y)*u+bendY*arc,
  h:from.h+(to.h-from.h)*u,angle:from.angle+(to.angle-from.angle)*u};
}
function flockPose(d,p,now){
 const end=flockOrbit(d,p,now),trip=p.trip;
 if(!trip||now>=trip.at+trip.gather+trip.fly)return end;
 const {gx,gy}=spots();
 const dock={x:gx+13*Math.cos(p.drift),y:gy+11*Math.sin(p.drift),h:p.size*.72,angle:.12*Math.sin(p.drift)};
 const elapsed=Math.max(0,now-trip.at);
 if(elapsed<trip.gather){
  const from={x:trip.x*W,y:trip.y,h:trip.h,angle:trip.angle};
  return flockLeg(from,dock,elapsed/trip.gather,trip.gatherX,trip.gatherY);
 }
 return flockLeg(dock,end,Math.min(1,(elapsed-trip.gather)/trip.fly),trip.flyX,trip.flyY);
}
function moveFlock(d,target,now,bearing){
 if(!d.flock)initFlock(d,now);
 if(d.flockTarget===target)return;
 // Capture every current position, even in mid-flight, for a seamless recall.
 const poses=d.flock.map(p=>flockPose(d,p,now));
 d.flockTarget=target;
 if(target==='barbie')d.flockBearing=bearing;
 const {gx}=spots(),cross=Math.abs(gx-mazeDot.x);
 for(let i=0;i<d.flock.length;i++){
  const p=d.flock[i],from=poses[i];
  const outward=target==='barbie';
  p.trip={at:now,x:from.x/W,y:from.y,h:from.h,angle:from.angle,
   gather:outward?220+Math.random()*190:Math.max(350,cross*.9)+Math.random()*180,
   fly:outward?Math.max(400,cross*.9)+Math.random()*230:280+Math.random()*160,
   gatherX:Math.sin(p.drift)*25,gatherY:outward?p.bend*.46:p.bend,
   flyX:Math.cos(p.drift)*28,flyY:outward?p.bend:p.bend*.38};
 }
}
function launchGuard(d,bearing,now){
 d.guard=bearing;d.chain=0;d.deflect=0;
 moveFlock(d,'barbie',now,bearing);
 d.swarm=d.flock;
}
function recallFlock(d,now){
 moveFlock(d,'boss',now);
 d.guard=null;d.swarm=null;d.deflect=0;d.openUntil=now+750;
}
function drawFlock(d,now){
 if(!d.flock)return;
 const kick=d.guard!=null?Math.max(0,((d.deflect||0)-now)/240):0;
 ctx.save();ctx.shadowColor=kick?'#ffffff80':'#baff1980';ctx.shadowBlur=5+kick*8;
 for(const p of d.flock){
  const {x,y,h,angle}=flockPose(d,p,now);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.drawImage(greenNote,-h*.375,-h/2,h*.75,h);
  ctx.restore();
 }
 ctx.restore();
}
function drawSprite(sheet,index,x,y,height,turn){
 ctx.save();ctx.translate(x,y);
 ctx.rotate(turn);
 ctx.drawImage(sheet,index%4*384,Math.floor(index/4)*512,384,512,-height*.375,-height,height*.75,height);ctx.restore();
}
function makeDuel(now){
 const d={pauseUntil:0,prize:0,phase:'approach',since:now,next:now+1200,shots:[],queue:[],flash:0,width:W,desktop:desktopRules(),bossHits:0,bossHitDeadline:0};
 initFlock(d,now);return d;
}
function previewStreetDiddler(g,now){
 if(!integrated||!artReady||g.phase!=='walkout'||!Number.isFinite(g.diddlerWorld))return;
 if(!g.duel)g.duel=makeDuel(now);
 duel=g.duel;duel.bossWorld=g.diddlerWorld;
 const {bossX}=spots();
 if(bossX < -200||bossX>W+200)return;
 const pose=[0,1,2,3,2,1][Math.floor(Math.max(0,now-duel.since)/420)%6];
 drawSprite(elf,pose,bossX,449,328,0);drawFlock(duel,now);
}
window.drawStreetDiddlerPreview=previewStreetDiddler;
window.startStreetDiddler=function(g,now){
 if(!integrated||!artReady)return false;
 if(installed)return true;
 const priorPhase=g.phase;
 duel=g.duel??makeDuel(now);g.duel=duel;
 if((priorPhase!=='diddler'||duel.phase==='approach')&&!duel.arrival){
  const initial=(g.diddlerWorld-mazeDot.scroll)/W;
  duel.bossFraction=g.directDuel?Math.min(initial,.65):initial;
  duel.phase='intro';duel.introAt=now;duel.shots=[];duel.queue=[];delete duel.introShot;
  if(g.directDuel){
   duel.slide={from:duel.bossFraction,to:BOSS_READY,at:now};
   fixedCombatBarbie(duel);delete duel.bossWorld;
  }else{
   duel.bossWorld=g.diddlerWorld;
   duel.arrival={cameraGoal:mazeDot.scroll+W*.22};
   delete duel.slide;
  }
  notes.length=0;
  // Retry from this exact street scene, not from a new title screen.
  g.phase='walkout';g.faded=true;captureStoryRoundCheckpoint('diddler',now);
 }
 g.phase='diddler';inStreet=true;installDiddler(true);
 return true;
};
function installDiddler(street=false){
 if(installed)return;installed=true;inStreet=street;
 if(duel){
  delete duel.quarterGroup;
  // Clean out extra blocking projectiles from older saved rounds.
  duel.queue=(duel.queue||[]).filter(n=>n.lane===0||n.lane===2);
  duel.shots=(duel.shots||[]).filter(n=>n.lane===0||n.lane===2);
 }
 // Retain every main-game function for retry, quit and chapter selection.
 const original={arenaSaveKey,readMazeRun,saveRunProgress,showHiScoreEntry,gameTitle,showGameMenu,drawBcbShops,startMazeWave,scrollBom,resizeWalkingTarget,updateBarbieWalk,progressMazeWave,resolveBcbPayoutHit,move,allowedNoteIndex,updateFireStick,fire,updateMazeDot,checkEnemyContact,updateSpider,updateGoblin,updateRobot,updateGoblinEffects,updateBcbExtras,mazeSegmentHitsDot,noteHitsPair,drawBomCast,beginLevel};
 restoreAdapter=()=>{
  ({arenaSaveKey,readMazeRun,saveRunProgress,showHiScoreEntry,gameTitle,showGameMenu,drawBcbShops,startMazeWave,scrollBom,resizeWalkingTarget,updateBarbieWalk,progressMazeWave,resolveBcbPayoutHit,move,allowedNoteIndex,updateFireStick,fire,updateMazeDot,checkEnemyContact,updateSpider,updateGoblin,updateRobot,updateGoblinEffects,updateBcbExtras,mazeSegmentHitsDot,noteHitsPair,drawBomCast,beginLevel}=original);
  installed=false;inStreet=false;duel=null;
 };
 if(!street){
 arenaSaveKey=()=> 'gr8skul.diddler.sandbox';
readMazeRun=()=>null;
saveRunProgress=()=>{};
showHiScoreEntry=()=>{};
gameTitle=()=>title;
const normalMenu=showGameMenu;
showGameMenu=function(message,level,finished=false){
 normalMenu('',WALK_SELECTION,finished);
 document.title=title;
 gameMessage.textContent='';
 gameMessage.hidden=true;
 startButton.textContent=storyRoute&&finished?'Retry Round':'Start';
 const endQuit=document.getElementById('endQuit');if(endQuit)endQuit.hidden=!(storyRoute&&finished);
 if(hint){hint.textContent='';hint.hidden=true;}
};
startButton.addEventListener('click',()=>{if(hint)hint.hidden=true;gameMessage.hidden=false});
document.getElementById('quit').addEventListener('click',()=>{if(!quitControls.hidden)gameMessage.hidden=false});
const retry=document.getElementById('bossRetry');if(retry)retry.onclick=()=>{closePauseMenu();beginLevel(WALK_SELECTION)};
const musicShop=new Image();
musicShop.src='assets/scenery/shops/music.webp';
drawBcbShops=function(){
 ctx.fillStyle='#351e2b';ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 if(musicShop.naturalWidth){
  const width=Math.max(675,W*.74);
  for(let i=-1;i<=1;i++)ctx.drawImage(musicShop,(W-width)/2+i*width,0,width+1,BCB_SHOP_HEIGHT);
  ctx.fillStyle='#1e112b75';ctx.fillRect(0,0,W,BCB_SHOP_HEIGHT);
 }
};
startMazeWave=function(number,now){
 mazeWave={number:1,doors:[],arrivals:[]};
 bomScene(now);
 hero.x=W*.19;hero.y=438-streetOffset(hero);
 mazeDot.walking=false;duel={pauseUntil:0,prize:0,phase:'live',since:now,next:now+1200,shots:[],queue:[],flash:0,width:W,desktop:desktopRules(),bossHits:0,bossHitDeadline:0};
 fixedCombatBarbie(duel);initFlock(duel,now);
 if(storyRoute){
  score.StoryCarry=Math.max(0,Number(storyCarry?.total)||0);
  if(storyCarry?.runId)hiScoreRunId=storyCarry.runId;
  updateScore();
  if(!storyIntroPlayed){
   duel.phase='intro';duel.introAt=now;
   mazeDot.walking=false;mazeDot.facing=1;
  }
 }
};
 }else{
  // A resumed live duel also uses the fixed mark; ending animations do not.
  fixedCombatBarbie(duel);
  // Keep the main game's score/save/menu behavior and storefront renderer.
  showGameMenu=function(...args){const result=original.showGameMenu(...args);restoreAdapter();return result};
  beginLevel=function(...args){restoreAdapter();return original.beginLevel(...args)};
 }
function advanceDiddlerArrival(d,dt){
 const b=mazeDot,a=d.arrival,step=Math.max(0,dt);
 // Advance the camera independently of GS. When it catches him, carry only
 // as far as necessary to keep him inside the playable screen.
 const delta=Math.min(Math.max(0,a.cameraGoal-b.scroll),180*step);
 if(delta){
  b.scroll+=delta;
  hero.x=Math.max(27,Math.min(W-27,Math.max(stickClearance(),hero.x-delta)));
  shiftBcbEnemies(delta);
  for(const p of [...spiderBursts,robotBurst,goblinBurst,...pointAwards]){
   if(!p)continue;for(const key of ['x','startX','targetX'])if(Number.isFinite(p[key]))p[key]-=delta;
  }
 }
 const bossTarget=a.cameraGoal+BOSS_READY*W,bossDx=bossTarget-d.bossWorld;
 d.bossWorld+=Math.sign(bossDx)*Math.min(Math.abs(bossDx),145*step);
 b.y=bcbWalkY();
 if(!Number.isFinite(b.worldX))b.worldX=b.scroll+b.x;
 const barbieTarget=a.cameraGoal+diddlerBarbieMark(),dx=barbieTarget-b.worldX;
 const walk=Math.min(Math.abs(dx),185*step);
 b.walking=Math.abs(dx)>.5;
 if(b.walking){b.facing=Math.sign(dx);b.worldX+=b.facing*walk;b.stride=((b.stride||0)+walk*8)%1040;}
 b.x=b.worldX-b.scroll;
 if(Math.abs(barbieTarget-b.worldX)<=.5){b.worldX=barbieTarget;b.x=b.worldX-b.scroll;stopBarbieWalk();}
 if(b.scroll>=a.cameraGoal-.01&&Math.abs(bossTarget-d.bossWorld)<=.5&&Math.abs(barbieTarget-b.worldX)<=.5){
  d.bossFraction=BOSS_READY;delete d.bossWorld;delete d.arrival;
  fixedCombatBarbie(d);return true;
 }
 return false;
}
function updateStoryIntro(d,dt,now){
 // GS can move freely while the camera and both actors reach their marks.
 if(d.arrival&&!advanceDiddlerArrival(d,dt))return;
 fixedCombatBarbie(d);
 // The Diddler retreats into his combat mark before firing the heart.
 if(d.slide){
  const t=Math.min(1,Math.max(0,(now-d.slide.at)/BOSS_SLIDE_MS)),u=t*t*(3-2*t);
  d.bossFraction=d.slide.from+(d.slide.to-d.slide.from)*u;
  if(t<1)return;
  delete d.slide;
 }
 if(!d.introShot&&mazeDot.x>=0&&mazeDot.x<=W){
  const {gx,gy}=spots();d.introShot=true;
  d.shots=[{lane:0,red:true,born:now,x:gx,y:gy,vx:0,vy:0,until:now+7000}];
 }
 const n=d.shots[0];if(!n)return;
 const dx=mazeDot.x-n.x,dy=streetY(mazeDot)-n.y,dist=Math.hypot(dx,dy),step=310*dt;
 if(dist<=step+12){
  d.phase='live';d.shots=[];d.since=now;d.next=now+1200;d.prize=0;
  stopBarbieWalk();storyIntroPlayed=true;
  return;
 }
 n.x+=dx/dist*step;n.y+=dy/dist*step;
}
function expireBossHits(d,now){
 if(d.bossHits&&now>d.bossHitDeadline){
  d.bossHits=0;d.bossHitDeadline=0;
 }
}
function interrupt(d,now){
 // Both input modes use the same three-hit interruption and flock recall.
 expireBossHits(d,now);
 d.bossFlinchAt=now;
 if(!d.bossHits)d.bossHitDeadline=now+bossHitWindow;
 d.bossHits=(d.bossHits||0)+1;
 if(d.bossHits<3)return;
 d.bossHits=0;d.bossHitDeadline=0;
 if(d.guard!=null){
  recallFlock(d,now);
 }
 const delay=now+rules.pause-Math.max(now,d.pauseUntil);
 d.pauseUntil=now+rules.pause;
 d.next+=delay;
 for(const shot of d.queue)shot.at+=delay;
}
function end(message){
 duel.phase='done';notes.length=0;duel.shots=[];duel.queue=[];
 if(inStreet&&duel.lost)prepareBarbieCheckpointRetry();
 const won=!!duel.win&&!duel.lost;
 showGameMenu(message,WALK_SELECTION,true);
 if(won){
  // Replace the generic end heading with the existing title PNG, not a new menu.
  const heading=document.getElementById('gameMessage');
  if(heading){
   const art=document.createElement('img');art.src='assets/title-text/my-girlfriend-barbie.png';
   art.alt='my girlfriend Barbie';art.width=960;art.height=343;art.className='diddler-victory-title';
   heading.replaceChildren(art);heading.hidden=false;
  }
 }
}

// Fixed arena with the normal street movement, including thumb clearance.
scrollBom=function(){hero.x=Math.max(hero.x,stickClearance())};
resizeWalkingTarget=function(ratio){
 hero.x=Math.max(27,Math.min(W-27,hero.x*ratio));
 if(duel?.pleas)for(const p of duel.pleas)p.x*=ratio;
 if(!fixedCombatBarbie(duel)){
  if(duel?.arrival)mazeDot.x=mazeDot.worldX-mazeDot.scroll;
  else{mazeDot.x=mazeDot.x*ratio;mazeDot.worldX=mazeDot.scroll+mazeDot.x;}
 }
 if(duel){for(const n of duel.shots){n.x*=ratio;if(duel.desktop&&n.route){if(Number.isFinite(n.px))n.px*=ratio;n.vx*=ratio}}duel.width=W}
};
updateBarbieWalk=()=>{if(!duel?.arrival)mazeDot.walking=false};
progressMazeWave=resolveBcbPayoutHit=()=>{};
const normalMove=move;
move=dt=>{if(!duel?.win&&!duel?.lost&&!duel?.finale)normalMove(dt)};
// Cap both held repeats and manual taps at half notes throughout the duel.
const manualTier=allowedNoteIndex,repeatFire=updateFireStick,normalFire=fire;
let repeating=false;
allowedNoteIndex=()=>repeating?1:Math.min(1,manualTier());
currentNote=Math.min(1,currentNote);
updateFireStick=now=>{
 if(duel?.win||duel?.finale||duel?.phase==='intro')return;
 repeating=true;
 try{repeatFire(now)}finally{repeating=false}
};
function shotBearing(){
 return Math.atan2(streetY(hero)-streetY(mazeDot),hero.x-mazeDot.x);
}








function guarded(d,bearing){
 return d.guard!=null;
}
function registerBarbieHit(d,bearing,now){
 d.chain=(d.chain||0)+1;
 if(d.chain===2)launchGuard(d,bearing,now);
 pull(-1,now);
}
function swarmBlocks(d,x,y,nx,ny){
 return d.guard!=null&&pointSegmentDistance(mazeDot.x,streetY(mazeDot),x,y,nx,ny)<=77;
}
fire=(...args)=>{
 if(duel?.win||duel?.finale||duel?.phase==='intro')return false;
 const fired=normalFire(...args);
 if(fired)notes[notes.length-1].bearing=shotBearing();
 return fired;
};
function finishVolley(d,now,shot,x,y){
 // The last Joy point is gone, but GS stays alive to witness Barbie's reveal.
 clearInputs();whiteFlashUntil=strumUntil=0;hero.phase=0;
 setFacing(shot.x-hero.x,shot.y-streetY(hero));
 notes.length=0;d.queue=[];d.shots=[];d.pauseUntil=0;
 d.lastJoy={at:now,x:x/W,y,size:72*.74*shotScale(y),burst:makeLastJoyBurst()};
 hurtUntil=now+lastJoyHoldMs+100;
 d.finale=true;d.remaining=rules.bossGoal-d.prize;d.next=now+lastJoyHoldMs+250;
}
function rapidFire(d,dt,now){
 if(d.lastJoy){
  // The whole arena holds until the nonfatal impact animation has finished.
  if(now-d.lastJoy.at<lastJoyHoldMs)return;
  d.lastJoy=null;hurtUntil=0;d.next=now+250;
 }
 if(d.remaining>0&&now>=d.next){
  const {gx,gy}=spots();
  d.shots.push({x:gx,y:gy,born:now,lane:0,red:true});
  d.remaining--;d.next=now+155;
 }
 for(let i=d.shots.length-1;i>=0;i--){
  const n=d.shots[i],dx=mazeDot.x-n.x,dy=streetY(mazeDot)-n.y;
  const dist=Math.hypot(dx,dy),step=dt*950;
  if(dist<=step+18){
   d.shots.splice(i,1);pull(1,now);
   if(d.lost)return;
  }else{n.x+=step*dx/dist;n.y+=step*dy/dist}
 }
}
function finisherTarget(){
 const height=2*arenaHalfHeight()*1.05*streetDepth(hero);
 return {height,x:hero.x,y:streetFeet(hero)-height/2};
}
function impactTremor(age,duration,amplitude){
 if(age<0||age>=duration)return {x:0,y:0,angle:0};
 const strength=Math.min(1,age/26,(duration-age)/26);
 return {x:amplitude*strength*Math.sin(age*.107),
  y:amplitude*.48*strength*Math.sin(age*.151),
  angle:.06*strength*Math.sin(age*.125)};
}
function drawRedImpactGlyph(x,y,size,angle,alpha=1){
 // The visible glyph fills about three quarters of its source tile.
 const h=size/.74;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=alpha;
 ctx.drawImage(redNote,-h*.375,-h*.47,h*.75,h);
 ctx.restore();
}
function drawHeldRed(target,age){
 const jitter=impactTremor(age,noteShakeMs,13);
 drawRedImpactGlyph(target.x+jitter.x,target.y+jitter.y,target.height,jitter.angle,
  age>=noteShakeMs?.76:1);
}
function makeLastJoyBurst(){
 // Hundreds of tiny copies of the original red note, with varied size,
 // direction and lifetime. GS himself survives this particle burst.
 return Array.from({length:240},(_,i)=>{
  const angle=i*2.39996+(Math.random()-.5)*.22,speed=75+Math.random()*375;
  return {vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:620+Math.random()*430,
   size:4+Math.random()*9,x:Math.cos(angle)*(2+Math.random()*13),y:Math.sin(angle)*(2+Math.random()*13)};
 });
}
function drawLastJoyBurst(a,target,age){
 if(age<0||age>=lastJoyBurstMs)return;
 const t=age/1000;
 ctx.save();
 for(const p of a.burst||[]){
  if(age>=p.life)continue;
  const alpha=Math.max(0,1-age/p.life),w=p.size*.75,h=p.size;
  const x=target.x+p.x+p.vx*t*(1-t*.22),y=target.y+p.y+p.vy*t*(1-t*.22)+52*t*t;
  ctx.globalAlpha=alpha;
  ctx.drawImage(redNote,x-w/2,y-h/2,w,h);
 }
 ctx.restore();
}
function drawLastJoyNote(d,now){
 const a=d.lastJoy,age=now-a.at,target=finisherTarget();
 if(age<lastJoyGrowMs){
  // Grow the actual incoming note from its contact point to GS's full size.
  const t=Math.max(0,age/lastJoyGrowMs),u=t*(2-t);
  drawRedImpactGlyph(a.x*W+(target.x-a.x*W)*u,a.y+(target.y-a.y)*u,
   a.size+(target.height-a.size)*u,0);
 }else if(age<lastJoyGrowMs+impactHoldMs)drawHeldRed(target,age-lastJoyGrowMs);
 else drawLastJoyBurst(a,target,age-lastJoyGrowMs-impactHoldMs);
}


function pull(side,now){
 const d=duel,b=mazeDot;
 d.startLift=strikeLift(d,now);
 d.impactAt=now;
 d.prize+=side;d.flash=now+230;d.side=side;
 if(d.prize>-rules.gsGoal&&d.prize<rules.bossGoal)return;
 stopBarbieWalk();
 Object.assign(b,{bonusHitAt:now,stage:0,lowerAt:0,crossing:'out',walkAt:now+(side<0?strikeMs:0),walkStep:0,rings:[]});
 d.lost=side>0;
 if(!d.lost){
  clearInputs();hero.phase=0;strumUntil=0;
  // Walk to the opposite side of the arena, then reunite for the kiss.
  d.win={phase:'walk',walkAt:now+strikeMs};
  delete b.crossing;delete b.revealAt;
 }
 if(d.lost){d.finale=true;clearInputs();hero.phase=0;strumUntil=0;d.lossFromX=b.x/W;d.lossFromY=b.y;d.pleas=[];d.nextPleaAt=now+strikeMs;}
 d.shots=[];d.queue=[];d.contact=0;

 hurtUntil=whiteFlashUntil=0;
}
// Victory-only sizing: use Barbie's existing final depth curve for both actors,
 // matching the visible crown-to-sole height rather than the padded sprite cell.
function victoryDepthAt(feet){return streetScaleAt((feet-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),true)}
function victoryHeight(a){return KISS_HEIGHT*victoryDepthAt(streetFeet(a))}
function victoryEase(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
function victoryHeroScale(d,now){
 const blend=victoryEase((now-(d.win.walkAt??now-WIN_SCALE_MS))/WIN_SCALE_MS);
 const base=frameHeight*SPRITE_SCALE*arenaHeroScale()*GS_VISIBLE_RATIO;
 return {k:streetDepth(hero)+(victoryHeight(hero)/base-streetDepth(hero))*blend,
  footLift:arenaHeroScale()*(frameHeight*SPRITE_SCALE*GS_SOLE_PAD-1)*blend};
}
function kissGap(){return 166*victoryHeight(hero)/KISS_SHEET_HEIGHT}
function kissBlend(d,now){
 if(d.win?.phase!=='kiss'||!kissArt?.naturalWidth)return 0;
 const elapsed=now-d.win.kissAt;
 return Math.min(victoryEase(elapsed/KISS_BLEND_MS),victoryEase((KISS_ENDS.at(-1)-elapsed)/KISS_BLEND_MS));
}
function drawWinBarbieWalk(a,alpha){
 if(!barbieWalkSheet?.naturalWidth)return false;
 const frame=barbieFrameEnds.findIndex(end=>a.stride<end);
 const i=frame<0?0:frame,fw=barbieWalkSheet.naturalWidth/4,fh=barbieWalkSheet.naturalHeight/2;
 const [top,sole]=WIN_WALK_BOUNDS[i],height=victoryHeight(a),k=height/(sole-top+1),feet=streetFeet(a);
 ctx.save();ctx.globalAlpha*=alpha;ctx.translate(a.x,feet);ctx.scale(a.facing||1,1);
 // The walk atlas's true silhouette and soles are calibrated per frame.
 ctx.drawImage(barbieWalkSheet,i%4*fw,Math.floor(i/4)*fh,fw,fh,-96*k,-(sole+1)*k,192*k,256*k);
 ctx.restore();return true;
}
function winSideX(){
 // Keep both characters in frame where possible without moving GS or
 // mirroring the right-handed paired sprite.
 const left=hero.x-kissGap();
 return left>=23?left:Math.min(W-23,hero.x+kissGap());
}
function winHeroGoal(){
 // Account for the enlarged pair before walking to the left mark, even on a narrow screen.
 const leftClearance=(KISS_ANCHOR_X-48)*KISS_HEIGHT*victoryDepthAt(WIN_FEET)/KISS_SHEET_HEIGHT+12;
 return Math.min(W-52,Math.max(leftClearance,W*.25));
}
function moveWinHero(goalX,goalFeet,dt){
 const dx=goalX-hero.x,dy=goalFeet-streetFeet(hero),distance=Math.hypot(dx,dy);
 const step=Math.min(distance,Math.max(0,dt)*215*streetDepth(hero));
 if(step>.001){
  setFacing(dx,dy);hero.x+=dx/distance*step;hero.y+=dy/distance*step;
  hero.phase+=step*15/215;
 }
 if(distance<=step+.5){hero.x=goalX;hero.y=goalFeet-streetOffset(hero);hero.phase=0;setFacing(1,0);return true}
 return false;
}
function moveWinBarbie(goalX,goalFeet,dt){
 const b=mazeDot,dx=goalX-b.x,dy=goalFeet-streetFeet(b),distance=Math.hypot(dx,dy);
 const step=Math.min(distance,Math.max(0,dt)*220*streetDepth(b));
 if(distance>.5&&step>0){
  b.x+=dx/distance*step;b.y+=dy/distance*step;b.worldX=b.scroll+b.x;
  if(Math.abs(dx)>1)b.facing=dx>0?1:-1;
  b.stride=((b.stride||0)+step*8)%1040;b.walking=true;
 }
 if(distance<=step+.5){b.x=goalX;b.worldX=b.scroll+b.x;b.y=goalFeet-streetOffset(b);stopBarbieWalk();return true}
 return false;
}
function kissAuraGeometry(d,now){
 const w=d.win,feet=streetFeet(hero);
 const x=hero.x-kissGap()*.5,y=feet-victoryHeight(hero)*.68;
 const t=Math.max(0,Math.min(1,(now-w.auraAt)/KISS_AURA_MS));
 const reach=Math.hypot(Math.max(x,W-x),Math.max(y,H-y))+40;
 return {x,y,t,r:12+reach*t**1.25};
}
function updateDiddlerWin(d,dt,now){
 const b=mazeDot,w=d.win,feet=streetFeet(hero);
 // Older saves could be captured during the previous reveal ending.
 if(!w.phase){w.phase=d.burst?'settle':'walk';w.walkAt=now;delete b.crossing;delete b.revealAt;b.boomUntil=0;delete b.auraStart;if(d.burst&&!d.contact)d.contact=now}
 notes.length=0;d.shots=[];d.queue=[];
 if(d.contact&&w.sausageAt==null){
  w.sausageAt=now+SAUSAGE_LOOK_MS;w.sausageLandedAt=w.sausageAt+SAUSAGE_DROP_MS;
 }
 if(w.phase==='walk'&&now>=w.walkAt){
  const goal=winHeroGoal(),dir=hero.x>=goal?-1:1;
  const reached=moveWinHero(goal,WIN_FEET,dt);
  // Barbie trails the walking GS instead of racing straight to the kiss point.
  if(reached){w.phase='approach';w.approachAt=now}
  else moveWinBarbie(Math.max(23,Math.min(W-23,hero.x-dir*(kissGap()+24))),streetFeet(hero),dt);
 }
 if(w.phase!=='walk')hero.phase=0;
 if(w.phase==='approach'&&now>=(w.approachAt??w.walkAt)){
  // The shared kiss sheet has Barbie on GS's left, at the same depth.
  if(moveWinBarbie(Math.max(0,hero.x-kissGap()),streetFeet(hero),dt)&&now>=(w.walkAt??now-WIN_SCALE_MS)+WIN_SCALE_MS){
   w.phase='kiss';w.kissAt=now;setFacing(0,1);
  }
 }
 if(w.phase==='kiss'){
  const elapsed=now-w.kissAt;
  if(elapsed>=KISS_ENDS[2]&&!d.burst){
   d.burst=true;w.auraAt=now;
   awardMazeBonus(now,b.bonusHitAt); // preserve the established victory payout
   // A new kiss aura uses the kiss's origin, never the reveal pose.
   delete b.auraStart;b.boomUntil=0;b.stage=0;
   if(typeof restoreBonusJoy==='function')restoreBonusJoy();
  }
  if(elapsed>=KISS_ENDS.at(-1)){
   w.phase='settle';b.x=hero.x-kissGap();b.worldX=b.scroll+b.x;b.y=feet-streetOffset(b);b.stride=0;b.walking=true;
  }
 }
 if(w.phase==='settle'&&moveWinBarbie(winSideX(),feet,dt)){
  w.phase='stand';w.standAt=now;b.stage=0;b.facing=1;stopBarbieWalk();delete b.bonusHitAt;
 }
 if(w.auraAt!=null&&!d.contact){
  const {x,y,r,t}=kissAuraGeometry(d,now),{gx,gy}=spots();
  if(t>=1||Math.hypot(gx-x,gy-y)<=r+18){
   d.contact=now;w.sausageAt=Math.max(now+SAUSAGE_LOOK_MS,w.auraAt+KISS_AURA_MS);
   w.sausageLandedAt=w.sausageAt+SAUSAGE_DROP_MS;
  }
 }
}
function followLosingBarbie(dt,now){
 const b=mazeDot,feet=streetFeet(b);
 const targetX=Math.max(27,Math.min(W-27,b.x-Math.min(105,W*.16)));
 const targetFeet=Math.max(BCB_SHOP_HEIGHT+6,Math.min(H-30,feet-34));
 const dx=targetX-hero.x,dy=targetFeet-streetFeet(hero),distance=Math.hypot(dx,dy);
 const step=Math.min(distance,Math.max(0,dt)*Math.max(265,W*.39));
 if(step>.001){
  setFacing(dx,dy);hero.x+=dx/distance*step;hero.y+=dy/distance*step;hero.phase+=step*23/215;
 }else{setFacing(b.x-hero.x,feet-streetFeet(hero))}
 if(distance<=step+.5){hero.x=targetX;hero.y=targetFeet-streetOffset(hero);return true}
 return false;
}
// The losing chase is cinematic: these golden pleas cannot score or reverse the result.
const PLEA_INTERVAL=170;
function updateDiddlerPleas(d,dt,now,launch){
 const target={x:mazeDot.x,y:streetY(mazeDot)},pleas=d.pleas??=[];
 if(launch&&now>=(d.nextPleaAt??0)){
  const aimed=facePoint(target),origin=aimed.origin;
  pleas.push({x:origin.x,y:origin.y,born:now,depth:streetDepth(hero),type:2+(pleas.length%2)});
  d.nextPleaAt=now+PLEA_INTERVAL;playStrum(now,PLEA_INTERVAL,true);
 }
 for(let i=pleas.length-1;i>=0;i--){
  const p=pleas[i],dx=target.x-p.x,dy=target.y-p.y,dist=Math.hypot(dx,dy),step=dt*420;
  if(dist<=step+12||now-p.born>950){pleas.splice(i,1);continue}
  p.x+=dx/dist*step;p.y+=dy/dist*step;
  p.depth+=(streetDepth(mazeDot)-p.depth)*Math.min(1,dt*5);
 }
}
function drawDiddlerPleas(d){
 for(const p of d.pleas||[]){
  const art=noteSprites[p.type];if(!art?.naturalWidth)continue;
  const w=art.naturalWidth/3*p.depth,h=art.naturalHeight/3*p.depth;
  ctx.save();ctx.shadowColor='#ffe39b';ctx.shadowBlur=12;
  ctx.drawImage(art,p.x-w/2,p.y-h/2,w,h);ctx.restore();
 }
}
function lossHeroTarget(d){
 return streetFeet(hero)- (d.kneelAt!=null?53:80)*streetDepth(hero);
}
function drawDiddlerKneel(d,now){
 if(d.kneelAt==null||!kneelArt?.naturalWidth)return false;
 // Ground the kneeling pose at the same feet/depth as the standing sprite.
 const feet=streetFeet(hero),t=Math.max(0,Math.min(1,(now-d.kneelAt)/210));
 const height=112+(1-t)*(1-t)*28,width=height*kneelArt.naturalWidth/kneelArt.naturalHeight;
 if(typeof drawVictoryShadow==='function')drawVictoryShadow(hero.x,feet,112);
 ctx.drawImage(kneelArt,hero.x-width*.5,feet-height,width,height);return true;
}
function drawDiddlerKiss(d,now,alpha=1){
 if(d.win?.phase!=='kiss'||!kissArt?.naturalWidth)return false;
 const elapsed=now-d.win.kissAt,slot=KISS_ENDS.findIndex(end=>elapsed<end),frame=slot<0?5:slot;
 const feet=streetFeet(hero),height=victoryHeight(hero),k=height/KISS_SHEET_HEIGHT;
 const fw=kissArt.naturalWidth/3,fh=kissArt.naturalHeight/2;
 if(typeof drawVictoryShadow==='function'){
  drawVictoryShadow(hero.x,feet,height,alpha);
  drawVictoryShadow(hero.x-kissGap(),feet,height,alpha);
 }
 ctx.save();ctx.globalAlpha*=alpha;
 ctx.drawImage(kissArt,frame%3*fw,Math.floor(frame/3)*fh,fw,fh,
  hero.x-KISS_ANCHOR_X*k,feet-KISS_ANCHOR_Y*k,fw*k,fh*k);ctx.restore();
 return true;
}
function drawDiddlerKissAura(d,now){
 if(d.win?.auraAt==null)return;
 const {x,y,t,r}=kissAuraGeometry(d,now);if(t>=1)return;
 ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*6);drawGameRing(ctx,'pink',x,y,r);ctx.restore();
}
function drawSausageFest(d,now){
 const win=d.win;if(!win||win.sausageAt==null||win.sausageHidden||now<win.sausageAt||!sausageFest?.naturalWidth)return;
 const {bossX}=spots(),aspect=sausageFest.naturalWidth/sausageFest.naturalHeight;
 const finalW=Math.min(255,W*.48,(449-328-8)*aspect),largeW=Math.min(W*.95,H*.70*aspect);
 const t=Math.min(1,(now-win.sausageAt)/SAUSAGE_DROP_MS);
 // Starts as a giant screen-filling graphic, then accelerates down and right.
 const u=t*t,scaleT=t*t*(3-2*t);
 const targetX=Math.max(finalW/2+4,Math.min(W-finalW/2-4,bossX)),targetY=449-328*.54;
 const topY=largeW/aspect/2+6;
 const x=W/2+(targetX-W/2)*u,y=topY+(targetY-topY)*u;
 const width=largeW+(finalW-largeW)*scaleT,height=width/aspect;
 const impact=now-win.sausageLandedAt;
 // Squash on contact and snap back; the character's angry pose follows the slam.
 if(impact>=0&&impact<260){
  const k=(1-impact/260)*Math.sin(impact/260*Math.PI*2+Math.PI/2);
  ctx.save();ctx.translate(x,y);ctx.scale(1+.17*k,1-.18*k);
  ctx.drawImage(sausageFest,-width/2,-height/2,width,height);ctx.restore();
 }else ctx.drawImage(sausageFest,x-width/2,y-height/2,width,height);
}
// The final strike is separate from live combat and its projectile queue.
// It can hit GS only after Barbie's losing reveal has finished.
function startDiddlerLossStrike(d,now){
 const {gx,gy}=spots(),distance=Math.hypot(hero.x-gx,lossHeroTarget(d)-gy);
 d.contact=0;
 d.lossStrike={born:now,travelMs:Math.max(500,Math.min(2000,distance/420*1000))};
}
function updateDiddlerLossStrike(d,now){
 const s=d.lossStrike;if(!s||s.impactAt!=null||now<s.born+s.travelMs)return;
 s.impactAt=now;d.contact=now;hero.phase=0;hurtUntil=0;
 // Keep the duel's loss/checkpoint lifecycle, rather than invoking the
 // ordinary player's death/sweep route. The burst is local to this scene.
 const colors=['#ffda73','#f66d58','#ff4180','#e7b66e','#f4f0df','#79c6bd'];
 s.fragments=Array.from({length:108},(_,i)=>{
  const angle=i*2.39996+Math.random()*.35,speed=85+Math.random()*230;
  return {vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-105,
   size:4+Math.random()*11,life:.8+Math.random()*.85,angle:Math.random()*6,spin:(Math.random()-.5)*13,
   color:colors[i%colors.length],note:i%3===0};
 });
}
function drawDiddlerLossStrike(d,now){
 const s=d.lossStrike;if(!s)return;
 const {gx,gy}=spots(),x=hero.x,y=lossHeroTarget(d);
 if(s.impactAt==null){
  const t=Math.max(0,Math.min(1,(now-s.born)/s.travelMs)),px=gx+(x-gx)*t,py=gy+(y-gy)*t;
  ctx.save();ctx.translate(px,py);const k=shotScale(py);ctx.scale(k,k);
  ctx.shadowColor='#ff142e80';ctx.shadowBlur=12;
  ctx.drawImage(redNote,-27,-36,54,72);ctx.restore();return;
 }
 const age=Math.max(0,(now-s.impactAt)/1000),depth=streetDepth(hero);
 // GS is removed at impact; red-note fragments and confetti scatter
 // from his exact depth-scaled location, with no slide or flattened pose.
 if(age<.24){
  ctx.save();ctx.globalAlpha=1-age/.24;ctx.strokeStyle='#ffd597';ctx.lineWidth=5*depth;ctx.beginPath();ctx.arc(x,y,(16+age*250)*depth,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 for(const p of s.fragments||[]){
  if(age>=p.life)continue;
  ctx.save();ctx.globalAlpha=Math.min(1,(p.life-age)*4);
  ctx.translate(x+p.vx*age*depth,y+(p.vy*age+100*age*age)*depth);
  ctx.rotate(p.angle+p.spin*age);const size=p.size*depth;
  if(p.note)ctx.drawImage(redNote,-size/2,-size*.66,size,size*1.32);
  else {ctx.fillStyle=p.color;ctx.fillRect(-size/2,-size/2,size,size*.6)}
  ctx.restore();
 }
}
function sequence(dt,now){
 const d=duel,b=mazeDot;
 if(d.win){updateDiddlerWin(d,dt,now);return}
 if(d.lost&&b.crossing){
  if(now-b.walkAt<strikeMs)return;
  const t=Math.min(1,(now-b.walkAt-strikeMs)/BCB_CROSS_MS);
  b.x=W*(d.lossFromX+(spots().bossX/W-d.lossFromX)*Math.min(1,t/.9));b.worldX=b.scroll+b.x;
  b.y=d.lossFromY+(H-115-d.lossFromY)*t;
  b.facing=1;b.stride=(now-b.walkAt)%1040;
  b.walkStep=Math.floor(t*20);
  const ready=followLosingBarbie(dt,now);
  updateDiddlerPleas(d,dt,now,t<1||!ready);
  if(t===1){
   d.turn=0;
   if(ready){delete b.crossing;b.revealAt=now;d.kneelAt=now;hero.phase=0;strumUntil=0;autoStrumThrough=0}
  }
 }else if(d.lost&&b.revealAt!=null){
  d.kneelAt??=b.revealAt;updateDiddlerPleas(d,dt,now,false);
  setFacing(1,0);
  const elapsed=now-b.revealAt;
  d.turn=elapsed<310?Math.floor(elapsed/155):Math.min(5,2+Math.floor(Math.max(0,elapsed-610)/155));
  if(d.turn===5){
   if(d.lost&&!d.lossStrike){d.burst=true;startDiddlerLossStrike(d,now)}
  }
 }else updateBcbCycle(dt,now);
 b.walking=false;
 if(b.auraStart!=null){
  const {x,y,r,gap,t}=mazeAuraGeometry(now),{gx,gy}=spots();
  const reached=(u,v)=>t>=1||Math.hypot(Math.abs(x-u)-gap,y-v)<=r+25;
  if(!d.contact&&reached(gx,gy))d.contact=now;

 }
 updateMazeAura(now);

}
updateMazeDot=function(dt,now){
 if(!duel||duel.phase==='done')return;
 const d=duel;d.dt=dt;fixedCombatBarbie(d);if(d.phase==='intro'){updateStoryIntro(d,dt,now);return}expireBossHits(d,now);
 if(d.finale&&!d.lost){rapidFire(d,dt,now);return}

 sequence(dt,now);
 if(d.lost)updateDiddlerLossStrike(d,now);
 if(d.win&&d.win.sausageLandedAt!=null&&now>=d.win.sausageLandedAt+SAUSAGE_HOLD_MS&&d.win.phase==='stand'){
  // Redraw the final scene with the graphic gone before the canvas freezes behind the menu.
  d.win.sausageHidden=true;
  if(typeof drawFieldBackground==='function')drawFieldBackground(now);
  drawBomCast(now);end('');return;
 }
 if(d.lost&&d.contact&&now>=d.contact+1800){end('Game over');return}
 if(d.win||d.lost||bcbProtected()||playerDead){
  d.shots=[];d.queue=[];d.since+=dt*1000;d.next=now+900;
  return;
 }
 if(now>=d.pauseUntil)launch(d,now);
};
function redRoutePoint(route,t){
 const u=1-t,w0=u*u*u,w1=3*u*u*t,w2=3*u*t*t,w3=t*t*t;
 const [a,b,c,e]=route.points;
 return {x:W*(w0*a.x+w1*b.x+w2*c.x+w3*e.x),y:w0*a.y+w1*b.y+w2*c.y+w3*e.y};
}
function makeRedRoute(n,target,side){
 // Opposing high/low bows are recalculated per volley, not straight lines
 // to Barbie. The final leg homes in on her if she moves.
 const endX=Math.max(20,Math.min(W-20,target.x)),endY=Math.max(135,Math.min(H-16,streetY(target)));
 const dx=endX-n.x,clamp=x=>Math.max(20,Math.min(W-20,x))/W;
 const upper=side<0;
 const y1=upper?138+Math.random()*25:H-24-Math.random()*26;
 const y2=upper?142+Math.random()*41:H-28-Math.random()*45;
 const route={t:0,side,points:[
  {x:n.x/W,y:n.y},
  {x:clamp(n.x+dx*.20+(Math.random()-.5)*55),y:y1},
  {x:clamp(n.x+dx*.76+(Math.random()-.5)*85),y:y2},
  {x:endX/W,y:endY}
 ]};
 let length=0,last=redRoutePoint(route,0);
 for(let i=1;i<=24;i++){
  const p=redRoutePoint(route,i/24);
  length+=Math.hypot(p.x-last.x,p.y-last.y);last=p;
 }
 route.duration=Math.max(.6,length/rules.speed);
 n.route=route;
 n.until=Math.max(n.until,n.born+route.duration*1000+2700);
}
function advanceRedRoute(n,dt){
 const route=n.route;
 if(!route)return false;
 if(dt<=0)return true;
 route.t=Math.min(1,route.t+dt/route.duration);
 const p=redRoutePoint(route,route.t);
 n.vx=(p.x-n.x)/dt;n.vy=(p.y-n.y)/dt;
 if(route.t>=1)n.route=null;
 return true;
}
function launch(d,now){
 if(now>=d.next&&!d.queue.length){
  if(d.desktop)d.routeSide=d.routeSide==null?(Math.random()<.5?-1:1):-d.routeSide;
  const choices=[0,1,2,3,4].filter(i=>now+i*rules.spacing-(d.lastRed??-Infinity)>=1700);
  const slot=choices[Math.floor(Math.random()*choices.length)]??4;
  const slots=[0,1,2,3,4].filter(i=>Math.abs(i-slot)>=2);
  const playerSlot=slots[Math.floor(Math.random()*slots.length)];
  // Keep the existing timing and spacing of the two seekers; the green
  // shield is the separate flock and no longer launches extra interceptors.
  d.queue=[{lane:0,at:now+slot*rules.spacing},{lane:2,at:now+playerSlot*rules.spacing}].sort((a,b)=>a.at-b.at);
  d.next=now+rules.interval;
 }
 if(!d.queue.length||now<d.queue[0].at)return;
 const {lane}=d.queue.shift(),{gx,gy}=spots();
 const target=lane===0?mazeDot:lane===2?hero:null;
 const a=target?Math.atan2(streetY(target)-gy,gx-target.x):[0,-.68,0,.64,1.04][lane]+.18*Math.sin(now/530);
 if(!lane)d.lastRed=now;
 const shot={lane,red:!!target,born:now,x:gx,y:gy,vx:-rules.speed*Math.cos(a),vy:rules.speed*Math.sin(a),until:now+4200};
 if(d.desktop&&target)makeRedRoute(shot,target,lane===0?d.routeSide:-d.routeSide);
 d.shots.push(shot);
}
function shotScale(y){
 const depth=Math.max(0,Math.min(1,(y-135)/(H-151)));
 return .32+1.12*depth+1.26*depth*depth;
}
function dodgeDiddlerShot(n,dt,now){
 // Only the live heart and red attack note evade incoming GS notes.
 if(!n.red||!(n.lane===0||n.lane===2)||now-n.born<220||dt<=0)return false;
 const margin=18,top=135,bottom=H-16,speed=235,travel=speed*.26;
 const valid=(x,y)=>x>=margin&&x<=W-margin&&y>=top&&y<=bottom;
 if(now>=(n.evadeAgain||0)){
  const threats=[];
  for(const p of notes){
   const length=Math.hypot(p.dx,p.dy);
   if(!(length>.01))continue;
   const ux=p.dx/length,uy=p.dy/length,dx=n.x-p.x,dy=n.y-p.y;
   const ahead=dx*ux+dy*uy,side=dy*ux-dx*uy;
   if(ahead<40||ahead>220||Math.abs(side)>Math.min(70,30+20*shotScale(n.y)))continue;
   if(Number.isFinite(p.targetX)&&Math.hypot(p.targetX-p.x,p.targetY-p.y)<ahead-25)continue;
   threats.push({ahead,side,ux,uy});
  }
  threats.sort((a,b)=>a.ahead-b.ahead);
  if(threats.length){
   const first=threats[0],heading=Math.atan2(first.uy,first.ux);
   let best=0,choice=null;
   for(const turn of [2,-2,1,-1,3,-3]){
    const angle=heading+turn*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
    if(!valid(n.x+dx*travel,n.y+dy*travel))continue;
    let score=0;
    for(const p of threats){
     const shift=Math.min(travel,p.ahead*speed/420)*(dy*p.ux-dx*p.uy);
     score+=(Math.min(85,Math.abs(p.side+shift))-Math.abs(p.side))/p.ahead;
    }
    if(score>best){best=score;choice={dx,dy,until:now+260}}
   }
   if(choice){
    n.evade=choice;n.evadeAgain=now+1250+Math.random()*600;
    // Do not snap back to the old desktop curve after moving sideways.
    // Both notes resume their ordinary target-seeking logic instead.
    delete n.route;
   }
  }
 }
 const e=n.evade;
 if(!e||now>=e.until)return false;
 if(!valid(n.x+e.dx*speed*dt,n.y+e.dy*speed*dt)){delete n.evade;return false}
 n.vx=e.dx*speed;n.vy=e.dy*speed;return true;
}
function steer(n,dt,now,claimed){
 if(dodgeDiddlerShot(n,dt,now))return;
 if(advanceRedRoute(n,dt))return;
 if(!n.lane){
  const dx=mazeDot.x-n.x,dy=streetY(mazeDot)-n.y;
  const speed=rules.speed/Math.max(1,Math.hypot(dx,dy));
  n.vx=dx*speed;n.vy=dy*speed;return;
 }
 if(now-n.born<180)return;
 if(n.lane===2){
  // Red sixteenths pursue GS, but their finite turning rate allows dodges.
  const angle=Math.atan2(n.vy,n.vx),delta=Math.atan2(streetY(hero)-n.y,hero.x-n.x)-angle;
  const limit=dt*2.45,turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  const heading=angle+Math.max(-limit,Math.min(limit,turn));
  n.vx=Math.cos(heading)*230;n.vy=Math.sin(heading)*230;return;
 }
 let x,y,target,nearest=480;
 if(!n.red){
  for(const p of notes){
   if(claimed.has(p))continue;
   const dist=Math.hypot(p.x-n.x,p.y-n.y);
   if(dist<nearest){nearest=dist;target=p}
  }
  if(target){
   claimed.add(target);
   const lead=Math.min(90,nearest*.45);
   x=target.x+(target.dx||0)*lead;y=target.y+(target.dy||0)*lead;
  }else return;
 }
 if(!target)return;
 const angle=Math.atan2(n.vy,n.vx),delta=Math.atan2(y-n.y,x-n.x)-angle;
 const limit=dt*(target?5.2:2.45),turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 const heading=angle+Math.max(-limit,Math.min(limit,turn));
 const speed=target?290:230;
 n.vx=Math.cos(heading)*speed;n.vy=Math.sin(heading)*speed;
}
checkEnemyContact=function(now){
 if(!duel||duel.win||duel.finale||duel.phase!=='live'||playerDead||!gameActive||bcbProtected())return;
 const d=duel,dt=d.dt||0,claimed=new Set();
 for(let i=d.shots.length-1;i>=0;i--){
  const n=d.shots[i];steer(n,dt,now,claimed);
  const x=n.x+n.vx*dt,y=n.y+n.vy*dt;
  if(now>n.until||x<-28||x>W+28){d.shots.splice(i,1);continue}
  // The ring also screens non-red boss notes; his red seekers alone pass it.
  if(!n.red&&swarmBlocks(d,n.x,n.y,x,y)){
   d.shots.splice(i,1);d.deflect=now+240;continue;
  }
  if(n.lane===2&&arenaShotHits(n.x,n.y,x,y,17*shotScale(y))){
   d.shots.splice(i,1);
   if(now>=nextDamageAt){
    loseJoy();updateLifeDisplay();
    if(!life){finishVolley(d,now,n,x,y);return}
    hurtUntil=now+650;nextDamageAt=now+900;
   }
  }else if(!n.lane&&hitsBarbie(n.x,n.y,x,y)){
   d.shots.splice(i,1);pull(1,now);if(d.lost)return;
  }else{
   n.px=n.x;n.py=n.y;n.x=x;n.y=y;
   if(y<135||y>H-16){n.vy*=-1;n.y=Math.max(135,Math.min(H-16,y))}
  }
 }
};
updateSpider=()=>{};
updateGoblin=updateRobot=updateGoblinEffects=updateBcbExtras=()=>{};
const hitsBarbie=mazeSegmentHitsDot;
mazeSegmentHitsDot=()=>false;
noteHitsPair=function(n,x,y,now){
 const d=duel,{gx,gy}=spots();
 if(!d||d.win||d.finale||d.phase==='done'||d.phase==='intro'||bcbProtected())return false;
 // The swarm is a solid ring for GS notes at every angle, regardless
 // of note duration. The boss's separate red-seeker collision remains unchanged.
 if(swarmBlocks(d,x,y,n.x,n.y)){
  d.deflect=now+240;return true;
 }
 const block=d.shots.findIndex(s=>pointSegmentDistance(0,0,x-(s.px??s.x),y-(s.py??s.y),n.x-s.x,n.y-s.y)<10+20*shotScale(s.y));
 if(block>=0){
  d.shots.splice(block,1);
  // Intercepting a pink note protects Barbie but never recalls the flock.
  return true
 }
 if((n.type===0||n.type===1||n.type===2)&&d.phase==='live'&&hitsBarbie(x,y,n.x,n.y)){
  const bearing=n.bearing??shotBearing();
  if(guarded(d,bearing)){d.deflect=now+240;return true}
  // Shorter notes may reach Barbie, but only whole notes change the tally
  // or advance the two-hit swarm trigger.
  if(n.type===0)registerBarbieHit(d,bearing,now);
  return true
 }
 const hit=(u,v,w,h)=>pointSegmentDistance(0,0,(x-u)/w,(y-v)/h,(n.x-u)/w,(n.y-v)/h)<=1;
 if(!hit(gx,gy,86,65)&&!hit(gx+13,gy-67,54,67)&&!hit(gx+13,gy+95,48,93))return false;
 interrupt(d,now);
 return true;
};

// Each pair represents one point on the existing tug-of-war. Both tracks
// begin empty, and the artwork follows the signed score without an offset.
function tallyCounts(prize){
 const balance=Math.max(-rules.gsGoal,Math.min(rules.bossGoal,prize));
 return {red:Math.max(0,balance),gold:Math.max(0,-balance)};
}
function drawTally(d,now){
 const width=Math.min(W*.94,710),height=width*tallyBoard.height/tallyBoard.width;
 const x=(W-width)/2,y=120-height;
 ctx.save();
 ctx.drawImage(tallyBoard,x,y,width,height);
 const {red,gold}=tallyCounts(d.prize);
 const maxPairs=Math.max(rules.bossGoal,rules.gsGoal);
 const slot=width*.277/maxPairs,pairWidth=slot*.97,centerY=y+height*.51;
 for(const [count,art,side] of [[gold,tallyGold,-1],[red,tallyRed,1]]){
  const pairHeight=pairWidth*art.height/art.width;
  for(let i=0;i<count;i++){
   const cx=x+width/2+side*(width*.014+(i+.5)*slot);
   ctx.drawImage(art,cx-pairWidth/2,centerY-pairHeight/2,pairWidth,pairHeight);
  }
 }
 // Preserve the existing time-window feedback without instruction text.
 const quiet=now<d.pauseUntil;
 if(quiet||d.bossHits){
  const remaining=quiet?(d.pauseUntil-now)/rules.pause:(d.bossHitDeadline-now)/bossHitWindow;
  ctx.fillStyle=quiet?'#79ffc8':'#ffbc70';
  ctx.fillRect(x,y+height+1,width*Math.max(0,Math.min(1,remaining)),3);
 }
 ctx.restore();
}
// Preview only the opening poses without advancing the actual reveal.
function strikeLift(d,now){
 const t=(now-d.impactAt)/strikeMs;
 if(!(t>=0&&t<1))return 0;
 const u=t<.44?t/.44:(1-t)/.56;
 const start=t<.44?d.startLift||0:0;
 return start+(2-start)*u*u*(3-2*u);
}
function drawStrike(d,now){
 const age=now-d.impactAt;
 if(!(age>=0&&age<strikeMs))return false;
 const b=mazeDot,{stage,crossing}=b;
 try{
  b.crossing=null;
  const lift=strikeLift(d,now),lo=Math.floor(lift);
  if(d.side>0){
   const t=age/strikeMs,feet=streetFeet(b);
   ctx.translate(b.x,feet);
   ctx.rotate(-.075*Math.sin(t*4*Math.PI)*(1-t)**2);
   ctx.translate(-b.x,-feet-4*Math.sin(t*Math.PI));
  }
  b.stage=lo;
  drawMazeGirl(now);
  if(lift>lo){
   ctx.save();ctx.globalAlpha*=lift-lo;
   b.stage=lo+1;drawMazeGirl(now);ctx.restore();
  }
 }finally{
  b.stage=stage;
  if(crossing==null)delete b.crossing;else b.crossing=crossing;
 }
 return true;
}
drawBomCast=function(now){
 if(!duel||!elf||!finale)return;
 const d=duel,shock=!d.lost&&!!d.contact,quiet=now<d.pauseUntil,live=!quiet&&!shock;
 const age=shock?now-d.contact:quiet?now-d.pauseUntil+rules.pause:(d.lastJoy?.at??now)-d.since;
 const {bossX}=spots();
 const pose=live?[0,1,2,3,2,1][Math.floor(Math.max(0,age)/420)%6]:shock?(age<800?6:7):5;
 const hitAge=(d.lastJoy?.at??now)-(d.bossFlinchAt??-Infinity);
 const reacting=!d.contact&&hitAge>=0&&hitAge<bossFlinchMs;
 const cast=[
  [449,()=>{
   if(d.win&&d.contact)drawSprite(defeat,now>=(d.win.sausageLandedAt??Infinity)?1:0,bossX,449,328,0);
   else if(d.lost&&d.lossStrike)drawSprite(finale,6,bossX,449,328,0);
   else if(reacting){
    const kick=1-hitAge/bossFlinchMs;
    drawSprite(elf,hitAge<120?6:4,bossX+8*kick*Math.sin(hitAge*.08),449,328,-.055*kick);
   }else drawSprite(shock?defeat:elf,shock?pose-6:pose,bossX,449,328,shock?.025*Math.sin(age/115)*Math.exp(-age/430):0);
  }],
 ];
 const mix=kissBlend(d,now),pair=mix>0;
 for(const actor of [hero,mazeDot]){
  if(mix>=1)continue;
  if(actor===hero&&d.lossStrike?.impactAt!=null)continue;
  const feet=streetFeet(actor);
  cast.push([feet,()=>{
   const alpha=1-mix;
   if(d.win&&actor===mazeDot&&actor.walking&&now>=d.win.walkAt&&drawWinBarbieWalk(actor,alpha))return;
   ctx.save();ctx.globalAlpha*=alpha;
   const jolt=actor===hero&&d.lastJoy?impactTremor(now-d.lastJoy.at-lastJoyGrowMs-noteShakeMs,heroShakeMs,12):null;
   ctx.translate(actor.x+(jolt?.x||0),feet+(jolt?.y||0));if(jolt)ctx.rotate(jolt.angle);
   const winScale=d.win&&actor===hero?victoryHeroScale(d,now):null;
   const k=winScale?.k??streetDepth(actor);ctx.scale(k,k);ctx.translate(-actor.x,-feet+(winScale?.footLift??0));
   if(actor===hero){if(!drawDiddlerKneel(d,now))drawHero()}else if(drawStrike(d,now)){ctx.restore();return}
   else if(d.lost&&now-mazeDot.walkAt>=strikeMs&&mazeDot.crossing&&mazeDot.walkStep<18&&barbieWalkSheet.naturalWidth)drawBarbieWalk();
   else if(d.turn!=null&&d.lost){
    ctx.drawImage(finale,d.turn%4*384,Math.floor(d.turn/4)*512,384,512,actor.x-72,feet-(d.turn<4?175:182),144,192)
   }else drawMazeGirl(now);ctx.restore()
  }]);
 }
 cast.sort((a,b)=>a[0]-b[0]);for(const item of cast)item[1]();
 if(pair)drawDiddlerKiss(d,now,mix);
 if(d.win){drawDiddlerKissAura(d,now);drawSausageFest(d,now);return}
 if(d.lost)drawDiddlerPleas(d);
 if(!d.lost)drawMazeAura(now);
 if(d.lastJoy)drawLastJoyNote(d,now);
 else if(d.lost)drawDiddlerLossStrike(d,now);
 if(bcbProtected()||d.phase==='done')return;
 if(!d.finale)drawFlock(d,now);
 for(const n of d.shots){
  const f=(Math.floor((now-n.born)/85)+n.lane)%4;
  ctx.save();ctx.translate(n.x,n.y);const scale=shotScale(n.y);ctx.scale(scale,scale);
  // Pink hearts seek Barbie; red sixteenths target GS. The green shield is drawn separately.
  if(n.lane===0){
   const pulse=1+.06*Math.sin((now-n.born)/74),w=82*pulse,h=w*heartNote.height/heartNote.width;
   ctx.shadowColor='#ff3da9aa';ctx.shadowBlur=7;
   ctx.drawImage(heartNote,-w/2,-h/2,w,h);ctx.restore();continue;
  }
  const glow=ctx.createRadialGradient(0,0,5,0,0,49);
  glow.addColorStop(0,!n.red?'#eeff64ee':'#ffb097ff');glow.addColorStop(1,!n.red?'#abff0000':'#ff002200');
  ctx.save();ctx.globalAlpha*=.5;ctx.fillStyle=glow;ctx.fillRect(-49,-49,98,98);
  ctx.restore();ctx.save();ctx.globalAlpha*=.3;
  if(flames.naturalWidth)ctx.drawImage(flames,f%2*160,Math.floor(f/2)*160,160,160,-46,-49,92,88);ctx.restore();
  if(n.red){
   ctx.shadowColor='#ff142e80';ctx.shadowBlur=7;
   ctx.drawImage(redNote,-27,-36,54,72);
  }
  else ctx.drawImage(greenNote,-27,-36,54,72);
  ctx.restore();
 }
 if(d.finale||d.phase==='intro')return;
 drawTally(d,now);
};
}
if(!integrated){installDiddler(false);if(storyRoute){gameMenu.hidden=true;titleStreet.hidden=true}else showGameMenu(title,WALK_SELECTION);startButton.disabled=true;}
Promise.all([loadArt('assets/diddler/elf.webp',2),loadArt('assets/diddler/finale.webp',2),loadArt('assets/diddler/defeat.webp',1,true),loadPng('assets/diddler/pink-heart-note.png?v=duel25'),
 loadPng('assets/diddler/tally-board.png?v=duel27'),
 loadPng('assets/diddler/tally-pair-gold.png?v=duel27'),
 loadPng('assets/diddler/tally-pair-red.png?v=duel27'),
 loadPng('assets/diddler/green-note.png?v=gr8-note1'),loadPng('assets/diddler/red-note.png?v=gr8-note1'),
 loadPng('assets/characters/girl/barbie-gs-cheek-kiss.png?v=gr8-barbie1'),loadPng('assets/diddler/sausage-fest.png?v=gr8-kiss-finale1'),loadPng('assets/characters/player/guitarist-kneel.png?v=1')]).then(images=>{
 [elf,finale,defeat,heartNote,tallyBoard,tallyGold,tallyRed,greenNote,redNote,kissArt,sausageFest,kneelArt]=images;artReady=true;
 if(!integrated){startButton.disabled=false;if(storyRoute)beginLevel(WALK_SELECTION)}
}).catch(()=>{const status=hint||document.getElementById('startupStatus');if(status){status.hidden=false;status.textContent='Boss artwork failed to load. Refresh to retry.'}});
})();
