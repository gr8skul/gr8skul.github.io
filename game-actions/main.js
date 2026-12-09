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
 drawHudBolts(now);
 requestAnimationFrame(frame);
}
const gameMenu=document.getElementById('gameMenu');
const startLevel=document.getElementById('startLevel');
const liveLevel=document.getElementById('liveLevel');
const gameMessage=document.getElementById('gameMessage');
const startControls=document.getElementById('startControls');
const quitButton=document.getElementById('quit');
const quitControls=document.getElementById('quitControls');
const quitResume=document.getElementById('quitResume');
let quitWasPaused=false;
const startMessage='gr8skul is ready to write some music!';

function syncLevelSelect(){liveLevel.value=String(roundNumber)}
function showGameMenu(message,level,finished=false){
 gameActive=false;clearInputs();
 gameMessage.textContent=message;startLevel.value=String(level);
 gameMenu.hidden=false;startControls.hidden=false;quitControls.hidden=true;
 showHiScoreEntry(finished);
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
}
function beginLevel(level){
 if(!Number.isInteger(level)||!levels[level-1])return;
 clearInputs();pausedAt=null;pausedDuration=0;last=0;hudBolts=[];hiScoreRunId=null;
 roundNumber=level;resetPlayer();startRound(gameNow());paintField();
 gameActive=true;gameMenu.hidden=true;showHiScoreEntry(false);
 pauseButton.textContent='Pause';pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 syncLevelSelect();syncFullscreenLayout();canvas.focus({preventScroll:true});
}

quitButton.addEventListener('click',()=>{
 if(!gameActive||!quitControls.hidden)return;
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
 showGameMenu(startMessage,1);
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
document.getElementById('startGame').addEventListener('click',()=>beginLevel(Number(startLevel.value)));
liveLevel.addEventListener('change',()=>beginLevel(Number(liveLevel.value)));
const previewTime=gameNow();
startRound(previewTime);paintField();drawFieldBackground(previewTime);drawHero();
playerSprite.addEventListener('load',()=>{
 if(!gameActive&&!playerDead&&!roundWon){drawFieldBackground(gameNow());drawHero()}
});
showGameMenu(startMessage,1);
syncFullscreenLayout();
updateLifeDisplay();
requestAnimationFrame(frame);
document.getElementById('startupStatus').hidden=true;
