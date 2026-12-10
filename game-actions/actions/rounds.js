'use strict';

// Round prompts
function roundGoal(){
 if(roundWon)return 'Collect the trophies';
 const chord=activeChord();
 if(chord)return 'Write '+chord.symbol;
 if(promptedNote!==null)return 'Hit '+sheetPitch(promptedNote-sheetPageStart());
 return currentLevel().goal;
}

function roundCompletionCategory(){
 if(freePlay)return 'Staves';
 return currentLevel().hints?'GuidedLessons':'UnguidedLessons';
}

function roundRules(){
 const level=currentLevel(),rules=[];
 if(level.chordProgression)rules.push('Write the three pitches of the displayed chord to move to the next chord.');
 else if(level.writeTheScore?.order==='written')rules.push('Write each pitch in melody order. The staff supplies the rhythm.');
 else if(level.writeTheScore?.order==='random')rules.push('Hit the displayed pitch to reveal the next target.');
 else if(level.findNote)rules.push('Hit the named pitch in all three octaves.');
 else rules.push('Write all eight notes of the C major scale.');
 if(level.hints)rules.push('Use the faint guide notes to find each pitch.');
 rules.push('Whole notes write to the staff. On touch screens, half and quarter notes work too.');
 const bonus=actionPoints[roundCompletionCategory()].toLocaleString('en-US');
 rules.push('Complete the staff to earn a '+bonus+'-point bonus.');
 if(freePlay){
  rules.push('Spider defeats award '+actionPoints.Spiders+' points.');
  rules.push('The Goblin steals a note every '+goblinEatInterval()/1000+' seconds this round. The interval drops by 0.25 seconds each round, down to 2 seconds.');
 }
 const seconds=goblinOpeningWindow()/1000;
 rules.push('Place the first note within '+seconds+' seconds, then the second within another '+seconds+' seconds to avoid being eaten.');
 rules.push('Finish the staff to turn enemies into trophies. Collect them to start the next round.');
 return rules;
}

// Start, clear, and advance a round
function startRound(now=gameNow()){
 hiScores.open=false;
 const level=currentLevel();
 roundChords=prepareChordRound(level);
 sheetNoteCount=roundChords.length?roundChords.reduce((count,chord)=>count+chord.pitches.length,0):level.pitches.length*level.pages;currentSheetPage=0;sheetFlipStartedAt=0;goblinRewoundPage=false;goblinEatCount=0;fartClouds=[];
 notesPlacedThisRound=0;resetGoblinOpeningTimer(now);sheetNotes=Array(sheetNoteCount).fill(false);pickNextPrompt();goblinRespawnAt=0;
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
 stopFire();endPointerFire();
 roundClearEffects=[];roundClearConfetti=[];
 recordScore(roundCompletionCategory(),W/2,sheetPanelHeight()-24,now);
 for(const spider of spiders){
  recordScore('Spiders',spider.x,spider.y,now);
  addRoundClearEffect('record',spider.x,spider.y,now);
 }
 if(robot){
  recordScore('Robots',robot.x,robot.y,now);
  addRoundClearEffect('book',robot.x,robot.y,now);
 }
 if(goblin){
  recordScore('Goblins',goblin.x,goblin.y,now);
  addRoundClearEffect('computer',goblin.x,goblin.y,now);
 }
 spiders=[];robot=null;robotRespawnAt=0;goblin=null;goblinRespawnAt=0;
 goblinFarts=[];goblinEatenNotes=[];fartClouds=[];spiderBursts=[];robotBurst=null;goblinBurst=null;
 saveRunProgress();
}
function continueRound(now){
 if(!freePlay&&roundNumber===levels.length){clearRunSave();showGameMenu('Game complete',roundNumber,true);return}
 roundNumber++;syncLevelSelect();life=MAX_LIFE;creativity=MAX_CREATIVITY;hurtUntil=0;whiteFlashUntil=0;nextDamageAt=0;
 lastFireInput=0;nextAllowedShotAt=0;
 updateLifeDisplay();startRound(now);paintField();saveRunProgress();
}
