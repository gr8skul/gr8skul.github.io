'use strict';
// Opening encounter only. Ordinary assault enemies and the separate boss
// remain unchanged. All persistent encounter data live in mazeWave.
const BAD_APPLE_ENABLED=gameShell.hasAttribute('data-bad-apple-intro');
const BAD_APPLE_SHOP_INDEX=3,BAD_APPLE_LEFT_EDGE=55;
const BAD_APPLE_SPRITE_SIZE=138;
const badAppleArt=new Image();
badAppleArt.src='assets/characters/rotten-apple/rotten-apple-sprites.png?v=gr8-apple1';
function badAppleStreetEnabled(){return BAD_APPLE_ENABLED&&mazeActive&&mazeMode===WALK_SELECTION}
function badAppleOpening(){return badAppleStreetEnabled()&&!mazeWave?.appleIntro?.barbieUnlocked}
function badAppleShopX(){
 const [left,,width]=bcbJambs[bcbShopNames.indexOf('electronics')];
 return BAD_APPLE_SHOP_INDEX*BCB_SHOP_WIDTH+(left+width/2)*BCB_SHOP_WIDTH/420;
}
function badAppleMusicianCenter(index){
 // Seven introductions end before the electronics storefront boundary; the
 // new randomized group begins precisely at the electronics shop door.
 return index<7?225+275*index:badAppleShopX()+275*(index-7);
}
function badAppleMusicianIndex(worldX){
 return worldX<badAppleShopX()?Math.max(0,Math.min(6,Math.floor((worldX-225)/275))):7+Math.floor((worldX-badAppleShopX())/275);
}
function beginBadAppleOpening(now){
 mazeWave.appleIntro={start:now,doorStart:null,apple:null,shots:[],barbieUnlocked:false,revealedThrough:0,revealAt:{0:now}};
 mazeWave.musicianSeed=Math.floor(Math.random()*4294967296);
 mazeWave.musicianStates={};
 musicianRewardClouds.clear();
 // The camera still uses mazeDot; the absent character has no rendering,
 // collision, walking, rescue, or bonus behavior.
 mazeDot.walking=false;
 hero.x=BAD_APPLE_LEFT_EDGE;hero.y=bcbWalkY();setFacing(1,0);
}
function badAppleDoorEvent(index,now){
 const start=mazeWave?.appleIntro?.doorStart;
 return badAppleOpening()&&index===BAD_APPLE_SHOP_INDEX&&start!=null&&now-start<1100?{index,start}:null;
}
function badAppleDepth(feet){return streetScaleAt((feet-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false)}
function badAppleView(now){
 const a=mazeWave?.appleIntro?.apple;
 if(!badAppleOpening()||!a)return null;
 const depth=badAppleDepth(a.feet),size=BAD_APPLE_SPRITE_SIZE*depth;
 const frame=now<(a.hitUntil||0)?5:now<(a.attackUntil||0)?4:a.walking?Math.floor(a.walkClock/150)%4:1;
 return {...a,x:a.worldX-mazeDot.scroll,depth,size,frame};
}
function badAppleCenter(a){return {x:a.x-a.facing*.05*a.size,y:a.feet-.48*a.size}}
function badAppleWandPoint(a){return {worldX:a.worldX+a.facing*.35*a.size,y:a.feet-.59*a.size}}
function updateBadAppleOpening(dt,now){
 if(!badAppleOpening())return;
 const s=mazeWave.appleIntro??={start:now,doorStart:null,apple:null,shots:[],barbieUnlocked:false};
 s.shots??=[];
 const doorX=badAppleShopX(),heroWorld=hero.x+mazeDot.scroll;
 // Reveal the next member only as GS advances, regardless of screen
 // width. Returning left keeps every discovered performer in place.
 let revealThrough=badAppleMusicianIndex(heroWorld+240);
 if(heroWorld<doorX-150)revealThrough=Math.min(revealThrough,6);
 s.revealAt??={};
 for(let i=(s.revealedThrough??-1)+1;i<=revealThrough;i++)s.revealAt[i]=now;
 s.revealedThrough=Math.max(s.revealedThrough??-1,revealThrough);
 for(const [i,at] of Object.entries(s.revealAt))if(now-at>=380)delete s.revealAt[i];
 // Merely seeing the shop does not trigger an attack. GS must arrive.
 if(s.doorStart==null&&heroWorld>=doorX-150)s.doorStart=now;
 if(s.doorStart==null)return;
 if(!s.apple&&now-s.doorStart>=390)s.apple={worldX:doorX,feet:BCB_SHOP_HEIGHT,facing:heroWorld<doorX?-1:1,
  enterAt:now,walkClock:0,walking:true,nextAttackAt:now+950,hitUntil:0};
 const a=s.apple;
 if(!a)return;
 const depth=badAppleDepth(a.feet);
 const performers=visibleStreetMusicians(now);
 if(now-a.enterAt<650){
  a.feet=BCB_SHOP_HEIGHT+34*Math.min(1,(now-a.enterAt)/650);
  a.walkClock+=dt*1000;a.walking=true;
 }else{
  a.walking=false;
  const center=badAppleCenter(badAppleView(now));
  const heroDistance=Math.abs(a.worldX-heroWorld);
  const healthy=performers.filter(p=>!p.phone&&(p.revealAlpha??1)>.8);
  healthy.sort((p,q)=>Math.hypot(p.x-center.x,p.feet-p.size*.48-center.y)-Math.hypot(q.x-center.x,q.feet-q.size*.48-center.y));
  const nearest=healthy[0];
  const nearestCenter=nearest?musicianBodyCenter(nearest):null;
  const range=nearestCenter?Math.hypot(nearestCenter.x-center.x,nearestCenter.y-center.y):Infinity;
  if(a.fireAt!=null&&now>=a.fireAt&&now>=a.hitUntil){
   const target=streetMusicianAt(mazeWave.musicianSeed,a.targetIndex,now,mazeDot.scroll);
   if(!target.phone){
    const view=badAppleView(now),origin=badAppleWandPoint(view),end=musicianBodyCenter(target);
    s.shots.push({worldX:origin.worldX,y:origin.y,startDepth:depth,depth,angle:0,
     index:target.index,seed:target.seed,distance:Math.max(1,Math.hypot(end.x+mazeDot.scroll-origin.worldX,end.y-origin.y)),start:now});
    a.attackUntil=Math.max(a.attackUntil,now+170);
   }
   delete a.fireAt;
  }
  if(now>=(a.attackUntil||0)&&a.fireAt==null&&now>=a.hitUntil){
   if(nearest&&range<=360&&heroDistance<=W*.9&&now>=a.nextAttackAt){
    a.facing=nearest.worldX<a.worldX?-1:1;
    a.targetIndex=nearest.index;a.fireAt=now+240;a.attackUntil=now+520;a.nextAttackAt=now+1550;
   }else if(range>360||heroDistance>W*.9||!nearest){
    // The Apple roams toward musicians and follows the scrolling scene
    // on foot rather than teleporting when GS advances or doubles back.
    const pursue=nearest&&heroDistance<=W*.9;
    const goal=pursue?nearest.worldX:heroWorld+Math.min(150,W*.2);
    const offset=goal-a.worldX;
    const dy=(pursue?Math.max(BCB_SHOP_HEIGHT+34,Math.min(H-18,nearest.feet)):BCB_SHOP_HEIGHT+40)-a.feet;
    const d=Math.hypot(offset,dy),speed=(heroDistance>W*.9?240:92)*depth;
    if(d>12){
     const step=Math.min(d,dt*speed);
     a.worldX=Math.max(BAD_APPLE_LEFT_EDGE,a.worldX+offset/d*step);a.feet+=dy/d*step;
     if(Math.abs(offset)>2)a.facing=offset>0?1:-1;
     a.walkClock+=step/Math.max(1,depth)*1000/92;a.walking=true;
    }
   }
  }
 }
 // The magic projectile lives in world space, and grows/shrinks as it
 // flies from the wand toward its musician. Only the target is converted.
 for(let i=s.shots.length-1;i>=0;i--){
  const shot=s.shots[i];
  if(shot.seed!==mazeWave.musicianSeed||now-shot.start>6500){s.shots.splice(i,1);continue}
  const target=streetMusicianAt(shot.seed,shot.index,now,mazeDot.scroll);
  if(target.phone){s.shots.splice(i,1);continue}
  const p=musicianBodyCenter(target),dx=p.x+mazeDot.scroll-shot.worldX,dy=p.y-shot.y,d=Math.hypot(dx,dy);
  const step=300*dt;
  const progress=1-Math.min(1,d/shot.distance);
  shot.depth=shot.startDepth+(target.depth-shot.startDepth)*progress;
  if(d<=step+9*target.depth){
   setStreetMusicianPhone(target,true,now);
   s.shots.splice(i,1);continue;
  }
  shot.angle=Math.atan2(dy,dx);shot.worldX+=dx/d*step;shot.y+=dy/d*step;
 }
}
function drawBadAppleShadow(a){
 if(!badAppleArt.complete||!badAppleArt.naturalWidth)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.36)';
 ctx.beginPath();ctx.ellipse(a.x,a.feet,a.size*.27,5.8*a.depth,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawBadApple(a,now){
 if(!badAppleArt.complete||!badAppleArt.naturalWidth)return;
 const fw=badAppleArt.naturalWidth/3,fh=badAppleArt.naturalHeight/2;
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 ctx.globalAlpha=Math.min(1,Math.max(0,(now-a.enterAt)/180));
 ctx.drawImage(badAppleArt,a.frame%3*fw,Math.floor(a.frame/3)*fh,fw,fh,-a.size/2,-a.size*.93,a.size,a.size);
 ctx.restore();
}
function drawBadAppleShots(now){
 if(!badAppleOpening()||!badAppleArt.complete||!badAppleArt.naturalWidth)return;
 for(const shot of mazeWave.appleIntro?.shots||[]){
  const x=shot.worldX-mazeDot.scroll,size=37*shot.depth;
  if(x<-size||x>W+size)continue;
  // The original attack PNG contains the wand's glowing purple/gold star.
  // Draw that exact part of the art, not a procedural projectile shape.
  ctx.save();ctx.translate(x,shot.y);ctx.rotate(shot.angle);
  ctx.shadowColor='#ad43ff';ctx.shadowBlur=8*shot.depth;
  ctx.drawImage(badAppleArt,884,638,133,122,-size/2,-size/2,size,size);
  ctx.restore();
 }
}
function openingSegmentHit(startX,startY,endX,endY,x,y,rx,ry){
 // Earliest contact along the note segment with a depth-scaled ellipse.
 const ax=(startX-x)/rx,ay=(startY-y)/ry,dx=(endX-startX)/rx,dy=(endY-startY)/ry;
 const c=ax*ax+ay*ay-1;if(c<=0)return 0;
 const a=dx*dx+dy*dy;if(!a)return Infinity;
 const b=2*(ax*dx+ay*dy),disc=b*b-4*a*c;
 if(disc<0)return Infinity;
 const t=(-b-Math.sqrt(disc))/(2*a);
 return t>=0&&t<=1?t:Infinity;
}
function showBadAppleHit(now){
 const a=mazeWave.appleIntro?.apple;if(a)a.hitUntil=now+160;
}
function resolveOpeningNoteHit(n,startX,startY,now){
 if(!badAppleOpening())return false;
 let chosen=null,best=Infinity;
 for(const a of visibleStreetMusicians(now)){
  if(!a.phone)continue;
  const p=musicianBodyCenter(a),r=(n.contactRadius||0)*.55;
  const t=openingSegmentHit(startX,startY,n.x,n.y,p.x,p.y,.23*a.size+r,.38*a.size+r);
  if(t<best){chosen=a;best=t}
 }
 const apple=badAppleView(now);
 if(apple&&now-apple.enterAt>=180){
  const p=badAppleCenter(apple),r=(n.contactRadius||0)*.55;
  const t=openingSegmentHit(startX,startY,n.x,n.y,p.x,p.y,.29*apple.size+r,.40*apple.size+r);
  if(t<best){showBadAppleHit(now);return true}
 }
 if(chosen){setStreetMusicianPhone(chosen,false,now);return true}
 return false;
}
function selectBadAppleTarget(point,now){
 if(!badAppleOpening()||!point?.mouse||!matchMedia('(pointer:fine) and (hover:hover)').matches)return false;
 const a=badAppleView(now);if(!a||now-a.enterAt<180)return false;
 const p=badAppleCenter(a);
 return Math.hypot((point.x-p.x)/(.29*a.size),(point.y-p.y)/(.40*a.size))<=1;
}
function advanceBadAppleLock(n,dt,now){
 const a=badAppleView(now);
 if(!a)return true;
 const p=badAppleCenter(a),dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 if(d<=step+10*a.depth){showBadAppleHit(now);return true}
 n.dx=dx/d;n.dy=dy/d;n.x+=n.dx*step;n.y+=n.dy*step;
 return false;
}
