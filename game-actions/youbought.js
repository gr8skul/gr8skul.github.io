'use strict';
// YouBought is a main-story chapter reached by helping people in Interlude 1.
// Its introduction uses the original artwork, then initializes a distinct
// ten-hit YouBought boss without changing ordinary Youbot combat.
const youboughtGazerArt=new Image(),youboughtBurstArt=new Image();
youboughtGazerArt.src='assets/characters/youbought/phone-gazer-sprites.png?v=gr8-youbought1';
youboughtBurstArt.src='assets/effects/phone-eruption.png?v=gr8-youbought1';
const YOUBOUGHT_FIRST_KIDS=4,YOUBOUGHT_FIRST_CYCLISTS=1,YOUBOUGHT_REPEAT_SAVES=4;
const YOUBOUGHT_ERUPT_MS=1150,YOUBOUGHT_TRANSFORM_MS=260,YOUBOUGHT_COUPLE_DELAY=650,YOUBOUGHT_ENTER_MS=740,YOUBOUGHT_CLOSE_MS=420;
const YOUBOUGHT_RESCUE_BURST_MS=1250;
const YOUBOUGHT_CELL=400,YOUBOUGHT_ANCHOR_X=134,YOUBOUGHT_GROUND_Y=382,YOUBOUGHT_SIZE=184;
let youboughtAlphaMask;
function youboughtEnabled(){
 return gameShell.hasAttribute('data-bad-apple-intro')&&mazeActive&&mazeMode===WALK_SELECTION&&
  mazeWave?.recordEncounter?.phase==='done'&&!!mazeWave.appleIntro?.barbieUnlocked;
}
function youboughtState(){return youboughtEnabled()?mazeWave.youbought:null}
function youboughtOfferActive(){return ['offered','gazer','approach'].includes(youboughtState()?.phase)}
function youboughtStreetOpen(){const s=youboughtState();return !s||s.phase==='done'||youboughtOfferActive()}
function youboughtApproachActive(){return youboughtState()?.phase==='eruption'&&!youboughtState()?.barbieReady}
function youboughtCutsceneActive(){return youboughtState()?.phase==='eruption'}
function youboughtCameraLocked(){return ['eruption','combat','departure'].includes(youboughtState()?.phase)}
// Old saves contained only an aggregate number: do not pretend those
// rescues were a known mix of children and cyclists. Preserve existing
// offered/finished encounters, but count new typed rescues accurately.
function youboughtInterludeCounts(now){
 const i=initInterludeOne(now);
 if(!i)return null;
 i.savedKids??=0;i.savedCyclists??=0;i.sinceOffer??=0;i.offerSerial??=0;
 delete i.nextRoundAt;
 return i;
}
function recordInterludeSave(now,kind){
 if(!youboughtEnabled()||!['kid','cyclist'].includes(kind))return;
 if(mazeWave.preludeFour){if(typeof recordPreludeFourSave==='function')recordPreludeFourSave(now,kind);return}
 if(mazeWave.interludeThree){recordInterludeThreeSave(now,kind);return}
 if(mazeWave.interludeTwo){recordInterludeTwoSave(now,kind);return}
 if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())return;
 const existing=youboughtState();
 if(!youboughtStreetOpen())return;
 const i=youboughtInterludeCounts(now);if(!i)return;
 if(kind==='kid')i.savedKids++;else i.savedCyclists++;
 i.savedPeople=(i.savedPeople||0)+1;
 if(existing||i.offerSerial>0){
  if(++i.sinceOffer>=YOUBOUGHT_REPEAT_SAVES)prepareYouBoughtEncounter(now);
 }else if(i.savedKids>=YOUBOUGHT_FIRST_KIDS&&i.savedCyclists>=YOUBOUGHT_FIRST_CYCLISTS){
  prepareYouBoughtEncounter(now);
 }
}
// Actual doorway coordinates, including the varying off-center doors
// of the randomized storefronts.
function youboughtNearbyDoors(worldX){
 const center=Math.floor(worldX/BCB_SHOP_WIDTH),doors=[];
 for(let j=Math.max(0,center-2);j<=Math.max(0,center+2);j++){
  const door=shopDoor(j);doors.push({...door,worldX:door.x+mazeDot.scroll});
 }
 return doors;
}
function youboughtNearestDoor(worldX){
 // The gazer faces right in the approved artwork. Only doors in front
 // of him qualify; never turn a restored couple back toward a shop.
 return youboughtNearbyDoors(worldX).filter(d=>d.worldX>worldX).sort((a,b)=>a.worldX-b.worldX)[0];
}
function prepareYouBoughtEncounter(now){
 if(!youboughtEnabled()||!youboughtStreetOpen())return false;
 const i=youboughtInterludeCounts(now);if(!i)return false;
 const scroll=mazeDot.scroll,heroWorld=hero.x+scroll;
 // Place the entire stationary sprite beyond the right edge of the
 // current camera, so GS discovers him by walking along the street.
 const depthFraction=.12,depth=streetScaleAt(depthFraction,false);
 const firstWorld=scroll+W+YOUBOUGHT_SIZE*depth*YOUBOUGHT_ANCHOR_X/YOUBOUGHT_CELL+40;
 const preferred=firstWorld+90,candidates=[];
 const neighbors=typeof visibleStreetMusicians==='function'?visibleStreetMusicians(now).map(a=>a.worldX):[];
 for(const door of youboughtNearbyDoors(preferred)){
  for(const offset of [118,190,262]){
   const x=door.worldX-offset;
   if(x<firstWorld||x>firstWorld+BCB_SHOP_WIDTH)continue;
   if(youboughtNearestDoor(x)?.index!==door.index)continue;
   const avoidBarbie=Math.max(0,125-Math.abs(x-mazeDot.worldX))*4;
   const avoidHero=Math.max(0,115-Math.abs(x-heroWorld))*2;
   const old=youboughtState(),avoidOld=old&&Math.abs(x-old.gazerWorld)<55?180:0;
   const avoidNeighbors=neighbors.reduce((cost,n)=>cost+Math.max(0,100-Math.abs(x-n))*2,0);
   candidates.push({x,cost:Math.abs(x-preferred)+avoidBarbie+avoidHero+avoidOld+avoidNeighbors+(offset-118)*.25});
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 const worldX=candidates[0]?.x??preferred;
 const serial=++i.offerSerial;i.sinceOffer=0;
 mazeWave.youbought={phase:'offered',offerId:serial,startedAt:now,gazerWorld:worldX,depthFraction:.12};
 return true;
}
// Direct Free Play entry should reveal the gazer immediately if there is
// space, without hiding the saxophonist or any other sidewalk performer.
function placeFreePlayGazer(now){
 const a=youboughtGazerView(now);if(!a)return;
 const scroll=mazeDot.scroll,left=a.x-a.left,right=a.right-a.x,pad=16;
 const sax=recordSaxView(now),blocked=[];
 if(sax){
  const ratio=recordSaxArt.naturalHeight?recordSaxArt.naturalWidth/recordSaxArt.naturalHeight:1.25;
  blocked.push({x:sax.x,half:sax.size*Math.max(1,ratio)/2});
 }
 for(const m of visibleStreetMusicians(now))blocked.push({x:m.x,half:m.size/2});
 // Also keep a comfortable distance from the two playable characters.
 blocked.push({x:mazeDot.x,half:62},{x:hero.x,half:48});
 const preferred=W*.72,lo=left+pad,hi=W-right-pad;
 if(hi<lo)return;
 const marks=[Math.max(lo,Math.min(hi,preferred)),hi];
 for(let x=lo;x<=hi;x+=4)marks.push(x);
 marks.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
 const clear=marks.find(x=>blocked.every(m=>x+right+pad<=m.x-m.half||x-left-pad>=m.x+m.half));
 // On a crowded/narrow viewport, keep the original offscreen entrance
 // rather than stacking actors. GS can discover him by walking forward.
 if(clear!==undefined)a.s.gazerWorld=scroll+clear;
}
function shiftYouBoughtCamera(delta){
 if(!delta)return;
 shiftBcbEnemies(delta);
 for(const a of [...notes,...robotBolts,...mazeGoblinSmokeShots,...pointAwards]){
  if(!a)continue;
  for(const key of ['x','startX','targetX'])if(Number.isFinite(a[key]))a[key]-=delta;
 }
}
function youboughtFightScroll(s,heroWorld){
 const door=s.couple?.doorWorldX??s.gazerWorld;
 const min=Math.min(door,s.gazerWorld,heroWorld),max=Math.max(door,s.gazerWorld,heroWorld);
 const low=Math.max(0,max-W+78),high=Math.max(0,min-78);
 return low<=high?recordClamp(mazeDot.scroll,low,high):Math.max(0,recordClamp(s.gazerWorld-W*.58,heroWorld-W+40,heroWorld-40));
}
function youboughtBarbieTarget(s){
 const door=s.couple.doorWorldX,scroll=s.lockScroll;
 // Choose an unoccupied sidewalk mark close to her side of the scene.
 // Neither the couple nor their shop threshold is blocked by Barbie.
 const marks=[.18,.34,.50,.66,.82].map(f=>scroll+W*f);
 const cost=x=>Math.abs(x-mazeDot.worldX)+Math.max(0,155-Math.abs(x-door))*8+Math.max(0,150-Math.abs(x-s.gazerWorld))*8;
 return marks.sort((a,b)=>cost(a)-cost(b))[0];
}
function youboughtStartBarbieWalk(s){
 const b=mazeDot;
 s.barbieTargetWorld=youboughtBarbieTarget(s);
 // A distant Barbie enters from her original side, just outside the
 // visible field. A visible Barbie always walks from her real position.
 b.worldX=recordClamp(b.worldX,Math.min(b.scroll,s.lockScroll)-125,Math.max(b.scroll,s.lockScroll)+W+125);
 b.x=b.worldX-b.scroll;b.y=bcbWalkY();b.walking=true;b.stride=0;
 b.facing=s.barbieTargetWorld>=b.worldX?1:-1;s.barbieReady=false;
}
function updateYouBoughtArrival(s,dt,now){
 const b=mazeDot,oldScroll=b.scroll,p=recordEase(recordClamp((now-s.eruptAt)/520,0,1));
 b.scroll=s.fromScroll+(s.lockScroll-s.fromScroll)*p;
 hero.x=recordClamp(s.heroWorld-b.scroll,27,W-27);
 shiftYouBoughtCamera(b.scroll-oldScroll);
 if(!s.barbieReady){
  const delta=s.barbieTargetWorld-b.worldX,step=Math.min(Math.abs(delta),150*Math.max(0,dt));
  if(step){b.facing=delta>0?1:-1;b.worldX+=Math.sign(delta)*step;b.stride=(b.stride+step*8)%1040;b.walking=true}
  if(Math.abs(s.barbieTargetWorld-b.worldX)<=.5){b.worldX=s.barbieTargetWorld;stopBarbieWalk();s.barbieReady=true}
 }
 b.x=b.worldX-b.scroll;b.y=bcbWalkY();
}
function youboughtCoupleRoute(s){
 const door=youboughtNearestDoor(s.gazerWorld),depth=streetScaleAt(s.depthFraction,false),base=YOUBOUGHT_SIZE*depth;
 const facing=1;
 const targetX=Math.max(s.gazerWorld,door.worldX-.16*YOUBOUGHT_SIZE*streetScaleAt(.025,false));
 const walkMs=Math.max(650,Math.abs(targetX-s.gazerWorld)/(83*depth)*1000);
 return {doorIndex:door.index,doorWorldX:door.worldX,doorWidth:door.w,facing,targetX,walkMs,base};
}
function startYouBoughtRobotRetreat(a,now){
 const s=youboughtState();if(!s||s.phase!=='combat'||!isYouBoughtRobot(a)||typeof createStoreRetreat!=='function')return;
 const route=createStoreRetreat(a,now,s.couple?.doorIndex);if(!route)return;
 const actor={...a,hits:0,flashUntil:now+400};delete actor.contactStrike;
 s.robotRetreat={actor,route};
}
function youboughtRetreatView(){
 const r=youboughtState()?.robotRetreat;return r&&!r.inside?r.actor:null;
}
function drawYouBoughtRetreatRobot(a){
 const r=youboughtState()?.robotRetreat;if(!r||r.inside)return;
 const live=robot;try{robot=a;ctx.save();ctx.globalAlpha*=r.route.alpha??1;drawRobot();ctx.restore()}finally{robot=live}
}
function startYouBoughtDeparture(s,now){
 let c=s.couple??=youboughtCoupleRoute(s);
 if(Number.isFinite(c.walkAt))return;
 if(!Number.isFinite(c.walkMs))c=s.couple=youboughtCoupleRoute(s);
 const walkAt=now+YOUBOUGHT_COUPLE_DELAY,enterAt=walkAt+c.walkMs,insideAt=enterAt+YOUBOUGHT_ENTER_MS;
 Object.assign(c,{walkAt,enterAt,insideAt,doorAt:Math.max(walkAt,enterAt-450),closeAt:insideAt+YOUBOUGHT_CLOSE_MS});
}
function updateYouBoughtDepartureCamera(s,dt){
 const b=mazeDot,c=s.couple;
 if(!c||!Number.isFinite(c.doorWorldX))return;
 const r=s.robotRetreat,door=r&&!r.inside?r.route.doorWorldX:null;
 let required=Math.max(0,c.doorWorldX-W+95,b.scroll);
 if(door!=null){
  const low=Math.max(0,Math.max(door,c.doorWorldX)-W+75),high=Math.max(0,Math.min(door,c.doorWorldX)-75);
  required=low<=high?recordClamp(b.scroll,low,high):Math.max(0,door-W/2);
 }
 const delta=recordClamp(required-b.scroll,-185*Math.max(0,dt),185*Math.max(0,dt));
 if(!delta)return;
 b.scroll+=delta;b.x=b.worldX-b.scroll;
 hero.x=recordClamp(hero.x-delta,27,W-27);
 shiftYouBoughtCamera(delta);
}
function youboughtDoorEvent(index,now){
 const s=youboughtState(),retreat=typeof retreatDoorEvent==='function'?retreatDoorEvent(s?.robotRetreat?.route,index,now):null;if(retreat)return retreat;
 const c=s?.couple;
 if(!c||!Number.isFinite(c.doorAt)||c.doorIndex!==index||now<c.doorAt||now>=c.closeAt)return null;
 return {start:c.doorAt,openness:recordClamp(Math.min((now-c.doorAt)/390,(c.closeAt-now)/YOUBOUGHT_CLOSE_MS),0,1)};
}
function youboughtGazerView(now){
 const s=youboughtState();if(!s)return null;
 const c=s.couple;
 if(s.phase==='departure'&&c&&Number.isFinite(c.insideAt)&&now>=c.insideAt)return null;
 if(s.phase==='done')return null;
 // A whole note breaks the phone, not the trance. The original gazer
 // keeps twitching through the complete fight. Only the victory burst
 // conceals his transformation into the couple.
 const victoryAge=s.phase==='departure'&&Number.isFinite(s.victoryAt)?now-s.victoryAt:-1;
 const happy=!!c&&victoryAge>=YOUBOUGHT_TRANSFORM_MS,walking=happy&&Number.isFinite(c.walkAt)&&now>=c.walkAt;
 let feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*s.depthFraction,worldX=s.gazerWorld,facing=1,alpha=1,entry=0;
 let depth=streetScaleAt(s.depthFraction,false),size=YOUBOUGHT_SIZE*depth;
 const age=walking?now-c.walkAt:happy?0:Math.max(0,now-s.startedAt);
 if(victoryAge>=0){
  alpha=happy?recordClamp((victoryAge-YOUBOUGHT_TRANSFORM_MS)/180,0,1):1-recordClamp(victoryAge/YOUBOUGHT_TRANSFORM_MS,0,1);
 }
 if(walking){
  facing=c.facing;
  const walk=recordClamp(age/(c.enterAt-c.walkAt),0,1);
  worldX=s.gazerWorld+(c.targetX-s.gazerWorld)*walk;
  feet=feet+(BCB_SHOP_HEIGHT+6-feet)*walk;
  depth=streetScaleAt((feet-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false);size=YOUBOUGHT_SIZE*depth;
  if(now>=c.enterAt){
   entry=recordClamp((now-c.enterAt)/YOUBOUGHT_ENTER_MS,0,1);
   const factor=1-(1-Math.min(.50,c.doorWidth/(size*.88)))*recordEase(entry);
   size*=factor;worldX=facing>0?Math.max(c.targetX,c.doorWorldX-facing*.16*size):c.doorWorldX-facing*.16*size;
   feet=BCB_SHOP_HEIGHT+6-24*entry;alpha=1-recordClamp((entry-.36)/.64,0,1);
  }
 }
 const frame=(happy?2:0)+Math.floor(age/(happy?230:330))%2,x=worldX-mazeDot.scroll;
 const x1=x-facing*size*YOUBOUGHT_ANCHOR_X/YOUBOUGHT_CELL,x2=x+facing*size*(YOUBOUGHT_CELL-YOUBOUGHT_ANCHOR_X)/YOUBOUGHT_CELL;
 return {s,depth,size,feet,x,worldX,frame,happy,facing,alpha,entry,left:Math.min(x1,x2),right:Math.max(x1,x2)};
}
function youboughtGazerVisible(a){return !!a&&a.right>=0&&a.left<=W}
function youboughtPhonePoint(a){return {x:a.x+a.size*.195,y:a.feet-a.size*.46}}
function drawYouBoughtGazerShadow(a){
 if(!youboughtGazerVisible(a)||!youboughtGazerArt.complete||!youboughtGazerArt.naturalWidth||a.entry>0)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.30)';ctx.globalAlpha=a.alpha;
 for(const x of a.happy?[a.x,a.x+a.facing*a.size*.32]:[a.x]){
  ctx.beginPath();ctx.ellipse(x,a.feet,a.size*.14,5*a.depth,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawYouBoughtGazer(a){
 if(!youboughtGazerVisible(a)||!youboughtGazerArt.complete||!youboughtGazerArt.naturalWidth)return;
 const fw=youboughtGazerArt.naturalWidth/2,fh=youboughtGazerArt.naturalHeight/2;
 ctx.save();ctx.globalAlpha=a.alpha;
 if(a.entry>.60){
  const door=shopDoor(a.s.couple.doorIndex);ctx.beginPath();ctx.rect(door.x-door.w/2,door.y,door.w,door.h+8);ctx.clip();
 }
 ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 ctx.drawImage(youboughtGazerArt,a.frame%2*fw,Math.floor(a.frame/2)*fh,fw,fh,
  -a.size*YOUBOUGHT_ANCHOR_X/YOUBOUGHT_CELL,-a.size*YOUBOUGHT_GROUND_Y/YOUBOUGHT_CELL,a.size,a.size);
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
 if(!point||!youboughtOfferActive()||bcbProtected())return null;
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
 if(!youboughtOfferActive()||!youboughtGazerVisible(a)||bcbProtected())return false;
 const p=youboughtPhonePoint(a);
 s.eruptAt=now;s.phase='eruption';s.phoneWorldX=p.x+mazeDot.scroll;s.phoneY=p.y;s.phoneDepth=a.depth;
 s.couple=youboughtCoupleRoute(s);s.heroWorld=hero.x+mazeDot.scroll;s.fromScroll=mazeDot.scroll;
 // A fresh four-salvation interval starts when the fight is accepted.
 const i=youboughtInterludeCounts(now);if(i)i.sinceOffer=0;
 s.lockScroll=youboughtFightScroll(s,s.heroWorld);youboughtStartBarbieWalk(s);
 // Land the robot to the opposite side of the departing couple, not on
 // top of GS or the newly restored civilian.
 const landing=recordClamp(s.gazerWorld-s.lockScroll-160,100,W-100);
 s.robotWorldX=s.lockScroll+(Math.abs(s.lockScroll+landing-s.heroWorld)>95?landing:recordClamp(s.gazerWorld-s.lockScroll+155,100,W-100));
 hero.phase=0;clearInputs();robotRespawnAt=0;
 if(typeof captureStoryRoundCheckpoint==='function')captureStoryRoundCheckpoint('youbought',now);
 return true;
}
function resolveYouBoughtNoteHit(n,x0,y0,now){
 if(n.type!==0||!youboughtOfferActive()||bcbProtected())return false;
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
 if(n.type!==0||!youboughtOfferActive()||bcbProtected()||!youboughtGazerVisible(a)||target.offerId!==s.offerId)return true;
 const p=youboughtPhonePoint(a),dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 const progress=1-Math.min(1,d/Math.max(1,target.distance||d));
 n.restoreDepth=(target.startDepth??a.depth)+(a.depth-(target.startDepth??a.depth))*progress;
 if(d<=step+10*a.depth){startYouBoughtEruption(now);return true}
 n.dx=dx/d;n.dy=dy/d;n.x+=n.dx*step;n.y+=n.dy*step;
 return false;
}
function drawYouBoughtRescueBurst(s,now){
 const age=now-s.victoryAt,t=age/YOUBOUGHT_RESCUE_BURST_MS;
 if(!Number.isFinite(t)||t<0||t>=1)return;
 // Music salvation: burst from the gazer's body, not the phone.
 // Reuse the original glowing note PNGs and street-depth scale.
 const depth=streetScaleAt(s.depthFraction,false),size=YOUBOUGHT_SIZE*depth;
 const x=s.gazerWorld-mazeDot.scroll,y=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*s.depthFraction-size*.49;
 ctx.save();
 if(age<520){
  const radius=(26+104*Math.sqrt(Math.min(1,age/330)))*depth;
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'rgba(255,255,245,1)');
  glow.addColorStop(.30,'rgba(255,245,150,.94)');
  glow.addColorStop(.65,'rgba(255,208,65,.45)');
  glow.addColorStop(1,'rgba(255,208,65,0)');
  ctx.globalAlpha=1-age/520;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
 }
 const random=musicianRandom(s.offerId??1),spread=1-Math.exp(-t*9);
 ctx.shadowColor='#ffe995';ctx.shadowBlur=6*depth;
 for(let j=0;j<60;j++){
  const sprite=noteSprites[3+Math.floor(random()*2)],angle=random()*Math.PI*2;
  const radius=24+random()*110,lift=18+random()*60,h=(10+random()*14)*depth;
  if(!sprite?.complete||!sprite.naturalWidth)continue;
  const px=x+Math.cos(angle)*radius*spread*depth,py=y+(Math.sin(angle)*radius*.72*spread-lift*t)*depth;
  const w=h*sprite.naturalWidth/sprite.naturalHeight;
  ctx.globalAlpha=Math.min(1,t*20,(1-t)*3);
  ctx.drawImage(sprite,px-w/2,py-h/2,w,h);
 }
 ctx.restore();
}
function drawYouBoughtEruption(now){
 const s=youboughtState();
 if(s?.phase==='departure'){drawYouBoughtRescueBurst(s,now);return}
 if(s?.phase!=='eruption')return;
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
 const i=youboughtInterludeCounts(now),s=youboughtState();
 if(!s)return false;
 if(['gazer','approach'].includes(s.phase)){
  s.phase='offered';s.offerId??=++i.offerSerial;i.offerSerial=Math.max(i.offerSerial,s.offerId);
  mazeDot.walking=true;
 }
 if(s.phase==='done'){if(typeof startInterludeTwo==='function')startInterludeTwo(now);return false}
 if(s.phase==='offered')return false;
 // A pre-update mid-fight save gets a real door destination without
 // rerunning the encounter or counting another salvation.
 if(['eruption','combat'].includes(s.phase)&&!s.couple){
  s.couple=youboughtCoupleRoute(s);s.lockScroll=mazeDot.scroll;
  s.fromScroll=mazeDot.scroll;s.heroWorld=hero.x+mazeDot.scroll;
  if(s.phase==='eruption')youboughtStartBarbieWalk(s);else s.barbieReady=true;
 }
 // Older builds scheduled the departure when the phone erupted. On a
 // resumed active fight, delay that route until victory instead.
 if(['eruption','combat'].includes(s.phase)&&s.couple&&
   (!Number.isFinite(s.couple.walkMs)||s.couple.doorWorldX<=s.gazerWorld||Number.isFinite(s.couple.walkAt))){
  s.couple=youboughtCoupleRoute(s);i.sinceOffer=0;
 }
 if(s.phase==='eruption'){
  notes.length=0;hero.phase=0;
  updateYouBoughtArrival(s,dt,now);
  // Keep the robot at the end of its reveal until Barbie is on her mark.
  // The actual fight does not begin until she can watch it.
  if(now-s.eruptAt<YOUBOUGHT_ERUPT_MS||!s.barbieReady)return true;
  const landing=youboughtRobotLanding(s);
  spawnRobot(now);Object.assign(robot,{x:landing.x,y:landing.y});initYouBoughtRobot(robot,now);
  s.phase='combat';s.combatAt=now;clearInputs();return true;
 }
 if(s.phase==='combat'||s.phase==='departure'){
  robotRespawnAt=0;
  if(bcbProtected()||mazeDot.auraStart!=null){updateMazeAura(now);updateBcbCycle(dt,now)}
  if(robot&&s.phase==='combat'){
   if(!bcbProtected()&&mazeDot.walking)stopBarbieWalk();
   return true;
  }
  if(s.phase==='combat'){s.phase='departure';s.victoryAt=now;startYouBoughtDeparture(s,now)}
  if(!Number.isFinite(s.victoryAt))s.victoryAt=s.couple?.walkAt!=null?s.couple.walkAt-YOUBOUGHT_COUPLE_DELAY:now;
  // Recover a departure saved before its route was initialized.
  if(!Number.isFinite(s.couple?.closeAt))startYouBoughtDeparture(s,now);
  updateYouBoughtDepartureCamera(s,dt);
  if(s.robotRetreat&&!s.robotRetreat.inside)s.robotRetreat.inside=updateStoreRetreat(s.robotRetreat.actor,s.robotRetreat.route,now,dt);
  // Even a very fast robot defeat cannot cut off the shop-entry animation.
  if(now<Math.max(s.couple?.closeAt??0,s.robotRetreat?.route.closeAt??0)||bcbProtected()||mazeDot.auraStart!=null)return true;
  s.phase='done';s.completedAt=now;mazeDot.walking=true;mazeDot.stride=0;
  if(typeof startInterludeTwo==='function')startInterludeTwo(now);
  if(typeof saveRunProgress==='function')saveRunProgress(true);
  return false;
 }
 return false;
}
function resizeYouBoughtArena(ratio){
 const s=youboughtState();if(!s||!youboughtCameraLocked())return false;
 if(ratio===1)return true;
 const b=mazeDot,oldScroll=b.scroll,heroWorld=hero.x+oldScroll;
 s.lockScroll=youboughtFightScroll(s,heroWorld);s.fromScroll=s.lockScroll;
 b.scroll=s.lockScroll;hero.x=recordClamp(heroWorld-b.scroll,27,W-27);b.x=b.worldX-b.scroll;
 if(s.phase==='eruption'){
  s.heroWorld=hero.x+b.scroll;
  if(!s.barbieReady||b.x<70||b.x>W-70)youboughtStartBarbieWalk(s);
 }else if(!bcbProtected()&&(b.x<45||b.x>W-45)){
  b.worldX=youboughtBarbieTarget(s);b.x=b.worldX-b.scroll;
 }
 shiftYouBoughtCamera(b.scroll-oldScroll);
 if(robot){const margin=arenaRobotRadius(robot)*streetDepth(robot)+12;robot.x=recordClamp(robot.x,margin,W-margin)}
 return true;
}
