'use strict';
// The main street's non-combat performers. The archive and boss pages do not
// load this module. Their entire art is stored in the registered PNG sheets;
// gold notes reuse the existing projectile PNGs. A music note restores
// a phone-absorbed performer for 50 points only with a whole note; a precise whole note can home.
const streetMusicianTypes=[
 {id:'violin-girl',stride:0.27,note:[.62,.33],size:122},
 {id:'accordion-boy',stride:0.31,note:[.59,.47],size:122},
 {id:'banjo-boy',stride:0.24,note:[.47,.49],size:122},
 {id:'tambourine-girl',stride:0.28,note:[.67,.38],size:122},
 {id:'harmonica-girl',stride:0.28,note:[.63,.30],size:122},
 {id:'upright-bass-boy',stride:0.04,note:[.58,.53],size:145},
 {id:'cello-boy',stride:0,note:[.56,.56],size:114}
].map(type=>{
 const image=new Image();
 image.src='assets/characters/musicians/'+type.id+'.png?v=gr8-musicians1';
 return {...type,image};
});
const STREET_MUSICIAN_SPACING=205,STREET_PLAY_FRAMES=[0,1,2,1];
score.MusicianRestore=0;actionPoints.MusicianRestore=50;
const MUSICIAN_REWARD_MS=2600, musicianRewardClouds=new Map();
const musicianAlphaMasks=new WeakMap();
function musicianStreetActive(){
 return bcbMusicianStreetEnabled&&mazeActive&&mazeMode===WALK_SELECTION&&!!mazeWave;
}
function streetMusicianFrame(a,now){
 const i=Math.floor((now+a.phase)/a.frameMs);
 return STREET_PLAY_FRAMES[((i%4)+4)%4];
}
function musicianMix(seed,index){
 let n=(seed^Math.imul(index+1,0x9e3779b9))>>>0;
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return (n^(n>>>16))>>>0;
}
function musicianRandom(seed){
 let n=seed>>>0;
 return ()=>{
  n=(Math.imul(n,1664525)+1013904223)>>>0;
  return n/4294967296;
 };
}
function musicianTypeForSlot(seed,index){
 // Every consecutive seven slots contains the entire crew, shuffled per
 // group. Randomized layout stays stable when walking back the other way.
 const random=musicianRandom(musicianMix(seed,Math.floor(index/streetMusicianTypes.length)));
 const bag=streetMusicianTypes.slice();
 for(let i=bag.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];
 }
 return bag[index%bag.length];
}
// The seven opening slots never repeat. Subsequent sidewalk visitors are
// individual, transient children using the same PNG frames and rescue rules.
function sidewalkChildView(seed,c,now,scroll){
 const type=streetMusicianTypes.find(t=>t.id===c.typeId)||streetMusicianTypes[0];
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*c.depthFraction;
 const depth=streetScaleAt(c.depthFraction,false),size=type.size*depth;
 const interlude=mazeWave?.recordEncounter?.phase==='done';
 const frameMs=interlude?(c.phone?110:90):(c.phone?300:175);
 const stride=(c.phone?.17:type.stride)*size;
 const worldX=c.startX+c.facing*Math.max(0,now-c.changedAt)*(interlude&&c.phone?Math.max(stride/(4*frameMs),.10*depth):stride/(4*frameMs));
 return childExitView({type,index:c.index,seed,phone:c.phone,worldX,x:worldX-scroll,feet,depth,size,
  frameMs,phase:-c.changedAt,notePeriod:850,notePhase:c.index*179,facing:c.facing,changedAt:c.changedAt},now,scroll);
}
function activeStoryMusician(index){
 return (index>=APPLE_ARENA_FIRST&&index<APPLE_ARENA_LAST&&!mazeWave?.dismissedMusicians?.[index])||
  (bcbGentleStreet()&&mazeWave?.sidewalkChild?.index===index);
}
function scheduleSidewalkChild(now,first=false){
 const fast=mazeWave.recordEncounter?.phase==='done';
 if(first)delete mazeWave.sidewalkDepartures;
 mazeWave.nextSidewalkChildAt=now+(fast?(first?150:250)+Math.random()*250:(first?9000+Math.random()*7000:15000+Math.random()*12000));
}
function updateSidewalkChild(now){
 if(!bcbGentleStreet()||bcbSpawnsLocked())return;
 const w=mazeWave,c=w.sidewalkChild;
 if(w.sidewalkDepartures)w.sidewalkDepartures=w.sidewalkDepartures.filter(child=>{const a=sidewalkChildView(w.musicianSeed,child,now,mazeDot.scroll);return a.x+a.size/2>=-24&&a.x-a.size/2<=W+24});
 if(c){
  // A rescued child keeps walking and playing, without holding up the next rescue.
  if(!c.phone&&w.recordEncounter?.phase==='done'){
   (w.sidewalkDepartures??=[]).push(c);delete w.sidewalkChild;scheduleSidewalkChild(now);return;
  }
  const a=sidewalkChildView(w.musicianSeed,c,now,mazeDot.scroll);
  const visible=a.x+a.size/2>=0&&a.x-a.size/2<=W;
  if(visible)c.seen=true;
  if(!visible&&(c.seen||now-c.bornAt>12000||(c.facing<0?a.x<-a.size/2:a.x>W+a.size/2))){
   delete w.sidewalkChild;scheduleSidewalkChild(now);
  }
  return;
 }
 if(typeof roadCarActive==='function'&&roadCarActive())return;
 if(w.nextSidewalkChildAt==null)scheduleSidewalkChild(now,true);
 if(now<w.nextSidewalkChildAt)return;
 // Start ahead of the prevailing travel direction, outside the frame.
 // Choose the mobile performers so rescued children can naturally walk on.
 const facing=w.runDir<0&&mazeDot.scroll>90?1:-1;
 const index=w.nextSidewalkChildIndex??APPLE_ARENA_LAST;
 w.nextSidewalkChildIndex=index+1;
 const type=streetMusicianTypes[Math.floor(Math.random()*5)];
 w.musicianSeed??=Math.floor(Math.random()*4294967296);
 w.sidewalkChild={index,typeId:type.id,phone:true,facing,changedAt:now,bornAt:now,
  startX:mazeDot.scroll+(facing<0?W+30:-30),depthFraction:.08+Math.random()*.08,seen:false};
 delete w.nextSidewalkChildAt;
}
// A full Breast Defense activation freezes the camera and fires no new
// shots while every visible child walks to their nearest screen edge.
function childExitView(a,now,scroll){
 const phase=mazeWave?.childEvacuation,exit=phase?.actors.find(e=>e.index===a.index);
 if(!exit||now<phase.start)return a;
 const worldX=exit.worldX+exit.facing*exit.speed*(now-phase.start)/1000;
 return {...a,worldX,x:worldX-scroll,facing:exit.facing,frameMs:a.frameMs*.65,exiting:true};
}
function beginChildEvacuation(now){
 const actors=visibleStreetMusicians(now).filter(a=>a.x+a.size/2>=0&&a.x-a.size/2<=W);
 // An approaching, as-yet-unseen child must not enter during the reveal.
 if(mazeWave.sidewalkChild&&!actors.some(a=>a.index===mazeWave.sidewalkChild.index)){
  delete mazeWave.sidewalkChild;scheduleSidewalkChild(now);
 }
 if(!actors.length)return false;
 mazeWave.childEvacuation={start:now,actors:actors.map(a=>({index:a.index,worldX:a.worldX,
  facing:a.x<W/2?-1:1,speed:Math.max(145,W/7),size:a.size}))};
 return true;
}
function advanceChildEvacuation(now){
 const phase=mazeWave.childEvacuation;
 if(!phase)return true;
 const elapsed=(now-phase.start)/1000;
 if(phase.actors.some(a=>{
  const x=a.worldX+a.facing*a.speed*elapsed-mazeDot.scroll;
  return a.facing<0?x+a.size/2>=-10:x-a.size/2<=W+10;
 }))return false;
 mazeWave.dismissedMusicians??={};
 for(const a of phase.actors){
  if(a.index<APPLE_ARENA_LAST)mazeWave.dismissedMusicians[a.index]=true;
  else if(mazeWave.sidewalkChild?.index===a.index){delete mazeWave.sidewalkChild;scheduleSidewalkChild(now)}
  else if(mazeWave.sidewalkDepartures)mazeWave.sidewalkDepartures=mazeWave.sidewalkDepartures.filter(c=>c.index!==a.index);
 }
 delete mazeWave.childEvacuation;
 return true;
}
function streetMusicianAt(seed,index,now,scroll){
 const child=mazeWave?.sidewalkChild?.index===index?mazeWave.sidewalkChild:mazeWave?.sidewalkDepartures?.find(c=>c.index===index);
 if(child)return sidewalkChildView(seed,child,now,scroll);
 const r=musicianRandom(musicianMix(seed,index+1009));
 const type=musicianTypeForSlot(seed,index);
 const layout=typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled();
 const center=layout?badAppleMusicianCenter(index):index*STREET_MUSICIAN_SPACING+STREET_MUSICIAN_SPACING/2;
 const arenaSlot=layout?badAppleArenaSlot(index):null;
 const cellHalf=arenaSlot?.cellHalf??(layout?120:STREET_MUSICIAN_SPACING/2);
 const jitter=r()-.5;
 const anchorX=center+(arenaSlot?12*jitter:layout?70*jitter:STREET_MUSICIAN_SPACING*.58*jitter);
 const lane=r(),normalDepth=lane<.43?.10+.14*r():.29+.62*r();
 const depthFraction=arenaSlot?.depth??normalDepth;
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*depthFraction;
 const depth=streetScaleAt(depthFraction,false),size=type.size*depth;
 let frameMs=140+100*r(),phase=r()*4000;
 const notePeriod=620+480*r(),notePhase=r()*notePeriod;
 let facing=r()<.48?-1:1,worldX=anchorX;
 // One full four-frame playing cycle advances one depth-scaled stride.
 // Reverse only on the same cycle boundary, without jumping or skating.
 const changed=mazeWave?.musicianSeed===seed?mazeWave.musicianStates?.[index]:null;
 const state=changed&&now>=changed.changedAt?changed:null;
 // Phone state is explicitly recorded for the seven opening children.
 // Restoring or corrupting a child never creates a new performer.
 const phone=state?!!state.phone:false;
 if(phone)frameMs=260+frameMs*.25;
 if(state)phase=-state.changedAt;
 const stride=(phone ? .17 : type.stride)*size;
 if(state){
  // The switch preserves the child's precise world position. Phone
  // figures all shuffle (even the formerly seated cellist); when rescued
  // the cello player sits exactly where the restoration occurred.
  const stateLimit=arenaSlot?cellHalf-14:Infinity;
  const stateX=Math.max(anchorX-stateLimit,Math.min(anchorX+stateLimit,state.x));
  worldX=stateX;facing=state.facing;
  if(stride>0){
   const range=arenaSlot?cellHalf-14:54;
   const left=Math.min(stateX,anchorX-range),right=Math.max(stateX,anchorX+range),length=right-left;
   const elapsed=Math.max(0,now-state.changedAt),travel=elapsed*stride/(4*frameMs);
   const offset=facing>0?worldX-left:length+right-worldX;
   const phaseDistance=((offset+travel)%(2*length)+2*length)%(2*length);
   facing=phaseDistance<length?1:-1;
   worldX=left+(facing>0?phaseDistance:2*length-phaseDistance);
  }
 }else if(stride>0){
  const cellLeft=center-cellHalf,cellRight=center+cellHalf;
  const maxDistance=Math.min(108,2*Math.min(anchorX-cellLeft-14,cellRight-anchorX-14));
  const cycles=Math.max(1,Math.min(8,Math.floor(maxDistance/stride)));
  const legMs=4*frameMs*cycles,legDistance=Math.min(maxDistance,stride*cycles);
  const clock=now+phase,leg=Math.floor(clock/legMs),progress=(clock-leg*legMs)/legMs;
  facing*=leg%2===0?1:-1;
  worldX=anchorX+facing*(progress-.5)*legDistance;
 }
 return childExitView({type,index,worldX,x:worldX-scroll,feet,depth,size,frameMs,phase,notePeriod,notePhase,facing,seed,phone,changedAt:state?.changedAt},now,scroll);
}
function visibleStreetMusicians(now){
 if(typeof gauntletState==='function'&&gauntletState())return [];
 if(!mazeWave||!Number.isFinite(mazeDot.scroll))return [];
 mazeWave.musicianSeed??=Math.floor(Math.random()*4294967296);
 for(const [key,cloud] of musicianRewardClouds){
  if(cloud.seed!==mazeWave.musicianSeed||now-cloud.start>=MUSICIAN_REWARD_MS)musicianRewardClouds.delete(key);
 }
 const scroll=mazeDot.scroll,layout=typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled();
 const actors=[],locked=layout&&badAppleArenaLocked()&&!badAppleArenaPanning(),indexes=new Set();
 if(layout){
  // The seven personalities remain in their original world-space slots.
  // After the victory, scrolling clips them naturally instead of
  // generating repeating groups of the same children further down the road.
  if(bcbGentleStreet()&&bcbProtected()&&!mazeWave.childEvacuation&&!(typeof recordApproachActive==='function'&&recordApproachActive()))return [];
  if(mazeWave.childEvacuation){
   for(const a of mazeWave.childEvacuation.actors)indexes.add(a.index);
  }else{
   for(let i=APPLE_ARENA_FIRST;i<APPLE_ARENA_LAST;i++)if(!mazeWave.dismissedMusicians?.[i])indexes.add(i);
   if(bcbGentleStreet()&&mazeWave.sidewalkChild)indexes.add(mazeWave.sidewalkChild.index);
   if(bcbGentleStreet()&&mazeWave.recordEncounter?.phase==='done')for(const child of mazeWave.sidewalkDepartures??[])indexes.add(child.index);
  }
 }else{
  const first=Math.max(0,Math.floor((scroll-190)/STREET_MUSICIAN_SPACING)-1);
  const last=Math.max(first,Math.floor((scroll+W+190)/STREET_MUSICIAN_SPACING)+1);
  for(let i=first;i<=last;i++)indexes.add(i);
 }
 // Every performer exists in a stable world slot from the beginning.
 // Only the viewport reveals or clips them; no proximity pop-in.
 for(const index of indexes){
  const a=streetMusicianAt(mazeWave.musicianSeed,index,now,scroll);
  if(locked||(a.x+a.size/2>=-24&&a.x-a.size/2<=W+24))actors.push(a);
 }
 return actors;
}
function drawStreetMusicianShadows(actors){
 ctx.save();
 for(const a of actors){
  if(!a.type.image.complete||!a.type.image.naturalWidth)continue;
  ctx.fillStyle='rgba(22,13,25,.36)';
  ctx.beginPath();ctx.ellipse(a.worldX-mazeDot.scroll,a.feet,a.size*.27,5.8*a.depth,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function drawStreetMusicianNotes(a,now){
 // A deterministic emission clock keeps little notes flowing even while
 // the player stands still; offscreen performers need no particle storage.
 const lifetime=2100,clock=now+a.notePhase;
 const last=Math.floor(clock/a.notePeriod);
 for(let i=0;i<=Math.ceil(lifetime/a.notePeriod);i++){
  const emission=last-i,age=clock-emission*a.notePeriod,t=age/lifetime;
  if(t<0||t>=1||(a.changedAt!=null&&now-age<a.changedAt))continue;
  const r=musicianRandom(musicianMix(a.seed,Math.imul(a.index+1,4099)+emission));
  const image=noteSprites[Math.floor(r()*noteSprites.length)];
  if(!image?.complete||!image.naturalWidth)continue;
  const drift=(r()-.5)*42,wiggle=r()*Math.PI*2;
  const [u,v]=a.type.note;
  // Notes keep their original emission point in world space as the
  // musician shuffles away and the camera follows GS.
  const emitter=streetMusicianAt(a.seed,a.index,now-age,a.worldX-a.x);
  const x=emitter.x+emitter.facing*(u-.5)*a.size+drift*t*a.depth+Math.sin(t*5+wiggle)*7*t*a.depth;
  const y=a.feet+(v-.97)*a.size-(12+69*t)*a.depth;
  const h=(15+8*r())*a.depth*(.86+.14*Math.sin(t*Math.PI));
  const w=h*image.naturalWidth/image.naturalHeight;
  ctx.save();ctx.globalAlpha=Math.min(1,t*10,(1-t)*2.75)*.94;
  ctx.shadowColor='#ffe39b';ctx.shadowBlur=3*a.depth;
  ctx.drawImage(image,x-w/2,y-h/2,w,h);ctx.restore();
 }
}
function drawStreetMusician(a,now){
 const art=a.type.image;
 if(!art.complete||!art.naturalWidth)return;
 const frame=streetMusicianFrame(a,now);
 const fw=art.naturalWidth/3,fh=art.naturalHeight/2;
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 // Light the existing PNG silhouette only during the Apple encounter.
 const glow=a.phone&&typeof badAppleZombieGlow==='function'&&badAppleZombieGlow(a.index);
 if(glow){
  ctx.shadowColor='#aaff54';
  ctx.shadowBlur=(19+4*Math.sin(now/250+a.index))*a.depth;
  ctx.drawImage(art,frame*fw,fh,fw,fh,-a.size/2,-a.size*.97,a.size,a.size);
  ctx.shadowBlur=9*a.depth;
 }
 // Both appearances are actual PNG atlas rows, not alternate drawings.
 ctx.drawImage(art,frame*fw,a.phone?fh:0,fw,fh,-a.size/2,-a.size*.97,a.size,a.size);
 ctx.restore();
 if(!a.phone){drawStreetMusicianNotes(a,now);drawMusicianRewardCloud(a,now)}
}


// Precision lock uses the currently drawn PNG's opaque pixels, with the
// same position, flip, frame and perspective size as the performer.
function musicianOpaqueAt(a,point,now){
 const art=a.type.image;
 if(!art.complete||!art.naturalWidth)return false;
 const u=.5+(point.x-a.x)*a.facing/a.size,v=.97+(point.y-a.feet)/a.size;
 if(u<0||u>=1||v<0||v>=1)return false;
 let mask=musicianAlphaMasks.get(art);
 if(mask===undefined){
  try{
   const canvas=document.createElement('canvas');
   canvas.width=art.naturalWidth;canvas.height=art.naturalHeight;
   const context=canvas.getContext('2d',{willReadFrequently:true});
   context.drawImage(art,0,0);
   const rgba=context.getImageData(0,0,canvas.width,canvas.height).data,alpha=new Uint8Array(canvas.width*canvas.height);
   for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3];
   mask={width:canvas.width,height:canvas.height,alpha};
  }catch{mask=null}
  musicianAlphaMasks.set(art,mask);
 }
 if(!mask)return Math.hypot((u-.5)/.28,(v-.49)/.43)<=1;
 const fw=mask.width/3,fh=mask.height/2,ix=Math.floor((streetMusicianFrame(a,now)+u)*fw),iy=Math.floor((v+(a.phone?1:0))*fh);
 return mask.alpha[iy*mask.width+ix]>=128;
}
function selectStreetMusician(point,now){
 if(!musicianStreetActive()||!point)return null;
 if(!point.touch&&!(point.mouse&&matchMedia('(pointer:fine) and (hover:hover)').matches))return null;
 // Never steal a shot aimed at Barbie, even if a musician overlaps her.
 if(mazeSegmentHitsDot(point.x,point.y,point.x,point.y))return null;
 const actors=visibleStreetMusicians(now).sort((a,b)=>b.feet-a.feet||b.index-a.index);
 return actors.find(a=>musicianOpaqueAt(a,point,now))||null;
}
function musicianRewardKey(a){return a.seed+':'+a.index}
function musicianRewardCenter(a){
 return {x:a.x+a.facing*(a.type.note[0]-.5)*a.size,y:a.feet+(a.type.note[1]-.97)*a.size};
}
function advanceMusicianRestore(n,dt,now){
 const target=n.musicianRestore;
 if(n.type!==0||!musicianStreetActive()||target.seed!==mazeWave.musicianSeed||!Number.isInteger(target.index)||target.index<0)return true;
 if(typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled()&&!activeStoryMusician(target.index))return true;
 const a=streetMusicianAt(target.seed,target.index,now,mazeDot.scroll);
 // A note belongs to the specific corruption it targeted. Don't let
 // an older guided projectile carry over into a newly corrupted round.
 if(!a.phone||(target.changedAt!=null&&a.changedAt!==target.changedAt))return true;
 const {x,y}=musicianBodyCenter(a),dx=x-n.x,dy=y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 if(d>0){n.dx=dx/d;n.dy=dy/d}
 const launch=Number.isFinite(target.startDepth)?target.startDepth:a.depth;
 const progress=1-Math.min(1,d/Math.max(1,target.distance||d));
 n.restoreDepth=launch+(a.depth-launch)*progress;
 if(d>step+10*a.depth){n.x+=n.dx*step;n.y+=n.dy*step;return false}
 setStreetMusicianPhone(a,false,now);
 return true;
}
function drawMusicianRewardCloud(a,now){
 const cloud=musicianRewardClouds.get(musicianRewardKey(a));
 if(!cloud)return;
 const age=now-cloud.start,t=age/MUSICIAN_REWARD_MS;
 if(t<0||t>=1)return;
 const {x,y}=musicianRewardCenter(a),depth=a.depth;
 ctx.save();
 // A soft golden-white burst, then a moving cloud of actual note PNGs.
 if(age<450){
  const radius=(18+70*Math.sqrt(age/450))*depth;
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'rgba(255,255,235,.98)');
  glow.addColorStop(.25,'rgba(255,242,133,.8)');
  glow.addColorStop(.65,'rgba(255,206,77,.24)');
  glow.addColorStop(1,'rgba(255,206,77,0)');
  ctx.globalAlpha=1-age/450;ctx.fillStyle=glow;
  ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
 }
 const random=musicianRandom(cloud.random);
 ctx.shadowColor='#fff0a1';ctx.shadowBlur=6*depth;
 for(let i=0;i<64;i++){
  const sprite=noteSprites[3+Math.floor(random()*2)];
  const angle=random()*2*Math.PI,radius=18+random()*60,spin=(random()-.5)*5;
  const lift=12+random()*25,scale=10+random()*12,phase=random()*Math.PI*2;
  if(!sprite?.complete||!sprite.naturalWidth)continue;
  const spread=(1-Math.exp(-t*9))*(.84+.16*Math.sin(t*5+phase));
  const theta=angle+spin*t;
  const px=x+Math.cos(theta)*radius*spread*depth;
  const py=y+(Math.sin(theta)*radius*.76*spread-lift*t)*depth;
  const h=scale*depth*(.85+.15*Math.sin(t*9+phase)),w=h*sprite.naturalWidth/sprite.naturalHeight;
  ctx.globalAlpha=Math.min(1,t*22,(1-t)*3.1)*(.65+.35*Math.sin(phase+t*11)**2);
  ctx.drawImage(sprite,px-w/2,py-h/2,w,h);
 }
 ctx.restore();
}

function musicianBodyCenter(a){
 return {x:a.x+a.facing*(a.phone ? .04 : 0)*a.size,y:a.feet-.51*a.size};
}
function setStreetMusicianPhone(a,phone,now){
 if(!musicianStreetActive()||a.seed!==mazeWave.musicianSeed)return false;
 if(typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled()&&!activeStoryMusician(a.index))return false;
 // Re-read the slot's current state so two hits in one frame never
 // double-award the same conversion.
 a=streetMusicianAt(a.seed,a.index,now,mazeDot.scroll);
 if(a.phone===phone)return false;
 if(mazeWave.sidewalkChild?.index===a.index){
  Object.assign(mazeWave.sidewalkChild,{phone,startX:a.worldX,facing:a.facing,changedAt:now});
 }else{
  mazeWave.musicianStates??={};
  mazeWave.musicianStates[a.index]={phone,x:a.worldX,facing:a.facing,changedAt:now};
 }
 const key=musicianRewardKey(a);
 musicianRewardClouds.delete(key);
 if(!phone){
  musicianRewardClouds.set(key,{seed:a.seed,start:now,random:musicianMix(a.seed,a.index^Math.floor(now))});
  const p=musicianBodyCenter(a);recordScore('MusicianRestore',p.x,p.y,now);
  if(typeof recordInterludeSave==='function')recordInterludeSave(now,'kid');
  if(typeof badAppleIntroComplete==='function')badAppleIntroComplete();
  if(typeof badAppleOnRescue==='function')badAppleOnRescue(now);
 }
 return true;
}
