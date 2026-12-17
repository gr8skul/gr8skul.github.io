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
 if(mazeActive&&mazeMode===WALK_SELECTION)resolveBcbPayoutHit(dt,now);
 updateSpider(dt,now);
 updateRobot(dt,now);
 updateGoblin(dt,now);
 updateGoblinEffects(dt,now);
 if(mazeActive&&mazeMode===WALK_SELECTION)updateBcbExtras(dt,now);
 updateSheetPage(now);
 checkEnemyContact(now);

 updatePlayerDeath(dt,now);
 updateRoundClearEffects(dt,now);
 drawFieldBackground(now);
 const bom=mazeActive&&mazeMode===WALK_SELECTION;
 if(bom){drawRockstarBonus(now);drawBomCast(now)}
 else{drawSpider();drawRobot();drawGoblin()}
 if(mazeActive)drawGoblinSmokeShots(mazeGoblinSmokeShots);
 else if(freePlay){drawGoblinFarts(now);drawChasingFartClouds();drawGoblinSmokeShots(freeSmokeShots)}
 drawGoblinEatenNotes(now);
 drawRobotBolts(now);
 if(bom)withBcbExtras(()=>{drawRobotBolts(now);drawGoblinSmokeShots(mazeGoblinSmokeShots)});
 if(!bom)drawHero();
 updateAndDrawNotes(dt,now);
 drawSpiderBurst();
 drawRobotBurst();
 drawGoblinBurst();
 if(bom)withBcbExtras(()=>{drawRobotBurst();drawGoblinBurst()});
 drawPlayerDeath(now);
 checkRoundProgress(now);
 drawRoundClearEffects(now);
 if(mazeActive&&!bom)drawRockstarBonus(now);
 drawPointAwards(now);drawHudBolts(now);drawTrophyFlights(now);
 if(bom)drawBoobnessBanner(now);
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
const pauseMenu=document.getElementById('pauseMenu');
const suggestionPanel=document.getElementById('suggestions');
const suggestionForm=document.getElementById('suggestionForm');
const suggestionText=document.getElementById('suggestionText');
const suggestionStatus=document.getElementById('suggestionStatus');
const sendSuggestion=suggestionForm.querySelector('button');
suggestionPanel.addEventListener('toggle',()=>{
 if(!suggestionPanel.open)return;
 hiScores.open=false;
 suggestionPanel.scrollIntoView({block:'nearest'});
});
hiScores.addEventListener('toggle',()=>{if(hiScores.open)suggestionPanel.open=false});
suggestionText.addEventListener('input',()=>{suggestionStatus.textContent=''});
suggestionForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(sendSuggestion.disabled)return;
 const message=suggestionText.value.trim();
 if(!message){suggestionStatus.textContent='Please enter a suggestion.';return}
 const mode=pauseMenu.open?liveLevel.value:startLevel.value;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 sendSuggestion.disabled=true;suggestionText.readOnly=true;
 suggestionStatus.textContent='Sending…';
 try{
  const response=await fetch(leaderboardConfig.url+'/rest/v1/rpc/game_suggest',{
   method:'POST',credentials:'omit',signal:controller.signal,
   headers:{'Content-Type':'application/json',apikey:leaderboardConfig.publishableKey},
   body:JSON.stringify({p_game:isArenaMode(mode)?'aa':'free',p_text:message})
  });
  if(!response.ok||await response.json()!==true)throw Error();
  suggestionText.value='';
  suggestionStatus.textContent='Thanks! Your suggestion was sent.';
 }catch{
  suggestionStatus.textContent='Could not send. Please try again in a minute.';
 }finally{
  clearTimeout(timer);sendSuggestion.disabled=false;suggestionText.readOnly=false;
 }
});
function closePauseMenu(){
 suggestionPanel.open=false;
 if(suggestionPanel.parentElement!==gameMenu)gameMenu.insertBefore(suggestionPanel,hiScoreEntry);
 hiScores.open=false;
 pauseMenu.close();
 if(hiScores.parentElement!==gameMenu)gameMenu.insertBefore(hiScores,suggestionPanel);
}
const startMessage='BARBIE BARRICADE';
function gameTitle(mode){
 return mode===WALK_SELECTION?'Barbie Come Back':mode===MAZE_SELECTION?'Barbie Barricade':'Free Play · C major scale';
}

function levelSelection(isFreePlay,round){return mazeActive?mazeMode:isFreePlay?FREE_PLAY_SELECTION:String(round)}
function syncLevelSelect(){liveLevel.value=levelSelection(freePlay,roundNumber)}
function showGameMenu(message,level,finished=false){
 gameActive=false;clearInputs();closePauseMenu();
 suggestionPanel.hidden=false;
 gameMessage.textContent=message;startLevel.value=String(level);
 document.title=gameTitle(startLevel.value);
 gameShell.classList.toggle('aa-hud',isArenaMode(startLevel.value));
 startLevel.disabled=false;startButton.textContent='Start';
 gameMenu.hidden=false;startControls.hidden=false;quitControls.hidden=true;
 showHiScoreEntry(finished);
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
}
function enterPlay(){
 document.title=gameTitle(levelSelection(freePlay,roundNumber));
 gameMessage.textContent='';
 gameShell.classList.toggle('aa-hud',mazeActive);
 configureFireControl();
 paintField();gameActive=true;gameMenu.hidden=true;hiScores.open=false;showHiScoreEntry(false);
 closePauseMenu();pauseButton.textContent='Pause';pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 syncLevelSelect();syncFullscreenLayout();canvas.focus({preventScroll:true});
}
function beginLevel(selection,keepRun=false){
 if(selection!==FREE_PLAY_SELECTION)return;
 clearInputs();pausedAt=null;pausedDuration=0;last=0;hudBolts=[];pointAwards.length=0;
 if(!keepRun)hiScoreRunId=null;
 freePlay=true;roundNumber=1;resetPlayer(keepRun);startRound(gameNow());
 enterPlay();saveRunProgress(!keepRun);
}

function openPauseMenu(){
 setPaused(true);
 syncLevelSelect();
 hiScores.open=false;
 suggestionPanel.hidden=false;suggestionPanel.open=false;
 pauseMenu.append(hiScores,suggestionPanel);
 pauseMenu.showModal();
}
function resumePlay(){
 closePauseMenu();setPaused(false);canvas.focus({preventScroll:true});
}
pauseButton.addEventListener('click',()=>{
 if(gameActive&&!playerDead&&pausedAt===null)openPauseMenu();
});
document.getElementById('pauseResume').addEventListener('click',resumePlay);
pauseMenu.addEventListener('cancel',e=>{e.preventDefault();resumePlay()});
quitButton.addEventListener('click',()=>{
 if(!gameActive||playerDead||!quitControls.hidden)return;
 closePauseMenu();
 hiScores.open=false;
 suggestionPanel.hidden=true;
 gameMessage.textContent='Quit game?';startControls.hidden=true;quitControls.hidden=false;
 quitResume.disabled=false;quitResume.hidden=false;gameMenu.hidden=false;
 pauseButton.disabled=true;liveLevel.disabled=true;quitButton.disabled=true;
 showHiScoreEntry(true,true);
});
quitResume.addEventListener('click',()=>{
 showHiScoreEntry(false);gameMenu.hidden=true;quitControls.hidden=true;
 pauseButton.disabled=false;liveLevel.disabled=false;quitButton.disabled=false;
 resumePlay();
});
document.getElementById('quitConfirm').addEventListener('click',()=>{
 if(mazeActive){try{localStorage.removeItem(arenaSaveKey())}catch{}}
 else clearRunSave();
 showGameMenu(startMessage,MAZE_SELECTION);
});

for(const select of [startLevel,liveLevel]){
 const option=document.createElement('option');
 option.value=FREE_PLAY_SELECTION;option.textContent='Free Play · C major scale';
 const mazeOption=document.createElement('option');
 mazeOption.value=MAZE_SELECTION;mazeOption.textContent='Barbie Barricade';
 select.appendChild(mazeOption);
 const walking=document.createElement('option');
 walking.value=WALK_SELECTION;walking.textContent='Barbie Come Back';
 select.appendChild(walking);
 select.appendChild(option);
 for(const [index,level] of levels.entries()){
  const option=document.createElement('option');
  option.value=String(index+1);
  option.textContent='Level '+(index+1)+' · '+level.description;
  select.appendChild(option);
 }
 select.value=MAZE_SELECTION;
}
let choosingInitialGame=true;
function selectedSave(){
 if(isArenaMode(startLevel.value)){
  try{
   const saved=JSON.parse(localStorage.getItem(arenaSaveKey(startLevel.value)));
   return saved?.mazeRun===true&&saved.version===1?saved:null;
  }catch{return null}
 }
 return readRunSave();
}
function updateStartChoice(){
 document.title=gameTitle(startLevel.value);
 gameShell.classList.toggle('aa-hud',isArenaMode(startLevel.value));
 if(!choosingInitialGame&&!isArenaMode(startLevel.value)){
  if(!playerDead)gameMessage.textContent=gameTitle(startLevel.value);
  startButton.textContent='Start';return
 }
 const maze=isArenaMode(startLevel.value),saved=selectedSave();
 const label=startLevel.value===WALK_SELECTION?'BARBIE COME BACK':maze?startMessage:'Free Play · C major scale';
 if(choosingInitialGame||!playerDead)gameMessage.textContent=saved?'Resume your run · '+label:label;
 startButton.textContent=saved?'Resume':'Start';
}
startLevel.addEventListener('change',updateStartChoice);
startButton.addEventListener('click',()=>{
 const selectedLevel=startLevel.value;
 const currentSave=choosingInitialGame||isArenaMode(selectedLevel)?selectedSave():null;
 choosingInitialGame=false;
 if(!currentSave){beginLevel(selectedLevel);return}

 if(currentSave.mazeRun)resetPlayer(false);
 restoreRunProgress(currentSave);
 if(selectedLevel!==levelSelection(freePlay,roundNumber))beginLevel(selectedLevel,true);
 else{
  if(currentSave.restartRound)startRound(gameNow());
  enterPlay();
 }
 saveRunProgress(true);
});
liveLevel.addEventListener('change',()=>{
 if(playerDead||!pauseMenu.open){syncLevelSelect();return}
 const next=liveLevel.value;
 if(mazeActive)saveRunProgress(true);
 if(isArenaMode(next)){
  const save=readMazeRun(next);
  if(save){clearInputs();resetPlayer(false);restoreRunProgress(save);enterPlay();return}
 }
 beginLevel(next,true);
});
const previewTime=gameNow();
startRound(previewTime);paintField();drawFieldBackground(previewTime);drawHero();
playerSprite.addEventListener('load',()=>{
 if(!gameActive&&!playerDead&&!roundWon){drawFieldBackground(gameNow());drawHero()}
});
showGameMenu(startMessage,MAZE_SELECTION);
liveLevel.value=MAZE_SELECTION;
updateStartChoice();
syncFullscreenLayout();
updateLifeDisplay();
requestAnimationFrame(frame);
document.getElementById('startupStatus').hidden=true;
