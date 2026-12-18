'use strict';
// The main street's non-combat performers. The archive and boss pages do not
// load this module. Their entire art is stored in the registered PNG sheets;
// gold notes reuse the existing projectile PNGs; precise dollar-note shots
// encourage a musician for 500 points, without damage.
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
const musicianDollarArt=new Image();
musicianDollarArt.src='assets/notes/dollar.png?v=gr8-dollar1';
score.MusicianReward=0;actionPoints.MusicianReward=500;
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
function streetMusicianAt(seed,index,now,scroll){
 const r=musicianRandom(musicianMix(seed,index+1009));
 const type=musicianTypeForSlot(seed,index);
 const layout=typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled();
 const center=layout?badAppleMusicianCenter(index):index*STREET_MUSICIAN_SPACING+STREET_MUSICIAN_SPACING/2;
 const cellHalf=layout?120:STREET_MUSICIAN_SPACING/2;
 const jitter=r()-.5;
 const anchorX=center+(layout?(index===7?0:70*jitter):STREET_MUSICIAN_SPACING*.58*jitter);
 const lane=r(),depthFraction=lane<.43?.10+.14*r():.29+.62*r();
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*depthFraction;
 const depth=streetScaleAt(depthFraction,false),size=type.size*depth;
 let frameMs=140+100*r(),phase=r()*4000;
 const notePeriod=620+480*r(),notePhase=r()*notePeriod;
 let facing=r()<.48?-1:1,worldX=anchorX;
 // One full four-frame playing cycle advances one depth-scaled stride.
 // Reverse only on the same cycle boundary, without jumping or skating.
 const changed=mazeWave?.musicianSeed===seed?mazeWave.musicianStates?.[index]:null;
 const state=changed&&now>=changed.changedAt?changed:null;
 const phone=!!state?.phone;
 if(phone){frameMs=260+frameMs*.25;phase=-state.changedAt}
 else if(state)phase=-state.changedAt;
 const stride=(phone ? .17 : type.stride)*size;
 if(state){
  // The switch preserves the child's precise world position. Phone
  // figures all shuffle (even the formerly seated cellist); when rescued
  // the cello player sits exactly where the restoration occurred.
  worldX=state.x;facing=state.facing;
  if(stride>0){
   const left=Math.min(state.x,anchorX-54),right=Math.max(state.x,anchorX+54),length=right-left;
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
 return {type,index,worldX,x:worldX-scroll,feet,depth,size,frameMs,phase,notePeriod,notePhase,facing,seed,phone,changedAt:state?.changedAt};
}
function visibleStreetMusicians(now){
 if(!mazeWave||!Number.isFinite(mazeDot.scroll))return [];
 mazeWave.musicianSeed??=Math.floor(Math.random()*4294967296);
 for(const [key,cloud] of musicianRewardClouds){
  if(cloud.seed!==mazeWave.musicianSeed||now-cloud.start>=MUSICIAN_REWARD_MS)musicianRewardClouds.delete(key);
 }
 const scroll=mazeDot.scroll,layout=typeof badAppleStreetEnabled==='function'&&badAppleStreetEnabled();
 const slot=world=>layout?badAppleMusicianIndex(world):Math.floor(world/STREET_MUSICIAN_SPACING);
 const first=Math.max(0,slot(scroll-190)-1),last=Math.max(first,slot(scroll+W+190)+1),actors=[];
 const opening=layout&&typeof badAppleOpening==='function'&&badAppleOpening();
 const limit=opening?Math.min(last,mazeWave.appleIntro?.revealedThrough??-1):last;
 for(let index=first;index<=limit;index++){
  const a=streetMusicianAt(mazeWave.musicianSeed,index,now,scroll);
  const reveal=opening?mazeWave.appleIntro?.revealAt?.[index]:null;
  a.revealAlpha=reveal==null?1:Math.max(0,Math.min(1,(now-reveal)/380));
  if(a.x+a.size/2>=-24&&a.x-a.size/2<=W+24)actors.push(a);
 }
 return actors;
}
function drawStreetMusicianShadows(actors){
 ctx.save();
 for(const a of actors){
  if(!a.type.image.complete||!a.type.image.naturalWidth)continue;
  ctx.fillStyle='rgba(22,13,25,.36)';ctx.globalAlpha=a.revealAlpha??1;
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
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);ctx.globalAlpha=a.revealAlpha??1;
 // Both appearances are actual PNG atlas rows, not alternate drawings.
 ctx.drawImage(art,frame*fw,a.phone?fh:0,fw,fh,-a.size/2,-a.size*.97,a.size,a.size);
 ctx.restore();
 if(!a.phone&&(a.revealAlpha??1)>.8){drawStreetMusicianNotes(a,now);drawMusicianRewardCloud(a,now)}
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
 if(!musicianStreetActive()||!musicianDollarArt.complete||!musicianDollarArt.naturalWidth||!point)return null;
 if(!point.touch&&!(point.mouse&&matchMedia('(pointer:fine) and (hover:hover)').matches))return null;
 // Never steal a shot aimed at Barbie, even if a musician overlaps her.
 if(mazeSegmentHitsDot(point.x,point.y,point.x,point.y))return null;
 const actors=visibleStreetMusicians(now).sort((a,b)=>b.feet-a.feet||b.index-a.index);
 return actors.find(a=>(a.revealAlpha??1)>.4&&musicianOpaqueAt(a,point,now))||null;
}
function musicianRewardKey(a){return a.seed+':'+a.index}
function musicianRewardCenter(a){
 return {x:a.x+a.facing*(a.type.note[0]-.5)*a.size,y:a.feet+(a.type.note[1]-.97)*a.size};
}
function advanceMusicianReward(n,dt,now){
 const target=n.musicianReward;
 if(!musicianStreetActive()||target.seed!==mazeWave.musicianSeed||!Number.isInteger(target.index)||target.index<0)return true;
 const a=streetMusicianAt(target.seed,target.index,now,mazeDot.scroll);
 if(a.phone)return true; // Money cannot cure a phone-absorbed musician.
 const {x,y}=musicianRewardCenter(a),dx=x-n.x,dy=y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 if(d>0){n.dx=dx/d;n.dy=dy/d}
 const launch=Number.isFinite(target.startDepth)?target.startDepth:a.depth;
 const progress=1-Math.min(1,d/Math.max(1,target.distance||d));
 n.rewardDepth=launch+(a.depth-launch)*progress;
 if(d>step+10*a.depth){n.x+=n.dx*step;n.y+=n.dy*step;return false}
 // Non-combat encouragement: no damage, no Barbie hit, no additional
 // gameplay projectiles. A new successful shot refreshes the celebratory cloud.
 musicianRewardClouds.set(musicianRewardKey(a),{seed:a.seed,start:now,random:musicianMix(a.seed,a.index^Math.floor(now))});
 recordScore('MusicianReward',x,y,now);
 return true;
}
function drawMusicianRewardShot(n,now){
 if(!musicianDollarArt.complete||!musicianDollarArt.naturalWidth)return;
 // Share the street's perspective curve as the dollar flies across depth.
 const depth=n.rewardDepth??n.musicianReward.startDepth??1;
 const size=57*depth;
 ctx.save();ctx.translate(n.x,n.y);ctx.rotate(Math.sin(n.age*13)*.18);
 ctx.globalAlpha=.78;ctx.shadowColor='#96ff9d';ctx.shadowBlur=7*depth;
 ctx.drawImage(musicianDollarArt,-size/2,-size/2,size,size);ctx.restore();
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
 if(!musicianStreetActive()||a.phone===phone)return false;
 mazeWave.musicianStates??={};
 mazeWave.musicianStates[a.index]={phone,x:a.worldX,facing:a.facing,changedAt:now};
 const key=musicianRewardKey(a);
 musicianRewardClouds.delete(key);
 if(!phone)musicianRewardClouds.set(key,{seed:a.seed,start:now,random:musicianMix(a.seed,a.index^Math.floor(now))});
 return true;
}
