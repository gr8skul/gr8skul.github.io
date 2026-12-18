'use strict';
// Opening encounter only. Ordinary assault enemies and the separate boss
// remain unchanged. All persistent encounter data live in mazeWave.
const BAD_APPLE_ENABLED=gameShell.hasAttribute('data-bad-apple-intro');
const BAD_APPLE_SHOP_INDEX=3,BAD_APPLE_LEFT_EDGE=55,INTRO_MUSICIAN_COUNT=7;
const BAD_APPLE_SPRITE_SIZE=138,BAD_APPLE_MAX_HITS=5,BAD_APPLE_BURST_MS=1450;
const badAppleArt=new Image();
badAppleArt.src='assets/characters/rotten-apple/rotten-apple-sprites.png?v=gr8-apple1';
const badAppleBeamArt=new Image(),badAppleZapArt=new Image(),gsPhoneArt=new Image();
badAppleBeamArt.src='assets/effects/apple-spiral-bolt.png?v=gr8-apple2';
badAppleZapArt.src='assets/effects/apple-zap.png?v=gr8-apple2';
gsPhoneArt.src='assets/characters/player/guitarist-phone.png?v=gr8-apple2';
const APPLE_ZAP_MS=390,APPLE_PHONE_DEATH_MS=3100,APPLE_BEAM_SPEED=300;
const APPLE_PHONE_FRAMES=[0,1,2,1];
function badAppleStreetEnabled(){return BAD_APPLE_ENABLED&&mazeActive&&mazeMode===WALK_SELECTION}
function badAppleOpening(){return badAppleStreetEnabled()&&!mazeWave?.appleIntro?.barbieUnlocked}
function badAppleShopX(){
 const [left,,width]=bcbJambs[bcbShopNames.indexOf('electronics')];
 return BAD_APPLE_SHOP_INDEX*BCB_SHOP_WIDTH+(left+width/2)*BCB_SHOP_WIDTH/420;
}
function badAppleMusicianCenter(index){
 // Seven introductions end before the electronics storefront boundary; the
 // new randomized group begins precisely at the electronics shop door.
 return index<INTRO_MUSICIAN_COUNT?225+275*index:badAppleShopX()+275*(index-INTRO_MUSICIAN_COUNT);
}
function badAppleMusicianIndex(worldX){
 return worldX<badAppleShopX()?Math.max(0,Math.min(INTRO_MUSICIAN_COUNT-1,Math.floor((worldX-225)/275))):INTRO_MUSICIAN_COUNT+Math.floor((worldX-badAppleShopX())/275);
}
function badAppleIntroRemaining(){
 let remaining=0;
 for(let i=0;i<INTRO_MUSICIAN_COUNT;i++)if(mazeWave?.musicianStates?.[i]?.phone!==false)remaining++;
 return remaining;
}
function badAppleUnrestoredCount(){
 // The infinite street starts the first seven in phone mode; all later
 // slots are musicians by default. Every infection is saved by world slot,
 // so retreating or scrolling an infected child offscreen cannot unlock him.
 let remaining=badAppleIntroRemaining();
 for(const [index,state] of Object.entries(mazeWave?.musicianStates||{})){
  if(Number(index)>=INTRO_MUSICIAN_COUNT&&state?.phone===true)remaining++;
 }
 return remaining;
}
function badAppleIntroComplete(){
 if(!badAppleOpening()||!mazeWave?.appleIntro)return false;
 const s=mazeWave.appleIntro;
 // Latch completion. Once Bad Apple emerges, later infections must not
 // close the street again or reset his entrance animation.
 if(!s.introComplete&&badAppleIntroRemaining()===0)s.introComplete=true;
 return !!s.introComplete;
}
function badAppleIntroGateX(){
 return badAppleOpening()&&!badAppleIntroComplete()?badAppleShopX()-150:Infinity;
}
function drawBadAppleIntroHint(){
 const gate=badAppleIntroGateX();
 if(!Number.isFinite(gate)||hero.x+mazeDot.scroll<gate-95)return;
 const remaining=badAppleIntroRemaining();
 if(!remaining)return;
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 17px system-ui';ctx.lineJoin='round';ctx.lineWidth=4;
 ctx.strokeStyle='#30221e';ctx.fillStyle='#fff0b9';
 const message='Restore '+remaining+' more musician'+(remaining===1?'':'s');
 ctx.strokeText(message,W/2,BCB_SHOP_HEIGHT-16);
 ctx.fillText(message,W/2,BCB_SHOP_HEIGHT-16);ctx.restore();
}
function beginBadAppleOpening(now){
 mazeWave.appleIntro={start:now,doorStart:null,apple:null,shots:[],zaps:[],barbieUnlocked:false,introComplete:false,hits:0,defeated:false};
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
 s.shots??=[];s.zaps??=[];
 s.zaps=s.zaps.filter(z=>now-z.start<APPLE_ZAP_MS);
 if(s.burst&&now-s.burst.start>=BAD_APPLE_BURST_MS)delete s.burst;
 // Defeat is permanent for this run, including after saving/resuming.
 if(s.defeated)return;
 const doorX=badAppleShopX(),heroWorld=hero.x+mazeDot.scroll;
 // Old saves may contain proximity-reveal data. The camera now reveals
 // the existing cast on its own, including when walking backwards.
 delete s.revealThrough;delete s.revealedThrough;delete s.revealAt;
 // Both conditions must be met: restore all seven of the first crew,
 // and reach the electronics doorway. Seeing the shop is not enough.
 if(s.doorStart==null&&badAppleIntroComplete()&&heroWorld>=doorX-150)s.doorStart=now;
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
  const healthy=performers.filter(p=>!p.phone);
  healthy.sort((p,q)=>Math.hypot(p.x-center.x,p.feet-p.size*.48-center.y)-Math.hypot(q.x-center.x,q.feet-q.size*.48-center.y));
  const nearest=healthy[0];
  const nearestCenter=nearest?musicianBodyCenter(nearest):null;
  const range=nearestCenter?Math.hypot(nearestCenter.x-center.x,nearestCenter.y-center.y):Infinity;
  const gsRange=Math.hypot(hero.x-center.x,streetY(hero)-center.y);
  const canShootMusician=!!nearest&&range<=360&&heroDistance<=W*.9;
  const canShootHero=gsRange<=410&&!playerDead;
  if(a.fireAt!=null&&now>=a.fireAt){
   const atHero=a.targetKind==='hero';
   const target=atHero?null:streetMusicianAt(mazeWave.musicianSeed,a.targetIndex,now,mazeDot.scroll);
   if(atHero||!target.phone){
    const end=atHero?{x:hero.x,y:streetY(hero)}:musicianBodyCenter(target);
    a.facing=end.x+mazeDot.scroll<a.worldX?-1:1;
    const origin=badAppleWandPoint(badAppleView(now));
    const dx=end.x+mazeDot.scroll-origin.worldX,dy=end.y-origin.y,distance=Math.max(1,Math.hypot(dx,dy));
    s.shots.push({kind:atHero?'hero':'musician',worldX:origin.worldX,y:origin.y,startDepth:depth,depth,
     angle:Math.atan2(dy,dx),dx:dx/distance,dy:dy/distance,travel:0,targetDepth:atHero?streetDepth(hero):target.depth,
     index:target?.index,seed:mazeWave.musicianSeed,distance,start:now});
    a.attackUntil=Math.max(a.attackUntil,now+170);
   }
   delete a.fireAt;
  }
  if(now>=(a.attackUntil||0)&&a.fireAt==null){
   if((canShootMusician||canShootHero)&&now>=a.nextAttackAt){
    // Alternate targets when both are in range. GS gets a straight,
    // dodgeable shot; musicians keep their established guided shots.
    const atHero=canShootHero&&(!canShootMusician||a.nextTargetHero===true);
    a.targetKind=atHero?'hero':'musician';a.nextTargetHero=!atHero;
    a.facing=(atHero?heroWorld:nearest.worldX)<a.worldX?-1:1;
    a.targetIndex=atHero?null:nearest.index;a.fireAt=now+240;a.attackUntil=now+520;a.nextAttackAt=now+1550;
   }else if(!canShootMusician&&!canShootHero){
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
 // Both shots are stored in world coordinates. Hero shots are aimed
 // once and can miss. Guided musician shots retain their earlier behavior.
 for(let i=s.shots.length-1;i>=0;i--){
  const shot=s.shots[i];
  if(shot.seed!==mazeWave.musicianSeed||now-shot.start>6500){s.shots.splice(i,1);continue}
  const step=APPLE_BEAM_SPEED*dt;
  if(shot.kind==='hero'){
   const startX=shot.worldX,startY=shot.y;
   shot.worldX+=shot.dx*step;shot.y+=shot.dy*step;shot.travel+=step;
   const progress=Math.min(1,shot.travel/shot.distance);
   shot.depth=shot.startDepth+(shot.targetDepth-shot.startDepth)*progress;
   const gsDepth=streetDepth(hero),radius=6*shot.depth;
   const hit=openingSegmentHit(startX-mazeDot.scroll,startY,shot.worldX-mazeDot.scroll,shot.y,
    hero.x,streetY(hero),22*gsDepth+radius,61*gsDepth+radius);
   if(hit<Infinity){
    s.shots.splice(i,1);
    damageGsWithApple(now);
    if(playerDead)return;
    continue;
   }
   if(shot.travel>Math.max(shot.distance+650,950)||shot.y<-90||shot.y>H+90||shot.worldX<-100)s.shots.splice(i,1);
   continue;
  }
  // The original saves' in-flight stars have no kind; render/advance
  // them as musician-directed energy beams without losing their target.
  const target=streetMusicianAt(shot.seed,shot.index,now,mazeDot.scroll);
  if(target.phone){s.shots.splice(i,1);continue}
  const p=musicianBodyCenter(target),dx=p.x+mazeDot.scroll-shot.worldX,dy=p.y-shot.y,d=Math.hypot(dx,dy);
  const progress=1-Math.min(1,d/shot.distance);
  shot.depth=shot.startDepth+(target.depth-shot.startDepth)*progress;
  if(d<=step+9*target.depth){
   if(setStreetMusicianPhone(target,true,now))addAppleZap(target.worldX,p.y,target.depth,target.size*1.1,now);
   s.shots.splice(i,1);continue;
  }
  shot.angle=Math.atan2(dy,dx);shot.worldX+=dx/d*step;shot.y+=dy/d*step;
 }
}
function addAppleZap(worldX,y,depth,size,now){
 const s=mazeWave.appleIntro;(s.zaps??=[]).push({worldX,y,depth,size,start:now});
}
function damageGsWithApple(now){
 if(playerDead||now<nextDamageAt)return false;
 const s=mazeWave.appleIntro,depth=streetDepth(hero),feet=streetFeet(hero);
 addAppleZap(hero.x+mazeDot.scroll,streetY(hero),depth,frameHeight*SPRITE_SCALE*arenaHeroScale()*depth*.95,now);
 loseJoy();hurtUntil=now+850;nextDamageAt=now+1050;updateLifeDisplay();
 if(life>0)return true;
 const apple=s.apple;
 const facing=hero.x<W*.2?1:hero.x>W*.8?-1:hero.x+mazeDot.scroll<(apple?.worldX??Infinity)?-1:1;
 s.gsPhone={worldX:hero.x+mazeDot.scroll,feet,depth,facing,start:now};
 s.shots.length=0;notes.length=0;
 killPlayer(now,'badapple');
 // Substitute the specific phone-zombie finale for generic debris.
 playerFragments.length=0;
 return true;
}
function badAppleZombieView(now){
 if(!playerDead||playerDeathCause!=='badapple'||!badAppleOpening())return null;
 const z=mazeWave.appleIntro?.gsPhone;if(!z)return null;
 const t=Math.max(0,now-z.start-170),frameMs=260;
 const size=frameHeight*SPRITE_SCALE*arenaHeroScale()*z.depth*1.04;
 const stride=size*.17,stepSpeed=stride/(4*frameMs);
 const worldX=Math.max(BAD_APPLE_LEFT_EDGE,Math.min(mazeDot.scroll+W-40,z.worldX+z.facing*t*stepSpeed));
 return {...z,worldX,x:worldX-mazeDot.scroll,size,frame:APPLE_PHONE_FRAMES[Math.floor(t/frameMs)%4]};
}
function drawBadAppleZombie(z){
 if(!gsPhoneArt.complete||!gsPhoneArt.naturalWidth)return;
 drawBadAppleShadow(z);
 const fw=gsPhoneArt.naturalWidth/3,fh=gsPhoneArt.naturalHeight;
 ctx.save();ctx.translate(z.x,z.feet);ctx.scale(z.facing,1);
 ctx.drawImage(gsPhoneArt,z.frame*fw,0,fw,fh,-z.size/2,-z.size*.965,z.size,z.size);ctx.restore();
}
// Extend only this opening's death sequence; every existing death cause
// (and the separately loaded Diddler/Assault) keeps its original timing.
const badAppleOriginalDeathUpdate=updatePlayerDeath;
updatePlayerDeath=function(dt,now){
 if(playerDead&&playerDeathCause==='badapple'){
  if(now-playerDeathAt>=APPLE_PHONE_DEATH_MS)showGameMenu('Game over',levelSelection(freePlay,roundNumber),true);
  return;
 }
 return badAppleOriginalDeathUpdate(dt,now);
};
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
 if(now<(a.blockedUntil||0)){ctx.shadowColor='#c0ff4b';ctx.shadowBlur=18*a.depth}
 ctx.drawImage(badAppleArt,a.frame%3*fw,Math.floor(a.frame/3)*fh,fw,fh,-a.size/2,-a.size*.93,a.size,a.size);
 ctx.restore();
 if(now<(a.blockedLabelUntil||0)){
  const remaining=badAppleUnrestoredCount();
  if(remaining){
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 15px system-ui';
   ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle='#251c27';ctx.fillStyle='#e1ffa5';
   const label='Restore '+remaining+' musician'+(remaining===1?'':'s');
   const x=Math.max(92,Math.min(W-92,a.x)),y=Math.max(18,a.feet-a.size-12);
   ctx.strokeText(label,x,y);ctx.fillText(label,x,y);ctx.restore();
  }
 }
}
function drawBadAppleShots(now){
 if(!badAppleOpening()||!badAppleBeamArt.complete||!badAppleBeamArt.naturalWidth)return;
 const fw=badAppleBeamArt.naturalWidth/3,fh=badAppleBeamArt.naturalHeight;
 for(const shot of mazeWave.appleIntro?.shots||[]){
  const x=shot.worldX-mazeDot.scroll,w=78*shot.depth,h=w*fh/fw;
  if(x<-w||x>W+w)continue;
  const phase=Math.floor(Math.max(0,now-shot.start)/75)%3;
  ctx.save();ctx.translate(x,shot.y);ctx.rotate(shot.angle);
  ctx.globalAlpha=.60;ctx.shadowColor='#bfff47';ctx.shadowBlur=19*shot.depth;
  // The coil phases, not a rotated star, create the spiraling beam.
  ctx.drawImage(badAppleBeamArt,phase*fw,0,fw,fh,-w*.82,-h/2,w,h);
  ctx.restore();
 }
}
function drawBadAppleBurst(now){
 const b=mazeWave?.appleIntro?.burst;
 if(!badAppleOpening()||!b)return;
 const t=(now-b.start)/1000;if(t<0||t>=BAD_APPLE_BURST_MS/1000)return;
 const x=b.worldX-mazeDot.scroll,y=b.y,depth=b.depth,size=b.size;
 const fade=Math.min(1,(BAD_APPLE_BURST_MS/1000-t)/.5);
 const random=musicianRandom(b.seed);
 ctx.save();
 if(t<.35){
  const radius=(24+180*Math.sqrt(t))*depth;
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'rgba(255,255,236,1)');glow.addColorStop(.38,'rgba(255,219,95,.84)');glow.addColorStop(1,'rgba(255,194,56,0)');
  ctx.globalAlpha=1-t/.35;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
 }
 // Toss the actual apple PNG into a burst of rotating sprite fragments.
 if(badAppleArt.complete&&badAppleArt.naturalWidth){
  const fw=badAppleArt.naturalWidth/3,fh=badAppleArt.naturalHeight/2,cols=6,rows=6;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const ox=(col+.5-cols/2)*size/cols,oy=(row+.5-rows/2)*size/rows;
   const angle=Math.atan2(oy,ox)+(random()-.5)*.6,speed=(85+random()*135)*depth,spin=(random()-.5)*10;
   ctx.save();ctx.globalAlpha=fade;ctx.translate(x+b.facing*ox+Math.cos(angle)*speed*t,y+oy+Math.sin(angle)*speed*t+90*t*t*depth);
   ctx.rotate(spin*t);ctx.scale(b.facing,1);
   ctx.drawImage(badAppleArt,2*fw+col*fw/cols,fh+row*fh/rows,fw/cols,fh/rows,-size/cols/2,-size/rows/2,size/cols,size/rows);
   ctx.restore();
  }
 }
 // Golden-note confetti uses the game's existing eighth/sixteenth PNGs.
 for(let i=0;i<84;i++){
  const sprite=noteSprites[3+Math.floor(random()*2)],angle=random()*Math.PI*2,speed=(65+random()*210)*depth;
  const h=(8+random()*13)*depth,spin=(random()-.5)*8;
  if(!sprite?.complete||!sprite.naturalWidth)continue;
  const w=h*sprite.naturalWidth/sprite.naturalHeight;
  ctx.save();ctx.globalAlpha=fade*.92;ctx.shadowColor='#ffe394';ctx.shadowBlur=5*depth;
  ctx.translate(x+Math.cos(angle)*speed*t,y+Math.sin(angle)*speed*t+45*t*t*depth);ctx.rotate(spin*t);
  ctx.drawImage(sprite,-w/2,-h/2,w,h);ctx.restore();
 }
 ctx.restore();
}
function drawBadAppleZaps(now){
 drawBadAppleBurst(now);
 if(!badAppleOpening()||!badAppleZapArt.complete||!badAppleZapArt.naturalWidth)return;
 for(const z of mazeWave.appleIntro?.zaps||[]){
  const t=(now-z.start)/APPLE_ZAP_MS;if(t<0||t>=1)continue;
  const size=z.size*(.7+.48*Math.sin(t*Math.PI/2));
  const x=z.worldX-mazeDot.scroll;
  ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2.1);
  ctx.shadowColor='#aaff27';ctx.shadowBlur=10*z.depth;
  ctx.drawImage(badAppleZapArt,x-size/2,z.y-size/2,size,size);ctx.restore();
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
 const s=mazeWave?.appleIntro,a=s?.apple;
 if(!badAppleOpening()||!a||s.defeated)return false;
 // Check at the actual impact, including guided whole notes. A new
 // infection between launch and impact immediately makes him invulnerable.
 if(badAppleUnrestoredCount()>0){
  a.blockedUntil=now+220;a.blockedLabelUntil=now+1800;
  const view=badAppleView(now),p=badAppleCenter(view);
  addAppleZap(a.worldX,p.y,view.depth,view.size*.52,now);
  return false;
 }
 a.hitUntil=now+160;
 s.hits=(s.hits||0)+1;
 if(s.hits>=BAD_APPLE_MAX_HITS){
  const view=badAppleView(now),p=badAppleCenter(view);
  s.hits=BAD_APPLE_MAX_HITS;s.defeated=true;
  s.burst={worldX:a.worldX,y:p.y,depth:view.depth,size:view.size,facing:a.facing,start:now,seed:musicianMix(mazeWave.musicianSeed,Math.floor(now))};
  // Remove the defeated enemy and his remaining projectiles. Do not reset
  // the street, wipe rescue progress, or launch the next story chapter yet.
  s.apple=null;s.shots.length=0;
 }
 return true;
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
