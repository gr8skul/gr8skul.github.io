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
 move(dt);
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
 drawSpiderBurst(now);
 drawRobotBurst(now);
 drawGoblinBurst(now);
 drawPlayerDeath(now);
 checkRoundProgress(now);
 drawRoundClearEffects(now);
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
let quitWasPaused=false;
const startMessage='WRITE SOME MUSIC';

function syncLevelSelect(){liveLevel.value=String(roundNumber)}
function showGameMenu(message,level,finished=false){
 gameActive=false;clearInputs();
 gameMessage.textContent=message;startLevel.value=String(level);
 startLevel.disabled=false;startButton.textContent='Start';
 gameMenu.hidden=false;startControls.hidden=false;quitControls.hidden=true;
 showHiScoreEntry(finished);
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
}
function enterPlay(){
 paintField();gameActive=true;gameMenu.hidden=true;hiScores.open=false;showHiScoreEntry(false);
 pauseButton.textContent='Pause';pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 syncLevelSelect();syncFullscreenLayout();canvas.focus({preventScroll:true});
}
function beginLevel(level,keepRun=false){
 if(!Number.isInteger(level)||!levels[level-1])return;
 clearInputs();pausedAt=null;pausedDuration=0;last=0;hudBolts=[];pointAwards.length=0;
 if(!keepRun)hiScoreRunId=null;
 roundNumber=level;resetPlayer(keepRun);startRound(gameNow());
 enterPlay();saveRunProgress(!keepRun);
}

quitButton.addEventListener('click',()=>{
 if(!gameActive||playerDead||!quitControls.hidden)return;
 quitWasPaused=pausedAt!==null;setPaused(true);
 hiScores.open=false;
 gameMessage.textContent='Quit game?';startControls.hidden=true;quitControls.hidden=false;
 quitResume.disabled=false;quitResume.hidden=false;gameMenu.hidden=false;
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
 showHiScoreEntry(true,true);
});
quitResume.addEventListener('click',()=>{
 showHiScoreEntry(false);gameMenu.hidden=true;quitControls.hidden=true;
 pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 setPaused(quitWasPaused);canvas.focus({preventScroll:true});
});
document.getElementById('quitConfirm').addEventListener('click',()=>{
 clearRunSave();showGameMenu(startMessage,1);
});

for(const select of [startLevel,liveLevel]){
 for(const [index,level] of levels.entries()){
  const option=document.createElement('option');
  option.value=String(index+1);
  option.textContent='Level '+(index+1)+' · '+level.description;
  select.appendChild(option);
 }
 select.value='1';
}
let savedRun=readRunSave();
startLevel.addEventListener('change',()=>{
 if(savedRun)startButton.textContent=Number(startLevel.value)===savedRun.roundNumber?'Resume':'Start selected level';
});
startButton.addEventListener('click',()=>{
 const selectedLevel=Number(startLevel.value);
 if(!savedRun){beginLevel(selectedLevel);return}
 const changeLevel=selectedLevel!==savedRun.roundNumber;
 const currentSave=readRunSave();
 savedRun=null;
 if(!currentSave){beginLevel(selectedLevel);return}

 restoreRunProgress(currentSave);
 if(changeLevel&&selectedLevel!==roundNumber)beginLevel(selectedLevel,true);
 else{
  if(currentSave.restartRound)startRound(gameNow());
  enterPlay();
 }
 saveRunProgress(true);
});
liveLevel.addEventListener('change',()=>{
 if(playerDead){syncLevelSelect();return}
 beginLevel(Number(liveLevel.value),true);
});
const previewTime=gameNow();
startRound(previewTime);paintField();drawFieldBackground(previewTime);drawHero();
playerSprite.addEventListener('load',()=>{
 if(!gameActive&&!playerDead&&!roundWon){drawFieldBackground(gameNow());drawHero()}
});
if(savedRun){
 showGameMenu('Resume your run · Level '+savedRun.roundNumber,savedRun.roundNumber);
 startButton.textContent='Resume';
}else showGameMenu(startMessage,1);
syncFullscreenLayout();
updateLifeDisplay();
requestAnimationFrame(frame);
document.getElementById('startupStatus').hidden=true;
