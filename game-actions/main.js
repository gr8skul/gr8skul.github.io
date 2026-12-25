'use strict';

function drawFieldBackground(now){
 ctx.setTransform(1.5,0,0,1.5,0,0);
 ctx.drawImage(ground,0,0,W,H);
 drawMusicSheet(now);
}

// Frame order and startup.
function frame(realNow){
 if(typeof pollGamepad==='function')pollGamepad(realNow);
 if(!gameActive||pausedAt!==null){requestAnimationFrame(frame);return}
 const now=gameNow(realNow);
 const dt=last?Math.min(.04,(now-last)/1000):0;last=now;
 updateRoundTempo(now);
 updateMazeDot(dt,now);
 if(!gameActive){requestAnimationFrame(frame);return}
 if(mazeActive&&fireStickState.id!==null&&!(typeof recordApproachActive==='function'&&recordApproachActive()))hero.phase=0;
 else move(dt);
 if(typeof gamepadAimAndTap==='function')gamepadAimAndTap(now);
 updateFireStick(now);
 if(mazeActive&&mazeMode===WALK_SELECTION)resolveBcbPayoutHit(dt,now);
 updateSpider(dt,now);
 updateRobot(dt,now);
 updateGoblin(dt,now);
 updateGoblinEffects(dt,now);
 if(mazeActive&&mazeMode===WALK_SELECTION)updateBcbExtras(dt,now);
 if(!(mazeActive&&mazeMode===WALK_SELECTION))updateSheetPage(now);
 checkEnemyContact(now);

 updatePlayerDeath(dt,now);
 updateRoundClearEffects(dt,now);
 if(typeof syncRecordHelp==='function')syncRecordHelp(now);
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
 if(typeof drawGamepadReticle==='function')drawGamepadReticle();
 if(realNow>=nextRunSaveAt){
  nextRunSaveAt=realNow+1000;saveRunProgress();
 }
 requestAnimationFrame(frame);
}
const gameMenu=document.getElementById('gameMenu');
const startButton=document.getElementById('startGame');
const gameMessage=document.getElementById('gameMessage');
const startControls=document.getElementById('startControls');
const quitButton=document.getElementById('quit');
const quitControls=document.getElementById('quitControls');
const quitResume=document.getElementById('quitResume');
const pauseMenu=document.getElementById('pauseMenu');
const suggestionPanel=document.getElementById('suggestions');
const gameplayPanel=document.getElementById('gamePlay');
// Reorder the actual DOM so the reading/tab order matches the displayed panel.
function positionGameMechanics(inLevel){
 const mechanics=document.getElementById('gameMechanics'),rules=document.getElementById('gameplayRules');
 if(!mechanics||!rules)return;
 const copy=rules.parentElement;
 if(inLevel)copy.append(mechanics);
 else copy.insertBefore(mechanics,rules);
}
// Resolve the current section from either live state or a saved run.
// Later chapters leave earlier encounter objects behind; check newest first.
function gameplayStorySection(w){
 if(w?.gauntlet)return ['walkout','handoff','diddler'].includes(w.gauntlet.phase)?'diddler':'gauntlet';
 if(w?.preludeFour)return 'prelude-4';
 if(w?.sumonster)return w.sumonster.phase==='done'?'prelude-4':'sumonster';
 const record=w?.recordEncounter;
 if(record?.chapter===2&&record.phase!=='done')return 'spodder-die-2';
 if(w?.interludeThree||record?.chapter===2)return 'interlude-3';
 if(w?.interludeTwo)return 'interlude-2';
 if(w?.youbought)return w.youbought.phase==='done'?'interlude-2':'youbought';
 if(record?.phase==='done'||w?.interludeOne)return 'interlude-1';
 if(record||w?.appleIntro?.barbieUnlocked)return 'spodder-die';
 return 'bad-apple';
}
function syncGameplayPanel(wave){
 const rules=document.getElementById('gameplayRules');
 if(!rules)return;
 if(typeof refreshStoryFreePlayChapter==='function')refreshStoryFreePlayChapter();
 const selected=typeof storyFreePlayActive==='function'&&storyFreePlayActive()?freePlayChapter:gameplayStorySection(wave===undefined?mazeWave:wave);
 for(const section of rules.querySelectorAll('[data-story-rules]'))section.hidden=section.dataset.storyRules!==selected;
 if(typeof syncStoryFreePlayUI==='function')syncStoryFreePlayUI();
}
const suggestionForm=document.getElementById('suggestionForm');
const suggestionText=document.getElementById('suggestionText');
const suggestionStatus=document.getElementById('suggestionStatus');
const sendSuggestion=suggestionForm.querySelector('button');
suggestionPanel.addEventListener('toggle',()=>{
 if(!suggestionPanel.open)return;
 hiScores.open=false;
 if(gameplayPanel)gameplayPanel.open=false;
 suggestionPanel.scrollIntoView({block:'nearest'});
});
hiScores.addEventListener('toggle',()=>{
 if(!hiScores.open)return;
 suggestionPanel.open=false;
 if(gameplayPanel)gameplayPanel.open=false;
});
gameplayPanel?.addEventListener('toggle',()=>{
 if(!gameplayPanel.open)return;
 hiScores.open=false;
 suggestionPanel.open=false;
 gameplayPanel.scrollIntoView({block:'nearest'});
});
suggestionText.addEventListener('input',()=>{suggestionStatus.textContent=''});
suggestionForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(sendSuggestion.disabled)return;
 const message=suggestionText.value.trim();
 if(!message){suggestionStatus.textContent='Please enter a suggestion.';return}
 const mode=WALK_SELECTION;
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
 if(gameplayPanel)gameplayPanel.open=false;
 suggestionPanel.open=false;
 if(suggestionPanel.parentElement!==gameMenu)gameMenu.insertBefore(suggestionPanel,hiScoreEntry);
 hiScores.open=false;
 pauseMenu.close();
 if(hiScores.parentElement!==gameMenu)gameMenu.insertBefore(hiScores,suggestionPanel);
 if(gameplayPanel&&gameplayPanel.parentElement!==gameMenu)gameMenu.insertBefore(gameplayPanel,hiScores);
}
const startMessage='gr8skul';
function gameTitle(mode){
 return mode===WALK_SELECTION?'BCB (Barbie, Come Back)':mode===MAZE_SELECTION?'Barbie Barricade':'Free Play · C major scale';
}

function levelSelection(isFreePlay,round){return mazeActive?mazeMode:isFreePlay?FREE_PLAY_SELECTION:String(round)}
function syncLevelSelect(){document.title=gameTitle(levelSelection(freePlay,roundNumber))}
function showGameMenu(message,level,finished=false){
 gameActive=false;clearInputs();closePauseMenu();
 if(typeof hideRecordHelpCaption==='function')hideRecordHelpCaption();
 suggestionPanel.hidden=false;
 gameShell.classList.toggle('intro',!finished);
 positionGameMechanics(finished);
 titleStreet.hidden=finished;
 gameMessage.textContent=finished?message:startMessage;
 document.title=finished?gameTitle(WALK_SELECTION):startMessage;
 gameShell.classList.add('aa-hud');
 const practice=typeof storyFreePlayActive==='function'&&storyFreePlayActive();
 const saved=!finished&&!practice?readMazeRun(WALK_SELECTION):null;
 const checkpoint=!practice&&!saved&&typeof readBarbieCheckpoint==='function'?readBarbieCheckpoint(WALK_SELECTION):null;
 if(practice&&finished&&!message)gameMessage.textContent='Level complete';
 startButton.textContent=practice&&finished&&(!message||message==='Level complete')?'Play Again':finished?'Retry Round':saved?'Resume':checkpoint?'Continue':'Start';
 const endQuit=document.getElementById('endQuit');if(endQuit)endQuit.hidden=!finished;
 syncGameplayPanel(practice||finished?mazeWave:(saved??checkpoint)?.mazeWave??null);
 if(!finished)chooseTitleStreet();
 gameMenu.hidden=false;startControls.hidden=false;quitControls.hidden=true;
 showHiScoreEntry(finished);
 pauseButton.disabled=true;quitButton.disabled=true;
}
function enterPlay(){
 // The music element survives every level, retry, and menu.
 window.gr8skulBackgroundMusic?.start();
 if(typeof hideRecordHelpCaption==='function')hideRecordHelpCaption();
 syncGameplayPanel();
 gameShell.classList.remove('intro');titleStreet.hidden=true;
 positionGameMechanics(true);
 document.title=gameTitle(levelSelection(freePlay,roundNumber));
 gameMessage.textContent='';
 gameShell.classList.toggle('aa-hud',mazeActive);
 configureFireControl();
 paintField();gameActive=true;gameMenu.hidden=true;hiScores.open=false;showHiScoreEntry(false);
 closePauseMenu();pauseButton.textContent='Pause';pauseButton.disabled=false;quitButton.disabled=false;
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
 positionGameMechanics(true);
 syncGameplayPanel();
 syncLevelSelect();
 hiScores.open=false;
 suggestionPanel.hidden=false;suggestionPanel.open=false;
 if(gameplayPanel){gameplayPanel.open=false;pauseMenu.append(gameplayPanel)}
 pauseMenu.append(hiScores,suggestionPanel);
 pauseMenu.showModal();
 if(typeof loadHiScores==='function')loadHiScores();
}
function resumePlay(){
 window.gr8skulBackgroundMusic?.start();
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
 pauseButton.disabled=true;quitButton.disabled=true;
 showHiScoreEntry(true,true);
});
quitResume.addEventListener('click',()=>{
 showHiScoreEntry(false);gameMenu.hidden=true;quitControls.hidden=true;
 pauseButton.disabled=false;quitButton.disabled=false;
 resumePlay();
});
function quitToStart(){
 if(typeof leaveStoryFreePlay==='function'&&leaveStoryFreePlay())return;
 if(mazeActive){try{localStorage.removeItem(arenaSaveKey())}catch{};if(typeof clearBarbieCheckpoint==='function')clearBarbieCheckpoint(mazeMode)}
 else clearRunSave();
 showGameMenu(startMessage,WALK_SELECTION);
}
document.getElementById('quitConfirm').addEventListener('click',quitToStart);
document.getElementById('endQuit')?.addEventListener('click',quitToStart);

const titleStreet=document.getElementById('titleStreet');
startButton.addEventListener('click',()=>{
 if(typeof retryStoryFreePlay==='function'&&retryStoryFreePlay())return;
 const retry=startButton.textContent==='Retry Round';
 const active=retry?null:readMazeRun(WALK_SELECTION);
 const checkpoint=!active&&typeof readBarbieCheckpoint==='function'?readBarbieCheckpoint(WALK_SELECTION):null;
 const saved=active??checkpoint;
 if(!saved){beginLevel(WALK_SELECTION);return}
 if(checkpoint){clearInputs();hudBolts=[];pointAwards.length=0}
 resetPlayer(false);restoreRunProgress(saved);
 if(checkpoint&&typeof restoreRetryBarbie==='function')restoreRetryBarbie();
 if(saved.restartRound)startRound(gameNow());
 enterPlay();saveRunProgress(true);
});
