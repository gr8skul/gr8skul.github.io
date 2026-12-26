'use strict';
// Opening encounter only. Ordinary assault enemies and the separate boss
// remain unchanged. All persistent encounter data live in mazeWave.
const BAD_APPLE_ENABLED=gameShell.hasAttribute('data-bad-apple-intro');
const BAD_APPLE_SHOP_INDEX=0,BAD_APPLE_LEFT_EDGE=55,INTRO_MUSICIAN_COUNT=7,APPLE_ARENA_FIRST=7,APPLE_ARENA_LAST=14;
const BAD_APPLE_SPRITE_SIZE=138,BAD_APPLE_MAX_HITS=5,BAD_APPLE_BURST_MS=1450;
const badAppleArt=new Image();
badAppleArt.src='assets/characters/rotten-apple/rotten-apple-sprites.png?v=gr8-apple1';
const badApplePunchArt=new Image(),badAppleHealthArt=new Image(),badAppleHealthFrameArt=new Image();
badApplePunchArt.src='assets/characters/rotten-apple/rotten-apple-punch.png?v=gr8-apple-punch1';
badAppleHealthArt.src='assets/ui/bad-apple-health.png?v=gr8-apple-punch1';
badAppleHealthFrameArt.src='assets/ui/bad-apple-health-frame.png?v=gr8-apple-punch1';
// The fist is telegraphed, lands once, and retracts before he can swing again.
const APPLE_PUNCH_WINDUP=240,APPLE_PUNCH_STRIKE=150,APPLE_PUNCH_RECOVERY=310,APPLE_PUNCH_INTERVAL=1450;
const APPLE_HIT_RECOIL_MS=300,APPLE_HIT_RECOIL_DISTANCE=64,APPLE_HIT_SHOT_DELAY=850;
const APPLE_BLOCK_RECOIL_MS=165,APPLE_BLOCK_RECOIL_DISTANCE=24,APPLE_BLOCK_SHOT_DELAY=215;
// Slow only active arena locomotion; leave recoil, entrance, retreat and weapon timing intact.
const APPLE_MOVE_SCALE=.75,APPLE_DODGE_SPEED=260*APPLE_MOVE_SCALE,APPLE_DODGE_TRAVEL=APPLE_DODGE_SPEED*.23;
const badAppleBeamArt=new Image(),badAppleBeamAltArt=new Image(),badAppleZapArt=new Image(),gsPhoneArt=new Image();
badAppleBeamArt.src='assets/effects/apple-flaming-phone.png?v=gr8-phone-flame1';
badAppleBeamAltArt.src='assets/effects/apple-flaming-phone-2.png?v=gr8-factory-eruption1';
badAppleZapArt.src='assets/effects/apple-zap.png?v=gr8-apple2';
gsPhoneArt.src='assets/characters/player/guitarist-phone.png?v=gr8-apple2';
const victoryEntranceArt=new Image(),victoryKissArt=new Image(),victoryLogoArt=new Image();
victoryLogoArt.src='assets/title-text/my-girlfriend-barbie.png';
victoryEntranceArt.src='assets/characters/girl/barbie-victory-entrance.png?v=gr8-barbie1';
victoryKissArt.src='assets/characters/girl/barbie-gs-cheek-kiss.png?v=gr8-barbie1';
const VICTORY_GS_HEIGHT=168,VICTORY_PAIR_ANCHOR_X=323,VICTORY_PAIR_ANCHOR_Y=494;
const VICTORY_PAIR_HEIGHT=484,VICTORY_BARBIE_OFFSET=166;
const VICTORY_KISS_ENDS=[190,380,590,1380,1600,1980];
score.BarbieKiss=0;actionPoints.BarbieKiss=1000;
const APPLE_ZAP_MS=390,APPLE_PHONE_DEATH_MS=3100,APPLE_BEAM_SPEED=325;
const APPLE_PHONE_FRAMES=[0,1,2,1];
function badAppleStreetEnabled(){return BAD_APPLE_ENABLED&&mazeActive&&mazeMode===WALK_SELECTION}
function badAppleOpening(){return badAppleStreetEnabled()&&!mazeWave?.appleIntro?.barbieUnlocked}
function badAppleShopX(){
 const [left,,width]=bcbJambs[bcbShopNames.indexOf('electronics')];
 return BAD_APPLE_SHOP_INDEX*BCB_SHOP_WIDTH+(left+width/2)*BCB_SHOP_WIDTH/420;
}
function badAppleNextShopX(){
 // The next store is still selected by the standard seeded shop shuffle.
 const door=shopDoor(BAD_APPLE_SHOP_INDEX+1);
 return door.x+mazeDot.scroll;
}
function badAppleArenaPlan(width=W){
 // Center the two real doorways, even when the randomly chosen second
 // store has an unusually off-center door (e.g. the record shop).
 const mid=(badAppleShopX()+badAppleNextShopX())/2;
 return {width,scroll:Math.max(0,mid-width/2)};
}
function badAppleArenaLocked(){
 const s=mazeWave?.appleIntro;
 return badAppleOpening()&&!!s?.arena;
}
function badAppleArenaPanning(){
 return badAppleArenaLocked()&&!!mazeWave.appleIntro.pan;
}
function badAppleVictoryActive(){
 return badAppleArenaLocked()&&!!mazeWave.appleIntro.victory;
}
function badAppleControlsLocked(){
 return badAppleArenaPanning()||badAppleVictoryActive();
}
function badAppleZombieGlow(index){
 const s=mazeWave?.appleIntro;
 return badAppleArenaLocked()&&!s.defeated&&index>=APPLE_ARENA_FIRST&&index<APPLE_ARENA_LAST;
}
function badAppleArenaSlot(index){
 if(index<APPLE_ARENA_FIRST||index>=APPLE_ARENA_LAST)return null;
 const {width,scroll}=mazeWave?.appleIntro?.arena||badAppleArenaPlan();
 const i=index-APPLE_ARENA_FIRST,back=i%2===0;
 const margin=Math.min(width*.22,120);
 const x=back?margin+(width-2*margin)*(i/2)/3:width*(.25+(i-1)/2*.25);
 return {center:scroll+x,depth:back?.16+(i%3)*.023:.66+(i%3)*.035,cellHalf:Math.min(52,Math.max(30,width*.045))};
}
function badAppleMusicianCenter(index){
 return badAppleArenaSlot(index)?.center??-10000;
}
function startBadAppleArena(s,now){
 // Ease the camera to the pre-existing group while GS stays in world
 // space. Only begin opening the shop door after the framing settles.
 const arena=badAppleArenaPlan(),from=mazeDot.scroll;
 const distance=Math.abs(arena.scroll-from);
 s.arena=arena;s.massZapDone=false;
 s.pan={from,heroWorld:hero.x+from,elapsed:0,duration:Math.max(.65,Math.min(1.25,.58+distance/730))};
 notes.length=0;
}
function advanceBadApplePan(s,dt,now){
 const pan=s.pan;
 if(!pan)return false;
 pan.elapsed=Math.min(pan.duration,pan.elapsed+Math.max(0,dt));
 const t=pan.elapsed/Math.max(.001,pan.duration),ease=t*t*(3-2*t);
 const oldScroll=mazeDot.scroll;
 mazeDot.scroll=pan.from+(s.arena.scroll-pan.from)*ease;
 mazeDot.x=mazeDot.worldX-mazeDot.scroll;
 hero.x=pan.heroWorld-mazeDot.scroll;hero.phase=0;
 const shift=oldScroll-mazeDot.scroll;
 for(const note of notes)for(const key of ['x','startX','targetX'])if(Number.isFinite(note[key]))note[key]+=shift;
 if(typeof pointAwards!=='undefined')for(const award of pointAwards)award.x+=shift;
 if(t>=1){delete s.pan;s.doorStart=now}
 return true;
}
function resizeBadAppleArena(){
 if(!badAppleArenaLocked())return false;
 const s=mazeWave.appleIntro,old=s.arena,next=badAppleArenaPlan(),ratio=next.width/old.width;
 const project=x=>next.scroll+(x-old.scroll)*ratio;
 if(s.pan){
  const pan=s.pan,remaining=Math.max(.3,pan.duration-pan.elapsed);
  hero.x=Math.max(55,Math.min(W-27,hero.x*ratio));
  mazeDot.scroll=pan.heroWorld-hero.x;mazeDot.x=mazeDot.worldX-mazeDot.scroll;
  s.arena=next;s.pan={from:mazeDot.scroll,heroWorld:pan.heroWorld,elapsed:0,duration:remaining};
  if(typeof pointAwards!=='undefined')for(const award of pointAwards)award.x*=ratio;
  return true;
 }
 // A rotated phone or resized desktop still contains the whole same cast.
 hero.x=Math.max(55,Math.min(W-27,hero.x*ratio));
 for(const note of notes){
  for(const key of ['x','startX','targetX'])if(Number.isFinite(note[key]))note[key]*=ratio;
 }
 for(const a of [s.apple,s.burst,s.gsPhone,...(s.shots||[]),...(s.zaps||[])]){
  if(a&&Number.isFinite(a.worldX))a.worldX=project(a.worldX);
 }
 s.arena=next;mazeDot.scroll=next.scroll;mazeDot.x=mazeDot.worldX-next.scroll;
 if(s.victory){
  const v=s.victory;
  v.heroGoalX=project(v.heroGoalX);
  v.barbieGoalX=v.heroGoalX-victoryBarbieGap(v.heroGoalFeet);
  v.endX=Math.min(next.scroll+W-75,v.heroGoalX+85);
  v.worldX=v.phase==='entry'?badAppleNextShopX():project(v.worldX);
  if(v.phase==='entry')v.facing=v.barbieGoalX>=v.worldX?1:-1;
  if(v.phase==='kiss'){hero.x=v.heroGoalX-next.scroll;v.worldX=v.barbieGoalX}
 }
 for(let i=APPLE_ARENA_FIRST;i<APPLE_ARENA_LAST;i++){
  const state=mazeWave.musicianStates?.[i];
  if(state){
   const slot=badAppleArenaSlot(i),range=slot.cellHalf-14;
   state.x=Math.max(slot.center-range,Math.min(slot.center+range,project(state.x)));
  }
 }
 if(s.apple){
  const bounds=badAppleBounds(s.apple.feet);
  s.apple.worldX=Math.max(mazeDot.scroll+bounds.left,Math.min(mazeDot.scroll+bounds.right,s.apple.worldX));
 }
 if(typeof pointAwards!=='undefined')for(const award of pointAwards)award.x*=ratio;
 return true;
}
function badAppleIntroRemaining(){return badAppleUnrestoredCount()}
function badAppleUnrestoredCount(){
 // There are exactly seven children in the entire game. Their slots and
 // states survive camera travel; no new group counts toward the fight.
 let remaining=0;
 for(let i=APPLE_ARENA_FIRST;i<APPLE_ARENA_LAST;i++){
  if(mazeWave?.musicianStates?.[i]?.phone===true)remaining++;
 }
 return remaining;
}
function badAppleIntroComplete(){
 if(!badAppleOpening()||!mazeWave?.appleIntro)return false;
 const s=mazeWave.appleIntro;
 if(!s.introComplete&&badAppleUnrestoredCount()===0)s.introComplete=true;
 return !!s.introComplete;
}
function badAppleIntroGateX(){
 // GS must be able to reach every child in the locked opening field.
 return Infinity;
}
function beginBadAppleOpening(now){
 // Start in the locked scene with all seven children already zombified.
 // The electronics shop stays closed until the complete crew is rescued.
 mazeWave.appleIntro={start:now,doorStart:null,apple:null,shots:[],zaps:[],barbieUnlocked:false,introComplete:false,directStart:true,hits:0,defeated:false,firstRescueComplete:false};
 mazeWave.musicianSeed=Math.floor(Math.random()*4294967296);
 mazeWave.musicianStates={};
 musicianRewardClouds.clear();
 const s=mazeWave.appleIntro;
 s.arena=badAppleArenaPlan();
 mazeDot.scroll=s.arena.scroll;mazeDot.walking=false;
 mazeDot.x=mazeDot.worldX-mazeDot.scroll;
 hero.x=W*.48;hero.y=bcbWalkY()+92;hero.phase=0;setFacing(-1,0);
 for(const child of visibleStreetMusicians(now))setStreetMusicianPhone(child,true,now);
}
function badAppleDoorEvent(index,now){
 const s=mazeWave?.appleIntro;
 if(!badAppleOpening()||!s)return null;
 if(index===BAD_APPLE_SHOP_INDEX+1&&s.victory){
  const start=s.victory.start,t=now-start;
  return {index,start,openness:Math.max(0,Math.min(1,t/390,(1440-t)/390))};
 }
 if(index!==BAD_APPLE_SHOP_INDEX)return null;
 const r=s.retreat;
 if(r?.doorStart!=null){
  const opening=Math.min(1,(now-r.doorStart)/390);
  const closing=r.insideAt==null?1:1-(now-r.insideAt)/420;
  return {index,start:r.doorStart,openness:Math.max(0,Math.min(opening,closing))};
 }
 const start=s.doorStart;
 return !s.defeated&&start!=null&&now-start<1100?{index,start}:null;
}
function badAppleDepth(feet){return streetScaleAt((feet-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false)}
function badAppleView(now){
 if((typeof gauntletCombat==='function'&&gauntletCombat())||(typeof gauntletPeaceful==='function'&&gauntletPeaceful()))return gauntletAppleView(now);
 const s=mazeWave?.appleIntro,a=s?.apple;
 if(!badAppleOpening()||!a)return null;
 const depth=badAppleDepth(a.feet);
 const r=s.retreat,limp=[0,1,5,2,3,5];
 const inside=r?.enterAt!=null?Math.max(0,Math.min(1,(now-r.enterAt)/480)):0;
 const size=BAD_APPLE_SPRITE_SIZE*depth*(1-.37*inside);
 const frame=r?(now<(a.hitUntil||0)?5:limp[Math.floor(a.walkClock/155)%limp.length]):
  now<(a.hitUntil||0)?5:now<(a.attackUntil||0)?4:a.walking?Math.floor(a.walkClock/150)%4:1;
 const punch=!s.defeated&&a.punch&&now<a.punch.endAt?a.punch:null;
 const punchFrame=punch?(now<punch.strikeAt?0:now<punch.strikeAt+APPLE_PUNCH_STRIKE?1:2):null;
 return {...a,x:a.worldX-mazeDot.scroll,depth,size,frame,punchFrame,retreatAlpha:1-Math.max(0,(inside-.30)/.70)};
}
function badAppleCenter(a){return {x:a.x-a.facing*.05*a.size,y:a.feet-.48*a.size}}
function badAppleWandPoint(a){return {worldX:a.worldX+a.facing*.35*a.size,y:a.feet-.59*a.size}}
function badAppleBounds(feet){
 if(typeof factoryAssaultActive==='function'&&factoryAssaultActive()){
  const edge=Math.min(42,W*.08);return {left:edge,right:W-edge,top:BCB_SHOP_HEIGHT+28,bottom:H-15};
 }
 const margin=BAD_APPLE_SPRITE_SIZE*badAppleDepth(feet)*.47;
 return {left:margin,right:W-margin,top:BCB_SHOP_HEIGHT+24,bottom:H-12};
}
function badAppleStep(a,dx,dy,speed,dt,face=true){
 const b=badAppleBounds(a.feet),x=a.worldX-mazeDot.scroll,y=a.feet;
 if(typeof factoryAssaultActive==='function'&&factoryAssaultActive()&&a.factorySlot!=null){
  const g=gauntletState(),nx=x+dx*speed*dt,ny=y+dy*speed*dt;
  if(!factoryCanStep(a,nx,ny,g))return false;
  const facing=a.facing;factorySetActor(a,nx,ny,dt,g);if(!face)a.facing=facing;
  return Math.hypot(nx-x,ny-y)>.001;
 }
 const nx=Math.max(b.left,Math.min(b.right,x+dx*speed*dt));
 const ny=Math.max(b.top,Math.min(b.bottom,y+dy*speed*dt));
 const distance=Math.hypot(nx-x,ny-y);
 if(distance<.001)return false;
 a.worldX=mazeDot.scroll+nx;a.feet=ny;a.walking=true;
 a.walkClock+=distance/Math.max(.85,badAppleDepth(a.feet))*1000/145;
 if(face&&Math.abs(nx-x)>.25)a.facing=nx>x?1:-1;
 return true;
}
// A real, depth-scaled knockback away from GS, rather than only a pose.
// Near a wall, find a safe sideways retreat instead of clipping the arena.
function beginBadAppleRecoil(a,now,damaging){
 // A deflected follow-up must not shorten an earned hit's recoil.
 if(!damaging&&a.recoil?.damaging&&now<a.hitUntil)return;
 const duration=damaging?APPLE_HIT_RECOIL_MS:APPLE_BLOCK_RECOIL_MS;
 const distance=(damaging?APPLE_HIT_RECOIL_DISTANCE:APPLE_BLOCK_RECOIL_DISTANCE)*badAppleDepth(a.feet);
 const x=a.worldX-mazeDot.scroll,y=a.feet,hx=hero.x,hy=streetFeet(hero);
 const dx=x-hx,dy=y-hy;
 const angle=Math.hypot(dx,dy)>1?Math.atan2(dy,dx):a.facing>0?Math.PI:0;
 const b=badAppleBounds(y);
 let choice=null,best=-Infinity;
 for(const turn of [0,1,-1,2,-2,3,-3]){
  const theta=angle+turn*Math.PI/6,ux=Math.cos(theta),uy=Math.sin(theta);
  const nx=Math.max(b.left,Math.min(b.right,x+ux*distance)),ny=Math.max(b.top,Math.min(b.bottom,y+uy*distance));
  const moved=Math.hypot(nx-x,ny-y);
  const value=Math.hypot(nx-hx,ny-hy)+moved*.06;
  if(value>best){best=value;choice={dx:ux,dy:uy}}
 }
 a.recoil={...choice,start:now,duration,distance,progress:0,damaging};
 a.hitUntil=now+duration;a.walking=false;
 delete a.evade;delete a.stalkUntil;
 const punched=!!a.punch;delete a.punch;
 if(damaging){
  // Cancel the wand tell; already airborne hero bolts continue normally.
  delete a.fireAt;delete a.targetKind;delete a.targetIndex;
  a.attackUntil=a.hitUntil;
  a.nextAttackAt=Math.max(now+APPLE_HIT_SHOT_DELAY,(a.nextAttackAt||now)+350);
  a.nextPunchAt=Math.max(a.nextPunchAt||0,now+APPLE_HIT_SHOT_DELAY);
 }else{
  // Shielded notes still stagger him and delay a shot, but the short
  // delay is below the fastest note cadence so he cannot be stun-locked.
  if(punched)a.attackUntil=a.hitUntil;
  if(a.fireAt!=null){
   a.fireAt=Math.max(a.fireAt,now+APPLE_BLOCK_SHOT_DELAY,Math.min(a.fireAt+90,now+225));
   a.attackUntil=Math.max(a.attackUntil||0,a.fireAt+230);
  }
  a.nextAttackAt=Math.max(now+APPLE_BLOCK_SHOT_DELAY,(a.nextAttackAt||now)+90);
  a.nextPunchAt=Math.max(a.nextPunchAt||0,now+350);
 }
}
function advanceBadAppleRecoil(a,now){
 const r=a.recoil;
 if(!r)return false;
 const t=Math.max(0,Math.min(1,(now-r.start)/r.duration)),ease=1-(1-t)**2;
 const step=Math.max(0,r.distance*(ease-(r.progress||0)));
 if(step){
  badAppleStep(a,r.dx,r.dy,step,1,false);
  // The projected sprite changes width as its feet move toward the camera.
  if(!(typeof factoryAssaultActive==='function'&&factoryAssaultActive())){
   const b=badAppleBounds(a.feet);
   a.worldX=mazeDot.scroll+Math.max(b.left,Math.min(b.right,a.worldX-mazeDot.scroll));
  }
 }
 r.progress=ease;a.walking=false;
 if(t>=1){delete a.recoil;return false}
 return true;
}
function dodgeBadApple(a,dt,now,stepAllowed=null){
 // Same incoming-line prediction / perpendicular sidestep strategy as
 // mazeDodge, with a clear recovery window and the Apple arena's foot bounds.
 // A precise homing whole note must still be impossible to dodge.
 if(a.fireAt!=null||now<(a.attackUntil||0)||now<(a.hitUntil||0)){delete a.evade;return false}
 if(now>=(a.evadeAgain||0)){
  const view=badAppleView(now);if(!view)return false;
  const gauntlet=typeof gauntletCombat==='function'&&gauntletCombat();
  const p=badAppleCenter(view),threats=[];
  for(const note of notes){
   if(note.appleLock||note.homing||note.musicianRestore)continue;
   const dx=p.x-note.x,dy=p.y-note.y,ahead=dx*note.dx+dy*note.dy,side=dy*note.dx-dx*note.dy;
   if(ahead<30||ahead>(gauntlet?245:235)||Math.abs(side)>view.size*.48+(note.contactRadius||0))continue;
   if(gauntlet&&Number.isFinite(note.targetX)&&Math.hypot(note.targetX-note.x,note.targetY-note.y)<ahead-30)continue;
   threats.push({note,ahead,side});
  }
  threats.sort((a,b)=>a.ahead-b.ahead);
  if(threats.length){
   const n=threats[0].note,heading=Math.atan2(n.dy,n.dx),b=badAppleBounds(a.feet),x=a.worldX-mazeDot.scroll;
   let best=0,choice=null;
   for(const turn of [2,-2,1,-1,3,-3]){
    const angle=heading+turn*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle),tx=x+dx*APPLE_DODGE_TRAVEL,ty=a.feet+dy*APPLE_DODGE_TRAVEL;
    if(tx<b.left||tx>b.right||ty<b.top||ty>b.bottom||(stepAllowed&&!stepAllowed(tx,ty)))continue;
    let score=0;
    for(const {note,ahead,side} of threats){
     const shift=Math.min(APPLE_DODGE_TRAVEL,ahead*APPLE_DODGE_SPEED/420)*(dy*note.dx-dx*note.dy);
     score+=(Math.min(110,Math.abs(side+shift))-Math.abs(side))/ahead;
    }
    if(score>best){best=score;choice={dx,dy,until:now+230}}
   }
   if(choice){a.evade=choice;a.evadeAgain=now+(gauntlet?1250:1650)+Math.random()*600}
  }
 }
 const evade=a.evade;
 if(!evade||now>=evade.until)return false;
 if(!badAppleStep(a,evade.dx,evade.dy,APPLE_DODGE_SPEED,dt,a.fireAt==null)){delete a.evade;return false}
 return true;
}
function badApplePunchRange(a,facing,reach){
 const depth=(badAppleDepth(a.feet)+streetDepth(hero))/2;
 const dx=(hero.x+mazeDot.scroll-a.worldX)*facing,dy=streetFeet(hero)-a.feet;
 // Gunless, close-range hit test uses both horizontal distance and the
 // actual street lane, not overlapping drawn silhouettes.
 return dx>=-12*depth&&Math.hypot(Math.max(0,dx)/(reach*depth),dy/(40*depth))<=1;
}
function updateBadApplePunch(a,now){
 if(a.punch){
  const p=a.punch;
  if(now>=p.endAt){delete a.punch;return false}
  a.walking=false;a.facing=p.facing;
  if(now>=p.strikeAt&&!p.resolved){
   p.resolved=true;
   if(badApplePunchRange(a,p.facing,94))damageGsWithApple(now,'punch');
  }
  return true;
 }
 if(playerDead||a.fireAt!=null||now<(a.attackUntil||0)||now<(a.hitUntil||0)||now<(a.nextPunchAt||0))return false;
 const dx=hero.x+mazeDot.scroll-a.worldX,facing=Math.abs(dx)>1?Math.sign(dx):a.facing||1;
 if(!badApplePunchRange(a,facing,78))return false;
 const meleeScale=typeof gauntletCombat==='function'&&gauntletCombat()?1.25:1;
 const strikeAt=now+APPLE_PUNCH_WINDUP*meleeScale,endAt=strikeAt+APPLE_PUNCH_STRIKE+APPLE_PUNCH_RECOVERY;
 a.punch={start:now,strikeAt,endAt,facing,resolved:false};
 a.facing=facing;a.walking=false;a.nextPunchAt=now+APPLE_PUNCH_INTERVAL*meleeScale;
 a.attackUntil=endAt;a.nextAttackAt=Math.max(a.nextAttackAt||0,endAt+200);
 delete a.evade;delete a.stalkUntil;
 return true;
}
function steerBadApple(a,dt,now,allowDodge=true){
 a.walking=false;
 // He plants his feet to telegraph a bolt, making aim and dodge readable.
 if(a.fireAt!=null||now<(a.hitUntil||0))return;
 if(allowDodge&&dodgeBadApple(a,dt,now))return;
 const dx=hero.x+mazeDot.scroll-a.worldX,dy=streetFeet(hero)-a.feet,d=Math.hypot(dx,dy)||1;
 // Occasionally replace the middle-distance orbit with a deliberate,
 // slower pursuit. Original long-range chase/dodge speeds stay intact.
 const depth=(badAppleDepth(a.feet)+streetDepth(hero))/2;
 if(d>=76*depth&&d<=235*depth&&now>=(a.nextStalkAt||0)&&now>=(a.attackUntil||0)){
  a.stalkUntil=now+1350;a.nextStalkAt=now+3500+Math.random()*900;
 }
 if(now<(a.stalkUntil||0)&&d<=270*depth&&now>=(a.attackUntil||0)){
  badAppleStep(a,dx/d,dy/d,144*APPLE_MOVE_SCALE,dt);return;
 }
 if(!a.flank||now>=(a.flankUntil||0)){
  a.flank=a.flank?-a.flank:(Math.random()<.5?-1:1);a.flankUntil=now+1000+Math.random()*650;
 }
 // Farther away, pursue at a beatable pace; up close, circle and flank instead
 // of standing still or simply running directly into him.
 const ux=dx/d,uy=dy/d,radial=d>235?1:d<100?-.65:(d-165)/100;
 const tangent=(d>340?.13:.82)*a.flank;
 let vx=ux*radial-uy*tangent,vy=uy*radial+ux*tangent;
 const b=badAppleBounds(a.feet),x=a.worldX-mazeDot.scroll;
 if((x<b.left+28&&vx<0)||(x>b.right-28&&vx>0)||(a.feet<b.top+22&&vy<0)||(a.feet>b.bottom-22&&vy>0)){
  a.flank*=-1;a.flankUntil=now+650;
  vx=ux*radial+uy*tangent;vy=uy*radial-ux*tangent;
  vx+=(W*.5-x)/Math.max(1,W)*.65;vy+=((b.top+b.bottom)/2-a.feet)/Math.max(1,b.bottom-b.top)*.65;
 }
 const speed=(d>330?250:d>235?233:142)*APPLE_MOVE_SCALE,k=Math.hypot(vx,vy)||1;
 badAppleStep(a,vx/k,vy/k,speed,dt,a.fireAt==null);
}
function badAppleOnRescue(now){
 const s=mazeWave?.appleIntro;
 if(!badAppleArenaLocked()||!s?.apple?.entranceDone||s.defeated||badAppleUnrestoredCount()!==0)return;
 s.firstRescueComplete=true;
 // A fully restored crew guarantees a window to attack, not a race
 // against an already airborne corruption beam.
 s.nextInfectionAt=Math.max(s.nextInfectionAt||0,now+2600);
 s.shots=(s.shots||[]).filter(shot=>shot.kind==='hero');
 const a=s.apple;
 if(a?.targetKind==='musician'&&a.fireAt!=null){
  delete a.fireAt;a.attackUntil=now;
 }
}
function updateBadAppleRetreat(s,dt,now){
 const r=s.retreat;
 if(!r)return;
 const a=s.apple,door=badAppleShopX();
 if(r.insideAt!=null){
  if(now-r.insideAt>=420)delete s.retreat;
  return;
 }
 if(!a){r.insideAt=now;return}
 if(advanceBadAppleRecoil(a,now))return;
 if(r.enterAt!=null){
  const t=Math.min(1,(now-r.enterAt)/480);
  a.worldX=door;a.feet=BCB_SHOP_HEIGHT-14*t;
  a.walkClock+=dt*800;
  if(t>=1){s.apple=null;r.insideAt=now}
  return;
 }
 if(now-r.start<300)return;
 const goalY=BCB_SHOP_HEIGHT+6,dx=door-a.worldX,dy=goalY-a.feet,d=Math.hypot(dx,dy);
 if(d<130&&r.doorStart==null)r.doorStart=now;
 if(d>1){
  const step=Math.min(d,dt*(d>420?190:150));
  a.worldX+=dx/d*step;a.feet+=dy/d*step;
  if(Math.abs(dx)>2)a.facing=dx>0?1:-1;
  a.walkClock+=step*1000/100;a.walking=true;
 }
 if(d<=1){
  a.worldX=door;a.feet=goalY;a.walking=false;
  r.doorStart??=now;
  if(now-r.doorStart>=390)r.enterAt=now;
 }
}
function victoryBarbieGap(feet){
 return VICTORY_BARBIE_OFFSET*VICTORY_GS_HEIGHT*badAppleDepth(feet)/VICTORY_PAIR_HEIGHT;
}
function startBadAppleVictory(s,now){
 if(s.victory||s.barbieUnlocked)return;
 // Use a nearby clear central mark. GS reaches it by walking, never by a
 // teleport; this keeps the single paired sprite correctly registered.
 const goalX=mazeDot.scroll+Math.max(W*.34,Math.min(W*.66,hero.x));
 const goalFeet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.55;
 const doorX=badAppleNextShopX(),barbieGoalX=goalX-victoryBarbieGap(goalFeet);
 s.victory={start:now,phase:'entry',worldX:doorX,feet:BCB_SHOP_HEIGHT,walkClock:0,
  facing:barbieGoalX>=doorX?1:-1,heroGoalX:goalX,heroGoalFeet:goalFeet,
  barbieGoalX,endX:Math.min(mazeDot.scroll+W-75,goalX+85)};
 notes.length=0;s.shots.length=0;
 hurtUntil=whiteFlashUntil=0;
 if(typeof clearInputs==='function')clearInputs();
}
function moveVictoryHero(v,dt){
 const dx=v.heroGoalX-(hero.x+mazeDot.scroll),dy=v.heroGoalFeet-streetFeet(hero),d=Math.hypot(dx,dy);
 if(d<=.5){
  hero.x=v.heroGoalX-mazeDot.scroll;hero.y+=dy;hero.phase=0;setFacing(0,1);
  return true;
 }
 const step=Math.min(d,dt*178);
 hero.x+=dx/d*step;hero.y+=dy/d*step;
 setFacing(dx,dy);hero.phase=(hero.phase||0)+step*15/215;
 return false;
}
function moveVictoryBarbie(v,targetX,targetFeet,dt,speed){
 const dx=targetX-v.worldX,dy=targetFeet-v.feet,d=Math.hypot(dx,dy);
 if(d<=.5){v.worldX=targetX;v.feet=targetFeet;return true}
 const step=Math.min(d,dt*speed);
 v.worldX+=dx/d*step;v.feet+=dy/d*step;v.walkClock+=step*8;
 if(Math.abs(dx)>1)v.facing=dx>0?1:-1;
 return false;
}
function completeBadAppleVictory(s,v,now){
 // Hand off to the existing Barbie walking actor at the exact last
 // animation position. No respawn, score reset, or Joy award.
 Object.assign(mazeDot,{worldX:v.worldX,x:v.worldX-mazeDot.scroll,y:bcbWalkY(),walking:true,facing:1,stride:0,
  stage:0,lowerAt:0,hitCount:0,sequenceStart:now,rings:[],path:null,boomUntil:0});
 s.barbieUnlocked=true;s.victoryDone=true;delete s.victory;
 if(typeof syncGameplayPanel==='function')syncGameplayPanel();
 hero.phase=0;notes.length=0;
 if(typeof clearInputs==='function')clearInputs();
 if(typeof captureBarbieCheckpoint==='function'){
  captureBarbieCheckpoint(now);
  if(typeof saveRunProgress==='function')saveRunProgress(true);
 }
}
function updateBadAppleVictory(s,dt,now){
 const v=s.victory;
 if(!v)return;
 const heroReady=moveVictoryHero(v,dt);
 if(heroReady&&now-v.start>=320&&v.logoAt==null)v.logoAt=now;
 if(v.phase==='entry'){
  const elapsed=now-v.start,t=Math.max(0,Math.min(1,(elapsed-320)/740));
  v.worldX=badAppleNextShopX();v.feet=BCB_SHOP_HEIGHT-5+40*t;
  if(t>=1){v.phase='approach';v.walkClock=0}
  return;
 }
 if(v.phase==='approach'){
  const ready=moveVictoryBarbie(v,v.barbieGoalX,v.heroGoalFeet,dt,166);
  if(ready&&heroReady){v.phase='kiss';v.kissAt=now;setFacing(0,1)}
  return;
 }
 if(v.phase==='kiss'){
  // The reward coincides with the actual cheek-contact pose. Latch it in
  // the persistent encounter state so pause/resume cannot pay twice.
  if(!s.kissBonusAwarded&&now-v.kissAt>=VICTORY_KISS_ENDS[2]){
   s.kissBonusAwarded=true;
   recordScore('BarbieKiss',hero.x,streetFeet(hero)-VICTORY_GS_HEIGHT*badAppleDepth(streetFeet(hero))-10,now);
  }
  if(now-v.kissAt>=VICTORY_KISS_ENDS[VICTORY_KISS_ENDS.length-1]){
   v.phase='departure';v.logoFadeAt=now;v.worldX=v.barbieGoalX;v.feet=v.heroGoalFeet;v.walkClock=0;v.facing=1;
  }
  return;
 }
 if(v.phase==='departure'){
  if(moveVictoryBarbie(v,v.endX,bcbWalkY()+85,dt,142))completeBadAppleVictory(s,v,now);
 }
}
function badAppleVictoryView(now){
 const v=mazeWave?.appleIntro?.victory;
 if(!badAppleVictoryActive()||!v)return null;
 const feet=v.feet,x=v.worldX-mazeDot.scroll;
 const depth=badAppleDepth(feet);
 return {...v,x,feet,depth,size:VICTORY_GS_HEIGHT*depth,
  pair:v.phase==='kiss'&&victoryKissArt.complete&&victoryKissArt.naturalWidth>0,visible:v.phase!=='entry'||now-v.start>=320};
}
// The approved subtitle PNG materializes in a wash of pink and pearl glitter.
function drawBadAppleVictoryLogo(v,now){
 if(v.logoAt==null||!victoryLogoArt.complete||!victoryLogoArt.naturalWidth)return;
 const age=Math.max(0,now-v.logoAt),fade=v.logoFadeAt==null?1:Math.max(0,1-(now-v.logoFadeAt)/650);
 if(!fade)return;
 const depth=badAppleDepth(v.heroGoalFeet),size=VICTORY_GS_HEIGHT*depth;
 const x=v.heroGoalX-mazeDot.scroll+size*.34+12;
 const width=Math.min(270,Math.max(0,W-x-16),size*1.85),height=width*victoryLogoArt.naturalHeight/victoryLogoArt.naturalWidth;
 if(width<12)return;
 const y=Math.max(BCB_SHOP_HEIGHT-18,v.heroGoalFeet-size*.72-height/2);
 const t=Math.min(1,age/1050),ease=t*t*(3-2*t);
 ctx.save();
 // Reveal from left to right; the sparkling leading edge gives way to the real image.
 ctx.save();ctx.globalAlpha=fade*Math.min(1,age/300);
 ctx.beginPath();ctx.rect(x,y,width*ease,height);ctx.clip();
 ctx.drawImage(victoryLogoArt,x,y,width,height);ctx.restore();
 const wash=Math.min(1,age/130)*Math.max(0,Math.min(1,1-(age-800)/900));
 if(wash>0){
  const rng=musicianRandom(musicianMix(7413,3));
  for(let i=0;i<112;i++){
   const u=rng(),v=rng(),seed=rng(),drift=rng()-.5;
   const px=x+width*(u*.86+.14*ease)+drift*23*t,py=y+height*v+Math.sin(seed*15+age/420)*10;
   const edge=Math.max(.12,1-Math.abs(u-ease)*1.55),twinkle=.23+.77*Math.sin(age/95+seed*30)**2;
   const r=(1+seed*4.2)*(.5+.5*wash);
   ctx.globalAlpha=fade*wash*edge*twinkle;
   ctx.fillStyle=i%4===0?'#fff8ef':i%3===0?'#ffa5e1':'#ff48b0';
   ctx.shadowColor='#ff70ca';ctx.shadowBlur=7;ctx.beginPath();
   for(let j=0;j<8;j++){
    const theta=j*Math.PI/4,rr=j%2?r*.24:r;
    if(j===0)ctx.moveTo(px+rr*Math.cos(theta),py+rr*Math.sin(theta));
    else ctx.lineTo(px+rr*Math.cos(theta),py+rr*Math.sin(theta));
   }
   ctx.closePath();ctx.fill();
  }
 }
 ctx.restore();
}
function drawVictoryShadow(x,feet,size,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='rgba(22,13,25,.32)';ctx.beginPath();
 ctx.ellipse(x,feet,size*.16,size*.027,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawBadAppleVictory(v,now){
 if(!v?.visible)return;
 if(v.pair){
  if(!victoryKissArt.complete||!victoryKissArt.naturalWidth)return;
  const slot=VICTORY_KISS_ENDS.findIndex(end=>now-v.kissAt<end),frame=slot<0?5:slot;
  const k=v.size/VICTORY_PAIR_HEIGHT,x=hero.x,feet=streetFeet(hero);
  const fw=victoryKissArt.naturalWidth/3,fh=victoryKissArt.naturalHeight/2;
  drawVictoryShadow(x,feet,v.size);drawVictoryShadow(v.x,feet,v.size*.98);
  // One registered pair guarantees contact and keeps GS right-handed.
  ctx.drawImage(victoryKissArt,frame%3*fw,Math.floor(frame/3)*fh,fw,fh,
   x-VICTORY_PAIR_ANCHOR_X*k,feet-VICTORY_PAIR_ANCHOR_Y*k,fw*k,fh*k);
  return;
 }
 if(v.phase==='entry'&&victoryEntranceArt.complete&&victoryEntranceArt.naturalWidth){
  const elapsed=now-v.start-320,frame=Math.max(0,Math.min(3,Math.floor(elapsed/185)));
  const col=frame%2,row=Math.floor(frame/2),sx=Math.floor(col*victoryEntranceArt.naturalWidth/2),
   ex=Math.floor((col+1)*victoryEntranceArt.naturalWidth/2),sy=row*victoryEntranceArt.naturalHeight/2,fh=victoryEntranceArt.naturalHeight/2,fw=ex-sx;
  // Measured sole anchors compensate for the slight offsets in the generated cells.
  const anchors=[313,269,343,281],soles=[619,612,625,622],heights=[588,581,595,590];
  const t=Math.max(0,Math.min(1,elapsed/740)),alpha=Math.min(1,t*4),k=v.size*(.72+.28*t)/heights[frame];
  drawVictoryShadow(v.x,v.feet,v.size,alpha);
  ctx.save();ctx.translate(v.x,v.feet);if(frame>=2&&v.facing<0)ctx.scale(-1,1);
  ctx.globalAlpha=alpha;ctx.drawImage(victoryEntranceArt,sx,sy,fw,fh,
   -anchors[frame]*k,-soles[frame]*k,fw*k,fh*k);ctx.restore();return;
 }
 if(v.phase==='departure'&&typeof drawDepthStep==='function'&&typeof depthSheet!=='undefined'&&depthSheet.naturalWidth){
  drawDepthStep(ctx,true,Math.floor(v.walkClock/125),v.x,v.feet,v.size);return;
 }
 if(typeof barbieWalkSheet!=='undefined'&&barbieWalkSheet.complete&&barbieWalkSheet.naturalWidth){
  const frame=Math.floor(v.walkClock/125)%8,fw=barbieWalkSheet.naturalWidth/4,fh=barbieWalkSheet.naturalHeight/2,k=v.size/234;
  drawVictoryShadow(v.x,v.feet,v.size);
  ctx.save();ctx.translate(v.x,v.feet);ctx.scale(v.facing,1);
  ctx.drawImage(barbieWalkSheet,frame%4*fw,Math.floor(frame/4)*fh,fw,fh,-fw*k/2,-242*k,fw*k,fh*k);ctx.restore();
 }
}
function updateBadAppleOpening(dt,now){
 if(!badAppleOpening())return;
 const s=mazeWave.appleIntro??={start:now,doorStart:null,apple:null,shots:[],barbieUnlocked:false};
 s.shots??=[];s.zaps??=[];
 s.zaps=s.zaps.filter(z=>now-z.start<APPLE_ZAP_MS);
 if(s.burst&&now-s.burst.start>=BAD_APPLE_BURST_MS)delete s.burst;
 // Defeat is permanent for this run, including after saving/resuming.
 if(s.defeated){
  if(s.retreat){updateBadAppleRetreat(s,dt,now);return}
  if(s.burst)return;
  if(!s.victory)startBadAppleVictory(s,now);
  updateBadAppleVictory(s,dt,now);return;
 }
 const doorX=badAppleShopX(),heroWorld=hero.x+mazeDot.scroll;
 // Old saves may contain proximity-reveal data. The camera now reveals
 // the existing cast on its own, including when walking backwards.
 delete s.revealThrough;delete s.revealedThrough;delete s.revealAt;
 // The shop opens only after the first complete rescue.
 if(!badAppleIntroComplete())return;
 if(advanceBadApplePan(s,dt,now))return;
 if(s.doorStart==null)s.doorStart=now+480;
 if(!s.apple&&now-s.doorStart>=390)s.apple={worldX:doorX,feet:BCB_SHOP_HEIGHT,facing:heroWorld<doorX?-1:1,
  enterAt:now,walkClock:0,walking:true,nextAttackAt:now+950,hitUntil:0,entranceDone:false};
 const a=s.apple;
 if(!a)return;
 // Make him actually walk out rather than teleport. Preserve the
 // previous startup grace period and all combat movement/fire timings.
 if(!a.entranceDone){
  const elapsed=now-a.enterAt;
  a.feet=BCB_SHOP_HEIGHT+48*Math.min(1,elapsed/500);
  if(elapsed<500){a.walkClock+=dt*1000;a.walking=true}
  else a.walking=false;
  if(elapsed>=750){
   a.entranceDone=true;a.nextAttackAt=now+1700;
   badAppleOnRescue(now);
  }
  return;
 }
 // Keep roaming between attacks, with a readable tell before firing.
 if(!s.firstRescueComplete&&badAppleUnrestoredCount()===0)badAppleOnRescue(now);
 const recoiling=advanceBadAppleRecoil(a,now)||now<(a.hitUntil||0);
 const punching=!recoiling&&updateBadApplePunch(a,now);
 if(playerDead)return;
 if(!recoiling&&!punching)steerBadApple(a,dt,now);
 const view=badAppleView(now),center=badAppleCenter(view),depth=view.depth;
 const healthy=visibleStreetMusicians(now).filter(p=>!p.phone);
 healthy.sort((p,q)=>Math.hypot(p.x-center.x,p.feet-p.size*.48-center.y)-Math.hypot(q.x-center.x,q.feet-q.size*.48-center.y));
 const nearest=healthy[0],nearestCenter=nearest?musicianBodyCenter(nearest):null;
 const range=nearestCenter?Math.hypot(nearestCenter.x-center.x,nearestCenter.y-center.y):Infinity;
 const gsRange=Math.hypot(hero.x-center.x,streetY(hero)-center.y);
 // After each mass corruption, no further single-child attacks until
 // the whole crew has been rescued. The prior attack cadence stays intact.
 const unrestored=badAppleUnrestoredCount();
 const pending=s.shots.filter(shot=>shot.kind!=='hero').length;
 const canShootMusician=!!nearest&&range<=550&&s.firstRescueComplete&&unrestored+pending<2&&now>=(s.nextInfectionAt||0);
 const canShootHero=gsRange<=560&&!playerDead;
 if(!recoiling&&a.fireAt!=null&&now>=a.fireAt){
  const atHero=a.targetKind==='hero';
  const target=atHero?null:streetMusicianAt(mazeWave.musicianSeed,a.targetIndex,now,mazeDot.scroll);
  // A restored target may have been infected by another in-flight shot.
  if(atHero||!target.phone){
   const end=atHero?{x:hero.x,y:streetY(hero)}:musicianBodyCenter(target);
   a.facing=end.x+mazeDot.scroll<a.worldX?-1:1;
   const origin=badAppleWandPoint(badAppleView(now));
   const dx=end.x+mazeDot.scroll-origin.worldX,dy=end.y-origin.y,distance=Math.max(1,Math.hypot(dx,dy));
   s.shots.push({kind:atHero?'hero':'musician',worldX:origin.worldX,y:origin.y,startDepth:depth,depth,
    angle:Math.atan2(dy,dx),dx:dx/distance,dy:dy/distance,travel:0,targetDepth:atHero?streetDepth(hero):target.depth,
    index:target?.index,seed:mazeWave.musicianSeed,distance,start:now});
   a.attackUntil=Math.max(a.attackUntil,now+230);
  }
  delete a.fireAt;
 }
 if(!recoiling&&!punching&&now>=(a.attackUntil||0)&&a.fireAt==null&&now>=a.nextAttackAt&&(canShootMusician||canShootHero)){
  // Split the pressure between GS and the restored musicians.
  const atHero=canShootHero&&(!canShootMusician||a.nextTargetHero===true);
  a.targetKind=atHero?'hero':'musician';a.nextTargetHero=!atHero;
  a.facing=(atHero?hero.x+mazeDot.scroll:nearest.worldX)<a.worldX?-1:1;
  a.targetIndex=atHero?null:nearest.index;a.fireAt=now+285;a.attackUntil=now+560;a.nextAttackAt=now+1500+Math.random()*260;
  if(!atHero)s.nextInfectionAt=now+4200;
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
function addAppleZap(worldX,y,depth,size,now,s=mazeWave.appleIntro){
 (s.zaps??=[]).push({worldX,y,depth,size,start:now});
}
function damageGsWithApple(now,kind='beam'){
 if(typeof gauntletCombat==='function'&&gauntletCombat())return damageGauntletApplePlayer(now);
 if(playerDead||now<nextDamageAt)return false;
 const s=mazeWave.appleIntro,depth=streetDepth(hero);
 if(kind!=='punch'||life===1)addAppleZap(hero.x+mazeDot.scroll,streetY(hero),depth,frameHeight*SPRITE_SCALE*arenaHeroScale()*depth*.95,now);
 loseJoy();hurtUntil=now+850;nextDamageAt=now+1050;updateLifeDisplay();
 if(life>0)return true;
 return startGsPhoneDeath(s,now);
}
// Identical fatal corruption in the opening and in the scrolling Gauntlet.
function startGsPhoneDeath(s,now){
 const apple=s.apple,depth=streetDepth(hero),feet=streetFeet(hero);
 const facing=hero.x<W*.2?1:hero.x>W*.8?-1:hero.x+mazeDot.scroll<(apple?.worldX??Infinity)?-1:1;
 s.gsPhone={worldX:hero.x+mazeDot.scroll,feet,depth,facing,start:now};
 (s.shots??=[]).length=0;notes.length=0;
 killPlayer(now,'badapple');
 // Substitute the specific phone-zombie finale for generic debris.
 playerFragments.length=0;
 return true;
}
function badAppleZombieView(now){
 if(!playerDead||playerDeathCause!=='badapple')return null;
 const gauntlet=typeof gauntletCombat==='function'&&gauntletCombat();
 const z=(gauntlet?gauntletState():badAppleOpening()?mazeWave.appleIntro:null)?.gsPhone;if(!z)return null;
 const t=Math.max(0,now-z.start-170),frameMs=260;
 const size=frameHeight*SPRITE_SCALE*arenaHeroScale()*z.depth*1.04;
 const stride=size*.17,stepSpeed=stride/(4*frameMs);
 const left=gauntlet?Math.max(BAD_APPLE_LEFT_EDGE,mazeDot.scroll+40):BAD_APPLE_LEFT_EDGE;
 const worldX=Math.max(left,Math.min(mazeDot.scroll+W-40,z.worldX+z.facing*t*stepSpeed));
 return {...z,worldX,x:worldX-mazeDot.scroll,size,frame:APPLE_PHONE_FRAMES[Math.floor(t/frameMs)%4]};
}
function drawBadAppleZombie(z){
 if(!gsPhoneArt.complete||!gsPhoneArt.naturalWidth)return;
 drawBadAppleShadow(z);
 const fw=gsPhoneArt.naturalWidth/3,fh=gsPhoneArt.naturalHeight;
 ctx.save();ctx.translate(z.x,z.feet);ctx.scale(z.facing,1);
 ctx.drawImage(gsPhoneArt,z.frame*fw,0,fw,fh,-z.size/2,-z.size*.965,z.size,z.size);ctx.restore();
}
// Use the same phone transformation for Bad Apple in both encounters; every other death cause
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
 ctx.save();ctx.globalAlpha=a.retreatAlpha??1;ctx.fillStyle='rgba(22,13,25,.36)';
 ctx.beginPath();ctx.ellipse(a.x,a.feet,a.size*.27,5.8*a.depth,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawBadApple(a,now){
 if(!badAppleArt.complete||!badAppleArt.naturalWidth)return;
 let art=badAppleArt;
 const fw=art.naturalWidth/3,fh=art.naturalHeight/2;
 let sprite=[a.frame%3*fw,Math.floor(a.frame/3)*fh,fw,fh,-a.size/2,-a.size*.93,a.size,a.size];
 if(a.punchFrame!=null&&badApplePunchArt.complete&&badApplePunchArt.naturalWidth){
  art=badApplePunchArt;
  const cellW=art.naturalWidth/3,cellH=art.naturalHeight;
  // Register the actual PNG poses against the existing character's body
  // center and sole contact. Extra room at the strike allows full reach.
  const anchor=[371,351,428][a.punchFrame]*cellW/724;
  const k=a.size*.854/(649*cellH/724);
  sprite=[a.punchFrame*cellW,0,cellW,cellH,-anchor*k,-689*cellH/724*k-a.size*.025,cellW*k,cellH*k];
 }else if(a.punchFrame!=null){
  // Cached/slow asset load: still leave the original character visible.
  const f=a.punchFrame===1?4:1;
  sprite=[f%3*fw,Math.floor(f/3)*fh,fw,fh,-a.size/2,-a.size*.93,a.size,a.size];
 }
 ctx.save();ctx.translate(a.x,a.feet);ctx.scale(a.facing,1);
 if(a.recoil&&now<a.hitUntil){
  const t=Math.max(0,Math.min(1,(now-a.recoil.start)/a.recoil.duration));
  ctx.rotate((a.recoil.dx*a.facing||0)*.10*Math.sin(Math.PI*t));
 }
 ctx.globalAlpha=Math.min(1,Math.max(0,(now-a.enterAt)/180))*(a.retreatAlpha??1);
 const vulnerable=!mazeWave?.appleIntro?.defeated&&badAppleUnrestoredCount()===0;
 if(vulnerable){
  const pulse=.5+.5*Math.cos((now-a.enterAt)*Math.PI*2/900);
  ctx.shadowColor='#aaff54';ctx.shadowBlur=(10+24*pulse)*a.depth;
  ctx.drawImage(art,...sprite);
  ctx.shadowBlur=(4+10*pulse)*a.depth;
 }
 ctx.drawImage(art,...sprite);ctx.restore();
}
function drawBadAppleHealth(){
 const s=mazeWave?.appleIntro;
 if(!badAppleOpening()||!s?.apple)return;
 const remaining=Math.max(0,BAD_APPLE_MAX_HITS-(s.hits||0));
 // Preserve the actual painted PNG tray, including both outer caps.
 // Remove two middle recesses at their dividers; the remaining five
 // slots and icons keep exactly the original scale and spacing.
 const sourceX=8,sourceY=150,sourceW=2152,sourceH=402,k=330/sourceW;
 const leftWidth=943-sourceX,rightStart=1514,cutWidth=rightStart-943;
 const rightWidth=sourceX+sourceW-rightStart;
 const frameWidth=(leftWidth+rightWidth)*k,frameLeft=(W-frameWidth)/2,frameTop=46;
 const centers=[228,515,800,1656-cutWidth,1941-cutWidth];
 const y=frameTop+(350-sourceY)*k,iconWidth=31,iconHeight=36;
 ctx.save();
 if(badAppleHealthFrameArt.complete&&badAppleHealthFrameArt.naturalWidth){
  ctx.drawImage(badAppleHealthFrameArt,sourceX,sourceY,leftWidth,sourceH,frameLeft,frameTop,leftWidth*k,sourceH*k);
  ctx.drawImage(badAppleHealthFrameArt,rightStart,sourceY,rightWidth,sourceH,frameLeft+leftWidth*k,frameTop,rightWidth*k,sourceH*k);
 }
 if(badAppleHealthArt.complete&&badAppleHealthArt.naturalWidth){
  for(let i=0;i<remaining;i++){
   const x=frameLeft+(centers[i]-sourceX)*k;
   ctx.drawImage(badAppleHealthArt,166,48,919,1065,x-iconWidth/2,y-iconHeight/2,iconWidth,iconHeight);
  }
 }
 ctx.restore();
}

function drawBadAppleShots(now){
 if((!badAppleOpening()&&!(typeof gauntletCombat==='function'&&gauntletCombat()))||!badAppleBeamArt.complete||!badAppleBeamArt.naturalWidth)return;
 const fw=badAppleBeamArt.naturalWidth,fh=badAppleBeamArt.naturalHeight;
 for(const shot of (typeof gauntletCombat==='function'&&gauntletCombat()?gauntletState().shots:mazeWave.appleIntro?.shots)||[]){
  const x=shot.worldX-mazeDot.scroll,w=78*shot.depth,h=w*fh/fw;
  if(x<-w||x>W+w)continue;
  const pulse=.5+.5*Math.sin(Math.max(0,now-shot.start)*.025);
  ctx.save();ctx.translate(x,shot.y);ctx.rotate(shot.angle);
  ctx.globalAlpha=.88+.12*pulse;ctx.shadowColor='#bfff47';ctx.shadowBlur=(15+8*pulse)*shot.depth;
  // The phone leads the green flame trail; its center follows the existing hit point.
  const alternate=Math.floor(Math.max(0,now-shot.start)/100)%2===1;
  const art=alternate&&badAppleBeamAltArt.complete&&badAppleBeamAltArt.naturalWidth?badAppleBeamAltArt:badAppleBeamArt;
  ctx.drawImage(art,-w*.73,-h/2,w,h);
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
 const s=typeof gauntletCombat==='function'&&gauntletCombat()?gauntletState():badAppleOpening()?mazeWave.appleIntro:null;
 if(!s||!badAppleZapArt.complete||!badAppleZapArt.naturalWidth)return;
 for(const z of s.zaps||[]){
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
function badAppleResetCrew(s,a,now){
 // An earned hit is immediately followed by a synchronized corruption
 // burst. No additional hits count until all seven are rescued again.
 s.firstRescueComplete=false;
 s.shots=(s.shots||[]).filter(shot=>shot.kind==='hero');
 if(a.targetKind==='musician'&&a.fireAt!=null)delete a.fireAt;
 a.attackUntil=Math.max(a.attackUntil||0,a.hitUntil||now);
 for(const child of visibleStreetMusicians(now)){
  const p=musicianBodyCenter(child);
  if(setStreetMusicianPhone(child,true,now))addAppleZap(child.worldX,p.y,child.depth,child.size*1.2,now);
 }
 const wand=badAppleWandPoint(badAppleView(now));
 addAppleZap(wand.worldX,wand.y,badAppleDepth(a.feet),BAD_APPLE_SPRITE_SIZE*1.35,now);
}
function showBadAppleHit(now){
 const s=mazeWave?.appleIntro,a=s?.apple;
 if(!badAppleOpening()||!a||s.defeated)return false;
 // Check at the actual impact, including guided whole notes. A new
 // infection between launch and impact immediately makes him invulnerable.
 if(!a.entranceDone)return false;
 if(badAppleUnrestoredCount()>0){
  a.blockedUntil=now+220;
  beginBadAppleRecoil(a,now,false);
  const view=badAppleView(now),p=badAppleCenter(view);
  addAppleZap(a.worldX,p.y,view.depth,view.size*.52,now);
  return false;
 }
 beginBadAppleRecoil(a,now,true);
 s.hits=(s.hits||0)+1;
 if(s.hits>=BAD_APPLE_MAX_HITS){
  s.hits=BAD_APPLE_MAX_HITS;s.defeated=true;
  // Replace the explosion with an injured walk back into the same shop.
  s.retreat={start:now,doorStart:null,enterAt:null,insideAt:null};
  a.hitUntil=now+300;a.attackUntil=0;a.walkClock=0;a.walking=false;
  delete a.fireAt;delete a.evade;delete a.blockedUntil;
  s.shots.length=0;
 }else badAppleResetCrew(s,a,now);
 return true;
}
function resolveOpeningNoteHit(n,startX,startY,now){
 if(!badAppleStreetEnabled()||(!badAppleOpening()&&!mazeWave?.appleIntro?.barbieUnlocked))return false;
 let chosen=null,best=Infinity;
 // Only whole notes can break the phone trance. Faster notes pass
 // straight through children and can still strike the Apple.
 if(n.type===0)for(const a of visibleStreetMusicians(now)){
  if(!a.phone)continue;
  const p=musicianBodyCenter(a),r=(n.contactRadius||0)*.55;
  const t=openingSegmentHit(startX,startY,n.x,n.y,p.x,p.y,.23*a.size+r,.38*a.size+r);
  if(t<best){chosen=a;best=t}
 }
 const apple=!badAppleOpening()||mazeWave.appleIntro?.defeated?null:badAppleView(now);
 if(apple&&apple.entranceDone){
  const p=badAppleCenter(apple),r=(n.contactRadius||0)*.55;
  const t=openingSegmentHit(startX,startY,n.x,n.y,p.x,p.y,.29*apple.size+r,.40*apple.size+r);
  if(t<best){showBadAppleHit(now);return true}
 }
 if(chosen){setStreetMusicianPhone(chosen,false,now);return true}
 return false;
}
function selectBadAppleTarget(point,now){
 if(!badAppleOpening()||mazeWave.appleIntro?.defeated||!point?.mouse||(!point.gamepad&&!matchMedia('(pointer:fine) and (hover:hover)').matches))return false;
 const a=badAppleView(now);if(!a||!a.entranceDone)return false;
 const p=badAppleCenter(a);
 return Math.hypot((point.x-p.x)/(.29*a.size),(point.y-p.y)/(.40*a.size))<=1;
}
function advanceBadAppleLock(n,dt,now){
 if(mazeWave?.appleIntro?.defeated)return true;
 const a=badAppleView(now);
 if(!a)return true;
 const p=badAppleCenter(a),dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy),step=420*dt;
 if(d<=step+10*a.depth){showBadAppleHit(now);return true}
 n.dx=dx/d;n.dy=dy/d;n.x+=n.dx*step;n.y+=n.dy*step;
 return false;
}

