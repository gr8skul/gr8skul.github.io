'use strict';
// Shared full Breast Defense for the scrolling story. Partial white-ring
// pulses remain separate; the record-shop rescue has its own choreography.
function streetDefenseState(){
 return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.streetDefense:null;
}
function streetDefenseActive(){return !!streetDefenseState()}
function startStreetDefense(now){
 if(streetDefenseActive())return false;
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
 const mid=W/2,from=d.fromWorld-mazeDot.scroll,low=Math.min(from,mid),high=Math.max(from,mid);
 const actors=mazeEnemyActors().filter(a=>!a.recordSuspended);
 for(let i=0;i<actors.length;i++){
  const a=actors[i],side=a.x<(low+high)/2?-1:1;
  const x=side<0?Math.min(a.x,low-82-(i%3)*20):Math.max(a.x,high+82+(i%3)*20);
  a.defensePart={fromWorld:a.x+mazeDot.scroll,toWorld:mazeDot.scroll+recordClamp(x,40,W-40),fromY:a.y,toY:recordClamp(a.y+(i%3-1)*24,bcbMinY(a),H-streetOffset(a))};
  delete a.contactStrike;delete a.recordIngress;delete a.evade;
 }
 if(typeof gauntletPartApple==='function')gauntletPartApple(now);
 d.phase='defense';d.defenseAt=now;
 const b=mazeDot;b.crossing='out';b.walkAt=now+1100;b.walkStep=0;
}
function updateStreetDefense(dt,now){
 const d=streetDefenseState();if(!d)return false;
 const b=mazeDot;
 hurtUntil=now+500;hero.phase=0;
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
 if(b.crossing){
  const p=recordEase(recordClamp((now-b.walkAt)/BCB_CROSS_MS,0,1));
  b.worldX=b.crossing==='back'?center+(d.fromWorld-center)*p:d.fromWorld+(center-d.fromWorld)*p;
 }else if(!b.walking)b.worldX=center;
 b.x=b.worldX-b.scroll;
 updateMazeAura(now);updateBcbCycle(dt,now);
 if(b.walking&&!b.crossing&&b.revealAt==null&&!b.boomUntil&&b.reverseAt==null&&life===MAX_LIFE){
  b.worldX=d.fromWorld;b.x=b.worldX-b.scroll;b.walking=d.wasWalking;b.stride=0;
  for(const a of mazeEnemyActors())delete a.defensePart;
  delete mazeWave.streetDefense;delete mazeWave.childEvacuation;
  clearInputs();hurtUntil=whiteFlashUntil=0;nextDamageAt=now+850;
  b.rescueUntil=0;notes.length=0;saveRunProgress(true);
 }
 return true;
}
