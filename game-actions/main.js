'use strict';

function drawFieldBackground(now){
 ctx.setTransform(1.5,0,0,1.5,0,0);
 ctx.drawImage(ground,0,0,W,H);
 drawMusicSheet(now);
}

// Frame order and startup.
function frame(realNow){
 if(!gameActive||pausedAt!==null){requestAnimationFrame(frame);return}
 const now=gameNow(realNow);
 const dt=last?Math.min(.04,(now-last)/1000):0;last=now;
 updateRoundTempo(now);
 updateMazeDot(dt,now);
 if(mazeActive&&fireStickState.id!==null)hero.phase=0;
 else move(dt);
 updateFireStick(now);
 updateSpider(dt,now);
 updateRobot(dt,now);
 updateGoblin(dt,now);
 updateGoblinEffects(dt,now);
 updateSheetPage(now);
 checkEnemyContact(now);

 updatePlayerDeath(dt,now);
 updateRoundClearEffects(dt,now);
 drawFieldBackground(now);
 drawSpider();
 drawRobot();
 drawGoblin();
 drawGoblinFarts(now);
 drawChasingFartClouds();
 drawGoblinEatenNotes(now);
 drawRobotBolts(now);
 drawHero();
 updateAndDrawNotes(dt,now);
 drawSpiderBurst();
 drawRobotBurst();
 drawGoblinBurst();
 drawPlayerDeath(now);
 checkRoundProgress(now);
 drawRoundClearEffects(now);
 if(mazeActive)drawRockstarBonus(now);
 drawPointAwards(now);drawHudBolts(now);drawTrophyFlights(now);
 if(realNow>=nextRunSaveAt){
  nextRunSaveAt=realNow+1000;saveRunProgress();
 }
 requestAnimationFrame(frame);
}
const gameMenu=document.getElementById('gameMenu');
const startLevel=document.getElementById('startLevel');
const startButton=document.getElementById('startGame');
const liveLevel=document.getElementById('liveLevel');
const gameMessage=document.getElementById('gameMessage');
const startControls=document.getElementById('startControls');
const quitButton=document.getElementById('quit');
const quitControls=document.getElementById('quitControls');
const quitResume=document.getElementById('quitResume');
const pauseRules=document.getElementById('pauseRules');
const pauseRuleList=document.getElementById('pauseRuleList');
const pauseLevel=document.getElementById('pauseLevel');
const pauseGoal=document.getElementById('pauseGoal');
let quitWasPaused=false;
const startMessage='AMAZING APPRECIATION';

function levelSelection(isFreePlay,round){return mazeActive?MAZE_SELECTION:isFreePlay?FREE_PLAY_SELECTION:String(round)}
function syncLevelSelect(){liveLevel.value=levelSelection(freePlay,roundNumber)}
function showGameMenu(message,level,finished=false){
 gameActive=false;clearInputs();pauseRules.close();
 gameMessage.textContent=message;startLevel.value=String(level);
 startLevel.disabled=false;startButton.textContent='Start';
 gameMenu.hidden=false;startControls.hidden=false;quitControls.hidden=true;
 showHiScoreEntry(finished);
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
}
function enterPlay(){
 configureFireControl();
 paintField();gameActive=true;gameMenu.hidden=true;hiScores.open=false;showHiScoreEntry(false);
 pauseRules.close();pauseButton.textContent='Pause/Rules';pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 syncLevelSelect();syncFullscreenLayout();canvas.focus({preventScroll:true});
}
function beginLevel(selection,keepRun=false){
 if(selection!==FREE_PLAY_SELECTION)return;
 clearInputs();pausedAt=null;pausedDuration=0;last=0;hudBolts=[];pointAwards.length=0;
 if(!keepRun)hiScoreRunId=null;
 freePlay=true;roundNumber=1;resetPlayer(keepRun);startRound(gameNow());
 enterPlay();saveRunProgress(!keepRun);
}

function openPauseRules(){
 setPaused(true);
 hiScores.open=false;
 pauseLevel.textContent=mazeActive?'Maze · Amazing Appreciation':freePlay?'Free Play · Round '+roundNumber:'Level '+roundNumber+' · '+currentLevel().description;
 pauseGoal.textContent=roundGoal();
 pauseRuleList.replaceChildren(...roundRules().map(text=>{
  const rule=document.createElement('li');
  rule.textContent=text;
  return rule;
 }));
 if(!pauseRules.open)pauseRules.showModal();
}
function resumeFromRules(){
 pauseRules.close();setPaused(false);canvas.focus({preventScroll:true});
}
pauseButton.addEventListener('click',()=>{
 if(!gameActive||playerDead)return;
 if(pausedAt===null)openPauseRules();
 else resumeFromRules();
});
document.getElementById('pauseResume').addEventListener('click',resumeFromRules);
pauseRules.addEventListener('cancel',e=>{e.preventDefault();resumeFromRules()});
document.getElementById('pauseQuit').addEventListener('click',()=>quitButton.click());

quitButton.addEventListener('click',()=>{
 if(!gameActive||playerDead||!quitControls.hidden)return;
 quitWasPaused=pausedAt!==null;setPaused(true);pauseRules.close();
 hiScores.open=false;
 gameMessage.textContent='Quit game?';startControls.hidden=true;quitControls.hidden=false;
 quitResume.disabled=false;quitResume.hidden=false;gameMenu.hidden=false;
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
 showHiScoreEntry(true,true);
});
quitResume.addEventListener('click',()=>{
 showHiScoreEntry(false);gameMenu.hidden=true;quitControls.hidden=true;
 pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 if(quitWasPaused)openPauseRules();
 else resumeFromRules();
});
document.getElementById('quitConfirm').addEventListener('click',()=>{
 clearRunSave();showGameMenu(startMessage,FREE_PLAY_SELECTION);
});

for(const select of [startLevel,liveLevel]){
 const option=document.createElement('option');
 option.value=FREE_PLAY_SELECTION;option.textContent='Free Play · C major scale';
 select.appendChild(option);
 const mazeOption=document.createElement('option');
 mazeOption.value=MAZE_SELECTION;mazeOption.textContent='Maze · Amazing Appreciation';
 select.appendChild(mazeOption);
 for(const [index,level] of levels.entries()){
  const option=document.createElement('option');
  option.value=String(index+1);
  option.textContent='Level '+(index+1)+' · '+level.description;
  select.appendChild(option);
 }
 select.value=FREE_PLAY_SELECTION;
}
let savedRun=readRunSave();
try{const mazeSave=JSON.parse(localStorage.getItem('gr8skul.maze-run'));if(!savedRun&&mazeSave?.mazeRun===true&&mazeSave.version===1)savedRun=mazeSave}catch{}
startLevel.addEventListener('change',()=>{
 if(savedRun)startButton.textContent=startLevel.value===(savedRun.mazeRun?MAZE_SELECTION:levelSelection(savedRun.freePlay,savedRun.roundNumber))
  ?'Resume':'Start';
 if(!savedRun)gameMessage.textContent=startLevel.value===MAZE_SELECTION?'AMAZING APPRECIATION':startMessage;
});
startButton.addEventListener('click',()=>{
 const selectedLevel=startLevel.value;
 if(!savedRun){beginLevel(selectedLevel);return}
 const currentSave=savedRun?.mazeRun===true?JSON.parse(localStorage.getItem('gr8skul.maze-run')||'null'):readRunSave();
 savedRun=null;
 if(!currentSave){beginLevel(selectedLevel);return}

 restoreRunProgress(currentSave);
 if(selectedLevel!==levelSelection(freePlay,roundNumber))beginLevel(selectedLevel,true);
 else{
  if(currentSave.restartRound)startRound(gameNow());
  enterPlay();
 }
 saveRunProgress(true);
});
liveLevel.addEventListener('change',()=>{
 if(playerDead){syncLevelSelect();return}
 beginLevel(liveLevel.value,true);
});
const previewTime=gameNow();
startRound(previewTime);paintField();drawFieldBackground(previewTime);drawHero();
playerSprite.addEventListener('load',()=>{
 if(!gameActive&&!playerDead&&!roundWon){drawFieldBackground(gameNow());drawHero()}
});
if(savedRun){
 const label=savedRun.mazeRun?'Maze · ':'Free Play · Round ';
 showGameMenu('Resume your run · '+label+(savedRun.mazeRun?'Amazing Appreciation':savedRun.roundNumber),savedRun.mazeRun?MAZE_SELECTION:levelSelection(savedRun.freePlay,savedRun.roundNumber));
 startButton.textContent='Resume';
}else showGameMenu(startMessage,FREE_PLAY_SELECTION);
syncFullscreenLayout();
updateLifeDisplay();
requestAnimationFrame(frame);
document.getElementById('startupStatus').hidden=true;
