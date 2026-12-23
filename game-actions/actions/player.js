'use strict';

// Six facing frames in the same order as setFacing.
const playerSprite=new Image();
playerSprite.src='assets/characters/player/guitarist.webp?v=06ef83330888';
const selloutShirtSprite=new Image();
selloutShirtSprite.src='assets/characters/player/sellout-shirt.webp?v=1';
const monetizedBurstArt=new Image(),monetizedBillArt=new Image();
monetizedBurstArt.src='assets/effects/monetized-burst.png?v=1';
monetizedBillArt.src='assets/effects/monetized-bill.png?v=1';
let monetizedDeath=null;
const playerHitSprite=new Image();
playerHitSprite.src='assets/characters/player/guitarist-hit.webp';
// Atlas rows are first step, opposite step, strum follow-through, and passing step.
const playerMotionSprite=new Image();
playerMotionSprite.src='assets/characters/player/guitarist-motion.webp?v=ce736017693e';
const playerLeftStrumSprite=new Image();
playerLeftStrumSprite.src='assets/characters/player/guitarist-strum-left.webp?v=1';
// Screen-left profile: first stride, opposite stride, then the passing step.
const playerLeftWalkSprite=new Image();
playerLeftWalkSprite.src='assets/characters/player/guitarist-walk-left.webp?v=1';
const LEFT_PROFILE_FRAME=4,STRUM_ROW=2,AUTO_STRUM_MIN_PERIOD=220;
let strumUntil=0,autoStrumStart=0,autoStrumPeriod=0,autoStrumThrough=0;

function playStrum(now,shotInterval,automatic){
 if(!automatic){
  autoStrumThrough=0;
  strumUntil=now+Math.min(155,Math.max(95,shotInterval*.65));
  return;
 }
 const period=Math.max(AUTO_STRUM_MIN_PERIOD,shotInterval);
 if(now>autoStrumThrough||period!==autoStrumPeriod){
  autoStrumStart=Math.max(now,strumUntil);
  autoStrumPeriod=period;
 }
 // Let the hand keep a steady rhythm between the faster projectile ticks.
 autoStrumThrough=now+shotInterval+50;
}

// Skull landmarks in a 256-pixel-tall reference frame: center offset, width, crown, chin.
const idleHead=[
 [1,34,8,55],[.5,41,8,55],[-12,38,8,56],
 [1,36,8,50],[13.5,39,8,56],[-.5,39,7,55]
];
const motionHeads=[
 [[0,40,6,59],[0,50,6,58],[0,48,5,57],[.5,39,6,50],[.5,47,5,58],[0,48,6,59]],
 [[-.5,37,5,56],[0,46,5,59],[-.5,51,6,58],[-.5,39,6,48],[2.5,41,16,66],[-2.5,37,20,66]],
 [[0,38,5,57],[.5,45,6,54],[0,42,6,55],[0,40,5,50],[-.5,43,6,55],[0,44,6,57]],
 [[0,36,6,55],[.5,43,5,55],[.5,43,6,54],[0,38,6,49],[.5,43,5,53],[0,42,6,55]]
];

function playerMotionRow(now){
 if(now<strumUntil)return STRUM_ROW;
 // Animation follows successful note launches, including mouse/touch repeats and scripted shots.
 if(autoStrumPeriod>0&&now>=autoStrumStart&&now<autoStrumThrough){
  const progress=(now-autoStrumStart)%autoStrumPeriod;
  if(progress<Math.min(145,autoStrumPeriod*.55))return STRUM_ROW;
 }
 if(!hero.phase)return -1;
 const step=hero.phase/Math.PI;
 return step%1>=.76?3:Math.floor(step)%2;
}

function drawRegisteredMotion(row,baseY,height){
 const facing=hero.frame;
 // The screen-left profile has its own sheet. Keep the mirrored gait for the remaining left-facing angle.
 // The down-left atlas cell has its own pose; draw it directly so the guitar stays right-handed.
 const mirror=facing===4;
 const sourceFacing=mirror?6-facing:facing;
 const frameWidth=playerMotionSprite.naturalWidth/6,frameHeight=playerMotionSprite.naturalHeight/motionHeads.length;
 const [idleX,idleWidth,idleCrown,idleChin]=idleHead[facing];
 const [headX,motionWidth,motionCrown,motionChin]=motionHeads[row][sourceFacing];
 const motionX=mirror?-headX:headX;
 const unit=height/256;
 const widthScale=idleWidth/motionWidth;
 const headScale=(idleChin-idleCrown)/(motionChin-motionCrown);
 const width=height*frameWidth/frameHeight*widthScale;
 const x=hero.x+(idleX-motionX*widthScale)*unit-width/2;
 const y=baseY-height+(idleCrown-motionCrown*headScale)*unit;
 const sourceY=row*frameHeight,sourceX=sourceFacing*frameWidth;

 // Keep the skull aligned and stretch the lower part to the same foot baseline.
 const split=motionChin+3;
 const sourceSplit=split*frameHeight/256;
 const headHeight=split*unit*headScale;
 const seam=y+headHeight;
 if(mirror){
  ctx.save();
  ctx.translate(2*x+width,0);
  ctx.scale(-1,1);
 }
 ctx.drawImage(playerMotionSprite,sourceX,sourceY,frameWidth,sourceSplit,x,y,width,headHeight);
 ctx.drawImage(playerMotionSprite,sourceX,sourceY+sourceSplit,frameWidth,frameHeight-sourceSplit,
  x,seam,width,baseY-seam);
 if(mirror)ctx.restore();
}

const PLAYER_SWALLOW_MS=1120;
const SELLOUT_SHIRT_FADE_SECONDS=6.4;
let playerSwallow=null;

function drawHeroShadow(alpha){
 ctx.save();
 ctx.translate(hero.x,hero.y+1);ctx.scale(30,8);
 const shade=ctx.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'rgba(22,17,23,.64)');
 shade.addColorStop(.5,'rgba(22,17,23,.42)');
 shade.addColorStop(1,'rgba(22,17,23,0)');
 ctx.globalAlpha=alpha;ctx.fillStyle=shade;
 ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();
 ctx.restore();
}

// Render the player, with a letter fallback if the sprite is unavailable.
function drawHero(){
 const now=gameNow(),swallowAlpha=playerConsumed?1-2*playerSwallow.distanceProgress:1;
 if(playerDead&&(!playerConsumed||swallowAlpha<=0))return;
 drawHeroShadow(swallowAlpha);
 ctx.save();if(playerConsumed)ctx.globalAlpha=swallowAlpha;
 const bob=.9*Math.sin(hero.phase)**2;
 const reacting=playerConsumed||now<hurtUntil;
 if(reacting&&playerHitSprite.naturalWidth){
  const height=frameHeight*SPRITE_SCALE*1.05;
  const width=height*playerHitSprite.naturalWidth/playerHitSprite.naturalHeight;
  ctx.translate(hero.x,hero.y+2+bob);
  if(hero.dx<0)ctx.scale(-1,1);
  ctx.drawImage(playerHitSprite,-width*.25,-height,width,height);
  ctx.restore();return;
 }
 const motionRow=playerMotionRow(now);
 const leftProfile=hero.frame===LEFT_PROFILE_FRAME;
 const leftStrum=leftProfile&&motionRow===STRUM_ROW&&playerLeftStrumSprite.naturalWidth;
 const leftWalking=leftProfile&&motionRow>=0&&motionRow!==STRUM_ROW;
 const leftWalk=leftWalking&&playerLeftWalkSprite.naturalWidth;
 const useMotion=motionRow>=0&&!leftWalking&&playerMotionSprite.naturalWidth;
 if(leftStrum||leftWalk||useMotion||playerSprite.naturalWidth){
  const height=frameHeight*SPRITE_SCALE;
  const baseY=hero.y+2+bob;
  if(now<whiteFlashUntil)ctx.filter='brightness(0) invert(1)';
  else if(reacting&&Math.floor(now/95)%2===0)ctx.filter='sepia(1) saturate(8) hue-rotate(315deg)';
  const width=frameWidth*SPRITE_SCALE;
  if(leftStrum)ctx.drawImage(playerLeftStrumSprite,hero.x-width/2,baseY-height,width,height);
  else if(leftWalk){
   const cellWidth=playerLeftWalkSprite.naturalWidth/3,cellHeight=playerLeftWalkSprite.naturalHeight;
   const column=motionRow===3?2:motionRow;
   const profileWidth=181,padding=Math.floor((cellWidth-profileWidth)/2),scale=width/profileWidth;
   ctx.drawImage(playerLeftWalkSprite,column*cellWidth,0,cellWidth,cellHeight,
    hero.x-width/2-padding*scale,baseY-height,cellWidth*scale,height);
  }else if(useMotion)drawRegisteredMotion(motionRow,baseY,height);
  else{
   const sourceWidth=playerSprite.naturalWidth/6;
   ctx.drawImage(playerSprite,hero.frame*sourceWidth,0,sourceWidth,playerSprite.naturalHeight,
    hero.x-width/2,baseY-height,width,height);
  }
  ctx.restore();return;
 }
 const centerY=hero.y+2+bob-frameHeight*SPRITE_SCALE*.48;
 const color=now<whiteFlashUntil?'#fff':reacting&&Math.floor(now/95)%2===0?'#ff3c42':'#e4ba79';
 drawLetter('M',hero.x,centerY,72,color);
 // Keep the facing cue in the letter fallback.
 const muzzle=muzzlePoint();
 ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();
 ctx.moveTo(muzzle.x-hero.dx*9,muzzle.y-hero.dy*9+bob);
 ctx.lineTo(muzzle.x,muzzle.y+bob);ctx.stroke();
 ctx.restore();
}

// Enemy contact, death, and restart
function hasPlacedTwoNotes(){return notesPlacedThisRound>=2}
function loseJoy(){
 if(typeof factoryJoyHit==='function'&&factoryJoyHit())return;
 life=Math.max(typeof factoryJoyFloor==='function'?factoryJoyFloor():0,life-1);
}
function killPlayer(now,cause='contact'){
 if(playerDead)return;
 clearRunSave();
 playerDead=true;playerDeathAt=now;playerDeathCause=cause;clearInputs();
 playerFragments=[];playerShirt=null;monetizedDeath=null;
 if(cause==='car'){return}
 if(cause==='spider'){
  playerShirt={x:hero.x,y:hero.y-(mazeActive?0:76),vx:(Math.random()-.5)*45,vy:-80,angle:0,spin:(Math.random()-.5)*1.4,life:SELLOUT_SHIRT_FADE_SECONDS};
 }else if(cause==='youbot'){
  const walking=mazeActive&&mazeMode===WALK_SELECTION;
  const depth=walking?streetDepth(hero):1;
  const x=hero.x,y=walking?streetY(hero):hero.y-(mazeActive?0:76);
  monetizedDeath={x,y,depth};
  for(let i=0;i<52;i++){
   const a=i*2.39996+Math.random()*.32,speed=(105+Math.random()*290)*depth;
   playerFragments.push({kind:'bill',x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-145*depth,width:(25+Math.random()*18)*depth,life:1.1+Math.random()*1.0,angle:Math.random()*6,spin:(Math.random()-.5)*15});
  }
 }else{
  const colors=['#ffda73','#f66d58','#e7b66e','#f4f0df','#79c6bd'];
  for(let i=0;i<22;i++){
   const a=Math.random()*Math.PI*2,speed=55+Math.random()*210;
   playerFragments.push({kind:'debris',x:hero.x,y:hero.y-(mazeActive?0:76),vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-70,size:3+Math.random()*8,life:.75+Math.random()*.65,color:colors[i%colors.length],angle:Math.random()*6,spin:(Math.random()-.5)*12});
  }
 }
}
function consumePlayer(now,bypassNoteMinimum=false,receiver='goblin'){
 if(mazeActive&&life>0)return;
 if(playerDead||(!bypassNoteMinimum&&!hasPlacedTwoNotes()))return;
 const computer=receiver==='computer';
 const mouth=computer?(typeof sumComputerSwallowTarget==='function'?sumComputerSwallowTarget(now):null):
  goblin?(mazeActive?mazeGoblinMouth():goblinMouth()):{x:hero.x,y:hero.y-(mazeActive?0:76)};
 if(!mouth)return;
 clearRunSave();
 playerDead=true;playerConsumed=true;playerDeathAt=now;playerDeathCause=computer?'computer':'goblin';clearInputs();playerFragments=[];playerSmoke=[];
 playerSwallow={startX:hero.x,startY:hero.y,mouth,receiver,distanceProgress:0,nextPuffAt:now,depth:computer&&mazeActive?streetDepth(hero):1};
 if(!computer)beginGoblinBite(now,PLAYER_SWALLOW_MS);

}
function updateSwallowPull(now){
 const pull=playerSwallow;
 if(pull.receiver==='computer'){
  if(typeof sumComputerSwallowTarget==='function')pull.mouth=sumComputerSwallowTarget(now)??pull.mouth;
 }else if(goblin)pull.mouth=(mazeActive?mazeGoblinMouth():goblinMouth());
 const progress=Math.min(1,(now-playerDeathAt)/PLAYER_SWALLOW_MS);
 const distanceProgress=progress*progress*(3-2*progress);
 pull.distanceProgress=distanceProgress;
 hero.x=pull.startX+(pull.mouth.x-pull.startX)*distanceProgress;
 hero.y=pull.startY+(pull.mouth.y+(mazeActive?0:76)-pull.startY)*distanceProgress;
 if(pull.mouth.x!==hero.x)hero.dx=Math.sign(pull.mouth.x-hero.x);
 if(progress>=.82||now<pull.nextPuffAt)return;
 pull.nextPuffAt=now+75;
 const depth=pull.depth??1;
 emitSwallowSmoke(playerSmoke,hero.x,hero.y-(mazeActive?0:76),36*depth,57*depth,depth);
}
function checkEnemyContact(now){
 if(playerDead||now<nextDamageAt)return;
 const heroCenterY=hero.y-frameHeight*SPRITE_SCALE*.48;
 const spiderTouch=spiders.find(s=>Math.hypot(hero.x-s.x,heroCenterY-s.y)<=s.radius+24);
 const robotTouch=robot&&Math.hypot(hero.x-robot.x,heroCenterY-robot.y)<=82;
 const goblinTouch=goblin&&Math.hypot(hero.x-goblin.x,heroCenterY-goblin.y)<=82;
 const attacker=goblinTouch?goblin:robotTouch?robot:spiderTouch;
 if(!attacker)return;
 const dx=hero.x-attacker.x,dy=heroCenterY-attacker.y,distance=Math.hypot(dx,dy);
 attacker.contactStrike={start:now,dx:distance?dx/distance:1,dy:distance?dy/distance:0};
 loseJoy();hurtUntil=now+850;nextDamageAt=now+1050;updateLifeDisplay();
 if(life===0){if(goblinTouch)consumePlayer(now,true);else if(robotTouch)killPlayer(now,'youbot');else killPlayer(now,'spider')}
}
function updatePlayerDeath(dt,now){
 if(!playerDead)return;
 if(playerDeathCause==='car'){updateRoadCarDeath(dt,now);return}
 const age=(now-playerDeathAt)/1000;
 if(playerConsumed){
  updateSwallowPull(now);
  updateSwallowSmoke(playerSmoke,playerSwallow.mouth,dt,now,PLAYER_SWALLOW_MS/1000-age);
  if(age>2.7)showGameMenu('Game over',levelSelection(freePlay,roundNumber),true);
  return;
 }
 if(playerShirt){
  playerShirt.x+=playerShirt.vx*dt;playerShirt.y+=playerShirt.vy*dt;playerShirt.vy+=105*dt;playerShirt.angle+=playerShirt.spin*dt;
  playerShirt.life=SELLOUT_SHIRT_FADE_SECONDS-age;
  const shirtOffscreen=playerShirt.y>H+frameHeight*SPRITE_SCALE;
  if(playerShirt.life<=0||(age>=3.2&&shirtOffscreen))showGameMenu('Game over',levelSelection(freePlay,roundNumber),true);
  return;
 }
 for(const p of playerFragments){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=200*dt*(playerDeathCause==='youbot'?(monetizedDeath?.depth??1):1);p.angle+=p.spin*dt;p.life-=dt}
 if(age>(playerDeathCause==='youbot'?2.2:1.2))showGameMenu('Game over',levelSelection(freePlay,roundNumber),true);
}
function drawSelloutShirt(){
 if(!playerShirt||playerShirt.life<=0||!selloutShirtSprite.complete||!selloutShirtSprite.naturalWidth)return;
 const height=frameHeight*SPRITE_SCALE;
 const width=height*selloutShirtSprite.naturalWidth/selloutShirtSprite.naturalHeight;
 ctx.save();
 ctx.globalAlpha=Math.min(1,playerShirt.life/SELLOUT_SHIRT_FADE_SECONDS);
 ctx.translate(playerShirt.x,playerShirt.y);ctx.rotate(playerShirt.angle);
 ctx.shadowColor='#120a07';ctx.shadowBlur=12;
 ctx.drawImage(selloutShirtSprite,-width/2,-height/2,width,height);
 ctx.restore();
}
function drawPlayerDeath(now){
 if(!playerDead)return;
 const age=(now-playerDeathAt)/1000;
 if(playerConsumed){
  drawSwallowSmoke(playerSmoke);
  return;
 }
 if(playerDeathCause==='spider'){drawSelloutShirt();return}
 if(playerDeathCause==='youbot'&&monetizedDeath&&age<1.15&&monetizedBurstArt.complete&&monetizedBurstArt.naturalWidth){
  const {x,y,depth}=monetizedDeath,scale=.4+.72*Math.min(1,age/.18)+Math.max(0,age-.18)*.24;
  const w=248*depth*scale,h=w*monetizedBurstArt.naturalHeight/monetizedBurstArt.naturalWidth;
  ctx.save();ctx.globalAlpha=Math.min(1,(1.15-age)/.28);
  ctx.drawImage(monetizedBurstArt,x-w/2,y-h/2,w,h);ctx.restore();
 }
 for(const p of playerFragments){
  if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);
  if(playerDeathCause==='youbot'){
   if(monetizedBillArt.complete&&monetizedBillArt.naturalWidth){
    const w=p.width*Math.max(.27,Math.abs(Math.cos(p.angle*1.8))),h=p.width*monetizedBillArt.naturalHeight/monetizedBillArt.naturalWidth;
    ctx.drawImage(monetizedBillArt,-w/2,-h/2,w,h);
   }
  }else{ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size)}
  ctx.restore();
 }
}
function resetPlayer(keepRun=false){
 playerDead=false;playerConsumed=false;playerDeathCause='contact';monetizedDeath=null;playerSmoke=[];playerSwallow=null;playerShirt=null;hurtUntil=0;whiteFlashUntil=0;nextDamageAt=0;lastFireInput=0;lastShot=0;nextAllowedShotAt=0;fireStickState.firedAt=null;currentNote=0;playerFragments=[];
 hero.x=W/2;hero.y=H/2;hero.dx=0;hero.dy=1;hero.frame=0;hero.yaw=0;hero.phase=0;strumUntil=0;autoStrumThrough=0;
 if(!keepRun){
  life=MAX_LIFE;creativity=MAX_CREATIVITY;
  for(const category of Object.keys(score))score[category]=0;
  for(const kind of trophyKinds)trophyCounts[kind]=0;
 }
 updateScore();updateLifeDisplay();

}

// Facing, aiming, and muzzle position
function setFacing(x,y){
 const length=Math.hypot(x,y);
 if(length<0.001)return null;
 x/=length;y/=length;hero.dx=x;hero.dy=y;
 if(Math.abs(y)<0.001)hero.frame=x>0?2:LEFT_PROFILE_FRAME;
 else if(Math.abs(x)<0.001)hero.frame=y>0?0:3;
 else {const bearing=(Math.atan2(x,y)+Math.PI*2)%(Math.PI*2);hero.frame=Math.round(bearing/TURN)%6}
 return hero.frame*TURN;
}
function aim(){
 if(joystickMove.x||joystickMove.y)return setFacing(joystickMove.x,joystickMove.y);
 const held=[...keys].join('');
 const x=Number(held.includes('r'))-Number(held.includes('l'));
 const y=Number(held.includes('d'))-Number(held.includes('u'));
 if(x||y)return setFacing(x,y);
 if(mouseMoveHeld&&mouseTarget){
   const edgeX=mouseTarget.x<=1?-1:mouseTarget.x>=W-1?1:0;
   const edgeY=mouseTarget.y<=1?-1:mouseTarget.y>=H-1?1:0;
   let origin=muzzlePoint();
   for(let i=0;i<4;i++){
     const dx=mouseTarget.x-origin.x,dy=mouseTarget.y-origin.y;
     if(!edgeX&&!edgeY&&Math.hypot(dx,dy)<=9)return null;
     setFacing(dx,dy);origin=muzzlePoint();
   }
   const dx=mouseTarget.x-origin.x,dy=mouseTarget.y-origin.y;
   if(edgeX||edgeY){
     const snapRadius=32,halfWidth=frameWidth*SPRITE_SCALE/2,halfHeight=frameHeight*SPRITE_SCALE/2;
     const passedX=(edgeX<0&&origin.x<=mouseTarget.x)||(edgeX>0&&origin.x>=mouseTarget.x);
     const passedY=(edgeY<0&&origin.y<=mouseTarget.y)||(edgeY>0&&origin.y>=mouseTarget.y);
     const nearSide=(edgeX&&Math.abs(dx)<=snapRadius&&((edgeX<0&&hero.x<=halfWidth*1.5)||(edgeX>0&&hero.x>=W-halfWidth*1.5)))||
       (edgeY&&Math.abs(dy)<=snapRadius&&((edgeY<0&&hero.y<=halfHeight*1.5)||(edgeY>0&&hero.y>=H-halfHeight*1.5)));
     if(passedX||passedY||nearSide||Math.hypot(dx,dy)<=snapRadius)return setFacing(edgeX,edgeY);
   }
   if(Math.hypot(dx,dy)>9)return setFacing(dx,dy);
   return null;
 }
 return null;
}
function muzzlePoint(){
 const offsets=[[-4,-94],[-9,-92],[3,-90],[18,-90],[14,-94],[4,-94]];
 const [mx,my]=offsets[hero.frame];
 return {x:hero.x+mx+hero.dx*18,y:hero.y+2+my+hero.dy*18};
}
function facePoint(point){
 setFacing(point.x-hero.x,point.y-hero.y);
 let origin;
 for(let i=0;i<4;i++){origin=muzzlePoint();setFacing(point.x-origin.x,point.y-origin.y)}
 origin=muzzlePoint();
 const dx=point.x-origin.x,dy=point.y-origin.y,length=Math.hypot(dx,dy)||1;
 hero.dx=dx/length;hero.dy=dy/length;
 return {origin,dx:hero.dx,dy:hero.dy};
}

// Move the player
function move(dt){
 if(playerDead){hero.phase=0;return}
 const target=aim();
 if(target===null){
  hero.phase=0;
  if(touchAimPointer!==null&&mouseFirePoint)facePoint(mouseFirePoint);
  return;
 }
 const diff=Math.atan2(Math.sin(target-hero.yaw),Math.cos(target-hero.yaw));
 hero.yaw+=diff*Math.min(1,dt*19);
 const strength=Math.hypot(joystickMove.x,joystickMove.y)||1;
 const step=215*dt*strength,nextX=hero.x+hero.dx*step,nextY=hero.y+hero.dy*step;
 const halfWidth=frameWidth*SPRITE_SCALE/2,top=frameHeight*SPRITE_SCALE*.7;
 const x=Math.max(halfWidth,Math.min(W-halfWidth,nextX));
 const y=Math.max(top,Math.min(H-4,nextY));
 const distance=Math.hypot(x-hero.x,y-hero.y);
 hero.phase=distance?hero.phase+distance*15/215:0;
 hero.x=x;hero.y=y;
 if(touchAimPointer!==null&&mouseFirePoint)facePoint(mouseFirePoint);
}

