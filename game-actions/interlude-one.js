'use strict';
// Interlude 1 is the free street after either Spodder Die victory route.
// The cyclist is a neutral passing character, not a combat enemy.
const cyclistArt=new Image();
cyclistArt.src='assets/characters/cyclist/cyclist-sprites.png?v=gr8-interlude1';
const CYCLIST_CELL=352,CYCLIST_REAR_X=76,CYCLIST_GROUND_Y=337,CYCLIST_HEIGHT=168;
const CYCLIST_SAD_SPEED=143,CYCLIST_HAPPY_SPEED=245,CYCLIST_FLURRY_MS=2700;
score.CyclistCheer=0;actionPoints.CyclistCheer=50;
let cyclistMask;
function interludeOneActive(){
 return gameShell.hasAttribute('data-bad-apple-intro')&&mazeActive&&mazeMode===WALK_SELECTION&&
  mazeWave?.recordEncounter?.phase==='done'&&!!mazeWave.appleIntro?.barbieUnlocked;
}
function interludeOneState(){return interludeOneActive()?mazeWave.interludeOne:null}
function scheduleCyclist(s,now,first=false){s.nextAt=now+(mazeWave.interludeTwo?(first?500+Math.random()*500:1200+Math.random()*1000):(first?1000+Math.random()*1000:2400+Math.random()*1600))}
function initInterludeOne(now){
 if(!interludeOneActive())return null;
 if(!mazeWave.interludeOne){
  mazeWave.interludeOne={startedAt:now,serial:0,rider:null,flurry:null,savedPeople:0,savedKids:0,savedCyclists:0,sinceOffer:0,offerSerial:0};
  scheduleCyclist(mazeWave.interludeOne,now,true);
  if(typeof captureStoryRoundCheckpoint==='function')captureStoryRoundCheckpoint('interlude-1',now);
 }
 return mazeWave.interludeOne;
}
function cyclistView(now){
 const rider=interludeOneState()?.rider;
 if(!rider)return null;
 const depth=streetScaleAt(rider.depthFraction,false),size=CYCLIST_HEIGHT*depth;
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*rider.depthFraction;
 const age=Math.max(0,now-rider.changedAt),speed=(rider.happy?CYCLIST_HAPPY_SPEED:CYCLIST_SAD_SPEED)*depth;
 const worldX=rider.startX+rider.facing*speed*age/1000;
 const x=worldX-mazeDot.scroll,frame=(rider.happy?2:0)+Math.floor(age/(rider.happy?140:225))%2;
 const leftX=x+rider.facing*(-CYCLIST_REAR_X/CYCLIST_CELL*size);
 const rightX=x+rider.facing*((CYCLIST_CELL-CYCLIST_REAR_X)/CYCLIST_CELL*size);
 return {id:rider.id,rider,happy:rider.happy,facing:rider.facing,depth,size,feet,worldX,x,frame,
  left:Math.min(leftX,rightX),right:Math.max(leftX,rightX),speed};
}
function cyclistVisible(a){return !!a&&a.right>=0&&a.left<=W}
function updateInterludeOne(now){
 if(typeof gauntletState==='function'&&gauntletState())return;
 const s=initInterludeOne(now);if(!s)return;
 if(s.flurry&&now-s.flurry.at>=CYCLIST_FLURRY_MS)s.flurry=null;
 if(s.rider){
  const a=cyclistView(now),visible=cyclistVisible(a);
  if(visible)s.rider.seen=true;
  const passed=a.facing>0?a.left>W+15:a.right<-15;
  // When a rider leaves or is scrolled out, the next visitor gets a new
  // world-space identity; never recycle a guided projectile onto him.
  if(!visible&&(s.rider.seen||passed||now-s.rider.bornAt>12000&&
    (a.right<-a.size||a.left>W+a.size))){
   s.rider=null;scheduleCyclist(s,now);
  }
  return;
 }
 if(mazeWave.youbought&&!(typeof youboughtStreetOpen==='function'&&youboughtStreetOpen()))return;
 if(s.nextAt==null)scheduleCyclist(s,now,true);
 if(now<s.nextAt||bcbProtected()||bcbSpawnsLocked())return;
 const facing=mazeWave.runDir<0&&mazeDot.scroll>90?1:-1;
 const depthFraction=.30+Math.random()*.48,depth=streetScaleAt(depthFraction,false);
 const margin=CYCLIST_HEIGHT*depth*.28+12;
 const id=++s.serial;
 s.rider={id,facing,depthFraction,happy:false,bornAt:now,changedAt:now,
  startX:mazeDot.scroll+(facing<0?W+margin:-margin),seen:false};
 delete s.nextAt;
}
function drawCyclistShadow(a){
 if(!cyclistVisible(a)||!cyclistArt.complete||!cyclistArt.naturalWidth)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.30)';
 for(const x of a.happy?[a.x]:[a.x,a.x+a.facing*a.size*.57]){
  ctx.beginPath();ctx.ellipse(x,a.feet,a.size*.115,5.4*a.depth,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawCyclist(a){
 if(!cyclistVisible(a)||!cyclistArt.complete||!cyclistArt.naturalWidth)return;
 const fw=cyclistArt.naturalWidth/2,fh=cyclistArt.naturalHeight/2;
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 ctx.drawImage(cyclistArt,a.frame%2*fw,Math.floor(a.frame/2)*fh,fw,fh,
  -a.size*CYCLIST_REAR_X/CYCLIST_CELL,-a.size*CYCLIST_GROUND_Y/CYCLIST_CELL,a.size,a.size);
 ctx.restore();
}
function cyclistBody(a){return {x:a.x+a.facing*a.size*.26,y:a.feet-a.size*.51}}
function cyclistOpaqueAt(a,p){
 if(!a||!cyclistArt.complete||!cyclistArt.naturalWidth)return false;
 const u=CYCLIST_REAR_X/CYCLIST_CELL+(p.x-a.x)*a.facing/a.size;
 const v=CYCLIST_GROUND_Y/CYCLIST_CELL+(p.y-a.feet)/a.size;
 if(u<0||u>=1||v<0||v>=1)return false;
 if(cyclistMask===undefined){
  try{
   const c=document.createElement('canvas');c.width=cyclistArt.naturalWidth;c.height=cyclistArt.naturalHeight;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(cyclistArt,0,0);
   const rgba=g.getImageData(0,0,c.width,c.height).data,alpha=new Uint8Array(c.width*c.height);
   for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
   cyclistMask={width:c.width,height:c.height,alpha};
  }catch{cyclistMask=null}
 }
 if(!cyclistMask)return false;
 const fw=cyclistMask.width/2,fh=cyclistMask.height/2;
 const ix=Math.floor((a.frame%2+u)*fw),iy=Math.floor((Math.floor(a.frame/2)+v)*fh);
 return cyclistMask.alpha[iy*cyclistMask.width+ix]>=100;
}
function selectInterludeCyclist(point,now){
 if(!point||bcbProtected()||!interludeOneActive())return null;
 if(!point.touch&&!(point.mouse&&matchMedia('(pointer:fine) and (hover:hover)').matches))return null;
 if(mazeSegmentHitsDot(point.x,point.y,point.x,point.y))return null;
 const a=cyclistView(now);
 return a&&!a.happy&&cyclistVisible(a)&&cyclistOpaqueAt(a,point)?a:null;
}
function cheerCyclist(id,now){
 const s=interludeOneState(),a=cyclistView(now);
 if(!s||!a||a.id!==id||a.happy||!cyclistVisible(a)||bcbProtected())return false;
 const p=cyclistBody(a);
 // Both frame cycles anchor on the rear wheel. Switching to a wheelie
 // preserves world position and accelerates, instead of teleporting.
 Object.assign(s.rider,{happy:true,startX:a.worldX,changedAt:now,seen:true});
 s.flurry={at:now,worldX:p.x+mazeDot.scroll,y:p.y,depth:a.depth,
  facing:a.facing,seed:Math.floor(Math.random()*4294967296)};
 recordScore('CyclistCheer',p.x,p.y,now);
 if(typeof recordInterludeSave==='function')recordInterludeSave(now,'cyclist');
 return true;
}
function resolveCyclistNoteHit(n,x0,y0,now){
 if(n.type!==0||!interludeOneActive()||bcbProtected())return false;
 const a=cyclistView(now);
 if(!cyclistVisible(a)||a.happy)return false;
 // Sweep the whole projectile segment against the current frame's real
 // alpha mask. Non-whole notes and empty space between spokes pass through.
 const steps=Math.max(1,Math.ceil(Math.hypot(n.x-x0,n.y-y0)/3));
 const r=Math.min(5,(n.contactRadius||0)*.4*a.depth);
 for(let i=0;i<=steps;i++){
  const x=x0+(n.x-x0)*i/steps,y=y0+(n.y-y0)*i/steps;
  for(const [dx,dy] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]]){
   if(cyclistOpaqueAt(a,{x:x+dx,y:y+dy}))return cheerCyclist(a.id,now);
  }
 }
 return false;
}
function advanceCyclistLock(n,dt,now){
 const target=n.cyclistLock,a=cyclistView(now);
 if(n.type!==0||!a||a.id!==target.id||a.happy||!cyclistVisible(a)||bcbProtected())return true;
 const p=cyclistBody(a),dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 const progress=1-Math.min(1,d/Math.max(1,target.distance||d));
 n.restoreDepth=(target.startDepth??a.depth)+(a.depth-(target.startDepth??a.depth))*progress;
 if(d<=step+10*a.depth){cheerCyclist(a.id,now);return true}
 n.dx=dx/d;n.dy=dy/d;n.x+=n.dx*step;n.y+=n.dy*step;
 return false;
}
function drawCyclistReward(now){
 const f=interludeOneState()?.flurry;if(!f)return;
 const age=now-f.at,t=age/CYCLIST_FLURRY_MS;
 if(t<0||t>=1)return;
 const x=f.worldX-mazeDot.scroll,y=f.y,depth=f.depth;
 ctx.save();
 if(age<430){
  const radius=(15+66*Math.sqrt(age/430))*depth,glow=ctx.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'rgba(255,255,235,1)');glow.addColorStop(.28,'rgba(255,240,100,.8)');glow.addColorStop(1,'rgba(255,208,60,0)');
  ctx.globalAlpha=1-age/430;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
 }
 // Sixty little PNG eighth/sixteenth notes scatter from the hit and
 // follow the rider's direction as a fading golden musical trail.
 const random=musicianRandom(f.seed);
 ctx.shadowColor='#ffe995';ctx.shadowBlur=5*depth;
 for(let i=0;i<60;i++){
  const art=noteSprites[3+Math.floor(random()*2)],angle=random()*Math.PI*2,radius=20+random()*78;
  const drift=35+random()*95,lift=20+random()*74,h=(9+random()*14)*depth,phase=random()*Math.PI*2;
  if(!art?.complete||!art.naturalWidth)continue;
  const spread=1-Math.exp(-t*10),theta=angle+Math.sin(t*4+phase)*.7;
  const px=x+(Math.cos(theta)*radius*spread+f.facing*drift*t)*depth;
  const py=y+(Math.sin(theta)*radius*.7*spread-lift*t)*depth;
  const w=h*art.naturalWidth/art.naturalHeight;
  ctx.globalAlpha=Math.min(1,t*24,(1-t)*3)*(.68+.32*Math.sin(phase+t*9)**2);
  ctx.drawImage(art,px-w/2,py-h/2,w,h);
 }
 ctx.restore();
}
