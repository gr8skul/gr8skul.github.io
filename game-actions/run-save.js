'use strict';

const runSaveKey='gr8skul.game-actions.run';
const runSaveVersion=9;
let runSaveWriter=null;
let nextRunSaveAt=0;

function readRunSave(){
 try{
  const saved=JSON.parse(localStorage.getItem(runSaveKey));
  if(!saved||![1,2,3,4,5,6,7,8,runSaveVersion].includes(saved.version)||!saved.writer||!Number.isFinite(saved.time))return null;
  if(saved.version===1){
   // Keep existing Schubert runs on the same lesson after removing old Level 17.
   if(saved.roundNumber===17)saved.restartRound=true;
   else if(saved.roundNumber>=18)saved.roundNumber--;
  }
  if(saved.version<3)saved.roundNumber=saved.roundNumber*2-1;
  if(!Number.isSafeInteger(saved.roundNumber)||saved.roundNumber<1)return null;
  if(saved.version<5){
   // The previous catalog put 28 Find the Notes rounds before 12 written-music rounds.
   if(saved.roundNumber>40)return null;
   saved.roundNumber+=saved.roundNumber<=28?12:-28;
  }
  if(saved.version<7&&Number.isFinite(saved.goblinOpeningDeadline)&&saved.goblinOpeningDeadline>0){
   // Extend the previous window without restarting the elapsed part of the countdown.
   saved.goblinOpeningDeadline+=goblinOpeningWindow()-GOBLIN_OPENING_MS;
  }
  saved.freePlay=saved.version>=6&&saved.freePlay===true;
  const level=saved.freePlay?freePlayLevel:levels[saved.roundNumber-1];
  if(!level)return null;
  const expectedNotes=saved.restartRound?32:level.chordProgression
   ?saved.roundChords?.reduce((count,chord)=>count+chord.pitches.length,0)
   :level.pitches.length*level.pages;
  if(saved.sheetNotes?.length!==expectedNotes)return null;
  if(saved.version===3&&level.clef==='bass'&&level.findNote&&/^[GAB]2$/.test(level.pitches[0])&&!saved.roundWon){
   // Carry over the two unchanged pitches. The highest pitch is new.
   saved.sheetNotes=saved.sheetNotes.slice(1).concat(false);
  }
  return saved;
 }catch{return null}
}

function saveRunProgress(claim=false){
 if(!gameActive||playerDead)return;
 try{
  if(!claim&&(!runSaveWriter||readRunSave()?.writer!==runSaveWriter))return;
  if(claim)runSaveWriter=crypto.randomUUID();
  localStorage.setItem(runSaveKey,JSON.stringify({
   version:runSaveVersion,writer:runSaveWriter,time:gameNow(),
   freePlay,roundNumber,roundStartedAt,hero,life,creativity,score,trophyCounts,hiScoreRunId,roundChords,
   sheetNotes,currentSheetPage,sheetFlipStartedAt,goblinRewoundPage,promptedNote,notesPlacedThisRound,
   roundWon,collectionStartedAt,roundClearEffects,roundClearConfetti,
   spiders,nextSpiderId,spiderBursts,robot,robotRespawnAt,robotBurst,robotBolts,
   goblinFarts,fartClouds,freeSmokeShots,
   goblin,goblinOpeningDeadline,goblinRespawnAt,goblinEatCount,goblinBurst,goblinEatenNotes,
   notes,currentNote,lastFireInput,lastShot,firePace,nextAllowedShotAt,hurtUntil,whiteFlashUntil,nextDamageAt
  }));
 }catch{
  // Play continues when the browser blocks storage or reaches its quota.
 }
}

function restoreRunProgress(saved){
 ({
  freePlay,roundNumber,life,creativity,hiScoreRunId,
  sheetNotes,currentSheetPage,sheetFlipStartedAt,goblinRewoundPage,promptedNote,notesPlacedThisRound,
  roundWon,collectionStartedAt,roundClearEffects,roundClearConfetti,
  spiders,nextSpiderId,spiderBursts,robot,robotRespawnAt,robotBurst,robotBolts,
  goblin,goblinOpeningDeadline,goblinRespawnAt,goblinEatCount,goblinBurst,goblinEatenNotes,
  currentNote,lastFireInput,lastShot,firePace,nextAllowedShotAt,hurtUntil,whiteFlashUntil,nextDamageAt
 }=saved);
 roundStartedAt=Number.isFinite(saved.roundStartedAt)?saved.roundStartedAt:saved.time;
 overtimeSteps=overtimeStepCount(saved.time);
 spiders=spiders.slice(0,SPIDER_LIMIT);
 goblinFarts=saved.goblinFarts??[];
 fartClouds=(saved.fartClouds??[]).slice(0,1);
 freeSmokeShots=saved.freeSmokeShots??[];
 if(fartClouds[0])fartClouds[0].id??=goblinEatCount;
 roundChords=saved.roundChords??[];
 sheetNoteCount=sheetNotes.length;
 if(goblin)goblin.hits=Math.min(goblin.hits,GOBLIN_MAX_HITS);
 Object.assign(hero,saved.hero);
 Object.assign(score,{Clouds:0},saved.score);
 Object.assign(trophyCounts,saved.trophyCounts);
 notes.length=0;notes.push(...saved.notes);
 // Resume at the saved game time, regardless of how long the tab was closed.
 pausedAt=null;pausedDuration=performance.now()-saved.time;last=0;
 updateScore();updateLifeDisplay();
}

function clearRunSave(){
 try{
  if(runSaveWriter&&readRunSave()?.writer===runSaveWriter)localStorage.removeItem(runSaveKey);
 }catch{}
 runSaveWriter=null;
}

addEventListener('pagehide',()=>saveRunProgress());
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden')saveRunProgress();
});
