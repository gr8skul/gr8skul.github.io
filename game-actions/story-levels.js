'use strict';
// Only loaded by the main GR8SKUL game. Add future story entries here;
// labels, entry points, and pause menu options share this single catalog.
function enterSpodderDie(now,checkpoint=true){
 const apple=mazeWave.appleIntro;
 // Direct chapter entry is not an Apple victory or a scored kiss. Keep
 // the seven original musician slots, but don't give rescue points for
 // changing state during setup.
 Object.assign(apple,{hits:BAD_APPLE_MAX_HITS,defeated:true,introComplete:true,
  firstRescueComplete:true,barbieUnlocked:true,victoryDone:true,kissBonusAwarded:true,
  apple:null,doorStart:null,shots:[],zaps:[]});
 for(const state of Object.values(mazeWave.musicianStates||{}))state.phone=false;
 musicianRewardClouds.clear();
 // Use the exact normal record-shop chapter initialization; skip only
 // the preceding walk so the first frame is the locked saxophonist scene.
 startRecordEncounter(now);
 const record=recordState();
 updateRecordApproach(record,record.duration,now);
 if(checkpoint)captureBarbieCheckpoint(now);
}
function enterInterludeOne(now,checkpoint=true){
 enterSpodderDie(now,false);
 const record=recordState();
 record.phase='done';record.completedAt=now;record.saxReleaseAt=now-2000;
 mazeDot.walking=true;mazeDot.stride=0;
 restoreBonusJoy();hero.phase=0;
 initInterludeOne(now);
 if(checkpoint)captureBarbieCheckpoint(now);
}
function enterYouBought(now){
 enterInterludeOne(now,false);
 prepareYouBoughtEncounter(now);
 captureStoryRoundCheckpoint('youbought-offer',now);
}
function enterInterludeTwo(now){enterInterludeOne(now,false);startInterludeTwo(now)}
function enterCar(now){enterInterludeTwo(now);startRoadCar(now)}
function enterSpodderDieTwo(now){enterInterludeTwo(now);queueRecordTwo(now);const r=recordState();hero.x=r.midWorld-mazeDot.scroll;lockRecordTwo(r,now)}
function enterInterludeThree(now){enterSpodderDieTwo(now);const r=recordState();r.phase='done';r.saxReleaseAt=now-2000;mazeDot.walking=true;startInterludeThree(now)}
function enterSumonster(now){enterInterludeThree(now);queueSumonster(now);const s=sumonsterState();hero.x=s.midWorld-mazeDot.scroll;startSumonster(s,now)}
function enterPreludeFour(now){enterSumonster(now);const s=sumonsterState();s.phase='done';s.victoryAt=now;mazeWave.preludeFour={startedAt:now,kids:0,cyclists:0};mazeDot.walking=true;captureStoryRoundCheckpoint('prelude-4',now)}
function enterGauntlet(now){enterPreludeFour(now);startGauntlet(now)}
function enterDiddlerStory(now){enterGauntlet(now);startGauntletWalkout(gauntletState(),now)}
const STORY_LEVELS=[
 {id:'bad-apple',label:'Bad Apple',enter:null},
 {id:'spodder-die',label:'Spodder Die',enter:enterSpodderDie},
 {id:'interlude-1',label:'Interlude 1',enter:enterInterludeOne},
 {id:'youbought',label:'YouBought',enter:enterYouBought},
 {id:'interlude-2',label:'Interlude 2',enter:enterInterludeTwo},
 {id:'car',label:'Car encounter',enter:enterCar},
 {id:'spodder-die-2',label:'Spodder Die 2',enter:enterSpodderDieTwo},
 {id:'interlude-3',label:'Interlude 3',enter:enterInterludeThree},
 {id:'sumonster',label:'Sumonster',enter:enterSumonster},
 {id:'prelude-4',label:'Prelude 4',enter:enterPreludeFour},
 {id:'gauntlet',label:'The Gauntlet',enter:enterGauntlet},
 {id:'diddler',label:'The Diddler',enter:enterDiddlerStory}
];
const storyLevelSelect=document.getElementById('storyLevel');
if(storyLevelSelect&&gameShell.hasAttribute('data-bad-apple-intro')){
 for(const stage of STORY_LEVELS){
  const option=document.createElement('option');option.value=stage.id;option.textContent=stage.label;
  storyLevelSelect.append(option);
 }
 storyLevelSelect.addEventListener('change',()=>{
  const stage=STORY_LEVELS.find(item=>item.id===storyLevelSelect.value);
  // Reset to the prompt so the player can also replay the current stage.
  storyLevelSelect.value='';
  if(!hiScoreOwnerAuthorized||!stage||!gameActive||pausedAt===null||playerDead)return;
  beginLevel(WALK_SELECTION,false,stage.enter);
 });
}
