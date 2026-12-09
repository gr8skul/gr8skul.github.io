'use strict';

// Round prompts
function roundGoal(){
 if(roundWon)return 'Collect the trophies';
 if(roundNumber<=2)return 'Hit the three C notes';
 if(roundNumber<=4)return 'Make a C chord';
 return 'Write the C major scale';
}

// Start, clear, and advance a round
function startRound(now=gameNow()){
 sheetNoteCount=roundNumber<=4?3:Math.min((roundNumber-4)*SHEET_PAGE_SIZE,32);currentSheetPage=0;sheetFlipStartedAt=0;goblinRewoundPage=false;goblinEatCount=0;fartClouds=[];
 const safeY=Math.min(H-22,sheetPanelHeight()+frameHeight*SPRITE_SCALE+8);hero.y=Math.max(hero.y,safeY);
 sheetNotes=Array(sheetNoteCount).fill(false);goblinRespawnAt=0;
 goblin=null;goblinBurst=null;goblinFarts=[];goblinEatenNotes=[];fartClouds=[];
 robot=null;robotRespawnAt=0;robotBurst=null;robotBolts.length=0;spawnRobot(now);spawnGoblin(now);
 spiders=[];spiderBursts=[];notes.length=0;roundWon=false;roundClearEffects=[];roundClearConfetti=[];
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
 spiders=[];robot=null;robotRespawnAt=0;goblin=null;goblinRespawnAt=0;
 goblinFarts=[];goblinEatenNotes=[];fartClouds=[];spiderBursts=[];robotBurst=null;goblinBurst=null;
}
function continueRound(now){
 roundNumber++;life=MAX_LIFE;creativity=MAX_CREATIVITY;hurtUntil=0;whiteFlashUntil=0;nextDamageAt=0;
 lastFireInput=0;nextAllowedShotAt=0;
 updateLifeDisplay();startRound(now);paintField();
}
