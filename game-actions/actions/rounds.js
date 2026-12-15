'use strict';

const ROUND_OVERTIME_START_MS=120000,ROUND_OVERTIME_STEP_MS=20000,ENEMY_TIMER_STEP_MS=250;
let roundStartedAt=0,overtimeSteps=0;

function overtimeStepCount(now){
 return Math.max(0,Math.floor((now-roundStartedAt-ROUND_OVERTIME_START_MS)/ROUND_OVERTIME_STEP_MS));
}
function enemyTimerReduction(){
 return ((freePlay?roundNumber-1:0)+overtimeSteps)*ENEMY_TIMER_STEP_MS;
}
function updateRoundTempo(now){
 if(roundWon||playerDead)return;
 const next=overtimeStepCount(now);
 if(next<=overtimeSteps)return;
 const previousSteal=goblinEatInterval();
 const robotBase=robot?.shotDelayBase??ROBOT_SHOT_DELAY_MS;
 const previousShot=robotShotInterval(robotBase);
 overtimeSteps=next;
 if(goblin)goblin.nextEatAt-=previousSteal-goblinEatInterval();
 if(robot)robot.nextShot-=previousShot-robotShotInterval(robotBase);
}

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
  rules.push('In Free Play, the Goblin and robot timers shorten by 0.25 seconds each round.');
 }
 rules.push('The Goblin spawns a Spider and passes gas from the start, then every '+goblinEatInterval()/1000+' seconds. If a note is available, he steals it on the same beat. After two minutes, enemy timers shorten by 0.25 seconds every 20 seconds.');
 rules.push('A chasing fart cloud drains four Creativity on contact. Once its footprint reaches a quarter of the field, it can drain four more.');
 rules.push('Shoot the growing fart cloud to shrink it. Dispersing it earns '+actionPoints.Clouds+' points, and your notes keep flying through.');
 if(goblinOpeningTimerEnabled()){
  const seconds=goblinOpeningWindow()/1000;
  rules.push('Place the first note within '+seconds+' seconds, then the second within another '+seconds+' seconds to avoid being eaten.');
 }
 rules.push('Finish the staff to turn enemies into trophies. Collect them to start the next round.');
 return rules;
}

// Start, clear, and advance a round
function startRound(now=gameNow()){
 roundStartedAt=now;overtimeSteps=0;
 hiScores.open=false;
 const level=currentLevel();
 roundChords=prepareChordRound(level);
 sheetNoteCount=roundChords.length?roundChords.reduce((count,chord)=>count+chord.pitches.length,0):level.pitches.length*level.pages;currentSheetPage=0;sheetFlipStartedAt=0;goblinRewoundPage=false;goblinEatCount=0;fartClouds=[];
 notesPlacedThisRound=0;resetGoblinOpeningTimer(now);sheetNotes=Array(sheetNoteCount).fill(false);pickNextPrompt();goblinRespawnAt=0;
 goblin=null;goblinBurst=null;goblinFarts=[];goblinEatenNotes=[];fartClouds=[];
 robot=null;robotRespawnAt=0;robotBurst=null;robotBolts.length=0;spawnRobot(now);spawnGoblin(now);goblin.nextEatAt=now;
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
 lastFireInput=0;lastShot=0;nextAllowedShotAt=0;fireStickState.firedAt=null;
 updateLifeDisplay();startRound(now);paintField();saveRunProgress();
}
