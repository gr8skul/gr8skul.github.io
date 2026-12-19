'use strict';
// Only loaded by the main GR8SKUL game. Add future story entries here;
// labels, entry points, and pause menu options share this single catalog.
function enterSpodderDie(now){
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
 captureBarbieCheckpoint(now);
}
const STORY_LEVELS=[
 {id:'bad-apple',label:'Bad Apple',enter:null},
 {id:'spodder-die',label:'Spodder Die',enter:enterSpodderDie}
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
  if(!stage||!gameActive||pausedAt===null||playerDead)return;
  beginLevel(WALK_SELECTION,false,stage.enter);
 });
}
