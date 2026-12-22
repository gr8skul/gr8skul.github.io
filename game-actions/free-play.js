'use strict';
// Public chapter practice is separate from the continuous story and its
// leaderboard. A single local score ledger follows the player across chapters.
const STORY_FREE_SCORE_KEY='gr8skul.story-free-play.score.v1';
let freePlayChapter=null,freePlayInitializing=false;
function storyFreePlayActive(){return freePlayChapter!==null}
function freePlayBlocksProgress(){return storyFreePlayActive()&&!freePlayInitializing}
function readFreePlayScore(){
 try{return JSON.parse(localStorage.getItem(STORY_FREE_SCORE_KEY)||'null')||{}}catch{return {}}
}
function copyFreePlayCounts(source,target){
 for(const key of Object.keys(target)){
  const n=source?.[key];if(Number.isSafeInteger(n)&&n>=0)target[key]=n;
 }
}
function storeFreePlayScore(){
 if(!storyFreePlayActive())return;
 try{localStorage.setItem(STORY_FREE_SCORE_KEY,JSON.stringify({score,trophyCounts,chapter:freePlayChapter,total:totalGameScore()}))}catch{}
}
function syncStoryFreePlayUI(){
 const choice=document.getElementById('freePlayLevel'),back=document.getElementById('freePlayStory'),status=document.getElementById('freePlayStatus');
 if(!choice||!back||!status)return;
 const active=storyFreePlayActive(),saved=readFreePlayScore(),total=active?totalGameScore():saved.total;
 const label=STORY_LEVELS.find(s=>s.id===freePlayChapter)?.label;
 status.textContent=(active?label+' · ':'')+'Free Play score: '+(Number.isFinite(total)?total.toLocaleString():0);
 back.hidden=!active;
 choice.value='';
 const ownerRow=document.getElementById('storyLevelRow');if(ownerRow)ownerRow.hidden=active||!hiScoreOwnerAuthorized;
}
function startStoryFreePlay(id){
 const stage=STORY_LEVELS.find(s=>s.id===id);if(!stage)return false;
 // Leaving a paused story must not discard the regular story autosave.
 // The ledger is copied before beginLevel resets familiar chapter state.
 const wasFree=storyFreePlayActive();
 if(wasFree)storeFreePlayScore();
 else if(gameActive&&!playerDead)saveRunProgress(true);
 const ledger=wasFree?{score:{...score},trophyCounts:{...trophyCounts}}:readFreePlayScore();
 freePlayChapter=id;freePlayInitializing=true;
 try{
  beginLevel(WALK_SELECTION,false,now=>{
   copyFreePlayCounts(ledger.score,score);copyFreePlayCounts(ledger.trophyCounts,trophyCounts);
   if(stage.enter)stage.enter(now);
   // Selecting these encounters skips the preceding rescue count/walk.
   // The phone strike and the opening love note remain actual gameplay.
   if(id==='youbought'&&mazeWave.youbought)placeFreePlayGazer(now);
   if(id==='diddler'&&mazeWave.gauntlet){
    const g=mazeWave.gauntlet;g.diddlerWorld=mazeDot.scroll+W*.65;g.faded=true;g.directDuel=true;
    // Match the original standalone duel's visible starting marks.
    hero.x=W*.19;hero.y=438-streetOffset(hero);hero.phase=0;
    mazeDot.x=W*.36;mazeDot.worldX=mazeDot.scroll+mazeDot.x;
    mazeDot.y=bcbWalkY();mazeDot.facing=1;stopBarbieWalk();
   }
   updateScore();
  });
 }finally{freePlayInitializing=false}
 storeFreePlayScore();syncStoryFreePlayUI();return true;
}
function retryStoryFreePlay(){return storyFreePlayActive()?startStoryFreePlay(freePlayChapter):false}
function leaveStoryFreePlay(){
 if(!storyFreePlayActive())return false;
 storeFreePlayScore();freePlayChapter=null;freePlayInitializing=false;
 showGameMenu(startMessage,WALK_SELECTION);syncStoryFreePlayUI();return true;
}
function freePlayChapterCompleted(){
 if(!freePlayBlocksProgress()||playerDead||!mazeWave)return false;
 const id=freePlayChapter,w=mazeWave;
 const completed=id==='bad-apple'?!!w.appleIntro?.victoryDone:
  id==='spodder-die'?w.recordEncounter?.phase==='done':
  id==='youbought'?w.youbought?.phase==='done':
  id==='spodder-die-2'?w.recordEncounter?.phase==='done'&&w.recordEncounter?.chapter===2:
  id==='sumonster'?w.sumonster?.phase==='done':false;
 // Let players collect earned trophies before the completed-level menu.
 if(!completed||w.sweepLoot?.items?.length||bcbProtected())return false;
 storeFreePlayScore();showGameMenu('Level complete',WALK_SELECTION,true);return true;
}
function resetFreePlayCar(owner){
 if(!freePlayBlocksProgress()||!owner)return false;
 delete owner.car;delete owner.carDue;delete owner.afterCar;
 owner.kids=0;owner.cyclists=0;
 return true;
}
const freePlayLevelSelect=document.getElementById('freePlayLevel');
if(freePlayLevelSelect){
 for(const stage of STORY_LEVELS){
  const option=document.createElement('option');option.value=stage.id;option.textContent=stage.label;
  freePlayLevelSelect.append(option);
 }
 freePlayLevelSelect.addEventListener('change',()=>{
  const id=freePlayLevelSelect.value;freePlayLevelSelect.value='';
  if(!id||(gameActive&&pausedAt===null))return;
  startStoryFreePlay(id);
 });
 document.getElementById('freePlayStory').addEventListener('click',leaveStoryFreePlay);
 syncStoryFreePlayUI();
}
