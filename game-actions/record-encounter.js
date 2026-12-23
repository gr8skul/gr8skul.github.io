'use strict';
// Main story chapter, independent of the archived street and Diddler arena.
// All scene and wave clocks live in mazeWave, so pause and resume work.
const RECORD_ENCOUNTER_ENABLED=gameShell.hasAttribute('data-bad-apple-intro');
const recordSaxArt=new Image();
recordSaxArt.src='assets/characters/musicians/record-saxophone.png';
const RECORD_JIGGLE_MS=560,RECORD_OPEN_MS=390,RECORD_ENTRY_MS=510,RECORD_SPAWN_MS=140;
// Chapter one ramps relentlessly even while GS is fighting. Chapter two
// keeps its independent, hit-reset inactivity clock and bounded roster.
const RECORD_ONE_ESCALATION_MS=2000;
// All introduction/release clocks use gameplay time, not wall time.
const RECORD_SAX_PLAY_MS=1100,RECORD_WEB_DROP_MS=400,RECORD_WEB_WRAP_MS=620,RECORD_SAX_LIFT_MS=900,RECORD_HANG_DESCENT_MS=1050;
const RECORD_SAX_CAPTURE_MS=RECORD_SAX_PLAY_MS+RECORD_WEB_DROP_MS+RECORD_WEB_WRAP_MS+RECORD_SAX_LIFT_MS;
const RECORD_ONE_WIGGLE_MS=750,RECORD_ONE_HOIST_MS=1050,RECORD_ONE_HIDDEN_FEET=-24;
const RECORD_ONE_CAPTURE_MS=RECORD_SAX_PLAY_MS+RECORD_WEB_DROP_MS+RECORD_WEB_WRAP_MS+RECORD_ONE_WIGGLE_MS+RECORD_ONE_HOIST_MS;
const RECORD_HANG_FLASH_MS=550,RECORD_SAX_LOWER_MS=900,RECORD_SAX_UNWRAP_MS=620;
// One hundred times an ordinary spider's health. Only successful note
// impacts earn this optional victory; the existing Barbie route remains.
const RECORD_TWO_GUARDIAN_HITS=210,RECORD_TWO_HEALTH_STEPS=8;
const RECORD_TWO_MAX_DAMAGE_MULTIPLIER=8,RECORD_TWO_COUNTERATTACK_MS=8000,RECORD_TWO_COUNTERATTACK_HITS=10;
// Chapter two gets a bounded crowd and real breathing room between door batches.
const RECORD_TWO_LIVE_LIMIT=8,RECORD_TWO_SPAWN_MS=850,RECORD_TWO_BATCH_GAP_MS=4000,RECORD_TWO_IDLE_PRESSURE_MS=12000,RECORD_TWO_RESCUE_GRACE_MS=5500;
const RECORD_TWO_KISS_MS=66000,RECORD_TWO_FLOW_MULTIPLIER=3;
const RECORD_TWO_RETREAT_MS=650,RECORD_TWO_HIDDEN_MS=350,RECORD_TWO_RETURN_MS=750,RECORD_TWO_OFFSCREEN_Y=-105;
const RECORD_GUARDIAN_MAX_HITS=300,RECORD_GUARDIAN_CELEBRATE_MS=1850;
// The flood keeps refilling a large live crowd even if the player survives
// indefinitely. A concurrent limit (not a wave-size limit) protects phones.
const RECORD_FLOOD_JOY=3,RECORD_FLOOD_MS=100,RECORD_FLOOD_BATCH=8,RECORD_LIVE_LIMIT=96;
function recordStoryEnabled(){
 return RECORD_ENCOUNTER_ENABLED&&mazeActive&&mazeMode===WALK_SELECTION&&!!mazeWave?.appleIntro?.barbieUnlocked;
}
function recordState(){return recordStoryEnabled()?mazeWave.recordEncounter:null}
function recordApproachActive(){return false} // legacy callers: there is no scripted approach
function recordWaveActive(){return recordState()?.phase==='wave'}
function recordRescueActive(){return ['help','defense'].includes(recordState()?.phase)}
function recordCameraLocked(){return recordWaveActive()||recordRescueActive()||['webIntro','webTarget','webHit','guardianWin'].includes(recordState()?.phase)}
function recordCutsceneActive(){return recordRescueActive()||['webIntro','guardianWin'].includes(recordState()?.phase)}
function recordShopOverride(index){return recordState()?.shopIndex===index||mazeWave?.recordShopHistory?.includes(index)?'records':null}
function recordSecond(r=recordState()){return r?.chapter===2}
function recordOneRoundActive(r=recordState()){return !!r&&!recordSecond(r)&&['webIntro','webTarget','webHit','wave','help','defense','guardianWin'].includes(r.phase)}
function migrateRecordOne(r){
 if(!recordOneRoundActive(r))return;
 // Only the short opening guardian belongs in chapter one.
 for(let i=spiders.length-1;i>=0;i--)if(spiders[i].recordSuspended&&!spiders[i].recordIntroOnly)spiders.splice(i,1);
 if(!spiders.some(s=>s.id===r.hangingId))delete r.hangingId;
 delete mazeWave.sweepLoot;
}
// During chapter two Barbie watches from the wall-side edge of the sidewalk.
function recordObserverActive(r=recordState()){return !!r&&['webIntro','webTarget','webHit','wave','guardianWin'].includes(r.phase)}
function recordTwoObserverActive(r=recordState()){return recordSecond(r)&&recordObserverActive(r)}
function recordTwoLiveLimit(r){return r?.kissBoost?32:RECORD_TWO_LIVE_LIMIT}
function recordTwoAutoBoost(){const r=recordState();return recordSecond(r)&&r.phase==='wave'&&!!r.kissBoost}
function recordTwoFlowDelay(r,ms){return ms/(r.kissBoost?RECORD_TWO_FLOW_MULTIPLIER:1)}
function recordTwoFrozenNow(r,now){return r.kiss?.startedAt??now}
function recordTwoResumeAfterKiss(r,k,now){
 // Freeze the existing door/guardian motion, then accelerate only arrival
 // deadlines. Preserve the guardian's exposure windows and live-spider cap.
 const freezeAt=k.startedAt??now,elapsed=now-freezeAt;
 for(const key of ['doorStart','lastSpawnAt','counterattackUntil']){
  if(Number.isFinite(r[key]))r[key]+=elapsed;
 }
 for(const key of ['nextSpawnAt','nextBatchAt','nextWaveAt','pressureAt']){
  if(Number.isFinite(r[key]))r[key]=now+(r[key]-freezeAt)/RECORD_TWO_FLOW_MULTIPLIER;
 }
 if(r.guardianCycle&&Number.isFinite(r.guardianCycle.at))r.guardianCycle.at+=elapsed;
 for(const s of spiders)if(s.recordIngress)s.recordIngress.start+=elapsed;
}
function recordTwoWatchY(){return BCB_SHOP_HEIGHT+4-85}
function recordGuardianMax(r){return recordSecond(r)?RECORD_TWO_GUARDIAN_HITS:RECORD_GUARDIAN_MAX_HITS}
function queueRecordTwo(now){
 if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())return false;
 if(!recordStoryEnabled()||recordSecond()||mazeWave.interludeThree)return false;
 const old=recordState();if(old?.phase!=='done')return false;
 mazeWave.recordShopHistory??=[];mazeWave.recordShopHistory.push(old.shopIndex);
 const b=mazeDot,shopIndex=Math.max(old.shopIndex+1,Math.floor((b.scroll+W-1)/BCB_SHOP_WIDTH)+1);
 const r=mazeWave.recordEncounter={chapter:2,phase:'waiting',shopIndex,start:now};
 r.doorWorld=shopDoor(shopIndex).x+b.scroll;r.saxWorld=recordTwoSaxWorld(r);
 r.midWorld=shopIndex*BCB_SHOP_WIDTH+BCB_SHOP_WIDTH/2;
 delete mazeWave.sidewalkChild;delete mazeWave.sidewalkDepartures;delete mazeWave.nextSidewalkChildAt;if(mazeWave.interludeOne){mazeWave.interludeOne.rider=null;mazeWave.interludeOne.flurry=null}
 captureStoryRoundCheckpoint('spodder-die-2',now);return true;
}
function recordTwoSaxWorld(r){
 const right=r.doorWorld+98-recordLockScroll(r);
 return right<=W-65?r.doorWorld+98:r.doorWorld-92;
}
function lockRecordTwo(r,now,direct=false){
 const b=mazeDot,oldScroll=b.scroll,heroWorld=hero.x+oldScroll;
 if(direct){b.scroll=recordLockScroll(r);hero.x=recordClamp(heroWorld-b.scroll,27,W-27)}
 r.lockFraction=(r.midWorld-b.scroll)/W;
 r.saxWorld=recordTwoSaxWorld(r);
 const mark=b.scroll+recordClamp(r.doorWorld-142-b.scroll,68,W-68);
 beginStreetObserverWalk(r,mark,recordTwoWatchY(),direct);
 hero.phase=0;restoreBonusJoy();
 hurtUntil=whiteFlashUntil=0;nextDamageAt=now+1200;notes.length=0;clearInputs();
 b.sequenceStart=now;r.wave=0;startRecordWebIntro(r,now);
 captureStoryRoundCheckpoint('spodder-die-2-fight',now);
}
function recordLockScroll(r){return Math.max(0,(r.midWorld??(r.shopIndex+.5)*BCB_SHOP_WIDTH)-W*(r.lockFraction??.5))}
function recordEase(t){return t*t*(3-2*t)}
function recordClamp(n,a,b){return Math.max(a,Math.min(b,n))}
function startRecordEncounter(now){
 if(!recordStoryEnabled()||mazeWave.recordEncounter)return;
 const b=mazeDot;
 // Only overwrite a storefront beyond the already-visible shop art.
 // The electronics shop and Barbie's randomly selected exit stay unchanged.
 const shopIndex=Math.max(2,Math.ceil((b.scroll+W)/BCB_SHOP_WIDTH));
 const r=mazeWave.recordEncounter={phase:'waiting',shopIndex,start:now,midWorld:(shopIndex+.5)*BCB_SHOP_WIDTH};
 const door=shopDoor(shopIndex),doorWorld=door.x+b.scroll;
 r.doorWorld=doorWorld;r.saxWorld=doorWorld+98;
 r.goalBarbie=doorWorld-142;

 // Migration of older post-Apple street saves: clear the superseded
 // ambient enemies/door queues, not earned score or the Apple checkpoint.
 spiders.length=0;spiderBursts.length=0;robot=goblin=null;robotBurst=goblinBurst=null;
 robotBolts.length=0;mazeGoblinSmokeShots.length=0;goblinEatenNotes.length=0;
 robotRespawnAt=goblinRespawnAt=0;
 mazeWave.arrivals=[];mazeWave.doors=[];delete mazeWave.extra;
 delete mazeWave.sidewalkChild;delete mazeWave.nextSidewalkChildAt;
 delete mazeWave.sweepLoot;delete mazeWave.childEvacuation;
 for(const key of ['crossing','walkAt','walkStep','revealAt','reverseAt','auraStart','bonusHitAt','rockstarUntil','refillAfterSweep'])delete b[key];
 b.boomUntil=0;b.stage=0;b.rings=[];b.rescueUntil=0;b.walking=true;b.y=bcbWalkY();
 hurtUntil=whiteFlashUntil=0;
 if(typeof captureStoryRoundCheckpoint==='function')captureStoryRoundCheckpoint('spodder-die',now);
}
function recordNextWaveSize(previous){
 // Jump rapidly from a small ambush to a packed street. Older saves
 // advance to the next target; the live ceiling still protects phones.
 return [4,12,24,48,RECORD_LIVE_LIMIT].find(n=>n>previous)??RECORD_LIVE_LIMIT;
}
function resetRecordWaveBatch(r,now,carryOver=0){
 // Cleared waves start at zero; pressure escalation retains survivors.
 r.spawned=Math.min(r.wave,carryOver);r.doorStart=now;
 r.nextSpawnAt=now+RECORD_JIGGLE_MS+RECORD_OPEN_MS;
 delete r.nextWaveAt;delete r.lastSpawnAt;delete r.pressureAt;
}
function startRecordWave(r,now,carryOver=0){
 r.phase='wave';
 if(recordSecond(r)){
  r.waveStartedAt??=now;
  const floor=recordTwoPressureTarget(ensureRecordHangingSpider(r));
  // Grow one step per door, never add the full target on top of survivors.
  r.wave=Math.min(recordTwoLiveLimit(r),Math.max((r.wave||0)+(r.kissBoost?6:1),floor));
  r.healthFloor=floor;r.sharedWaveRules=true;r.boundedWaves=true;
  delete r.healthDoorActive;delete r.retreatWavePending;
  r.guardianCycle??={phase:'ascending',at:now};
  if(!r.counterattackHits)delete r.counterattackUntil;
  resetRecordWaveBatch(r,now,carryOver);
  r.nextBatchAt=now+recordTwoFlowDelay(r,RECORD_TWO_BATCH_GAP_MS);
  return;
 }
 r.wave=recordNextWaveSize(r.wave||0);
 resetRecordWaveBatch(r,now,carryOver);
}
function noteRecordGroundEngagement(s,now){
 const r=recordState();
 if(recordSecond(r)&&r?.phase==='wave'&&r.floodAt==null&&s?.recordSpider&&!s.recordSuspended){
  // Preserve chapter two's original inactivity rules.
  r.pressureAt=recordTwoFrozenNow(r,now)+(r.kiss?RECORD_TWO_IDLE_PRESSURE_MS:recordTwoFlowDelay(r,RECORD_TWO_IDLE_PRESSURE_MS));
 }
}
// Convert an in-flight saved approach at its actual position. Never replay
// or finish the old interpolation, even if it was saved mid-walk.
function migrateRecordApproach(r){
 if(r.phase!=='approach')return;
 r.phase='waiting';r.midWorld=(r.shopIndex+.5)*BCB_SHOP_WIDTH;r.goalBarbie??=r.doorWorld-142;
 for(const key of ['duration','elapsed','fromBarbie','fromHero','fromHeroY','fromScroll','goalHero','goalHeroY'])delete r[key];
}
function recordObserverWalking(r=recordState()){return !!r?.observerWalk}
function beginStreetObserverWalk(r,worldX,y,direct=false){
 const b=mazeDot;
 if(direct){b.worldX=worldX;b.x=worldX-b.scroll;b.y=y;stopBarbieWalk();return}
 r.observerWalk={worldX,y};b.walking=true;
}
// A bounded-speed walk that brakes before the mark and turns according
// to actual travel, retaining the existing sidewalk stride and depth.
function updateStreetObserverWalk(r,dt){
 const mark=r.observerWalk;if(!mark)return;
 const b=mazeDot,dx=mark.worldX-b.worldX,dy=mark.y-b.y,d=Math.hypot(dx,dy);
 const old=Number.isFinite(b.walkVelocity)?b.walkVelocity:0;
 if(d<=.5){b.worldX=mark.worldX;b.x=b.worldX-b.scroll;b.y=mark.y;stopBarbieWalk();delete r.observerWalk;return}
 const maxSpeed=150+Math.min(120,Math.max(0,d-220)*.7);
 const speed=Math.min(maxSpeed,Math.sqrt(2*480*d));
 const target=Math.abs(dx)>.5?Math.sign(dx)*speed*Math.abs(dx)/d:0;
 const change=480*Math.max(0,dt),v=old+recordClamp(target-old,-change,change);
 const raw=(old+v)*.5*Math.max(0,dt);
 const travel=Math.abs(dx)<=.5?dx:Math.sign(raw)===Math.sign(dx)?Math.sign(dx)*Math.min(Math.abs(raw),Math.abs(dx)):raw;
 const vertical=Math.abs(dy)<=.5?dy:Math.sign(dy)*Math.min(Math.abs(dy),speed*Math.abs(dy)/d*Math.max(0,dt));
 const nextX=Math.max(0,b.worldX+travel),actual=nextX-b.worldX;
 b.worldX=nextX;b.x=b.worldX-b.scroll;b.y+=vertical;
 b.walkVelocity=nextX===0&&v<0?0:v;b.walking=true;
 if(Math.abs(actual)>1e-5)b.facing=actual<0?-1:1;
 b.stride=((b.stride||0)+Math.hypot(actual,vertical)*8)%1040;
 if(Math.hypot(mark.worldX-b.worldX,mark.y-b.y)<=.5){b.worldX=mark.worldX;b.x=b.worldX-b.scroll;b.y=mark.y;stopBarbieWalk();delete r.observerWalk}
}
function lockRecordOne(r,now,direct=false){
 const b=mazeDot;
 if(direct){
  b.scroll=recordLockScroll(r);hero.x=recordClamp(r.doorWorld-270-b.scroll,27,W-27);
  hero.y=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.46-streetOffset(hero);
 }
 // Lock the exact view the player reached, not a new centered camera.
 r.lockFraction=(r.midWorld-b.scroll)/W;
 const mark=b.scroll+recordClamp(r.goalBarbie-b.scroll,68,W-68);
 beginStreetObserverWalk(r,mark,bcbWalkY(),direct);
 hero.phase=0;restoreBonusJoy();hurtUntil=whiteFlashUntil=0;
 nextDamageAt=now+1200;notes.length=0;clearInputs();
 b.sequenceStart=now;r.wave=0;startRecordWebIntro(r,now);
 captureStoryRoundCheckpoint('spodder-die-fight',now);
}
function startRecordWebIntro(r,now){
 r.phase='webIntro';r.webAt=now;r.saxCaptured=false;r.saxWorld??=r.doorWorld+98;
 delete r.hangingId;delete r.hangingHitAt;delete r.saxReleaseAt;
}
function recordSaxGroundFeet(){return BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*.10}
function recordSaxWorld(r){return r.saxWorld??r.doorWorld+98}
function recordHangingWorld(r){return recordSecond(r)?recordSaxWorld(r):r.midWorld}
function recordSaxSize(){return 156*streetScaleAt(.10,false)}
function recordSaxRaisedFeet(){return recordSaxGroundFeet()-recordSaxSize()*.25}
function recordSaxSuspendedFeet(now,r){
 const since=r.webAt==null?now:Math.max(0,now-r.webAt-RECORD_SAX_CAPTURE_MS);
 return recordSaxRaisedFeet()+Math.sin(since/400)*2.3;
}
function recordHangTargetY(now,r){
 // Align the guardian's lower edge with the captive's head and leave
 // his feet clearly raised above the sidewalk. Both share the same silk.
 return recordSaxSuspendedFeet(now,r)-recordSaxSize()-37;
}
function recordGroundCount(){return spiders.reduce((n,s)=>n+!s.recordSuspended,0)}
function positionRecordGuardian(r,now){
 const s=ensureRecordHangingSpider(r);
 s.x=recordHangingWorld(r)-mazeDot.scroll;s.y=recordHangTargetY(now,r);s.phase=now/95;
 if(recordSecond(r)&&(r.phase==='wave'||r.guardianCycle))updateRecordTwoGuardian(r,s,now);
 return s;
}
// The captive sax stays in his own web; only the guardian climbs.
// A kill earned while it is climbing is queued until it has fully
// disappeared and returned, so the entire attack window is playable.
function updateRecordTwoGuardian(r,s,now){
 const target=recordHangTargetY(now,r),hidden=RECORD_TWO_OFFSCREEN_Y;
 if(!r.guardianCycle){
  const exposed=r.counterattackHits>0&&now<r.counterattackUntil;
  r.guardianCycle={phase:exposed?'exposed':'ascending',at:now};
  if(!exposed){delete r.counterattackHits;delete r.counterattackUntil;}
 }
 const c=r.guardianCycle;
 if(c.phase==='exposed'&&!(r.counterattackHits>0&&now<r.counterattackUntil&&r.phase==='wave')){
  c.phase='ascending';c.at=now;delete r.counterattackHits;delete r.counterattackUntil;
  r.retreatWavePending=true;
 }
 if(c.phase==='ascending'&&now>=c.at+RECORD_TWO_RETREAT_MS){
  c.at+=RECORD_TWO_RETREAT_MS;c.phase='hidden';
 }
 if(c.phase==='hidden'&&r.phase==='wave'&&r.counterattackHits>0&&now>=c.at+RECORD_TWO_HIDDEN_MS){
  c.phase='descending';c.at=now;
 }
 if(c.phase==='descending'&&now>=c.at+RECORD_TWO_RETURN_MS){
  if(r.counterattackHits>0&&r.phase==='wave'){
   c.phase='exposed';c.at=now;r.counterattackUntil=now+RECORD_TWO_COUNTERATTACK_MS;
  }else{c.phase='ascending';c.at=now;}
 }
 let lift=0;
 if(c.phase==='ascending')lift=recordEase(recordClamp((now-c.at)/RECORD_TWO_RETREAT_MS,0,1));
 else if(c.phase==='hidden')lift=1;
 else if(c.phase==='descending')lift=1-recordEase(recordClamp((now-c.at)/RECORD_TWO_RETURN_MS,0,1));
 s.y=target+(hidden-target)*lift;
 s.recordWithdrawn=c.phase!=='exposed';
}
function ensureRecordHangingSpider(r){
 if(!recordSecond(r))return null;
 let s=spiders.find(a=>a.recordSuspended&&a.id===r.hangingId);
 if(!s){
  s={id:nextSpiderId++,reinforcement:false,recordSpider:true,recordSuspended:true,
   x:recordHangingWorld(r)-mazeDot.scroll,y:-70,hp:recordGuardianMax(r),guardianMaxHits:recordGuardianMax(r),radius:39.375,
   flashUntil:0,phase:0,walking:false};
  spiders.push(s);r.hangingId=s.id;
 }else if(s.guardianMaxHits!==recordGuardianMax(r)){
  // Older saves treated the guardian as invulnerable with ordinary HP.
  // Upgrade them once, without resetting damage in current-version saves.
  const max=recordGuardianMax(r);
  // Keep the same fraction of health lost in both the legacy 24-HP
  // and the previous 300-HP chapter-two saves. Chapter one is unchanged.
  if(recordSecond(r)&&[24,300].includes(s.guardianMaxHits)&&Number.isFinite(s.hp)){
   s.hp=recordClamp(s.hp/s.guardianMaxHits,0,1)*max;
  }else s.hp=max;
  s.guardianMaxHits=max;
 }
 return s;
}
function updateRecordWebIntro(r,now){
 if(!recordSecond(r)){
  let s=spiders.find(a=>a.recordIntroOnly&&a.id===r.hangingId);
  if(!s){s={id:nextSpiderId++,recordSpider:true,recordSuspended:true,recordIntroOnly:true,x:recordHangingWorld(r)-mazeDot.scroll,y:-90,hp:1,radius:39.375,flashUntil:0,phase:0};spiders.push(s);r.hangingId=s.id}
  s.x=recordHangingWorld(r)-mazeDot.scroll;s.phase=now/95;
  const target=BCB_SHOP_HEIGHT-87;
  if(r.phase==='webIntro'){
   const t=recordEase(recordClamp((now-r.webAt)/RECORD_HANG_DESCENT_MS,0,1));
   s.y=-90+(target+90)*t;
   if(t>=1){r.phase='webTarget';r.targetAt=now}
  }else if(r.phase==='webTarget'){
   s.y=target;r.targetAt??=now;
   if(now-r.targetAt>=5000){r.phase='webHit';r.hangingHitAt=now;s.recordWithdrawn=true}
  }else{
   const t=recordEase(recordClamp((now-r.hangingHitAt)/RECORD_HANG_DESCENT_MS,0,1));
   s.y=target+(-100-target)*t;
   if(t>=1){spiders=spiders.filter(a=>a!==s);delete r.hangingId;startRecordWave(r,now)}
  }
  return;
 }
 const age=now-r.webAt,targetY=recordHangTargetY(now,r);
 if(r.phase==='webIntro'){
  if(age<RECORD_SAX_CAPTURE_MS)return;
  r.saxCaptured=true;
  const s=ensureRecordHangingSpider(r);
  const t=recordEase(recordClamp((age-RECORD_SAX_CAPTURE_MS)/RECORD_HANG_DESCENT_MS,0,1));
  s.x=recordHangingWorld(r)-mazeDot.scroll;s.y=-75+(targetY+75)*t;s.phase=age/95;
  if(t>=1){r.phase='webTarget';r.targetAt=now;notes.length=0}
  return;
 }
 positionRecordGuardian(r,now);
 if(r.phase==='webTarget')return;
 if(now-r.hangingHitAt>=RECORD_HANG_FLASH_MS){
  // The original spider stays on the same thread with its captive. It
  // doesn't contribute to the shop's ground-wave count.
  r.saxCaptured=true;startRecordWave(r,now);
 }
}
function triggerRecordHangingSpiderHit(s,now){
 const r=recordState();
 if(!s?.recordSuspended||!recordSecond(r)||r.hangingId!==s.id)return false;
 if(r.phase==='webTarget'){
  r.phase='webHit';r.hangingHitAt=now;s.flashUntil=now+RECORD_HANG_FLASH_MS;
  // Keep GS responsive while the hit flashes and the first door opens.
 }else if(r.phase==='wave'&&now>=s.flashUntil)s.flashUntil=now+SPIDER_HIT_FRAME_MS*3;
 // Regular and desktop guided notes both keep their actual HP damage.
 // The shared burst hook below resolves the alternate victory.
 return true;
}
// Interpose only on the original main-story intro spider. Normal spider
// HP, hit flashes, score and all other game modes use the original routine.
const recordOriginalSpiderHitPose=showSpiderHitPose;
showSpiderHitPose=function(s,now){
 if(triggerRecordHangingSpiderHit(s,now))return;
 noteRecordGroundEngagement(s,now);
 return recordOriginalSpiderHitPose(s,now);
};
// Only the special guardian's direct-note defeat triggers the alternate
// ending. Ordinary spiders and the full Breast Defense use the existing
// burst routine; a final sweep in the defense phase cannot trigger this.
const recordOriginalSpiderBurst=burstSpider;
burstSpider=function(s,now,noteKill=false){
 const r=recordState();
 if(recordSecond(r)&&s?.recordSuspended&&s.id===r?.hangingId&&s.hp<=0&&['wave','webHit'].includes(r.phase)){
  startRecordGuardianVictory(r,now);return;
 }
 noteRecordGroundEngagement(s,now);
 if(noteKill&&recordSecond(r)&&r.phase==='wave'&&s?.recordSpider&&!s.recordSuspended&&s.hp<=0){
  // A direct kill, not a Breast Defense sweep, opens a counterattack
  // window. Ignoring the ground spiders never earns the damage bonus.
  // Kills while the guardian is already exposed do not extend its stay.
  // A new ground kill during the climb/hidden phase queues its return.
  if(r.guardianCycle?.phase!=='exposed'){
   r.counterattackHits=RECORD_TWO_COUNTERATTACK_HITS;delete r.counterattackUntil;
  }
 }
 return recordOriginalSpiderBurst(s,now);
};
function startRecordGuardianVictory(r,now){
 r.frozenDoor=recordDoorEvent(r.shopIndex,now);
 if(r.kiss){mazeDot.worldX=r.kiss.endX;mazeDot.x=mazeDot.worldX-mazeDot.scroll;mazeDot.y=recordTwoWatchY();stopBarbieWalk();delete r.kiss}
 delete r.observerWalk;r.phase='guardianWin';r.guardianWinAt=now;r.victory='guardian';
 delete r.nextWaveAt;delete r.nextSpawnAt;delete r.pressureAt;delete r.healthDoorActive;
 // Every remaining actor explodes exactly once, including the guardian.
 // Stop the flood before bursting the roster, not after the next frame.
 for(const s of [...spiders])recordOriginalSpiderBurst(s,now);
 r.saxReleaseAt=now;clearInputs();hero.phase=0;
 hurtUntil=whiteFlashUntil=0;mazeDot.rings=[];mazeDot.rescueUntil=0;
 nextDamageAt=now+RECORD_GUARDIAN_CELEBRATE_MS+850;
}
function updateRecordGuardianVictory(r,now){
 // The shot loop may still be processing the note that won the level,
 // so clear other notes only on the following frame.
 notes.length=0;hero.phase=0;
 if(now-r.guardianWinAt<RECORD_GUARDIAN_CELEBRATE_MS)return;
 restoreBonusJoy();
 mazeDot.walking=true;mazeDot.stride=0;
 r.phase='done';r.completedAt=now;
 if(!mazeWave.sweepLoot?.items?.length)delete mazeWave.sweepLoot;delete mazeWave.childEvacuation;
 clearInputs();hurtUntil=whiteFlashUntil=0;nextDamageAt=now+850;
 if(recordSecond(r)){mazeDot.y=bcbWalkY();startInterludeThree(now)}
 if(typeof saveRunProgress==='function')saveRunProgress(true);
}
function startInterludeThree(now){
 if(typeof freePlayBlocksProgress==='function'&&freePlayBlocksProgress())return false;
 if(mazeWave.interludeThree)return;
 mazeWave.interludeThree={startedAt:now,kids:0,cyclists:0};
 const i=initInterludeOne(now);if(i){i.rider=null;i.flurry=null;scheduleCyclist(i,now,true)}
 delete mazeWave.sidewalkChild;scheduleSidewalkChild(now,true);
 captureStoryRoundCheckpoint('interlude-3',now);
}
function recordDoorEvent(index,now){
 const r=recordState();
 if(!r||r.shopIndex!==index||r.doorStart==null)return null;
 if(r.phase==='help')return r.frozenDoor??null;
 if(r.phase==='defense'||r.phase==='guardianWin'){
  const openness=(r.frozenDoor?.openness||0)*recordClamp(1-(now-(r.guardianWinAt??r.defenseAt))/400,0,1);
  return openness>0?{start:r.doorStart,openness}:null;
 }
 if(r.phase!=='wave')return null;
 if(r.floodAt!=null){
  const t=recordClamp((now-r.floodAt)/200,0,1);
  return {start:r.doorStart,openness:(r.floodFromOpen||0)+(1-(r.floodFromOpen||0))*t};
 }
 now=recordTwoFrozenNow(r,now);
 const age=now-r.doorStart;
 if(age<0)return null;
 if(age<RECORD_JIGGLE_MS)return {start:r.doorStart,jiggle:Math.sin(age/28)*3.5*Math.sin(Math.PI*age/RECORD_JIGGLE_MS),openness:0};
 const opening=recordClamp((age-RECORD_JIGGLE_MS)/RECORD_OPEN_MS,0,1);
 if(r.spawned<r.wave||r.lastSpawnAt==null)return {start:r.doorStart,openness:opening};
 if(r.lastSpawnAt==null)return null;
 const close=recordClamp(1-(now-r.lastSpawnAt-RECORD_ENTRY_MS)/350,0,1);
 return close>0?{start:r.doorStart,openness:Math.min(close,opening)}:null;
}
function spawnRecordSpider(r,now){
 // Dedicated chapter waves ignore the ambient SPIDER_LIMIT; even large
 // waves finish spawning after space opens in the concurrent crowd.
 const i=r.spawned,door=shopDoor(r.shopIndex),x=door.x;
 const side=i%2===0?-1:1,fan=side*(r.floodAt!=null?45+(i*37%105):45+Math.min(95,Math.floor(i/2)*24));
 const s={reinforcement:false,id:nextSpiderId++,x,y:BCB_SHOP_HEIGHT+3-18,
  radius:39.375,hp:SPIDER_MAX_HITS,flashUntil:0,phase:Math.random()*Math.PI*2,recordSpider:true};
 const fromY=BCB_SHOP_HEIGHT-7-streetOffset(s);
 s.y=fromY;
 s.recordIngress={start:now,fromWorld:r.doorWorld,fromY,toWorld:r.doorWorld+fan,
  toY:BCB_SHOP_HEIGHT+46+(i%3)*18-streetOffset(s)};
 spiders.push(s);r.spawned++;r.lastSpawnAt=now;
}
function recordTwoPressureTarget(guardian){
 const max=guardian.guardianMaxHits||RECORD_TWO_GUARDIAN_HITS;
 const lost=recordClamp(max-guardian.hp,0,max);
 return Math.min(RECORD_TWO_HEALTH_STEPS,1+Math.floor(lost*RECORD_TWO_HEALTH_STEPS/max));
}
// Keep the eighth-health pressure floor, without unbounded exponential waves.
function updateRecordTwoPressure(r,now,guardian){
 const floor=recordTwoPressureTarget(guardian),live=recordGroundCount();
 if(!r.boundedWaves){
  // Migrate active saves without deleting actors or resetting guardian HP.
  r.sharedWaveRules=true;r.boundedWaves=true;r.healthFloor=floor;
  r.wave=Math.min(RECORD_TWO_LIVE_LIMIT,Math.max(1,r.wave||0,floor,live));
  delete r.healthDoorActive;delete r.floodAt;delete r.retreatWavePending;
  resetRecordWaveBatch(r,now,live);
  r.nextBatchAt=now+recordTwoFlowDelay(r,RECORD_TWO_BATCH_GAP_MS);
  if(r.spawned===r.wave){r.doorStart=now-RECORD_JIGGLE_MS-RECORD_OPEN_MS-RECORD_ENTRY_MS-351;r.lastSpawnAt=now-RECORD_ENTRY_MS-351}
  return;
 }
 if(floor<=(r.healthFloor??0))return;
 r.healthFloor=floor;
 const pending=Math.max(0,r.wave-r.spawned);
 if(live+pending<floor)r.retreatWavePending=true;
}
function updateRecordTwoWave(r,now,guardian){
 updateRecordTwoPressure(r,now,guardian);
 const limit=recordTwoLiveLimit(r);
 // Once the sixteenth-note boost begins, sustain a genuine swarm.
 if(r.kissBoost){
  r.wave=limit;
  if(r.spawned>=r.wave&&recordGroundCount()<limit){r.spawned=recordGroundCount();r.doorStart=now-RECORD_JIGGLE_MS-RECORD_OPEN_MS;r.nextSpawnAt=now}
 }
 if(r.spawned<r.wave&&now>=r.nextSpawnAt&&recordGroundCount()<limit){
  const count=Math.min(r.kissBoost?4:1,r.wave-r.spawned,limit-recordGroundCount());
  for(let i=0;i<count;i++)spawnRecordSpider(r,now);
  r.nextSpawnAt=now+recordTwoFlowDelay(r,RECORD_TWO_SPAWN_MS);
  r.nextBatchAt=Math.max(r.nextBatchAt||0,now+recordTwoFlowDelay(r,RECORD_TWO_BATCH_GAP_MS));
 }
 if(r.spawned<r.wave)return;
 const live=recordGroundCount(),readyAt=(r.lastSpawnAt??r.doorStart??now)+RECORD_ENTRY_MS;
 // Never open another door when there is no room for another spider.
 if(live>=limit)return;
 if(live===0)r.nextWaveAt??=now+recordTwoFlowDelay(r,RECORD_TWO_BATCH_GAP_MS);
 else delete r.nextWaveAt;
 r.pressureAt=Math.max(r.pressureAt??Math.max(now,readyAt)+recordTwoFlowDelay(r,RECORD_TWO_IDLE_PRESSURE_MS),readyAt+recordTwoFlowDelay(r,RECORD_TWO_IDLE_PRESSURE_MS));
 if(now<Math.max(r.nextBatchAt||0,readyAt+350))return;
 if(r.retreatWavePending||(live===0&&now>=r.nextWaveAt)||now>=r.pressureAt)startRecordWave(r,now,live);
}
// Only Spodder Die 2 uses physical retreats. The opening hit still
// triggers the fight; each ground-spider kill earns a return window.
function recordTwoVulnerable(r,now){
 return r.phase==='wave'&&r.guardianCycle?.phase==='exposed'&&recordTwoFrozenNow(r,now)<r.counterattackUntil&&r.counterattackHits>0;
}
function recordSpiderNoteDamage(s,base,now){
 const r=recordState();
 if(s?.recordIntroOnly&&r&&!recordSecond(r)){
  if(r.phase==='webTarget'){r.phase='webHit';r.hangingHitAt=now;s.flashUntil=now+250;s.recordWithdrawn=true}
  return 0;
 }
 if(!s?.recordSuspended||!recordSecond(r)||s.id!==r.hangingId)return base;
 if(r.phase==='webTarget')return base; // same opening trigger as chapter one
 if(!recordTwoVulnerable(r,now))return 0;
 if(!(base>0))return 0;
 r.counterattackHits--;
 if(r.counterattackHits===0){
  r.guardianCycle={phase:'ascending',at:recordTwoFrozenNow(r,now)};r.retreatWavePending=true;
  delete r.counterattackUntil;s.recordWithdrawn=true;
 }
 const visible=spiders.filter(a=>a!==s&&a.recordSpider&&!a.recordSuspended&&!a.recordIngress&&a.hp>0&&a.x>=0&&a.x<=W&&a.y>=0&&a.y<=H).length;
 return base*Math.min(RECORD_TWO_MAX_DAMAGE_MULTIPLIER,1+Math.floor(visible/2));
}
function updateRecordWave(r,now){
 r.saxCaptured=true;
 if(recordSecond(r)){updateRecordTwoWave(r,now,positionRecordGuardian(r,now));return}
 if(!recordSecond(r)&&r.floodAt==null&&life<=RECORD_FLOOD_JOY){
  r.floodFromOpen=recordDoorEvent(r.shopIndex,now)?.openness||0;
  r.floodAt=now;r.nextSpawnAt=now;delete r.nextWaveAt;delete r.pressureAt;
 }
 if(!recordSecond(r)&&r.floodAt!=null){
  // Never close the door between batches from here until Barbie intervenes.
  // Spawn eight each tenth of a second, spreading them across the street.
  if(now>=r.nextSpawnAt){
   const count=Math.min(RECORD_FLOOD_BATCH,RECORD_LIVE_LIMIT-recordGroundCount());
   for(let i=0;i<count;i++)spawnRecordSpider(r,now);
   r.nextSpawnAt=now+RECORD_FLOOD_MS;
  }
  return;
 }
 // Bring older oversized saved batches back within the live ceiling.
 r.wave=Math.min(r.wave,RECORD_LIVE_LIMIT);
 r.spawned=Math.min(r.spawned,r.wave);
 if(r.spawned<r.wave&&now>=r.nextSpawnAt&&recordGroundCount()<RECORD_LIVE_LIMIT){
  const batch=r.wave<=4?2:r.wave<=12?3:r.wave<=24?4:6;
  const count=Math.min(batch,r.wave-r.spawned,RECORD_LIVE_LIMIT-recordGroundCount());
  for(let i=0;i<count;i++)spawnRecordSpider(r,now);
  r.nextSpawnAt=now+RECORD_SPAWN_MS;
 }
 if(r.spawned<r.wave)return;
 const live=recordGroundCount();
 if(live===0){
  delete r.pressureAt;
  r.nextWaveAt??=Math.max(now+350,(r.lastSpawnAt||now)+RECORD_ENTRY_MS+200);
  if(now>=r.nextWaveAt)startRecordWave(r,now);
  return;
 }
 // Every two seconds after the batch enters, increase the target,
 // regardless of whether GS is shooting or running. Keep living attackers.
 if(r.wave===RECORD_LIVE_LIMIT&&live>=RECORD_LIVE_LIMIT)return;
 const readyAt=(r.lastSpawnAt??r.doorStart??now)+RECORD_ENTRY_MS;
 r.pressureAt=readyAt+RECORD_ONE_ESCALATION_MS;
 if(now>=r.pressureAt)startRecordWave(r,now,live);
}
function recordSpiderIngress(s,now){
 const e=s.recordIngress;if(!e)return false;
 const t=recordClamp((now-e.start)/RECORD_ENTRY_MS,0,1),oldX=s.x,oldY=s.y;
 s.x=(e.fromWorld+(e.toWorld-e.fromWorld)*t)-mazeDot.scroll;
 s.y=e.fromY+(e.toY-e.fromY)*t;
 advanceEnemyWalk(s,oldX,oldY);s.phase+=.035;
 if(t>=1){delete s.recordIngress;mazePlans.delete(s)}
 return true;
}
function recordClampSpider(s){
 s.x=recordClamp(s.x,Math.max(27,mazeActorRadius(s)),W-Math.max(27,mazeActorRadius(s)));
 s.y=recordClamp(s.y,bcbMinY(s),H-streetOffset(s));
}
// Use the established dodge and lane-aligned pursuit for ordinary waves.
// When the swarm grows, a lighter flocking step keeps dense groups moving
// instead of doing expensive all-pairs maze routing or blocking the door.
function recordCrowdGrid(actors){
 const grid=new Map();
 for(const a of actors){
  const key=Math.floor(a.x/64)+','+Math.floor(a.y/64);
  let list=grid.get(key);if(!list)grid.set(key,list=[]);
  list.push({id:a.id,x:a.x,y:a.y});
 }
 return grid;
}
function recordCrowdNeighbors(grid,x,y){
 const cx=Math.floor(x/64),cy=Math.floor(y/64),near=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const cell=grid.get((cx+dx)+','+(cy+dy));if(cell)near.push(...cell);
 }
 return near;
}
function recordCrowdStep(s,dt,grid){
 const x=s.x,y=s.y,dx=hero.x-x,dy=streetFeet(hero)-streetFeet(s),d=Math.hypot(dx,dy)||1;
 let vx=dx/d,vy=dy/d;
 for(const a of recordCrowdNeighbors(grid,x,y)){
  if(a.id===s.id)continue;
  const ox=x-a.x,oy=y-a.y,space=Math.hypot(ox,oy);
  if(space>1&&space<57){
   const force=(57-space)/57*1.2;vx+=ox/space*force;vy+=oy/space*force;
  }else if(space<=1){vx+=Math.cos(s.id*2.4)*.35;vy+=Math.sin(s.id*2.4)*.35}
 }
 const speed=86,mag=Math.hypot(vx,vy)||1;
 s.x+=vx/mag*speed*dt;s.y+=vy/mag*speed*dt;
 recordClampSpider(s);advanceEnemyWalk(s,x,y);
}
function updateRecordBurstEffects(dt,now){
 for(let i=spiderBursts.length-1;i>=0;i--){
  const b=spiderBursts[i];
  for(const p of b.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=210*dt;p.angle+=p.spin*dt;p.life-=dt}
  if(now-b.start>1400)spiderBursts.splice(i,1);
 }
}
function updateRecordSpiders(dt,now){
 const r=recordState();
 if(!r||r.phase==='done')return false;
 if(r.phase==='wave'){
  const ground=spiders.filter(s=>!s.recordSuspended),positions=recordCrowdGrid(ground);
  for(const s of ground){
   if(recordSpiderIngress(s,now))continue;
   s.phase+=dt*9;
   if(ground.length<=4&&r.floodAt==null)mazeMoveActor(s,dt,86);
   else if(r.floodAt!=null||ground.length>24||!mazeDodge(s,dt))recordCrowdStep(s,dt,positions);
   recordClampSpider(s);
  }
  updateRecordBurstEffects(dt,now);return true;
 }
 if(r.phase==='guardianWin'){updateRecordBurstEffects(dt,now);return true}
 if(r.phase==='help'){
  // Freeze the fatal pounce at full extension while GS calls for help.
  const attacker=spiders.find(s=>s.id===r.attackerId);
  if(attacker?.contactStrike)attacker.contactStrike.start=now-ENEMY_CONTACT_STRIKE_MS*.34;
  return true;
 }
 if(r.phase==='defense'){
  const t=recordEase(recordClamp((now-r.defenseAt)/1100,0,1));
  for(const s of spiders){
   const p=s.recordPart;
   if(!p)continue;
   const oldX=s.x,oldY=s.y;
   s.x=p.fromWorld+(p.toWorld-p.fromWorld)*t-mazeDot.scroll;
   s.y=p.fromY+(p.toY-p.fromY)*t;
   recordClampSpider(s);advanceEnemyWalk(s,oldX,oldY);
   s.phase+=dt*9;
  }
  updateRecordBurstEffects(dt,now);return true;
 }
 return true;
}
function beginRecordRescue(now,attacker,manual=false){
 const r=recordState();
 if(r?.phase!=='wave')return false;
 if(recordSecond(r)&&!manual){
  if(r.emergencyRescueUsed)return false;
  r.emergencyRescueUsed=true;
 }
 delete r.observerWalk;
 if(recordSecond(r)){delete r.counterattackUntil;delete r.counterattackHits;}
 // Collect visible children before switching to the protected rescue phase.
 if(typeof beginChildEvacuation==='function')beginChildEvacuation(now);
 r.frozenDoor=recordDoorEvent(r.shopIndex,now);
 r.phase='help';r.helpAt=now;r.attackerId=attacker?.id;
 delete r.pressureAt;
 if(attacker?.contactStrike)attacker.contactStrike.start=now-ENEMY_CONTACT_STRIKE_MS*.34;
 r.rescueFromWorld=mazeDot.worldX;
 r.rescueGoalWorld=recordRescueCenterWorld();
 r.rescueHeroWorld=hero.x+mazeDot.scroll;
 stopBarbieWalk();mazeDot.rings=[];mazeDot.rescueUntil=0;
 notes.length=0;clearInputs();hero.phase=0;
 // GS remains alive but in his existing struck PNG. No shirt, game-over
 // transition, high-score submission, or checkpoint reset takes place.
 if(!manual)life=0;hurtUntil=now+1000;whiteFlashUntil=0;nextDamageAt=now+12000;
 updateLifeDisplay();
 return true;
}
function recordRescueCenterWorld(){return mazeDot.scroll+W/2}
function positionRecordRescueBarbie(r,now){
 const b=mazeDot;
 // Recompute against the current width: old saves, resizing, and rotating
 // a phone all lead to the same horizontally centered foreground reveal.
 r.rescueGoalWorld=recordRescueCenterWorld();
 if(r.phase!=='defense')return;
 if(b.crossing){
  const t=recordEase(recordClamp((now-b.walkAt)/BCB_CROSS_MS,0,1));
  b.worldX=b.crossing==='back'?
   r.rescueGoalWorld+(r.rescueFromWorld-r.rescueGoalWorld)*t:
   r.rescueFromWorld+(r.rescueGoalWorld-r.rescueFromWorld)*t;
 }else if(!b.walking)b.worldX=r.rescueGoalWorld;
 b.x=b.worldX-b.scroll;
}
function startRecordDefense(r,now){
 r.phase='defense';r.defenseAt=now;
 r.rescueGoalWorld=recordRescueCenterWorld();
 const b=mazeDot;
 b.bonusHitAt=now;b.stage=0;b.lowerAt=0;b.crossing='out';b.walkAt=now+1100;b.walkStep=0;
 // Part the crowd away from the path between her sidewalk mark and
 // her fixed center-stage reveal, irrespective of GS’s frozen position.
 const low=Math.min(r.rescueFromWorld,r.rescueGoalWorld)-mazeDot.scroll;
 const high=Math.max(r.rescueFromWorld,r.rescueGoalWorld)-mazeDot.scroll;
 const mid=(low+high)/2;
 for(const s of spiders){
  if(s.recordSuspended)continue;
  const side=s.x<mid?-1:s.x>mid?1:s.id%2?1:-1;
  const toX=side<0?Math.min(s.x,low-82-(s.id%3)*22):Math.max(s.x,high+82+(s.id%3)*22);
  s.recordPart={fromWorld:s.x+mazeDot.scroll,fromY:s.y,
   toWorld:mazeDot.scroll+recordClamp(toX,40,W-40),
   toY:recordClamp(s.y+(s.id%3-1)*28,bcbMinY(s),H-streetOffset(s))};
  delete s.contactStrike;delete s.recordIngress;delete s.evade;
 }
}
function updateRecordRescue(r,dt,now){
 // Keep GS frozen in the hit pose until the entire defense is over.
 hurtUntil=now+500;hero.phase=0;
 if(recordSecond(r))positionRecordGuardian(r,now);
 if(r.phase==='help'){
  const kidsDone=!mazeWave.childEvacuation||advanceChildEvacuation(now);
  if(kidsDone&&now-r.helpAt>=1550)startRecordDefense(r,now);
  return;
 }
 const b=mazeDot;
 // Reuse the foreground walk/reveal/reverse/return frames, but always
 // perform the rescue at center stage, never next to the player.
 positionRecordRescueBarbie(r,now);
 updateMazeAura(now);
 if(!recordSecond(r)&&r.saxReleaseAt==null&&b.boomUntil&&spiders.length===0)r.saxReleaseAt=now;
 updateBcbCycle(dt,now);
 if(b.walking&&!b.crossing&&b.revealAt==null&&!b.boomUntil&&b.reverseAt==null&&life===MAX_LIFE){
  if(recordSecond(r)){
   r.phase='wave';delete r.healthDoorActive;delete r.frozenDoor;
   // Retain the current difficulty and HP, but give GS a genuine break.
   // Do not escalate simply because Barbie helped.
   r.wave=Math.min(RECORD_TWO_LIVE_LIMIT,Math.max(1,r.wave||1,recordTwoPressureTarget(ensureRecordHangingSpider(r))));
   r.boundedWaves=true;r.sharedWaveRules=true;
   r.healthFloor=recordTwoPressureTarget(ensureRecordHangingSpider(r));
   resetRecordWaveBatch(r,now+RECORD_TWO_RESCUE_GRACE_MS,recordGroundCount());
   r.nextBatchAt=now+RECORD_TWO_RESCUE_GRACE_MS+recordTwoFlowDelay(r,RECORD_TWO_BATCH_GAP_MS);
   delete r.retreatWavePending;
   b.worldX=r.rescueFromWorld;b.x=b.worldX-b.scroll;b.y=recordTwoWatchY();stopBarbieWalk();
   for(const s of spiders)delete s.recordPart;
  }else{r.phase='done';r.completedAt=now;}
  delete mazeWave.childEvacuation;
  notes.length=0;clearInputs();hurtUntil=whiteFlashUntil=0;nextDamageAt=now+850;
  b.rescueUntil=0;
  if(typeof saveRunProgress==='function')saveRunProgress(true);
 }
}
function updateRecordEncounter(dt,now){
 if(!recordStoryEnabled())return false;
 if(!recordState())startRecordEncounter(now);
 const r=recordState();
 migrateRecordApproach(r);migrateRecordOne(r);
 if(r.kiss&&typeof updateGauntletKiss==='function'){updateGauntletKiss(r,dt,now);return true}
 if(recordSecond(r)&&r.phase==='wave'&&!r.kissBoost){
  r.waveStartedAt??=now;
  if(now-r.waveStartedAt>=RECORD_TWO_KISS_MS&&typeof startStreetKiss==='function'){
   delete r.observerWalk;
   if(startStreetKiss(r,now,true))return true;
  }
 }
 if(recordTwoObserverActive(r)&&!r.observerWalk)mazeDot.y=recordTwoWatchY();
 if(r.observerWalk&&['webIntro','webTarget','webHit','wave'].includes(r.phase))updateStreetObserverWalk(r,dt);
 if(r.phase==='waiting'){if(hero.x+mazeDot.scroll<r.midWorld)return false;recordSecond(r)?lockRecordTwo(r,now):lockRecordOne(r,now)}
 else if(['webIntro','webTarget','webHit'].includes(r.phase))updateRecordWebIntro(r,now);
 else if(r.phase==='wave')updateRecordWave(r,now);
 else if(r.phase==='guardianWin')updateRecordGuardianVictory(r,now);
 else if(recordRescueActive())updateRecordRescue(r,dt,now);
 else return false;
 return true;
}
function resizeRecordEncounter(ratio){
 const r=recordState();
 if(!r||r.phase==='done')return false;
 migrateRecordApproach(r);
 if(r.phase==='waiting'){if(recordSecond(r))r.saxWorld=recordTwoSaxWorld(r);return false}
 if(ratio===1)return true;
 if(recordSecond(r))r.saxWorld=recordTwoSaxWorld(r);
 const b=mazeDot,oldScroll=b.scroll,heroWorld=hero.x+oldScroll;
 b.scroll=recordLockScroll(r);
 const delta=b.scroll-oldScroll;
 b.x=b.worldX-b.scroll;hero.x=recordClamp(heroWorld-b.scroll,27,W-27);
 if(recordRescueActive())positionRecordRescueBarbie(r,gameNow());
 for(const s of spiders){s.x=s.recordSuspended?recordHangingWorld(r)-b.scroll:s.x-delta;if(!s.recordIngress&&!s.recordSuspended)recordClampSpider(s)}
 for(const note of notes)for(const key of ['x','startX','targetX'])if(Number.isFinite(note[key]))note[key]-=delta;
 if(typeof pointAwards!=='undefined')for(const award of pointAwards)award.x-=delta;
 return true;
}
// The PNGs sit INSIDE the upper-left storefront area. Keep the field at
// its original scale and never move the scene or its characters.
const recordHelpCaption=document.getElementById('recordHelpCaption');
const recordHelpArena=document.getElementById('arena');
function recordHelpLayout(rect,obstacles=[]){
 const w=rect.width,h=rect.height,pad=Math.max(6,w*.018),gap=7,ratio=640/368+640/248;
 if(w<=0||h<=0)return null;
 const rightLimit=w*.55,band=h*.25;
 const maxH=Math.min(76,h*.12,(rightLimit-pad*2-gap)/ratio);
 for(let size=maxH;size>=Math.min(16,maxH);size-=2){
  const width=size*ratio+gap;
  const xs=[pad,...obstacles.map(b=>b.right+6)].sort((a,b)=>a-b);
  const ys=[pad,...obstacles.map(b=>Math.max(pad,b.bottom+6))].sort((a,b)=>a-b);
  for(const x of xs)for(const y of ys){
   if(x<pad||x+width>rightLimit||y+size>band)continue;
   if(obstacles.some(b=>b.left<x+width+2&&b.right>x-2&&b.top<y+size+2&&b.bottom>y-2))continue;
   return {x,y,size,gap,width};
  }
 }
 // On exceptionally short displays stay inside the field and in the
 // upper-left storefront, rather than adding any matte or scaling.
 const size=Math.max(8,Math.min(maxH,h*.078));
 return {x:pad,y:Math.max(pad,h*.15),size,gap,width:size*ratio+gap};
}
function recordHelpObstacles(rect){
 const boxes=[];
 for(const el of document.querySelectorAll('.life-panel, #totalScore, #gameHeader, .controls')){
  const b=el.getBoundingClientRect();
  if(!b.width||!b.height||b.right<=rect.left||b.left>=rect.right||b.bottom<=rect.top||b.top>=rect.bottom)continue;
  boxes.push({left:b.left-rect.left,right:b.right-rect.left,top:b.top-rect.top,bottom:b.bottom-rect.top});
 }
 return boxes;
}
function hideRecordHelpCaption(){
 if(recordHelpCaption)recordHelpCaption.hidden=true;
}
function syncRecordHelp(now){
 if(!recordHelpCaption||!recordHelpArena)return;
 const r=(typeof streetDefenseState==='function'?streetDefenseState():null)??recordState();
 if(r?.phase!=='help'||!gameActive){
  if(!recordHelpCaption.hidden)hideRecordHelpCaption();
  return;
 }
 const rect=canvas.getBoundingClientRect(),arena=recordHelpArena.getBoundingClientRect();
 const p=recordHelpLayout(rect,recordHelpObstacles(rect));
 if(!p){hideRecordHelpCaption();return}
 Object.assign(recordHelpCaption.style,{left:(p.x+rect.left-arena.left)+'px',top:(p.y+rect.top-arena.top)+'px',height:p.size+'px',gap:p.gap+'px'});
 recordHelpCaption.hidden=false;
 const age=now-r.helpAt;
 for(const [i,art] of Array.from(recordHelpCaption.children).entries())drawRecordHelpLetters(art,i,age-i*600,p.size);
}
// The original hand-lettered PNGs contain connected script and a flourish.
// Trace their letter joins into adjoining masks; once landed, replace all
// slices with the exact uncut original artwork to eliminate any seams.
const RECORD_HELP_CUTS=[
 {h:368,cuts:[
  [[0,0],[0,368]],
  [[213,0],[213,91],[195,120],[199,148],[185,207],[173,253],[173,368]],
  [[318,0],[316,91],[307,112],[303,151],[291,199],[286,251],[286,368]],
  [[465,0],[454,75],[437,97],[421,124],[390,171],[371,220],[338,306],[338,368]],
  [[520,0],[518,106],[519,154],[511,190],[487,225],[498,258],[510,368]],
  [[640,0],[640,368]]]},
 {h:248,cuts:[
  [[0,0],[0,248]],
  [[224,0],[221,64],[214,100],[212,129],[200,173],[191,248]],
  [[292,0],[289,79],[291,100],[283,126],[277,177],[270,248]],
  [[365,0],[365,85],[348,115],[345,145],[334,177],[334,248]],
  [[447,0],[446,83],[432,106],[429,145],[421,177],[416,248]],
  [[506,0],[505,77],[490,109],[478,155],[476,177],[476,248]],
  [[558,0],[557,85],[552,116],[548,134],[531,169],[535,248]],
  [[640,0],[640,248]]]}
];
const recordHelpLetterCache=new WeakMap();
function recordHelpLetterLayers(word,index){
 let cached=recordHelpLetterCache.get(word);if(cached)return cached;
 const original=word.querySelector('img'),{h,cuts}=RECORD_HELP_CUTS[index],layers=[];
 for(let i=0;i<cuts.length-1;i++){
  const left=cuts[i],right=cuts[i+1],poly=[...left,...right.slice().reverse()];
  const glyph=original.cloneNode(false);glyph.classList.add('help-letter');glyph.setAttribute('aria-hidden','true');
  glyph.style.clipPath='polygon('+poly.map(([x,y])=>x/640*100+'% '+y/h*100+'%').join(',')+')';
  const xs=poly.map(p=>p[0]);glyph.style.transformOrigin=((Math.min(...xs)+Math.max(...xs))/1280*100)+'% 50%';
  word.appendChild(glyph);layers.push(glyph);
 }
 cached={original,layers};recordHelpLetterCache.set(word,cached);return cached;
}
function drawRecordHelpLetters(word,index,age,size){
 const {original,layers}=recordHelpLetterLayers(word,index),stagger=57,flight=315,settle=125;
 const complete=age>=flight+settle+(layers.length-1)*stagger;
 word.style.opacity=String(recordClamp(age/110,0,1));word.style.transform='none';
 original.style.visibility=complete?'visible':'hidden';
 for(const [i,glyph] of layers.entries()){
  const local=age-i*stagger,active=!complete&&local>=0;
  glyph.style.visibility=active?'visible':'hidden';
  if(!active)continue;
  const t=recordClamp(local/flight,0,1),rest=1-t*t*(3-2*t),side=i%2===0?-1:1;
  const bounce=local>=flight&&local<flight+settle?(1-(local-flight)/settle)*Math.sin((local-flight)/settle*Math.PI*2+Math.PI/2):0;
  const scale=1+1.35*rest;
  glyph.style.opacity=String(recordClamp(local/75,0,1));
  glyph.style.transform='translate('+side*size*(.7+i%3*.16)*rest+'px,'+(size*1.7*rest-size*.22*Math.sin(t*Math.PI))+'px) rotate('+side*.28*rest+'rad) scale('+scale*(1+.13*bounce)+','+scale*(1-.16*bounce)+')';
 }
}

// Saxophone sprite sheet, two playing poses, startled pose and wrapped pose.
function recordSaxView(now){
 const r=recordState();if(!recordSecond(r))return null;
 const x=recordSaxWorld(r)-mazeDot.scroll,ground=recordSaxGroundFeet();
 const depth=streetScaleAt(.10,false),size=recordSaxSize();
 if(x<-size||x>W+size)return null;
 const play=(Math.floor(now/230)%2+2)%2;
 let feet=ground,frame=play,thread=0,wrap=0,playing=true,wiggle=0;
 if(r.phase==='webIntro'){
  const age=now-r.webAt;
  if(age>=RECORD_SAX_PLAY_MS){
   const t=age-RECORD_SAX_PLAY_MS;
   playing=false;frame=2;
   if(t<RECORD_WEB_DROP_MS)thread=recordEase(recordClamp(t/RECORD_WEB_DROP_MS,0,1));
   else{
    thread=1;wrap=recordEase(recordClamp((t-RECORD_WEB_DROP_MS)/RECORD_WEB_WRAP_MS,0,1));
    if(wrap>=.8)frame=3;
    if(!recordSecond(r)){
     const wrappedAge=t-RECORD_WEB_DROP_MS-RECORD_WEB_WRAP_MS;
     if(wrappedAge>=0){
      const lift=recordClamp((wrappedAge-RECORD_ONE_WIGGLE_MS)/RECORD_ONE_HOIST_MS,0,1);
      frame=3;wrap=1;feet=ground+(RECORD_ONE_HIDDEN_FEET-ground)*recordEase(lift);
      wiggle=Math.sin(wrappedAge/75)*size*.065*(1-lift);
      feet-=Math.abs(Math.sin(wrappedAge/95))*size*.025*(1-lift);
     }
    }else{
     const lift=recordClamp((t-RECORD_WEB_DROP_MS-RECORD_WEB_WRAP_MS)/RECORD_SAX_LIFT_MS,0,1);
     if(lift>0){frame=3;wrap=1;feet=ground+(recordSaxRaisedFeet()-ground)*recordEase(lift)}
     if(lift>=1)feet=recordSaxSuspendedFeet(now,r);
    }
   }
  }
 }else if(r.phase!=='approach'&&r.phase!=='waiting'&&r.phase!=='done'){
  if(r.saxReleaseAt==null){
   playing=false;frame=3;thread=1;wrap=1;feet=recordSecond(r)?recordSaxSuspendedFeet(now,r):RECORD_ONE_HIDDEN_FEET;
  }else if(now-r.saxReleaseAt<RECORD_SAX_LOWER_MS){
   playing=false;frame=3;thread=1;wrap=1;
   const t=recordEase(recordClamp((now-r.saxReleaseAt)/RECORD_SAX_LOWER_MS,0,1));
   const raised=recordSecond(r)?recordSaxSuspendedFeet(r.saxReleaseAt,r):RECORD_ONE_HIDDEN_FEET;
   feet=raised+(ground-raised)*t;
  }else if(now-r.saxReleaseAt<RECORD_SAX_LOWER_MS+RECORD_SAX_UNWRAP_MS){
   const t=recordClamp((now-r.saxReleaseAt-RECORD_SAX_LOWER_MS)/RECORD_SAX_UNWRAP_MS,0,1);
   frame=t<.45?3:2;playing=false;thread=wrap=1-recordEase(t);
  }
 }
 if(!recordSecond(r)&&feet<=0)return null;
 return {x:x+wiggle,feet,ground,depth,size,frame,thread,wrap,playing};
}
function drawRecordSilk(x1,y1,x2,y2,bend=0,alpha=1,width=1.65){
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo((x1+x2)/2+bend,(y1+y2)/2,x2,y2);
 ctx.strokeStyle='rgba(45,39,50,.64)';ctx.lineWidth=width+1.7;ctx.stroke();
 ctx.strokeStyle='#f8f3e9';ctx.lineWidth=width;ctx.stroke();ctx.restore();
}
function drawRecordSaxSilk(a,now){
 if(!a||!(a.thread>0))return;
 const length=Math.max(0,a.feet-a.size*.79);
 drawRecordSilk(a.x,0,a.x+1,length*a.thread,Math.sin(now/180)*3,.92,2.3);
}
function drawRecordSaxNotes(a,now){
 if(!a.playing||typeof noteSprites==='undefined')return;
 const r=recordState(),cycle=700,lifetime=1750;
 const start=r.saxReleaseAt!=null?r.saxReleaseAt+RECORD_SAX_LOWER_MS+RECORD_SAX_UNWRAP_MS:r.start;
 for(let i=0;i<3;i++){
  const emitted=Math.floor(now/cycle)*cycle-i*cycle,age=now-emitted,t=age/lifetime;
  if(emitted<start||t<0||t>=1)continue;
  const art=noteSprites[3+i%2];if(!art?.complete||!art.naturalWidth)continue;
  const h=(11+3*i)*a.depth,w=h*art.naturalWidth/art.naturalHeight;
  ctx.save();ctx.globalAlpha=Math.min(1,t*9,(1-t)*2)*.9;ctx.shadowBlur=4;ctx.shadowColor='#ffe39b';
  ctx.drawImage(art,a.x+a.size*.22+(25+22*i)*t+Math.sin(t*7+i)*6-w/2,a.feet-a.size*.66-64*t-h/2,w,h);ctx.restore();
 }
}
function drawRecordSaxophone(a,now){
 if(!a||!recordSaxArt.complete||!recordSaxArt.naturalWidth)return;
 const fw=recordSaxArt.naturalWidth/2,fh=recordSaxArt.naturalHeight/2;
 if(a.feet>=a.ground-a.size*.4){
  ctx.save();ctx.fillStyle=a.feet>=a.ground-4?'rgba(22,13,25,.33)':'rgba(22,13,25,.17)';ctx.beginPath();ctx.ellipse(a.x,a.ground,a.size*.19,4.8*a.depth,0,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 const w=a.size*fw/fh;
 ctx.drawImage(recordSaxArt,a.frame%2*fw,Math.floor(a.frame/2)*fh,fw,fh,a.x-w/2,a.feet-a.size,w,a.size);
 // The wrapped sprite already contains its web; do not draw moving coils over it.
 drawRecordSaxNotes(a,now);
}
function drawRecordWebAndHanging(now){
 const a=recordSaxView(now);
 if(a)drawRecordSaxSilk(a,now);
 const r=recordState();if(!r||r.phase==='done')return;
 const s=spiders.find(a=>a.recordSuspended&&a.id===r.hangingId);
 if(!s)return;
 const depth=streetDepth(s),x=s.x,y=streetY(s),h=76*MAZE_SPIDER_SCALE*depth,w=114*MAZE_SPIDER_SCALE*depth;
 if(y+h/2<0)return;
 // The hanging spider spins extra strands: a tether plus looping side
 // silk, grown as it descends, rather than a static web on the storefront.
 const length=Math.max(0,y-h*.25),phase=now/140;
 if(!a?.thread)drawRecordSilk(x,0,x,length,Math.sin(phase)*3,.96,2.2);
 const webProgress=Math.min(1,length/145);
 if(webProgress>0){
  for(let i=0;i<4;i++){
   const side=i%2?-1:1,top=Math.max(0,length-(45+17*i)*webProgress),wide=(18+i*7)*webProgress;
   drawRecordSilk(x,top,x+side*wide,length+5,side*14*webProgress,.65*webProgress,1.1);
  }
 }
 const flashing=now<s.flashUntil;
 const art=flashing&&spiderHitSprite.complete&&spiderHitSprite.naturalWidth?spiderHitSprite:
  Math.floor(now/155)%2&&spiderStepSprite.complete&&spiderStepSprite.naturalWidth?spiderStepSprite:spiderSprite;
 if(!art?.complete||!art.naturalWidth)return;
 ctx.save();
 if(flashing&&Math.floor(now/80)%2===0)ctx.filter='brightness(3) saturate(.3)';
 // Alternate the two existing leg poses and their mirror to keep the
 // stationary web guardian visibly moving, not frozen like a decal.
 ctx.translate(x,y);
 if(!flashing&&Math.floor(now/155)%4===3)ctx.scale(-1,1);
 ctx.drawImage(art,-w/2,-h/2,w,h);
 ctx.restore();
 if(recordSecond(r)&&['webTarget','webHit','wave'].includes(r.phase)&&!s.recordWithdrawn){
  const max=s.guardianMaxHits||recordGuardianMax(r);
  drawEnemyHealthBar(x,Math.max(5,y-h/2-12),s.hp/max,76,'#ff9b62');
 }
}

