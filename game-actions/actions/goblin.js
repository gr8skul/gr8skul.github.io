'use strict';

const goblinSprite=new Image();
goblinSprite.src='assets/characters/goblin/goblin.webp?v=9de36da2a94f';
const goblinStepSprite=new Image();
goblinStepSprite.src='assets/characters/goblin/goblin-step.webp?v=5aa69ad368d9';
const goblinOppositeStepSprite=new Image();
goblinOppositeStepSprite.src='assets/characters/goblin/goblin-opposite-step.webp?v=478a1188d572';
const goblinHitSprite=new Image();
goblinHitSprite.src='assets/characters/goblin/goblin-hit.webp?v=d2fb9edcc804';
const goblinContactSprite=new Image();
goblinContactSprite.src='assets/characters/goblin/goblin-punch.webp?v=1';
const goblinBiteSprite=new Image();
goblinBiteSprite.src='assets/characters/goblin/goblin-bite.webp?v=chomp1';
let goblinFarts=[],fartClouds=[],freeSmokeShots=[];
function updateFreeSmoke(dt,now){
 if(playerDead||roundWon)return;
 const cy=hero.y-frameHeight*SPRITE_SCALE*.48;
 if(goblin){
  goblin.nextSmokeAt??=now+1800;
  if(now>=goblin.nextSmokeAt){
   const {x,y}=goblinMouth(),angle=Math.atan2(cy-y,hero.x-x);
   freeSmokeShots.push({x,y,dx:Math.cos(angle),dy:Math.sin(angle),age:0});
   goblin.nextSmokeAt=now+2500;
  }
 }
 for(let i=freeSmokeShots.length-1;i>=0;i--){
  const shot=freeSmokeShots[i],x=shot.x,y=shot.y;
  shot.age+=dt;shot.x+=shot.dx*275*dt;shot.y+=shot.dy*275*dt;
  if(pointSegmentDistance(hero.x,cy,x,y,shot.x,shot.y)<=13.5+24){
   freeSmokeShots.splice(i,1);
   life=Math.max(0,life-2);hurtUntil=now+850;nextDamageAt=now+1050;
   updateLifeDisplay();
   if(!life){consumePlayer(now,true);return}
  }else if(shot.age>4||shot.x<-20||shot.y<-20||shot.x>W+20||shot.y>H+20)freeSmokeShots.splice(i,1);
 }
}
const fartCloudSprite=new Image();
fartCloudSprite.src='assets/characters/goblin/fart-cloud.png?v=7d04fa8cce21';
const FART_CLOUD_START_RADIUS=15,FART_CLOUD_GROWTH_RATE=4.875;
const FART_CLOUD_TURN_RATE=.7,FART_CLOUD_SPEED=42,FART_CLOUD_FRAMES_PER_SECOND=7;
const FART_CLOUD_MASK_SIZE=64,FART_CLOUD_QUARTER_RADIUS=Math.sqrt(W*H/(4*Math.PI));
let fartCloudHitMasks;

function fartCloudFrame(cloud){
 return Math.floor(cloud.age*FART_CLOUD_FRAMES_PER_SECOND)%4;
}
function loadFartCloudHitMasks(){
 if(!fartCloudSprite.complete||!fartCloudSprite.naturalWidth)return;
 const canvas=document.createElement('canvas'),size=FART_CLOUD_MASK_SIZE;
 canvas.width=size;canvas.height=size;
 const mask=canvas.getContext('2d',{willReadFrequently:true});
 if(!mask)return;
 const width=fartCloudSprite.naturalWidth/2,height=fartCloudSprite.naturalHeight/2;
 try{
  return Array.from({length:4},(_,frame)=>{
   mask.clearRect(0,0,size,size);
   mask.drawImage(fartCloudSprite,frame%2*width,Math.floor(frame/2)*height,width,height,0,0,size,size);
   return mask.getImageData(0,0,size,size).data;
  });
 }catch{
  // Local copies can restrict pixel reads. Use the sprite's radius in that case.
  return [];
 }
}
function fartCloudContains(cloud,x,y){
 const u=(x-cloud.x+cloud.radius)/(2*cloud.radius),v=(y-cloud.y+cloud.radius)/(2*cloud.radius);
 if(u<0||u>=1||v<0||v>=1)return false;
 fartCloudHitMasks??=loadFartCloudHitMasks();
 const mask=fartCloudHitMasks?.[fartCloudFrame(cloud)];
 if(!mask)return Math.hypot(x-cloud.x,y-cloud.y)<=cloud.radius;
 const size=FART_CLOUD_MASK_SIZE;
 return mask[(Math.floor(v*size)*size+Math.floor(u*size))*4+3]>=96;
}
function noteCrossesFartCloud(cloud,note,startX,startY){
 if(pointSegmentDistance(cloud.x,cloud.y,startX,startY,note.x,note.y)>cloud.radius*Math.SQRT2)return false;
 const dx=note.x-startX,dy=note.y-startY;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,cloud.radius/FART_CLOUD_MASK_SIZE)));
 for(let i=0;i<=steps;i++){
  if(fartCloudContains(cloud,startX+dx*i/steps,startY+dy*i/steps))return true;
 }
 return false;
}

function fartCloudOpacity(radius){
 const playerHalfHeight=frameHeight*SPRITE_SCALE/2;
 const fieldHalfHeight=Math.min(W,H)/2;
 const fade=Math.max(0,Math.min(1,(radius-playerHalfHeight)/(fieldHalfHeight-playerHalfHeight)));
 return 1-.85*fade;
}
function shrinkFartCloud(note,startX,startY,now){
 const cloud=fartClouds[0];
 if(!cloud||note.hitCloudId===cloud.id||!noteCrossesFartCloud(cloud,note,startX,startY))return;
 note.hitCloudId=cloud.id;
 cloud.radius-=Math.max(mazeActive?12:8,cloud.radius*.1);
 if(cloud.radius<=FART_CLOUD_START_RADIUS*(mazeActive?1.5:1)){
  fartClouds.length=0;
  goblinFarts.push({x:cloud.x,y:cloud.y,start:now});
  recordScore('Clouds',cloud.x,cloud.y,now);
 }
}
const STOLEN_NOTE_TRAVEL_MS=1200;
const GOBLIN_WIDTH=132,GOBLIN_HEIGHT=122,GOBLIN_BOB=2;
const BITE_OPENING_MS=160,BITE_CHEW_FRAME_MS=115,BITE_CHEW_FRAMES=6;

// Opening deadline, reset at round start and after the first note.
const GOBLIN_OPENING_MS=5000;
const TOUCH_GOBLIN_OPENING_MS=12000;
const touchGoblinControls=matchMedia('(any-pointer:coarse)');
let goblinOpeningDeadline=0;
function goblinOpeningWindow(){
 return touchGoblinControls.matches?TOUCH_GOBLIN_OPENING_MS:GOBLIN_OPENING_MS;
}
function goblinOpeningTimerEnabled(){
 return !freePlay;
}
function resetGoblinOpeningTimer(now){
 goblinOpeningDeadline=goblinOpeningTimerEnabled()?now+goblinOpeningWindow():0;
}

// Patrol path and note-eating cadence
function goblinEatInterval(){
 return Math.max(2000,GOBLIN_EAT_MS-enemyTimerReduction());
}
function goblinPatrolBounds(){
 const side=GOBLIN_WIDTH/2+4,vertical=GOBLIN_HEIGHT/2+GOBLIN_BOB;
 return{left:side,right:W-side,top:Math.max(vertical,75),bottom:H-vertical};
}
function goblinPatrolPoint(distance,b=goblinPatrolBounds()){
 const w=b.right-b.left,h=b.bottom-b.top,perimeter=2*(w+h);let d=((distance%perimeter)+perimeter)%perimeter;
 if(d<=w)return{x:b.left+d,y:b.top};d-=w;
 if(d<=h)return{x:b.right,y:b.top+d};d-=h;
 if(d<=w)return{x:b.right-d,y:b.bottom};d-=w;
 return{x:b.left,y:b.bottom-d};
}

// Spawn, eat notes, spawn spiders, and patrol
function spawnGoblin(now=gameNow()){
 const b=goblinPatrolBounds(),w=b.right-b.left,h=b.bottom-b.top;
 const side=Math.floor(Math.random()*3),offset=Math.random();
 const distance=[2*w+h+offset*h,w+offset*h,w+h+offset*w][side];
 const entry=goblinPatrolPoint(distance,b);
 goblin={...entry,pathDistance:distance,patrolSpeed:freePlay?48:48+Math.min(18,(roundNumber-1)*3),hits:(mazeActive?4:GOBLIN_MAX_HITS),flashUntil:0,phase:Math.random()*6.28,nextEatAt:now+goblinEatInterval()};
}
function beginGoblinBite(now,swallowDuration){
 if(!goblin)return;
 goblin.biteStartedAt=now;
 goblin.biteSwallowAt=now+swallowDuration;
}
function goblinBiteFrame(now){
 if(goblin.biteStartedAt===undefined||now<goblin.biteStartedAt)return-1;
 if(now<goblin.biteStartedAt+BITE_OPENING_MS)return 0;
 if(now<goblin.biteSwallowAt)return 1;
 const chew=Math.floor((now-goblin.biteSwallowAt)/BITE_CHEW_FRAME_MS);
 return chew<BITE_CHEW_FRAMES?2+chew%2:-1;
}
function goblinMouth(){
 return{x:goblin.x+(hero.x<goblin.x?-4:4),y:goblin.y+Math.sin(goblin.phase)*GOBLIN_BOB-17};
}
function spawnGoblinEffects(now){
 if(typeof factoryActive==='function'&&factoryActive())return;
 if(typeof gauntletSpawnsStopped==='function'&&gauntletSpawnsStopped())return;
 const x=goblin.x-43,y=goblin.y+42;
 if(mazeActive||!freePlay){spawnSpider(x,y);return}
 goblinFarts.push({x,y,start:now});spawnSpider(x,y);goblinEatCount++;
 if(goblinEatCount%2===0||fartClouds.length)return;
 const aim=Math.atan2(hero.y-34-y,hero.x-x);
 // Launch toward the open side of the field, across the Spider's direct chase path.
 const side=Math.cos(aim)*(H/2-y)-Math.sin(aim)*(W/2-x)>=0?1:-1;
 const heading=aim+side*Math.PI*.4;
 fartClouds.push({id:goblinEatCount,x:Math.max(0,Math.min(W,x+Math.cos(heading)*20)),
  y:Math.max(0,Math.min(H,y+Math.sin(heading)*20)),radius:FART_CLOUD_START_RADIUS,
  heading,age:0,phase:Math.random()*6.28,hasHitPlayer:false});
}
function eatGoblinNote(now){
 if(!goblin||playerDead)return;
 const findOnVisiblePage=()=>{const start=sheetPageStart(),end=sheetPageEnd();for(let i=start;i<end;i++)if(sheetNotes[i])return i;return-1};
 let index=findOnVisiblePage();
 while(index<0&&currentSheetPage>0){currentSheetPage--;goblinRewoundPage=true;sheetFlipStartedAt=0;index=findOnVisiblePage()}
 if(index<0)return;
 const start=sheetPageStart(),end=sheetPageEnd(),local=index-start,x=sheetSlotX(local),y=sheetSlotY(local);
 sheetNotes[index]=false;beginGoblinBite(now,STOLEN_NOTE_TRAVEL_MS);goblinEatenNotes.push({x,y,start:now});
 if(sheetNotes.slice(start,end).every(v=>!v)&&currentSheetPage>0){
  currentSheetPage--;goblinRewoundPage=true;sheetFlipStartedAt=0;
  if(sheetPageIsFull())sheetNotes[sheetPageEnd()-1]=false;
 }
 if(!sheetNotes.some(Boolean)){
  goblin.emptySheetBiteAt=goblin.biteSwallowAt+BITE_CHEW_FRAME_MS*BITE_CHEW_FRAMES;
 }
}
function updateGoblin(dt,now){
 if(!roundWon&&!goblin&&goblinRespawnAt&&now>=goblinRespawnAt){spawnGoblin(now);goblinRespawnAt=0}
 if(!goblin)return;
 const x=goblin.x,y=goblin.y;
 goblin.phase+=dt*2.5;
 const b=goblinPatrolBounds(),perimeter=2*((b.right-b.left)+(b.bottom-b.top));
 goblin.pathDistance=(goblin.pathDistance+goblin.patrolSpeed*dt)%perimeter;
 const location=goblinPatrolPoint(goblin.pathDistance,b);
 goblin.x=location.x;goblin.y=location.y;
 if(!mazeActive&&!roundWon&&!playerDead&&goblin.emptySheetBiteAt!==undefined){
  if(!sheetNotes.some(Boolean)){
   if(now<goblin.emptySheetBiteAt)return;
   consumePlayer(now);
  }
  delete goblin.emptySheetBiteAt;
  if(playerDead)return;
 }
 if(!mazeActive&&goblinOpeningTimerEnabled()&&!roundWon&&!playerDead&&!hasPlacedTwoNotes()&&now>=goblinOpeningDeadline){
  consumePlayer(now,true);return;
 }
 // Maze movement counts the actual step after restoring the patrol position.
 if(!mazeActive)advanceEnemyWalk(goblin,x,y);
 if(!roundWon&&!playerDead&&now>=goblin.nextEatAt){
  if(!mazeActive)eatGoblinNote(now);
  if(!mazeActive||mazeWave.number===7)spawnGoblinEffects(now);
  goblin.nextEatAt=now+goblinEatInterval();
 }
}

// Draw the goblin and stolen notes
function drawGoblin(){
 if(!goblin)return;
 const x=goblin.x,y=goblin.y+Math.sin(goblin.phase)*GOBLIN_BOB,flipped=goblin.retreatFacing!=null?goblin.retreatFacing<0:hero.x<goblin.x;
 ctx.save();ctx.globalAlpha=.36;ctx.fillStyle='#160d10';ctx.beginPath();ctx.ellipse(x,goblin.y+49,46,11,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const now=gameNow();
 if(!drawEnemyContactStrike(goblinContactSprite,goblin,now,x,y,114,15)){
  drawGoblinPose(x,y,flipped,goblinBiteFrame(now),now<goblin.flashUntil);
 }
 const max=goblin.factoryMaxHits??goblin.sumonsterMaxHits??(mazeActive?4:GOBLIN_MAX_HITS);
 if((typeof factoryAssaultActive==='function'&&factoryAssaultActive())||goblin.sumonsterMaxHits||goblin.hits<max)drawEnemyHealthBar(x,goblin.y-68,goblin.hits/max,78,'#e77443');
}
function drawGoblinPose(x,y,flipped,bite,reacting){
 if(!reacting&&bite>=0&&goblinBiteSprite.complete&&goblinBiteSprite.naturalWidth){
  const width=goblinBiteSprite.naturalWidth/2,height=goblinBiteSprite.naturalHeight/2;
  ctx.save();ctx.translate(x,y);if(flipped)ctx.scale(-1,1);
  ctx.translate(-GOBLIN_WIDTH/2,-GOBLIN_HEIGHT/2);
  ctx.scale(GOBLIN_WIDTH/width,GOBLIN_HEIGHT/height);
  ctx.drawImage(goblinBiteSprite,bite%2*width,Math.floor(bite/2)*height,width,height,0,0,width,height);
  if(goblinSprite.complete&&goblinSprite.naturalWidth)drawGoblinBiteNose(width,height);
  ctx.restore();
 }else{
  const pose=enemyWalkSprite(enemyWalkPhase(goblin,mazeActive?22:16),goblinSprite,goblinStepSprite,goblinOppositeStepSprite);
  if(!drawEnemySprite(pose,goblinHitSprite,x,y,GOBLIN_WIDTH,GOBLIN_HEIGHT,reacting,flipped))drawLetter('G',x,y,78,reacting?'#fff':'#f2ad74');
 }
}
// Restore the nose in the bite sheet's source coordinates, inside the same facing transform.
function drawGoblinBiteNose(width,height){
 ctx.save();ctx.beginPath();
 ctx.moveTo(137,64);
 ctx.bezierCurveTo(141,61,143,57,149,55);
 ctx.bezierCurveTo(155,54,159,57,162,61);
 ctx.bezierCurveTo(165,65,164,73,162,76);
 ctx.bezierCurveTo(159,79,154,74,150,71);
 ctx.bezierCurveTo(145,67,144,69,140,70);
 ctx.bezierCurveTo(137,70,135,68,137,64);
 ctx.closePath();ctx.clip();
 ctx.drawImage(goblinSprite,0,0,width,height);
 ctx.restore();
}
function drawGoblinFarts(now){
 for(let i=goblinFarts.length-1;i>=0;i--){const f=goblinFarts[i],age=(now-f.start)/1000;if(age>1){goblinFarts.splice(i,1);continue}ctx.save();ctx.globalAlpha=(1-age)*.55;ctx.fillStyle='#88bc59';ctx.shadowColor='#a4e264';ctx.shadowBlur=12;for(let j=0;j<4;j++){const r=7+age*11+j*2;ctx.beginPath();ctx.arc(f.x+(j-1.5)*8,f.y-Math.sin(age*5+j)*8,r,0,Math.PI*2);ctx.fill()}ctx.restore()}
}
function drawChasingFartClouds(){
 const cloud=fartClouds[0];
 if(!cloud)return;
 const frameWidth=fartCloudSprite.naturalWidth/2,frameHeight=fartCloudSprite.naturalHeight/2;
 const spriteReady=fartCloudSprite.complete&&frameWidth&&frameHeight;
 const radius=cloud.radius,diameter=radius*2,opacity=fartCloudOpacity(radius);
 const pulse=(1+Math.sin(cloud.phase*1.6))/2;
 const halo=radius*(1.32+.18*pulse);
 const shade=ctx.createRadialGradient(cloud.x,cloud.y,radius*.55,cloud.x,cloud.y,halo);
 shade.addColorStop(0,'rgba(19,15,26,.82)');
 shade.addColorStop(.45,'rgba(28,19,37,.64)');
 shade.addColorStop(1,'rgba(19,15,26,0)');
 ctx.save();ctx.globalAlpha=opacity*(.72+.28*pulse);ctx.fillStyle=shade;
 ctx.beginPath();ctx.arc(cloud.x,cloud.y,halo,0,Math.PI*2);ctx.fill();
 if(spriteReady){
  const frame=fartCloudFrame(cloud);
  ctx.globalAlpha=opacity;
  ctx.drawImage(fartCloudSprite,(frame%2)*frameWidth,Math.floor(frame/2)*frameHeight,frameWidth,frameHeight,
   cloud.x-radius,cloud.y-radius,diameter,diameter);
 }else{
  ctx.globalAlpha=opacity*.62;ctx.fillStyle='#73b83f';ctx.shadowColor='#9be45b';ctx.shadowBlur=radius*.85;
  for(let j=0;j<7;j++){
   const angle=j*Math.PI*2/7+cloud.phase*.22,puff=radius*(.4+Math.sin(cloud.phase+j)*.15);
   ctx.beginPath();ctx.arc(cloud.x+Math.cos(angle)*radius*.55,cloud.y+Math.sin(angle)*radius*.42,puff,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.restore();
}
function emitSwallowSmoke(puffs,x,y,spreadX,spreadY,scale){
 for(let i=0;i<5;i++){
  const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random()),life=1.5+Math.random()*.5;
  puffs.push({x:x+Math.cos(a)*r*spreadX,y:y+Math.sin(a)*r*spreadY,size:(6+Math.random()*12)*scale,
   life,maxLife:life,speed:120+Math.random()*80,phase:Math.random()*Math.PI*2});
 }
}
function updateSwallowSmoke(puffs,target,dt,now,secondsLeft){
 for(let i=puffs.length-1;i>=0;i--){
  const p=puffs[i],dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;
  const step=Math.max(p.speed,d/Math.max(.04,secondsLeft))*dt;
  if(d<=step+10){puffs.splice(i,1);continue}
  const drift=Math.sin(now/105+p.phase)*15;
  p.x+=dx/d*step-dy/d*drift*dt;p.y+=dy/d*step+dx/d*drift*dt;p.life-=dt;
  if(p.life<=0)puffs.splice(i,1);
 }
}
function drawSwallowSmoke(puffs){
 for(const p of puffs){
  const alpha=Math.max(0,Math.min(.82,p.life/p.maxLife));if(alpha<=0)continue;
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='#aeb3a5';ctx.shadowColor='#b9c9a2';ctx.shadowBlur=14;
  ctx.beginPath();ctx.arc(p.x,p.y,p.size*(.7+.3*alpha),0,Math.PI*2);ctx.fill();ctx.restore();
 }
}
function stolenNoteMouth(note){return goblin?goblinMouth():goblinBurst??note}
function drawGoblinEatenNotes(now){
 for(const n of goblinEatenNotes){
  const t=Math.max(0,(now-n.start)/STOLEN_NOTE_TRAVEL_MS);
  if(t<.5){
   const target=stolenNoteMouth(n);
   ctx.save();ctx.globalAlpha=1-2*t;
   ctx.shadowColor='#ffdc76';ctx.shadowBlur=12;
   const x=n.x+(target.x-n.x)*t,y=n.y+(target.y-n.y)*t;
   const art=noteSprites[2];
   if(art.complete&&art.naturalWidth){
    const h=72,w=h*art.naturalWidth/art.naturalHeight;
    ctx.drawImage(art,x-w/2,y-h/2,w,h);
   }
   ctx.restore();
  }
  drawSwallowSmoke(n.smoke??[]);
 }
}
function boomGoblin(now){
 if(!goblin)return;recordScore('Goblins',goblin.x,goblin.y,now);const x=goblin.x,y=goblin.y,pieces=[],colors=['#ff9d34','#f14e45','#a8bf66','#542a39','#fff2bb'];
 for(let i=0;i<28;i++){const a=Math.random()*Math.PI*2,speed=70+Math.random()*220;pieces.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-60,size:4+Math.random()*13,life:.8+Math.random()*.7,color:colors[i%colors.length],angle:Math.random()*6,spin:(Math.random()-.5)*14})}
 goblinBurst={x,y,start:now,pieces};goblin=null;goblinRespawnAt=now+ENEMY_RESPAWN_MS;
}
function updateGoblinEffects(dt,now){
 for(let i=goblinEatenNotes.length-1;i>=0;i--){
  const n=goblinEatenNotes[i],age=now-n.start,t=age/STOLEN_NOTE_TRAVEL_MS;
  if(t>=1){goblinEatenNotes.splice(i,1);continue}
  const target=stolenNoteMouth(n);
  n.smoke??=[];
  if(t<.82&&now>=(n.nextPuffAt??n.start)){
   emitSwallowSmoke(n.smoke,n.x+(target.x-n.x)*t,n.y+(target.y-n.y)*t,15,19,.63);
   n.nextPuffAt=now+75;
  }
  updateSwallowSmoke(n.smoke,target,dt,now,(STOLEN_NOTE_TRAVEL_MS-age)/1000);
 }
 if(goblinBurst){const age=(now-goblinBurst.start)/1000;for(const p of goblinBurst.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=235*dt;p.angle+=p.spin*dt;p.life-=dt}if(age>1.5)goblinBurst=null}
 if(mazeActive||!freePlay||roundWon)return;
 updateFreeSmoke(dt,now);
 const cloud=fartClouds[0];
 if(!cloud)return;
 cloud.age+=dt;cloud.phase+=dt*4;
 cloud.radius+=FART_CLOUD_GROWTH_RATE*dt;
 const target=Math.atan2(hero.y-34-cloud.y,hero.x-cloud.x);
 cloud.heading??=target;
 const delta=target-cloud.heading,turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 const limit=FART_CLOUD_TURN_RATE*dt;
 cloud.heading+=Math.max(-limit,Math.min(limit,turn));
 const step=FART_CLOUD_SPEED*dt;
 cloud.x=Math.max(0,Math.min(W,cloud.x+Math.cos(cloud.heading)*step));
 cloud.y=Math.max(0,Math.min(H,cloud.y+Math.sin(cloud.heading)*step));
 const farX=Math.max(cloud.x,W-cloud.x),farY=Math.max(cloud.y,H-cloud.y);
 if(cloud.radius>=Math.hypot(farX,farY)){
  fartClouds.length=0;
  return;
 }
 const touching=!playerDead&&fartCloudContains(cloud,hero.x,hero.y-34);
 const quarterSize=cloud.radius>=FART_CLOUD_QUARTER_RADIUS;
 const entersQuarterCloud=quarterSize&&(!cloud.wasQuarterSize||!cloud.touchingPlayer);
 cloud.touchingPlayer=touching;cloud.wasQuarterSize=quarterSize;
 if(touching&&(!cloud.hasHitPlayer||(entersQuarterCloud&&!cloud.hasHitPlayerAtQuarter))){
  if(cloud.hasHitPlayer)cloud.hasHitPlayerAtQuarter=true;
  else cloud.hasHitPlayer=true;
  creativity=Math.max(0,creativity-4);
  hurtUntil=Math.max(hurtUntil,now+850);
  updateLifeDisplay();
  syncFireCadence();
  pulseHud('creativityBar');
 }
}
function drawGoblinBurst(){
 if(!goblinBurst)return;
 for(const p of goblinBurst.pieces){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}
}

