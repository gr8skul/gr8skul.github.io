'use strict';
// Shared full Breast Defense for the scrolling story. Partial white-ring
// pulses remain separate; the record-shop rescue has its own choreography.
function streetDefenseState(){
 return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.streetDefense:null;
}
function streetDefenseActive(){return !!streetDefenseState()}
function streetDefenseAllowsMove(){return streetDefenseActive()&&mazeDot.crossing==='back'}
function startStreetDefense(now){
 if(streetDefenseActive()||(typeof factoryActive==='function'&&factoryActive()))return false;
 if(!gameShell.hasAttribute('data-bad-apple-intro'))return false;
 const b=mazeDot,wasWalking=b.walking;
 if(bcbGentleStreet()&&typeof beginChildEvacuation==='function')beginChildEvacuation(now);
 const d=mazeWave.streetDefense={phase:'help',helpAt:now,fromWorld:b.worldX,wasWalking};
 stopBarbieWalk();b.bonusHitAt=now;b.stage=0;b.lowerAt=0;b.rings=[];b.rescueUntil=0;
 holdBcbSpawns();clearInputs();hero.phase=0;hurtUntil=now+500;whiteFlashUntil=0;
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;
 withBcbExtras(()=>{robotBolts.length=0;mazeGoblinSmokeShots.length=0});
 return true;
}
function streetDefensePart(d,now){
 const mid=W/2,low=mid,high=mid;
 const actors=mazeEnemyActors().filter(a=>!a.recordSuspended);
 for(let i=0;i<actors.length;i++){
  const a=actors[i],side=a.x<(low+high)/2?-1:1;
  const x=side<0?Math.min(a.x,low-82-(i%3)*20):Math.max(a.x,high+82+(i%3)*20);
  a.defensePart={fromWorld:a.x+mazeDot.scroll,toWorld:mazeDot.scroll+recordClamp(x,40,W-40),fromY:a.y,toY:recordClamp(a.y+(i%3-1)*24,bcbMinY(a),H-streetOffset(a))};
  delete a.contactStrike;delete a.recordIngress;delete a.evade;
 }
 if(typeof gauntletPartApple==='function')gauntletPartApple(now);
 d.phase='defense';d.defenseAt=now;
 // Move GS aside and Barbie along the sidewalk before the downstage walk.
 const b=mazeDot,side=hero.x<mid?-1:1;
 d.centerFrom=b.worldX;d.heroFrom=hero.x;d.heroTo=recordClamp(side<0?Math.min(hero.x,mid-125):Math.max(hero.x,mid+125),40,W-40);
 b.walking=true;b.facing=mid>=b.x?1:-1;b.walkAt=now+1100;b.walkStep=0;
}
function updateStreetDefense(dt,now){
 const d=streetDefenseState();if(!d)return false;
 const b=mazeDot;
 if(!streetDefenseAllowsMove()){hurtUntil=now+500;hero.phase=0}else hurtUntil=0;
 if(d.phase==='help'){
  const clear=!mazeWave.childEvacuation||advanceChildEvacuation(now);
  if(clear&&now-d.helpAt>=1550)streetDefensePart(d,now);
  return true;
 }
 const t=recordEase(recordClamp((now-d.defenseAt)/1100,0,1));
 if(typeof gauntletUpdateApplePart==='function')gauntletUpdateApplePart(t);
 for(const a of mazeEnemyActors()){
  const p=a.defensePart;if(!p)continue;
  const oldX=a.x,oldY=a.y;
  a.x=p.fromWorld+(p.toWorld-p.fromWorld)*t-mazeDot.scroll;a.y=p.fromY+(p.toY-p.fromY)*t;
  advanceEnemyWalk(a,oldX,oldY);a.phase=(a.phase||0)+dt*9;
 }
 const center=mazeDot.scroll+W/2;
 // Backward compatibility for saves taken during the older animation.
 if(!d.centerReady&&d.centerFrom!=null){
  const old=hero.x,oldBarbie=b.worldX;
  b.worldX=d.centerFrom+(center-d.centerFrom)*t;b.x=b.worldX-b.scroll;
  b.stride=(b.stride+Math.abs(b.worldX-oldBarbie)*8)%1040;
  hero.x=d.heroFrom+(d.heroTo-d.heroFrom)*t;hurtUntil=0;
  if(Math.abs(hero.x-old)>.01){setFacing(hero.x>old?1:-1,0);hero.phase+=Math.abs(hero.x-old)*15/215}
  if(t<1)return true;
  d.centerReady=true;b.walking=false;b.crossing='out';b.walkAt=now;b.walkStep=0;hero.phase=0;
 }
 b.worldX=center;b.x=W/2;
 updateMazeAura(now);updateBcbCycle(dt,now);
 if(streetDefenseAllowsMove())hurtUntil=0;
 if(b.walking&&!b.crossing&&b.revealAt==null&&!b.boomUntil&&b.reverseAt==null&&life===MAX_LIFE){
  b.worldX=d.wasWalking?center:d.fromWorld;b.x=b.worldX-b.scroll;b.walking=d.wasWalking;b.stride=0;
  for(const a of mazeEnemyActors())delete a.defensePart;
  delete mazeWave.streetDefense;delete mazeWave.childEvacuation;
  hurtUntil=whiteFlashUntil=0;nextDamageAt=now+850;
  b.rescueUntil=0;b.rings=[];delete b.rockstarUntil;
  notes.length=0;saveRunProgress(true);
 }
 return true;
}
