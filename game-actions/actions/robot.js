'use strict';

const robotSprite=new Image();
robotSprite.src='assets/characters/robot/robot.webp?v=bd4326adbe3a';
const robotStepSprite=new Image();
robotStepSprite.src='assets/characters/robot/robot-step.webp?v=81efcc16de07';
const robotOppositeStepSprite=new Image();
robotOppositeStepSprite.src='assets/characters/robot/robot-opposite-step.webp?v=c5e3cbb13a92';
const robotHitSprite=new Image();
robotHitSprite.src='assets/characters/robot/robot-hit.webp?v=5bd61ba14d08';
const robotContactSprite=new Image();
robotContactSprite.src='assets/characters/robot/robot-punch.webp?v=1';
const ROBOT_BEAM_HOLD_MS=1200,ROBOT_FIRST_SHOT_MS=1800,ROBOT_SHOT_DELAY_MS=2200;
function robotShotInterval(baseline){return Math.max(900,baseline-enemyTimerReduction())}

function robotTargetY(){
 return mazeActive?hero.y:hero.y-frameHeight*SPRITE_SCALE*.48;
}
function robotFacing(){
 return robotBolts[0]?.side??(hero.x<robot.x?-1:1);
}
function robotLaserArm(side){
 const scale=mazeActive?MAZE_ROBOT_SCALE:1;
 return {x:robot.x+side*50*scale,y:robot.y+(Math.sin(robot.phase)*2.5-12)*scale};
}


// Pick an edge spawn point
function randomActorEdge(){const top=40,bottom=H-80,side=Math.floor(Math.random()*3);if(side===0)return{side:'left',x:-82,y:top+Math.random()*Math.max(1,bottom-top)};if(side===1)return{side:'right',x:W+82,y:top+Math.random()*Math.max(1,bottom-top)};return{side:'bottom',x:80+Math.random()*(W-160),y:H+82};}

// Spawn, approach, fire lightning, and detect hits
function spawnRobot(now=gameNow()){
 const p=randomActorEdge();robot={x:p.x,y:p.y,hits:ROBOT_MAX_HITS,zapped:0,phase:Math.random()*6.28,shotDelayBase:ROBOT_FIRST_SHOT_MS,nextShot:now+robotShotInterval(ROBOT_FIRST_SHOT_MS),flashUntil:0};robotRespawnAt=0;
}
function pointSegmentDistance(px,py,x1,y1,x2,y2){
 const dx=x2-x1,dy=y2-y1,length2=dx*dx+dy*dy;
 if(length2===0)return Math.hypot(px-x1,py-y1);
 const t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/length2));
 return Math.hypot(px-(x1+t*dx),py-(y1+t*dy));
}
function applyRobotBoltHit(now){
 if(playerDead)return;
 if(creativity>0){creativity--;if(robot)robot.zapped++}
 loseJoy();hurtUntil=now+850;whiteFlashUntil=now+420;nextDamageAt=now+1050;
 updateLifeDisplay();syncFireCadence();if(life===0)killPlayer(now,'youbot');
}
function updateRobot(dt,now){
 if(!roundWon&&!robot&&robotRespawnAt&&now>=robotRespawnAt){
  const point=mazeActive?mazeRespawnPoint():null;
  if(mazeActive&&!point)robotRespawnAt=now+250;
  else{spawnRobot(now);if(point)Object.assign(robot,point)}
 }
 if(robot){
   const x=robot.x,y=robot.y;
   robot.phase+=dt*2;
   if(mazeActive)mazeMoveActor(robot,dt,72);
   else{
   const dx=hero.x-robot.x,dy=hero.y-62-robot.y,d=Math.hypot(dx,dy)||1;
   const speed=(robot.x<0||robot.x>W||robot.y>H)?38:13;robot.x=Math.max(-82,Math.min(W+82,robot.x+dx/d*speed*dt));robot.y=Math.max(35,Math.min(H+82,robot.y+dy/d*speed*dt));
   advanceEnemyWalk(robot,x,y);
   }
   if(!robotBolts.length&&robot.x>=0&&robot.x<=W&&robot.y<=H&&now>=robot.nextShot&&!playerDead&&!roundWon){
    const side=robotFacing(),arm=robotLaserArm(side);
    robotBolts.push({x:arm.x,y:arm.y,startX:arm.x,startY:arm.y,side,
     targetX:hero.x,targetY:robotTargetY()});
    robot.shotDelayBase=ROBOT_SHOT_DELAY_MS+Math.random()*500;
    robot.nextShot=now+robotShotInterval(robot.shotDelayBase);
   }
 }
 for(let i=robotBolts.length-1;i>=0;i--){
   const beam=robotBolts[i];
   if(!robot||now>=beam.holdUntil){robotBolts.splice(i,1);continue}
   // Older saved beams carry an endpoint but no facing field.
   beam.side??=beam.targetX<robot.x?-1:1;
   const arm=robotLaserArm(beam.side);
   beam.startX=arm.x;beam.startY=arm.y;
   const dx=beam.targetX-beam.x,dy=beam.targetY-beam.y,distance=Math.hypot(dx,dy),step=320*dt;
   if(distance<=step){
    beam.x=beam.targetX;beam.y=beam.targetY;
    beam.holdUntil??=now+ROBOT_BEAM_HOLD_MS;
   }else{
    beam.x+=dx/distance*step;beam.y+=dy/distance*step;
   }
   if(mazeActive){
    if(!mazeTraceClear(robot.x,robot.y,arm.x,arm.y,2)){robotBolts.splice(i,1);continue}
    const dx=beam.x-arm.x,dy=beam.y-arm.y,count=Math.ceil(Math.hypot(dx,dy)/2);
    for(let k=1;k<=count;k++){
     if(mazeCanOccupy(arm.x+dx*k/count,arm.y+dy*k/count,3))continue;
     beam.x=arm.x+dx*(k-1)/count;beam.y=arm.y+dy*(k-1)/count;
     beam.holdUntil??=now+ROBOT_BEAM_HOLD_MS;break;
    }
   }
   const playerY=robotTargetY();
   if(!playerDead&&!beam.hit&&(mazeActive?mazeHeroDistance(beam.startX,beam.startY,beam.x,beam.y)<=MAZE_BODY_RADIUS+2&&mazeTraceClear(arm.x,arm.y,hero.x,hero.y,1):pointSegmentDistance(hero.x,playerY,beam.startX,beam.startY,beam.x,beam.y)<=28)){
    beam.hit=true;
    applyRobotBoltHit(now);
   }
 }
 if(robotBurst){const age=(now-robotBurst.start)/1000;for(const p of robotBurst.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=230*dt;p.angle+=p.spin*dt;p.life-=dt}if(age>1.5)robotBurst=null}
}

// Draw the robot, lightning, and destruction effects
function drawLightning(x1,y1,x2,y2,seed=1,color='#8ceaff',width=5){
 const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,n=Math.max(5,Math.ceil(len/22));let q=(seed|0)||1;const rand=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296};
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor=color;ctx.shadowBlur=14;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);for(let i=1;i<n;i++){const t=i/n,off=mazeActive?0:(rand()-.5)*22;ctx.lineTo(x1+dx*t-dy/len*off,y1+dy*t+dx/len*off)}ctx.lineTo(x2,y2);ctx.stroke();ctx.strokeStyle='#f5ffff';ctx.lineWidth=Math.max(1,width*.34);ctx.beginPath();ctx.moveTo(x1,y1);for(let i=1;i<n;i++){const t=i/n,off=mazeActive?0:(rand()-.5)*10;ctx.lineTo(x1+dx*t-dy/len*off,y1+dy*t+dx/len*off)}ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
}
function drawRobot(){
 if(!robot)return;const bob=Math.sin(robot.phase)*2.5;ctx.save();ctx.globalAlpha=.35;ctx.fillStyle='#120a07';ctx.beginPath();ctx.ellipse(robot.x,robot.y+40,43,10,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const now=gameNow();
 const reacting=now<robot.flashUntil;
 const phase=enemyWalkPhase(robot,6);
 const pose=enemyWalkSprite(phase,robotSprite,robotStepSprite,robotOppositeStepSprite);
 if(!drawEnemyContactStrike(robotContactSprite,robot,now,robot.x,robot.y+bob,132,14)&&
    !drawEnemySprite(pose,robotHitSprite,robot.x,robot.y+bob,145,132,reacting,robotFacing()<0)){
  drawLetter('R',robot.x,robot.y+bob,82,reacting?'#fff':'#93dcff');
 }
 if(robot.hits<ROBOT_MAX_HITS)drawEnemyHealthBar(robot.x,robot.y-77,robot.hits/ROBOT_MAX_HITS,68,'#ff685d');
}
function drawRobotBolts(now){for(const b of robotBolts){const origin=robot?robotLaserArm(b.side):{x:b.startX,y:b.startY};drawLightning(origin.x,origin.y,b.x,b.y,Math.floor(now/24)+b.x,'#70eaff',4);ctx.save();ctx.fillStyle='#e6ffff';ctx.shadowColor='#6eeaff';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(b.x,b.y,5,0,Math.PI*2);ctx.fill();ctx.restore()}}
function hitRobot(now){if(!robot)return;recordScore('Robots',robot.x,robot.y,now);const x=robot.x,y=robot.y,zapped=robot.zapped,pieces=[];const colors=['#d6e0e7','#596477','#fb534a','#fff2b2'];for(let i=0;i<24;i++){const a=Math.random()*Math.PI*2,speed=65+Math.random()*205;pieces.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-65,size:4+Math.random()*12,life:.75+Math.random()*.65,color:colors[i%colors.length],angle:Math.random()*6,spin:(Math.random()-.5)*14})}robotBurst={x,y,start:now,pieces};robot=null;robotRespawnAt=now+ENEMY_RESPAWN_MS;robotBolts.length=0;whiteFlashUntil=now+520;}
function drawRobotBurst(){if(!robotBurst)return;for(const p of robotBurst.pieces){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}}
