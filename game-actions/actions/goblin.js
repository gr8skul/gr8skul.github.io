'use strict';

const goblinSprite=new Image();
goblinSprite.src='assets/characters/goblin/goblin.webp?v=9de36da2a94f';
const goblinStepSprite=new Image();
goblinStepSprite.src='assets/characters/goblin/goblin-step.webp?v=5aa69ad368d9';
const goblinOppositeStepSprite=new Image();
goblinOppositeStepSprite.src='assets/characters/goblin/goblin-opposite-step.webp?v=478a1188d572';
const goblinHitSprite=new Image();
goblinHitSprite.src='assets/characters/goblin/goblin-hit.webp?v=d2fb9edcc804';
const fartCloudSprite=new Image();
fartCloudSprite.src='assets/characters/goblin/fart-cloud.png?v=7d04fa8cce21';
const FART_CLOUD_RADIUS=40,FART_CLOUD_FRAMES_PER_SECOND=7;
const STOLEN_NOTE_TRAVEL_MS=1200;

// Opening deadline, reset at round start and after the first note.
const GOBLIN_OPENING_MS=5000;
const TOUCH_GOBLIN_OPENING_MS=12000;
const touchGoblinControls=matchMedia('(any-pointer:coarse)');
let goblinOpeningDeadline=0;
function goblinOpeningWindow(){
 return touchGoblinControls.matches?TOUCH_GOBLIN_OPENING_MS:GOBLIN_OPENING_MS;
}
function resetGoblinOpeningTimer(now){
 goblinOpeningDeadline=now+goblinOpeningWindow();
}

// Patrol path and note-eating cadence
function goblinEatInterval(){
 return Math.max(2000,GOBLIN_EAT_MS-enemyTimerReduction());
}
function goblinPatrolBounds(){return{left:54,right:W-54,top:48,bottom:H-42}}
function goblinPatrolPoint(distance,b=goblinPatrolBounds()){
 const w=b.right-b.left,h=b.bottom-b.top,perimeter=2*(w+h);let d=((distance%perimeter)+perimeter)%perimeter;
 if(d<=w)return{x:b.left+d,y:b.top};d-=w;
 if(d<=h)return{x:b.right,y:b.top+d};d-=h;
 if(d<=w)return{x:b.right-d,y:b.bottom};d-=w;
 return{x:b.left,y:b.bottom-d};
}

// Spawn, eat notes, spawn spiders, and patrol
function spawnGoblin(now=gameNow()){
 const b=goblinPatrolBounds(),w=b.right-b.left,h=b.bottom-b.top,side=Math.floor(Math.random()*3);let distance,origin;
 if(side===0){const y=b.top+Math.random()*h;distance=2*w+h+(b.bottom-y);origin={x:b.left-82,y}}
 else if(side===1){const y=b.top+Math.random()*h;distance=w+(y-b.top);origin={x:b.right+82,y}}
 else{const x=b.left+Math.random()*w;distance=w+h+(b.right-x);origin={x,y:b.bottom+82}}
 const entry=goblinPatrolPoint(distance,b);
 goblin={x:origin.x,y:origin.y,entryX:entry.x,entryY:entry.y,pathDistance:distance,entering:true,patrolSpeed:freePlay?48:48+Math.min(18,(roundNumber-1)*3),hits:GOBLIN_MAX_HITS,flashUntil:0,phase:Math.random()*6.28,nextEatAt:now+goblinEatInterval(),chompUntil:0,targetX:entry.x};
}
function eatGoblinNote(now){
 if(!goblin||playerDead)return;
 const findOnVisiblePage=()=>{const start=sheetPageStart(),end=sheetPageEnd();for(let i=start;i<end;i++)if(sheetNotes[i])return i;return-1};
 let index=findOnVisiblePage();
 while(index<0&&currentSheetPage>0){currentSheetPage--;goblinRewoundPage=true;sheetFlipStartedAt=0;index=findOnVisiblePage()}
 if(index<0)return;
 const start=sheetPageStart(),end=sheetPageEnd(),local=index-start,x=sheetSlotX(local),y=sheetSlotY(local);
 sheetNotes[index]=false;goblin.chompUntil=now+STOLEN_NOTE_TRAVEL_MS;goblin.targetX=x;goblinEatenNotes.push({x,y,start:now});
 const fx=goblin.x-43,fy=goblin.y+42;goblinFarts.push({x:fx,y:fy,start:now});spawnSpider(fx,fy);goblinEatCount++;
 if(goblinEatCount%2===0)fartClouds.push({x:fx,y:fy,radius:FART_CLOUD_RADIUS,speed:42,age:0,phase:Math.random()*6.28});
 if(sheetNotes.slice(start,end).every(v=>!v)&&currentSheetPage>0){
  currentSheetPage--;goblinRewoundPage=true;sheetFlipStartedAt=0;
  if(sheetPageIsFull())sheetNotes[sheetPageEnd()-1]=false;
 }
 if(sheetNotes.every(v=>!v))consumePlayer(now);
}
function updateGoblin(dt,now){
 if(!roundWon&&!goblin&&goblinRespawnAt&&now>=goblinRespawnAt){spawnGoblin(now);goblinRespawnAt=0}
 if(!goblin)return;
 if(!roundWon&&!playerDead&&!canDieThisRound()&&now>=goblinOpeningDeadline){
  consumePlayer(now,true);return;
 }
 const x=goblin.x,y=goblin.y;
 goblin.phase+=dt*2.5;
 if(goblin.entering){const dx=goblin.entryX-goblin.x,dy=goblin.entryY-goblin.y,d=Math.hypot(dx,dy)||1,step=72*dt;if(d<=step){goblin.x=goblin.entryX;goblin.y=goblin.entryY;goblin.entering=false}else{goblin.x+=dx/d*step;goblin.y+=dy/d*step}}
 else{const b=goblinPatrolBounds(),perimeter=2*((b.right-b.left)+(b.bottom-b.top));goblin.pathDistance=(goblin.pathDistance+goblin.patrolSpeed*dt)%perimeter;const p=goblinPatrolPoint(goblin.pathDistance,b);goblin.x=p.x;goblin.y=p.y}
 advanceEnemyWalk(goblin,x,y);
 if(now>=goblin.nextEatAt){eatGoblinNote(now);if(goblin)goblin.nextEatAt=now+goblinEatInterval()}
}

// Draw the goblin, fart clouds, and stolen notes
function drawGoblin(){
 if(!goblin)return;const bob=Math.sin(goblin.phase)*2;
 ctx.save();ctx.globalAlpha=.36;ctx.fillStyle='#160d10';ctx.beginPath();ctx.ellipse(goblin.x,goblin.y+49,46,11,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const now=gameNow(),chomp=now<goblin.chompUntil&&Math.floor(now/70)%2===0?-3:0;
 const reacting=now<goblin.flashUntil;
 const pose=enemyWalkSprite(enemyWalkPhase(goblin,13),goblinSprite,goblinStepSprite,goblinOppositeStepSprite);
 if(!drawEnemySprite(pose,goblinHitSprite,goblin.x,goblin.y+bob+chomp,132,122,reacting,hero.x<goblin.x)){
  drawLetter('G',goblin.x,goblin.y+bob+chomp,78,reacting?'#fff':'#f2ad74');
 }
 if(goblin.hits<GOBLIN_MAX_HITS)drawEnemyHealthBar(goblin.x,goblin.y-68,goblin.hits/GOBLIN_MAX_HITS,78,'#e77443');
}
function drawGoblinFarts(now){
 for(let i=goblinFarts.length-1;i>=0;i--){const f=goblinFarts[i],age=(now-f.start)/1000;if(age>1){goblinFarts.splice(i,1);continue}ctx.save();ctx.globalAlpha=(1-age)*.55;ctx.fillStyle='#88bc59';ctx.shadowColor='#a4e264';ctx.shadowBlur=12;for(let j=0;j<4;j++){const r=7+age*11+j*2;ctx.beginPath();ctx.arc(f.x+(j-1.5)*8,f.y-Math.sin(age*5+j)*8,r,0,Math.PI*2);ctx.fill()}ctx.restore()}
}
function drawChasingFartClouds(){
 const frameWidth=fartCloudSprite.naturalWidth/2,frameHeight=fartCloudSprite.naturalHeight/2;
 const spriteReady=fartCloudSprite.complete&&frameWidth&&frameHeight;
 for(const cloud of fartClouds){
  const radius=cloud.radius,diameter=radius*2;
  if(spriteReady){
   const frame=Math.floor(cloud.age*FART_CLOUD_FRAMES_PER_SECOND)%4;
   ctx.drawImage(fartCloudSprite,(frame%2)*frameWidth,Math.floor(frame/2)*frameHeight,frameWidth,frameHeight,
    cloud.x-radius,cloud.y-radius,diameter,diameter);
   continue;
  }
  ctx.save();ctx.globalAlpha=.62;ctx.fillStyle='#73b83f';ctx.shadowColor='#9be45b';ctx.shadowBlur=radius*.85;
  for(let j=0;j<7;j++){
   const angle=j*Math.PI*2/7+cloud.phase*.22,puff=radius*(.4+Math.sin(cloud.phase+j)*.15);
   ctx.beginPath();ctx.arc(cloud.x+Math.cos(angle)*radius*.55,cloud.y+Math.sin(angle)*radius*.42,puff,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
}
function drawGoblinEatenNotes(now){
 for(const n of goblinEatenNotes){
  const t=Math.min(1,Math.max(0,(now-n.start)/STOLEN_NOTE_TRAVEL_MS));
  const tx=goblin?goblin.x:goblinBurst?.x??n.x,ty=goblin?goblin.y-28:goblinBurst?.y??n.y;
  const x=n.x+(tx-n.x)*t,y=n.y+(ty-n.y)*t;
  ctx.save();ctx.globalAlpha=Math.min(1,(1-t)/.35);
  ctx.fillStyle='#fff0aa';ctx.strokeStyle='#493612';ctx.lineWidth=4;ctx.lineJoin='round';
  ctx.shadowColor='#ffdc76';ctx.shadowBlur=12;ctx.font='bold 72px Georgia';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeText('♩',x,y);ctx.fillText('♩',x,y);ctx.restore();
 }
}
function boomGoblin(now){
 if(!goblin)return;recordScore('Goblins',goblin.x,goblin.y,now);const x=goblin.x,y=goblin.y,pieces=[],colors=['#ff9d34','#f14e45','#a8bf66','#542a39','#fff2bb'];
 for(let i=0;i<28;i++){const a=Math.random()*Math.PI*2,speed=70+Math.random()*220;pieces.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-60,size:4+Math.random()*13,life:.8+Math.random()*.7,color:colors[i%colors.length],angle:Math.random()*6,spin:(Math.random()-.5)*14})}
 goblinBurst={x,y,start:now,pieces};goblin=null;goblinRespawnAt=now+ENEMY_RESPAWN_MS;
 creativity=MAX_CREATIVITY;updateLifeDisplay();syncFireCadence();launchHudBolt(x,y,'creativityBar','#baffd8',now);
}
function updateGoblinEffects(dt,now){
 for(let i=goblinEatenNotes.length-1;i>=0;i--)if(now-goblinEatenNotes[i].start>=STOLEN_NOTE_TRAVEL_MS)goblinEatenNotes.splice(i,1);
 if(goblinBurst){const age=(now-goblinBurst.start)/1000;for(const p of goblinBurst.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=235*dt;p.angle+=p.spin*dt;p.life-=dt}if(age>1.5)goblinBurst=null}
 for(let i=fartClouds.length-1;i>=0;i--){
  const c=fartClouds[i];c.age+=dt;c.phase+=dt*4;
  let tx=hero.x,ty=hero.y-34,speed=c.speed;
  if(c.age>=10){
   c.fleeing=true;speed=105;
   const edges=[{d:c.x,x:-c.radius-4,y:c.y},{d:W-c.x,x:W+c.radius+4,y:c.y},{d:c.y,x:c.x,y:-c.radius-4},{d:H-c.y,x:c.x,y:H+c.radius+4}];
   edges.sort((a,b)=>a.d-b.d);tx=edges[0].x;ty=edges[0].y;
  }
  const dx=tx-c.x,dy=ty-c.y,d=Math.hypot(dx,dy)||1,step=speed*dt;
  if(d>step){c.x+=dx/d*step;c.y+=dy/d*step}else{c.x=tx;c.y=ty}
  if(!playerDead&&Math.hypot(hero.x-c.x,(hero.y-34)-c.y)<=c.radius+23){
   creativity=Math.max(0,creativity-4);
   hurtUntil=Math.max(hurtUntil,now+850);
   updateLifeDisplay();
   syncFireCadence();
   pulseHud('creativityBar');
   fartClouds.splice(i,1);
   continue;
  }
  if(c.x<-c.radius||c.x>W+c.radius||c.y<-c.radius||c.y>H+c.radius)fartClouds.splice(i,1);
 }
}
function drawGoblinBurst(){
 if(!goblinBurst)return;
 for(const p of goblinBurst.pieces){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}
}
