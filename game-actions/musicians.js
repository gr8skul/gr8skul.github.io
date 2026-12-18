'use strict';
// The main street's non-combat performers. The archive and boss pages do not
// load this module. Their entire art is stored in the registered PNG sheets;
// gold notes reuse the five existing projectile PNGs, with no hit or score.
const streetMusicianTypes=[
 {id:'violin-girl',note:[.62,.33],size:122},
 {id:'accordion-boy',note:[.59,.47],size:122},
 {id:'banjo-boy',note:[.47,.49],size:122},
 {id:'tambourine-girl',note:[.67,.38],size:122},
 {id:'harmonica-girl',note:[.63,.30],size:122},
 {id:'upright-bass-boy',note:[.58,.53],size:145},
 {id:'cello-boy',note:[.56,.56],size:114}
].map(type=>{
 const image=new Image();
 image.src='assets/characters/musicians/'+type.id+'.png?v=gr8-musicians1';
 return {...type,image};
});
const STREET_MUSICIAN_SPACING=205,STREET_PLAY_FRAMES=[0,1,2,1];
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
 const worldX=index*STREET_MUSICIAN_SPACING+STREET_MUSICIAN_SPACING*(.21+.58*r());
 const lane=r(),depthFraction=lane<.43?.10+.14*r():.29+.62*r();
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*depthFraction;
 const depth=streetScaleAt(depthFraction,false),size=type.size*depth;
 const frameMs=140+100*r(),phase=r()*4000;
 const notePeriod=620+480*r(),notePhase=r()*notePeriod;
 const facing=r()<.48?-1:1;
 // The playing loop has subtle rhythmic movement, but the pavement anchor
 // stays fixed in world space and is never teleported with the camera.
 const sway=Math.sin((now+phase)/420)*2.4*depth;
 return {type,index,worldX,x:worldX-scroll+sway,feet,depth,size,frameMs,phase,notePeriod,notePhase,facing,seed};
}
function visibleStreetMusicians(now){
 if(!mazeWave||!Number.isFinite(mazeDot.scroll))return [];
 mazeWave.musicianSeed??=Math.floor(Math.random()*4294967296);
 const scroll=mazeDot.scroll,first=Math.max(0,Math.floor((scroll-160)/STREET_MUSICIAN_SPACING)),
 last=Math.max(first,Math.floor((scroll+W+160)/STREET_MUSICIAN_SPACING)),actors=[];
 for(let index=first;index<=last;index++){
  const a=streetMusicianAt(mazeWave.musicianSeed,index,now,scroll);
  if(a.x+a.size/2>=-24&&a.x-a.size/2<=W+24)actors.push(a);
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
  if(t<0||t>=1)continue;
  const r=musicianRandom(musicianMix(a.seed,Math.imul(a.index+1,4099)+emission));
  const image=noteSprites[Math.floor(r()*noteSprites.length)];
  if(!image?.complete||!image.naturalWidth)continue;
  const drift=(r()-.5)*42,wiggle=r()*Math.PI*2;
  const [u,v]=a.type.note;
  const x=a.x+a.facing*(u-.5)*a.size+drift*t*a.depth+Math.sin(t*5+wiggle)*7*t*a.depth;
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
 const frame=STREET_PLAY_FRAMES[Math.floor((now+a.phase)/a.frameMs)%STREET_PLAY_FRAMES.length];
 const fw=art.naturalWidth/3,fh=art.naturalHeight/2;
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 // Top row only. The lower phone-shuffle row remains available for Bad
 // Apple's future transformation, but no civilian can be hit in this pass.
 ctx.drawImage(art,frame*fw,0,fw,fh,-a.size/2,-a.size*.97,a.size,a.size);
 ctx.restore();
 drawStreetMusicianNotes(a,now);
}
