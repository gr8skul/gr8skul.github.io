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
const YOUBOUGHT_BOSS_HITS=10,YOUBOUGHT_MIN_SIZE=.5,YOUBOUGHT_MAX_SIZE=2,YOUBOUGHT_SIZE_GAIN=.2;
function isYouBoughtRobot(a){return !!a?.youboughtRobot}
function robotMaxHits(a){return a?.factoryMaxHits??(isYouBoughtRobot(a)?YOUBOUGHT_BOSS_HITS:mazeActive?3:ROBOT_MAX_HITS)}
function robotBossGrowth(a){
 if(!isYouBoughtRobot(a))return 1;
 if(!Number.isFinite(a.bossSize))return a.bossMaxHits===YOUBOUGHT_BOSS_HITS?
  1+Math.max(0,Math.min(1,(YOUBOUGHT_BOSS_HITS-a.hits)/(YOUBOUGHT_BOSS_HITS-1))):1;
 return Math.max(YOUBOUGHT_MIN_SIZE,Math.min(YOUBOUGHT_MAX_SIZE,a.bossSize));
}
function initYouBoughtRobot(a,now){
 a.youboughtRobot=true;a.bossMaxHits=YOUBOUGHT_BOSS_HITS;a.hits=YOUBOUGHT_BOSS_HITS;
 a.bossSize=1;a.bossAttemptId=now;
 a.nextShot=now+850;a.shotDelayBase=850;a.bossFlank=1;a.bossFlankAt=now+1700;
}
// Legacy active saves used the normal three-hit robot. Preserve the
// fraction of health remaining and keep its feet in the same street lane.
function restoreYouBoughtRobot(a){
 if(!isYouBoughtRobot(a))return false;
 const feet=a.y+40*arenaRobotScale(a),size=robotBossGrowth(a);
 if(a.bossMaxHits!==YOUBOUGHT_BOSS_HITS){
  a.hits=Math.max(1,Math.min(YOUBOUGHT_BOSS_HITS,Math.ceil((a.hits||3)*YOUBOUGHT_BOSS_HITS/3)));
  a.bossMaxHits=YOUBOUGHT_BOSS_HITS;
 }else a.hits=Math.max(1,Math.min(YOUBOUGHT_BOSS_HITS,Math.ceil(a.hits||YOUBOUGHT_BOSS_HITS)));
 a.bossSize=size;a.bossAttemptId??=gameNow();a.y=feet-40*arenaRobotScale(a);
 return true;
}
function setYouBoughtBossSize(a,size){
 const feet=streetFeet(a);
 a.bossSize=size>=YOUBOUGHT_MAX_SIZE-1e-9?YOUBOUGHT_MAX_SIZE:Math.max(YOUBOUGHT_MIN_SIZE,Math.min(YOUBOUGHT_MAX_SIZE,size));
 a.y=feet-40*arenaRobotScale(a);
}
function trackYouBoughtBossShot(n){
 if(isYouBoughtRobot(robot)){n.bossAttemptId=robot.bossAttemptId;n.bossResolved=false}
}
function resolveYouBoughtBossMiss(n){
 if(!isYouBoughtRobot(robot)||n.bossResolved||n.bossAttemptId==null||n.bossAttemptId!==robot.bossAttemptId)return;
 n.bossResolved=true;
 setYouBoughtBossSize(robot,robotBossGrowth(robot)*.9);
}
function applyRobotNoteDamage(n,now){
 if(!robot)return false;
 if(isYouBoughtRobot(robot)){
  if(n.type!==0&&n.type!==1)return false;
  n.bossResolved=true;
  const full=robotBossGrowth(robot)>=YOUBOUGHT_MAX_SIZE-1e-9;
  // The hit that finishes growing him is a charge hit, not damage.
  if(full&&n.type===0){
   robot.hits=Math.max(0,robot.hits-1);
   // Each damaging hit discharges the boss back to his smallest size.
   // Keep his feet fixed so the sprite, hitbox and blaster shrink together.
   setYouBoughtBossSize(robot,YOUBOUGHT_MIN_SIZE);
  }
  else if(!full)setYouBoughtBossSize(robot,robotBossGrowth(robot)+YOUBOUGHT_SIZE_GAIN);
  showHeavyEnemyHitPose(robot,now);
  if(robot.hits<=0)hitRobot(now);
  return true;
 }
 robot.hits=Math.max(0,robot.hits-n.damage);if(robot.hits<1e-6)robot.hits=0;
 showHeavyEnemyHitPose(robot,now);if(robot.hits<=0)hitRobot(now);
 return true;
}
function youboughtBossShotDelay(a){return Math.round(1370-370*(robotBossGrowth(a)-1))}
function youboughtBossCanMove(a,x,y){
 const depth=streetDepth(a),margin=arenaRobotRadius(a)*depth+12;
 return x>=margin&&x<=W-margin&&mazeCanEnemyOccupy(a,x,y)&&mazeTraceClear(a.x,a.y,x,y,mazeActorRadius(a));
}
function youboughtBossStep(a,angle,speed,dt,turns=[0,1,-1,2,-2,3,-3,4]){
 const x=a.x,y=a.y,step=speed*dt;
 for(const turn of turns){
  const h=angle+turn*Math.PI/8,nx=x+Math.cos(h)*step,ny=y+Math.sin(h)*step;
  if(!youboughtBossCanMove(a,nx,ny))continue;
  a.x=nx;a.y=ny;advanceEnemyWalk(a,x,y);return true;
 }
 a.walking=false;return false;
}
// A bounded, telegraphable sidestep: evaluate approaching whole-note
// trajectories in the projected hit zone, not the unscaled physics center.
function youboughtBossDodge(a,dt,now){
 if(a.bossEvade&&now<a.bossEvade.until){
  if(youboughtBossStep(a,a.bossEvade.angle,a.bossEvade.speed,dt,[0]))return true;
  delete a.bossEvade;
 }
 if(now<(a.bossEvadeAgain||0))return false;
 const center=streetY(a),radius=arenaRobotRadius(a)*streetDepth(a),threats=[];
 for(const n of notes){
  if((n.type!==0&&n.type!==1)||n.homing||n.musicianRestore||n.appleLock||n.cyclistLock||n.youboughtLock)continue;
  const dx=a.x-n.x,dy=center-n.y,ahead=dx*n.dx+dy*n.dy,side=dy*n.dx-dx*n.dy;
  if(ahead<radius+22||ahead>radius+270||Math.abs(side)>radius+25)continue;
  if(n.targetX!==undefined&&Math.hypot(n.targetX-n.x,n.targetY-n.y)<ahead-radius)continue;
  if(!mazeTraceClear(n.x,n.y,a.x,center,2))continue;
  threats.push({n,ahead,side});
 }
 if(!threats.length)return false;
 threats.sort((u,v)=>u.ahead-v.ahead);
 const {n}=threats[0],heading=Math.atan2(n.dy,n.dx),speed=270,dist=100+28*(robotBossGrowth(a)-1);
 let best=0,angle=null;
 for(const turn of [2,-2,1,-1,3,-3]){
  const h=heading+turn*Math.PI/4,dx=Math.cos(h)*dist,dy=Math.sin(h)*dist,tx=a.x+dx,ty=a.y+dy;
  if(!youboughtBossCanMove(a,tx,ty))continue;
  const projected=streetY({...a,x:tx,y:ty}),shiftY=projected-center;
  let score=0;
  for(const t of threats){
   const fraction=Math.min(1,t.ahead/420*speed/dist);
   const side=t.side+(shiftY*t.n.dx-dx*t.n.dy)*fraction;
   score+=(Math.min(radius+35,Math.abs(side))-Math.abs(t.side))/Math.max(1,t.ahead);
  }
  if(score>best){best=score;angle=h}
 }
 if(angle==null)return false;
 a.bossEvade={angle,speed,until:now+dist/speed*1000};
 a.bossEvadeAgain=now+1450+Math.random()*350;
 return youboughtBossStep(a,angle,speed,dt,[0]);
}
function updateYouBoughtBossMovement(a,dt,now){
 if(playerDead||bcbProtected()){a.walking=false;return}
 const margin=arenaRobotRadius(a)*streetDepth(a)+12;
 a.x=Math.max(margin,Math.min(W-margin,a.x));
 a.y=Math.max(bcbMinY(a),Math.min(H-streetOffset(a),a.y));
 if(youboughtBossDodge(a,dt,now))return;
 if(now>=(a.bossFlankAt||0)){a.bossFlank=-(a.bossFlank||1);a.bossFlankAt=now+1500+Math.random()*1100}
 const dx=hero.x-a.x,dy=streetFeet(hero)-streetFeet(a),distance=Math.hypot(dx,dy)||1;
 const growth=robotBossGrowth(a),range=205+25*(growth-1),approach=Math.max(-.35,Math.min(1,(distance-range)/95));
 // Close on distant GS; circle his ground lane at firing distance and
 // periodically change flanks, rather than simply marching straight in.
 const flank=(a.bossFlank||1)*(distance>range+140?.25:1);
 const angle=Math.atan2(dy/distance*approach+dx/distance*flank,dx/distance*approach-dy/distance*flank);
 const speed=110+20*(growth-1);
 if(!youboughtBossStep(a,angle,speed,dt))youboughtBossStep(a,Math.atan2(dy,dx),speed,dt);
}
function robotShotInterval(baseline){return Math.max(900,baseline-enemyTimerReduction())}

function robotTargetY(){
 return mazeActive?hero.y:hero.y-frameHeight*SPRITE_SCALE*.48;
}
function robotFacing(){
 return robot.retreatFacing??robotBolts[0]?.side??(hero.x<robot.x?-1:1);
}
function robotLaserArm(side,now=gameNow()){
 const scale=mazeActive?arenaRobotScale(robot):1,bob=Math.sin(robot.phase)*2.5;
 if(isYouBoughtRobot(robot)){
  // Muzzle centers measured on the original PNG/WebP poses, expressed
  // in the same 145x132 drawing rectangle as drawEnemySprite.
  const phase=enemyWalkPhase(robot,6*robotBossGrowth(robot)*streetDepth(robot));
  const pose=now<robot.flashUntil&&robotHitSprite.complete&&robotHitSprite.naturalWidth?robotHitSprite:
   enemyWalkSprite(phase,robotSprite,robotStepSprite,robotOppositeStepSprite);
  const muzzle=pose===robotHitSprite?[240,110,290,264]:pose===robotStepSprite?[245,105,289,264]:
   pose===robotOppositeStepSprite?[245,106,289,264]:[245,109,289,264];
  const dx=(muzzle[0]/muzzle[2]-.5)*145,dy=(muzzle[1]/muzzle[3]-.5)*132;
  return streetPoint(robot,robot.x+side*dx*scale,robot.y+(bob+dy)*scale);
 }
 return streetPoint(robot,robot.x+side*50*scale,robot.y+(bob-12)*scale);
}


// Pick an edge spawn point
function randomActorEdge(){const top=40,bottom=H-80,side=Math.floor(Math.random()*3);if(side===0)return{side:'left',x:-82,y:top+Math.random()*Math.max(1,bottom-top)};if(side===1)return{side:'right',x:W+82,y:top+Math.random()*Math.max(1,bottom-top)};return{side:'bottom',x:80+Math.random()*(W-160),y:H+82};}

// Spawn, approach, fire lightning, and detect hits
function spawnRobot(now=gameNow()){
 const p=randomActorEdge();robot={x:p.x,y:p.y,hits:(mazeActive?3:ROBOT_MAX_HITS),zapped:0,phase:Math.random()*6.28,shotDelayBase:ROBOT_FIRST_SHOT_MS,nextShot:now+robotShotInterval(ROBOT_FIRST_SHOT_MS),flashUntil:0};robotRespawnAt=0;
}
function pointSegmentDistance(px,py,x1,y1,x2,y2){
 const dx=x2-x1,dy=y2-y1,length2=dx*dx+dy*dy;
 if(length2===0)return Math.hypot(px-x1,py-y1);
 const t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/length2));
 return Math.hypot(px-(x1+t*dx),py-(y1+t*dy));
}
function applyRobotBoltHit(now){
 if(playerDead||bcbProtected())return;
 if(!mazeActive&&creativity>0){creativity--;if(robot)robot.zapped++}
 loseJoy();hurtUntil=now+850;whiteFlashUntil=now+420;nextDamageAt=now+1050;
 updateLifeDisplay();syncFireCadence();if(life===0)killPlayer(now,'youbot');
}
function updateRobot(dt,now){
 if(robot&&typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return;
 if((typeof streetDefenseActive==='function'&&streetDefenseActive())||(typeof gauntletKissActive==='function'&&gauntletKissActive())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful()))return;
 if(!roundWon&&!robot&&robotRespawnAt&&now>=robotRespawnAt){
  const point=mazeActive?mazeRespawnPoint():null;
  if(mazeActive&&!point)robotRespawnAt=now+250;
  else{spawnRobot(now);if(point)Object.assign(robot,point)}
 }
 if(robot){
   const x=robot.x,y=robot.y;
   robot.phase+=dt*2;
   if(isYouBoughtRobot(robot))updateYouBoughtBossMovement(robot,dt,now);
   else if(mazeActive)mazeMoveActor(robot,dt,72);
   else{
   const dx=hero.x-robot.x,dy=hero.y-62-robot.y,d=Math.hypot(dx,dy)||1;
   const speed=(robot.x<0||robot.x>W||robot.y>H)?38:13;robot.x=Math.max(-82,Math.min(W+82,robot.x+dx/d*speed*dt));robot.y=Math.max(35,Math.min(H+82,robot.y+dy/d*speed*dt));
   advanceEnemyWalk(robot,x,y);
   }
   if(!robotBolts.length&&robot.x>=0&&robot.x<=W&&robot.y<=H&&now>=robot.nextShot&&!playerDead&&!roundWon&&!(typeof gauntletCanFire==='function'&&!gauntletCanFire('robot'))&&(!isYouBoughtRobot(robot)||(!bcbProtected()&&(!robot.contactStrike||now>=robot.contactStrike.start+360)))){
    const side=robotFacing(),arm=robotLaserArm(side,now);
    if(mazeActive){
     const angle=Math.atan2(streetY(hero)-arm.y,hero.x-arm.x);
     if(mazeTraceClear(robot.x,robot.y,arm.x,arm.y,5)&&mazeTraceClear(arm.x,arm.y,hero.x,streetY(hero),5))
      robotBolts.push({x:arm.x,y:arm.y,angle,side,travel:0,...(isYouBoughtRobot(robot)?{bossBolt:true,depth:streetDepth(robot)}:{})});
    }else robotBolts.push({x:arm.x,y:arm.y,startX:arm.x,startY:arm.y,side,
     targetX:hero.x,targetY:robotTargetY()});
    if(mazeActive&&!robotBolts.length)robot.nextShot=now+120;
    else{
    if(typeof gauntletFired==='function')gauntletFired('robot',now);
    robot.shotDelayBase=isYouBoughtRobot(robot)?youboughtBossShotDelay(robot):ROBOT_SHOT_DELAY_MS+Math.random()*500;
    robot.nextShot=now+(typeof factoryAssaultActive==='function'&&factoryAssaultActive()?900:isYouBoughtRobot(robot)?robot.shotDelayBase:robotShotInterval(robot.shotDelayBase));
    }
   }
 }
 for(let i=robotBolts.length-1;i>=0;i--){
   const beam=robotBolts[i];
   if(mazeActive){
    // Discard legacy tethered beams when resuming a saved game.
    if(!Number.isFinite(beam.angle)){robotBolts.splice(i,1);continue}
    const steps=Math.max(1,Math.ceil(320*dt/3)),step=320*dt/steps;
    for(let j=0;j<steps;j++){
     const x=beam.x+Math.cos(beam.angle)*step,y=beam.y+Math.sin(beam.angle)*step;
     if(!mazeCanOccupy(x,y,5)){robotBolts.splice(i,1);break}
     if(!playerDead&&arenaShotHits(beam.x,beam.y,x,y,5)&&mazeTraceClear(x,y,hero.x,hero.y,1)){
      robotBolts.splice(i,1);applyRobotBoltHit(now);break;
     }
     beam.x=x;beam.y=y;beam.travel+=step;
    }
    continue;
   }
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
   const playerY=robotTargetY();
   if(!playerDead&&!beam.hit&&(pointSegmentDistance(hero.x,playerY,beam.startX,beam.startY,beam.x,beam.y)<=28)){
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
 const phase=enemyWalkPhase(robot,isYouBoughtRobot(robot)?6*robotBossGrowth(robot)*streetDepth(robot):6);
 const pose=enemyWalkSprite(phase,robotSprite,robotStepSprite,robotOppositeStepSprite);
 if(!drawEnemyContactStrike(robotContactSprite,robot,now,robot.x,robot.y+bob,132,14)&&
    !drawEnemySprite(pose,robotHitSprite,robot.x,robot.y+bob,145,132,reacting,robotFacing()<0)){
  drawLetter('R',robot.x,robot.y+bob,82,reacting?'#fff':'#93dcff');
 }
 if((typeof factoryAssaultActive==='function'&&factoryAssaultActive())||isYouBoughtRobot(robot)||robot.hits<robotMaxHits(robot))drawEnemyHealthBar(robot.x,robot.y-77,robot.hits/robotMaxHits(robot),68,'#ff685d');
}
const laserFrames=['data:image/webp;base64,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','data:image/webp;base64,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'].map(src=>{const image=new Image();image.src=src;return image});
function drawRobotBolts(now){
 if(mazeActive){
  const frame=laserFrames[Math.floor(now/75)%2];
  for(const b of robotBolts){
   if(!Number.isFinite(b.angle))continue;
   ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);
   // For the boss the leading edge starts exactly at its blaster;
   // reveal the trailing beam only after it travels away from the muzzle.
   const k=b.bossBolt?(b.depth||1):1,tail=b.bossBolt?Math.min(100*k,b.travel):Math.min(76,b.travel+5);
   ctx.beginPath();ctx.rect(-tail,-20*k,tail+(b.bossBolt?0:24),40*k);ctx.clip();
   if(frame.naturalWidth)ctx.drawImage(frame,b.bossBolt?-100*k:-76,-18*k,100*k,36*k);
   else{ctx.fillStyle='#70eaff';ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill()}
   ctx.restore();
  }
  return;
 }
 for(const b of robotBolts){const origin=robot?robotLaserArm(b.side):{x:b.startX,y:b.startY};drawLightning(origin.x,origin.y,b.x,b.y,Math.floor(now/24)+b.x,'#70eaff',4);ctx.save();ctx.fillStyle='#e6ffff';ctx.shadowColor='#6eeaff';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(b.x,b.y,5,0,Math.PI*2);ctx.fill();ctx.restore()}}
function hitRobot(now){if(!robot||(isYouBoughtRobot(robot)&&robot.hits>0))return;if(isYouBoughtRobot(robot)&&typeof startYouBoughtRobotRetreat==='function')startYouBoughtRobotRetreat(robot,now);recordScore('Robots',robot.x,robot.y,now);const growth=isYouBoughtRobot(robot)?robotBossGrowth(robot)*streetDepth(robot):1,x=robot.x,y=isYouBoughtRobot(robot)?streetY(robot):robot.y,zapped=robot.zapped,pieces=[];const colors=['#d6e0e7','#596477','#fb534a','#fff2b2'];for(let i=0;i<24;i++){const a=Math.random()*Math.PI*2,speed=65+Math.random()*205;pieces.push({x,y,vx:Math.cos(a)*speed*growth,vy:(Math.sin(a)*speed-65)*growth,size:(4+Math.random()*12)*growth,life:.75+Math.random()*.65,color:colors[i%colors.length],angle:Math.random()*6,spin:(Math.random()-.5)*14})}robotBurst={x,y,start:now,pieces};robot=null;robotRespawnAt=now+ENEMY_RESPAWN_MS;robotBolts.length=0;}
function drawRobotBurst(){if(!robotBurst)return;for(const p of robotBurst.pieces){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}}
