'use strict';

// Round prompts
function roundGoal(){
 if(roundWon)return 'Collect the trophies';
 if(roundNumber===1)return 'Hit the tonic of C major';
 if(roundNumber===2)return 'Write all the semitones in C major';
 return 'Write the C major scale';
}

// Start, clear, and advance a round
function startRound(now=gameNow()){
 sheetNoteCount=roundNumber===1?1:roundNumber===2?4:Math.min((roundNumber-1)*SHEET_PAGE_SIZE,32);currentSheetPage=0;sheetFlipStartedAt=0;goblinRewoundPage=false;goblinEatCount=0;fartClouds=[];
 const safeY=Math.min(H-22,sheetPanelHeight()+frameHeight*SPRITE_SCALE+8);hero.y=Math.max(hero.y,safeY);
 sheetNotes=Array(sheetNoteCount).fill(false);notesWrittenThisRound=0;goblinPending=0;goblinRespawnAt=0;
 goblin=null;goblinBurst=null;goblinFarts=[];goblinEatenNotes=[];fartClouds=[];
 robot=null;robotRespawnAt=0;robotBurst=null;robotBolts.length=0;spawnRobot(now);
 spiders=[];spiderBursts=[];notes.length=0;roundWon=false;roundClearEffects=[];roundClearConfetti=[];
}
function recordWrittenNote(now){
 notesWrittenThisRound++;recordScore('Notes');
 if(notesWrittenThisRound%3!==0)return;
 if(goblin||goblinPending>0||goblinRespawnAt>now)goblinPending++;
 else spawnGoblin(now);
}
function checkRoundProgress(now){
 if(roundWon||playerDead)return;
 if(sheetNotes.length&&sheetNotes.every(Boolean))completeRound(now);
}
function completeRound(now){
 if(roundWon)return;
 roundWon=true;collectionStartedAt=now;notes.length=0;robotBolts.length=0;
 stopFire();mouseAutoFiring=false;mouseLeftHeld=false;mouseFirePoint=null;
 roundClearEffects=[];roundClearConfetti=[];
 for(const spider of spiders){
  recordScore('Spiders');
  addRoundClearEffect('record',spider.x,spider.y,now);
 }
 if(robot){
  recordScore('Robots');
  addRoundClearEffect('book',robot.x,robot.y,now);
 }
 if(goblin){
  recordScore('Goblins');
  addRoundClearEffect('computer',goblin.x,goblin.y,now);
 }
 spiders=[];robot=null;robotRespawnAt=0;goblin=null;goblinPending=0;goblinRespawnAt=0;
 goblinFarts=[];goblinEatenNotes=[];fartClouds=[];spiderBursts=[];robotBurst=null;goblinBurst=null;
}
function continueRound(now){
 roundNumber++;life=MAX_LIFE;creativity=MAX_CREATIVITY;hurtUntil=0;whiteFlashUntil=0;nextDamageAt=0;
 lastFireInput=0;nextAllowedShotAt=0;
 updateLifeDisplay();startRound(now);paintField();
}
