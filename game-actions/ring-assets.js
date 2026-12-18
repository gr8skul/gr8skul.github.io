'use strict';
// Rasterized versions of the existing effects. Multiple resolutions keep
// the original line thickness readable during expansion and on small screens.
const gameRingArt=Object.fromEntries(['white','pink','reward'].map(kind=>{
 const art=new Image();art.src='assets/effects/'+kind+'-ring.png?v=gr8-ring1';return [kind,art];
}));
const gameRingFrames=[
 [16,1428,696,60],[32,1336,696,92],[64,1336,540,156],
 [128,1052,540,284],[256,1052,0,540],[512,0,0,1052]
];
function drawGameRing(context,kind,x,y,radius){
 const art=gameRingArt[kind];
 if(!art.complete||!art.naturalWidth||radius<=0)return;
 const frame=gameRingFrames.reduce((best,f)=>Math.abs(Math.log(radius/f[0]))<Math.abs(Math.log(radius/best[0]))?f:best);
 const [r,sx,sy,size]=frame,diameter=size*radius/r;
 context.drawImage(art,sx,sy,size,size,x-diameter/2,y-diameter/2,diameter,diameter);
}
