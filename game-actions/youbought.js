'use strict';
// YouBought is a main-story chapter reached by helping people in Interlude 1.
// Its introduction uses the original Youbot combat actor, without changing
// the existing robot's damage, HP, firing cadence, or defeat routine.
const youboughtGazerArt=new Image(),youboughtBurstArt=new Image();
youboughtGazerArt.src='assets/characters/youbought/phone-gazer-sprites.png?v=gr8-youbought1';
youboughtBurstArt.src='assets/effects/phone-eruption.png?v=gr8-youbought1';
const YOUBOUGHT_REQUIRED_SAVES=3,YOUBOUGHT_REWARD_WAIT_MS=2700,YOUBOUGHT_ERUPT_MS=1150;
const YOUBOUGHT_CELL=400,YOUBOUGHT_ANCHOR_X=134,YOUBOUGHT_GROUND_Y=382,YOUBOUGHT_SIZE=184;
let youboughtAlphaMask;
function youboughtEnabled(){
 return gameShell.hasAttribute('data-bad-apple-intro')&&mazeActive&&mazeMode===WALK_SELECTION&&
  mazeWave?.recordEncounter?.phase==='done'&&!!mazeWave.appleIntro?.barbieUnlocked;
}
function youboughtState(){return youboughtEnabled()?mazeWave.youbought:null}
function youboughtApproachActive(){return youboughtState()?.phase==='approach'}
function youboughtCutsceneActive(){return ['approach','eruption'].includes(youboughtState()?.phase)}
function youboughtCameraLocked(){return ['approach','gazer','eruption','combat'].includes(youboughtState()?.phase)}
function recordInterludeSave(now){
 if(!youboughtEnabled()||youboughtState())return;
 const s=initInterludeOne(now);
 if(!s)return;
 s.savedPeople=(s.savedPeople||0)+1;
 // Count only successful restorations in this interlude, never raw hits
 // or score carried over from the Bad Apple opening.
 if(s.savedPeople>=YOUBOUGHT_REQUIRED_SAVES)s.nextRoundAt??=now+YOUBOUGHT_REWARD_WAIT_MS;
}
function youboughtArenaScroll(s){return Math.max(0,s.gazerWorld-W*.68)}
function youboughtBarbieMark(s){return youboughtArenaScroll(s)+W*.37}
function youboughtHeroMark(s){return youboughtArenaScroll(s)+W*.21}
function prepareYouBoughtEncounter(now){
 if(!youboughtEnabled()||youboughtState())return false;
 const b=mazeDot,oldScroll=b.scroll;
 // The gazer already exists just beyond the right edge; the camera
 // reveals him as the new round settles into a fixed street scene.
 const gazerWorld=oldScroll+W+115;
 const s=mazeWave.youbought={phase:'approach',startedAt:now,elapsed:0,gazerWorld,depthFraction:.12,
  fromScroll:oldScroll,fromHeroWorld:hero.x+oldScroll,fromHeroY:hero.y};
 const targetScroll=youboughtArenaScroll(s);
 // If Barbie has walked miles ahead/behind, she enters from that side
 // offscreen. A visible Barbie always travels from her actual position.
 s.fromBarbieWorld=recordClamp(b.worldX,oldScroll-135,targetScroll+W+135);
 s.duration=Math.max(1.6,Math.abs(targetScroll-oldScroll)/185,
  Math.abs(s.fromHeroWorld-youboughtHeroMark(s))/170,
  Math.abs(s.fromBarbieWorld-youboughtBarbieMark(s))/170);
 b.worldX=s.fromBarbieWorld;b.x=b.worldX-oldScroll;b.y=bcbWalkY();
 b.walking=true;b.facing=youboughtBarbieMark(s)>=b.worldX?1:-1;b.stride=0;
 // Leave the previous scored reward on screen long enough before the
 // transition, then start this chapter without leftover hostile shots.
 notes.length=0;clearInputs();hero.phase=0;robotRespawnAt=goblinRespawnAt=0;
 return true;
}
function shiftYouBoughtCamera(delta){
 if(!delta)return;
 shiftBcbEnemies(delta);
 for(const a of [...notes,...robotBolts,...mazeGoblinSmokeShots,...pointAwards]){
  if(!a)continue;
  for(const key of ['x','startX','targetX'])if(Number.isFinite(a[key]))a[key]-=delta;
 }
}
function updateYouBoughtApproach(s,dt,now){
 const b=mazeDot,oldScroll=b.scroll,oldHero=hero.x+b.scroll,oldBarbie=b.worldX;
 s.elapsed=Math.min(s.duration,s.elapsed+Math.max(0,dt));
 const p=recordEase(recordClamp(s.elapsed/s.duration,0,1)),target=youboughtArenaScroll(s);
 b.scroll=s.fromScroll+(target-s.fromScroll)*p;
 const heroWorld=s.fromHeroWorld+(youboughtHeroMark(s)-s.fromHeroWorld)*p;
 hero.x=heroWorld-b.scroll;hero.y=s.fromHeroY+(BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.53-streetOffset(hero)-s.fromHeroY)*p;
 b.worldX=s.fromBarbieWorld+(youboughtBarbieMark(s)-s.fromBarbieWorld)*p;
 b.x=b.worldX-b.scroll;b.y=bcbWalkY();b.walking=true;
 if(Math.abs(b.worldX-oldBarbie)>.001){b.facing=b.worldX>=oldBarbie?1:-1;b.stride=(b.stride+Math.abs(b.worldX-oldBarbie)*8)%1040}
 if(Math.abs(heroWorld-oldHero)>.001){setFacing(heroWorld>=oldHero?1:-1,0);hero.phase+=Math.abs(heroWorld-oldHero)*15/215}
 shiftYouBoughtCamera(b.scroll-oldScroll);
 if(s.elapsed<s.duration)return;
 b.scroll=target;b.worldX=youboughtBarbieMark(s);b.x=b.worldX-b.scroll;b.y=bcbWalkY();
 hero.x=youboughtHeroMark(s)-b.scroll;hero.phase=0;setFacing(0,1);
 stopBarbieWalk();notes.length=0;clearInputs();s.phase='gazer';s.readyAt=now;
}
function youboughtGazerView(now){
 const s=youboughtState();if(!s)return null;
 const depth=streetScaleAt(s.depthFraction,false),size=YOUBOUGHT_SIZE*depth;
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*s.depthFraction;
 const happy=s.eruptAt!=null&&now-s.eruptAt>=270;
 const age=happy?Math.max(0,now-s.eruptAt-270):Math.max(0,now-s.startedAt);
 // The joyful couple walk hand in hand toward the right, steadily
 // alternating the two approved sprite frames at a matching walking pace.
 const worldX=s.gazerWorld+(happy?age/1000*46*depth:0);
 const frame=(happy?2:0)+Math.floor(age/(happy?230:330))%2;
 const x=worldX-mazeDot.scroll;
 return {s,depth,size,feet,x,worldX,frame,happy,left:x-size*YOUBOUGHT_ANCHOR_X/YOUBOUGHT_CELL,
  right:x+size*(YOUBOUGHT_CELL-YOUBOUGHT_ANCHOR_X)/YOUBOUGHT_CELL};
}
function youboughtGazerVisible(a){return !!a&&a.right>=0&&a.left<=W}
function youboughtPhonePoint(a){return {x:a.x+a.size*.195,y:a.feet-a.size*.46}}
function drawYouBoughtGazerShadow(a){
 if(!youboughtGazerVisible(a)||!youboughtGazerArt.complete||!youboughtGazerArt.naturalWidth)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.30)';
 for(const x of a.happy?[a.x,a.x+a.size*.32]:[a.x]){
  ctx.beginPath();ctx.ellipse(x,a.feet,a.size*.14,5*a.depth,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawYouBoughtGazer(a){
 if(!youboughtGazerVisible(a)||!youboughtGazerArt.complete||!youboughtGazerArt.naturalWidth)return;
 const fw=youboughtGazerArt.naturalWidth/2,fh=youboughtGazerArt.naturalHeight/2;
 ctx.save();
 ctx.drawImage(youboughtGazerArt,a.frame%2*fw,Math.floor(a.frame/2)*fh,fw,fh,
  a.left,a.feet-a.size*YOUBOUGHT_GROUND_Y/YOUBOUGHT_CELL,a.size,a.size);
 ctx.restore();
}
function youboughtOpaqueAt(a,p){
 if(!a||!youboughtGazerArt.complete||!youboughtGazerArt.naturalWidth)return false;
 const u=YOUBOUGHT_ANCHOR_X/YOUBOUGHT_CELL+(p.x-a.x)/a.size;
 const v=YOUBOUGHT_GROUND_Y/YOUBOUGHT_CELL+(p.y-a.feet)/a.size;
 if(u<0||u>=1||v<0||v>=1)return false;
 if(youboughtAlphaMask===undefined){
  try{
   const c=document.createElement('canvas');c.width=youboughtGazerArt.naturalWidth;c.height=youboughtGazerArt.naturalHeight;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(youboughtGazerArt,0,0);
   const rgba=g.getImageData(0,0,c.width,c.height).data,alpha=new Uint8Array(c.width*c.height);
   for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
   youboughtAlphaMask={width:c.width,height:c.height,alpha};
  }catch{youboughtAlphaMask=null}
 }
 if(!youboughtAlphaMask)return false;
 const fw=youboughtAlphaMask.width/2,fh=youboughtAlphaMask.height/2;
 const ix=Math.floor((a.frame%2+u)*fw),iy=Math.floor((Math.floor(a.frame/2)+v)*fh);
 return youboughtAlphaMask.alpha[iy*youboughtAlphaMask.width+ix]>=100;
}
function selectYouBoughtGazer(point,now){
 if(!point||youboughtState()?.phase!=='gazer'||bcbProtected())return null;
 if(!point.touch&&!(point.mouse&&matchMedia('(pointer:fine) and (hover:hover)').matches))return null;
 if(mazeSegmentHitsDot(point.x,point.y,point.x,point.y))return null;
 const a=youboughtGazerView(now);
 return youboughtGazerVisible(a)&&youboughtOpaqueAt(a,point)?a:null;
}
function youboughtRobotLanding(s){
 const x=recordClamp(s.robotWorldX-mazeDot.scroll,100,W-100);
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.43;
 const y=feet-40*arenaRobotScale();
 const depth=streetScaleAt(.43,false);
 return {x,y,feet,depth,visibleY:feet+(y-feet)*depth};
}
function startYouBoughtEruption(now){
 const s=youboughtState(),a=youboughtGazerView(now);
 if(s?.phase!=='gazer'||!youboughtGazerVisible(a)||bcbProtected())return false;
 const p=youboughtPhonePoint(a);
 s.eruptAt=now;s.phase='eruption';s.phoneWorldX=p.x+mazeDot.scroll;s.phoneY=p.y;s.phoneDepth=a.depth;
 // Land the robot to the opposite side of the departing couple, not on
 // top of GS or the newly restored civilian.
 const landing=recordClamp(a.x-160,100,W-100);
 s.robotWorldX=mazeDot.scroll+(Math.abs(landing-hero.x)>95?landing:recordClamp(a.x+155,100,W-100));
 stopBarbieWalk();hero.phase=0;clearInputs();robotRespawnAt=0;
 return true;
}
function resolveYouBoughtNoteHit(n,x0,y0,now){
 if(n.type!==0||youboughtState()?.phase!=='gazer'||bcbProtected())return false;
 const a=youboughtGazerView(now);if(!youboughtGazerVisible(a))return false;
 const steps=Math.max(1,Math.ceil(Math.hypot(n.x-x0,n.y-y0)/3)),r=Math.min(5,(n.contactRadius||0)*.4*a.depth);
 for(let i=0;i<=steps;i++){
  const x=x0+(n.x-x0)*i/steps,y=y0+(n.y-y0)*i/steps;
  for(const [dx,dy] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]]){
   if(youboughtOpaqueAt(a,{x:x+dx,y:y+dy}))return startYouBoughtEruption(now);
  }
 }
 return false;
}
function advanceYouBoughtLock(n,dt,now){
 const s=youboughtState(),a=youboughtGazerView(now),target=n.youboughtLock;
 if(n.type!==0||s?.phase!=='gazer'||bcbProtected()||!youboughtGazerVisible(a)||target.gazerWorld!==s.gazerWorld)return true;
 const p=youboughtPhonePoint(a),dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 const progress=1-Math.min(1,d/Math.max(1,target.distance||d));
 n.restoreDepth=(target.startDepth??a.depth)+(a.depth-(target.startDepth??a.depth))*progress;
 if(d<=step+10*a.depth){startYouBoughtEruption(now);return true}
 n.dx=dx/d;n.dy=dy/d;n.x+=n.dx*step;n.y+=n.dy*step;
 return false;
}
function drawYouBoughtEruption(now){
 const s=youboughtState();if(s?.phase!=='eruption')return;
 const age=now-s.eruptAt,p=recordEase(recordClamp((age-160)/(YOUBOUGHT_ERUPT_MS-160),0,1));
 const x=s.phoneWorldX-mazeDot.scroll,y=s.phoneY,landing=youboughtRobotLanding(s);
 // Grow the actual existing Youbot artwork out of the shattered phone
 // and land it at the same depth and size as the live combat robot.
 if(age>=160&&robotSprite.complete&&robotSprite.naturalWidth){
  const k=arenaRobotScale()*landing.depth*(.05+.95*p),rx=x+(landing.x-x)*p;
  const ry=y+(landing.visibleY-y)*p-42*Math.sin(Math.PI*p);
  ctx.save();ctx.globalAlpha=Math.min(1,(age-160)/170);ctx.translate(rx,ry);
  if(hero.x<landing.x)ctx.scale(-1,1);
  ctx.drawImage(robotSprite,-145*k/2,-132*k/2,145*k,132*k);ctx.restore();
 }
 if(youboughtBurstArt.complete&&youboughtBurstArt.naturalWidth&&age<1050){
  const t=recordClamp(age/1050,0,1),w=(36+220*Math.sin(Math.PI*Math.min(.99,t*.85)))*s.phoneDepth;
  const h=w*youboughtBurstArt.naturalHeight/youboughtBurstArt.naturalWidth;
  ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*3.2);ctx.drawImage(youboughtBurstArt,x-w/2,y-h/2,w,h);ctx.restore();
 }
}
function updateYouBought(dt,now){
 if(!youboughtEnabled())return false;
 let s=youboughtState();
 if(!s){
  const interlude=mazeWave.interludeOne;
  if(interlude?.nextRoundAt!=null&&now>=interlude.nextRoundAt&&!bcbProtected())prepareYouBoughtEncounter(now);
  s=youboughtState();if(!s)return false;
 }
 if(s.phase==='approach'){updateYouBoughtApproach(s,dt,now);return true}
 if(s.phase==='gazer')return true; // Barbie waits on the sidewalk; GS is free to aim and move.
 if(s.phase==='eruption'){
  notes.length=0;hero.phase=0;
  if(now-s.eruptAt<YOUBOUGHT_ERUPT_MS)return true;
  const landing=youboughtRobotLanding(s);
  spawnRobot(now);Object.assign(robot,{x:landing.x,y:landing.y,youboughtRobot:true});
  s.phase='combat';s.combatAt=now;clearInputs();
  return true;
 }
 if(s.phase==='combat'){
  robotRespawnAt=0;
  if(!robot){
   s.phase='done';s.completedAt=now;
   if(!bcbProtected()){mazeDot.walking=true;mazeDot.stride=0}
   if(typeof saveRunProgress==='function')saveRunProgress(true);
   return false;
  }
  // Ordinary robot AI and Breast Defense remain available. While not
  // performing the defense, Barbie holds her sidewalk mark.
  if(bcbProtected()||mazeDot.auraStart!=null){updateMazeAura(now);updateBcbCycle(dt,now)}
  return true;
 }
 return false;
}
function resizeYouBoughtArena(ratio){
 const s=youboughtState();if(!s||s.phase==='done')return false;
 if(ratio===1)return true;
 const b=mazeDot,oldScroll=b.scroll,heroWorld=hero.x+oldScroll,target=youboughtArenaScroll(s);
 if(s.phase==='approach'){
  const p=recordEase(recordClamp(s.elapsed/s.duration,0,1));
  if(p<.999){
   s.fromScroll=(oldScroll-target*p)/(1-p);
   s.fromHeroWorld=(heroWorld-youboughtHeroMark(s)*p)/(1-p);
   s.fromBarbieWorld=(b.worldX-youboughtBarbieMark(s)*p)/(1-p);
  }else b.scroll=target;
 }else{
  b.scroll=target;b.worldX=youboughtBarbieMark(s);
 }
 hero.x=recordClamp(heroWorld-b.scroll,27,W-27);b.x=b.worldX-b.scroll;
 shiftYouBoughtCamera(b.scroll-oldScroll);
 if(robot)robot.x=recordClamp(robot.x,60,W-60);
 return true;
}
