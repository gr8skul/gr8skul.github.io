'use strict';

// Staff positions, pitches, and page turns
function sheetPanelHeight(){
 if(currentLevel().writeTheScore?.reference)return 250;
 return currentLevel().clef==='bass'?244:224;
}
function sheetStaffBottom(){return currentLevel().writeTheScore?.reference?210:STAFF_BOTTOM}
function sheetStaffStep(){return currentLevel().writeTheScore?.reference?5:STAFF_STEP}
const STAFF_LEFT=50, STAFF_RIGHT=W-50;
let promptedNote=null,roundChords=[];
function prepareChordRound(level){
 const progression=level.chordProgression;
 if(!progression)return [];
 let symbols=progression.sequence;
 if(!level.hints){
  const choices=Object.keys(progression.chords);
  symbols=Array.from({length:symbols.length},()=>choices.splice(Math.floor(Math.random()*choices.length),1)[0]);
 }
 let start=0;
 return symbols.map(symbol=>{
  const pitches=progression.chords[symbol].map(pitch=>pitchForClef(pitch,level.clef));
  const chord={symbol,pitches,start};
  start+=pitches.length;
  return chord;
 });
}
function activeChord(){
 return roundChords.find(chord=>chord.pitches.some((pitch,i)=>!sheetNotes[chord.start+i]));
}
function chordAt(index){
 return roundChords.find(chord=>index>=chord.start&&index<chord.start+chord.pitches.length);
}
function chordX(chord){return 200+roundChords.indexOf(chord)*190}
function pickNextPrompt(){
 promptedNote=null;
 if(currentLevel().writeTheScore?.order!=='random')return;
 const remaining=sheetNotes.flatMap((written,index)=>written?[]:[index]);
 if(remaining.length)promptedNote=remaining[Math.floor(Math.random()*remaining.length)];
}
function scoreTarget(){
 if(currentLevel().writeTheScore?.order!=='written')return promptedNote;
 for(let i=sheetPageStart();i<sheetPageEnd();i++){
  if(!sheetNotes[i])return i;
 }
 return null;
}
function sheetPageSize(){return roundChords.length?sheetNoteCount:SHEET_PAGE_SIZE}
function sheetPageStart(){return currentSheetPage*sheetPageSize()}
function sheetPageEnd(){return Math.min(sheetNoteCount,sheetPageStart()+sheetPageSize())}
function sheetPageCount(){return Math.ceil(sheetNoteCount/sheetPageSize())}
function sheetPageIsFull(){const start=sheetPageStart(),end=sheetPageEnd();return end>start&&sheetNotes.slice(start,end).every(Boolean)}
function updateSheetPage(now){
 if(sheetFlipStartedAt){
  if(!sheetPageIsFull()){sheetFlipStartedAt=0;return}
  if(now-sheetFlipStartedAt>=620){currentSheetPage=Math.min(currentSheetPage+1,sheetPageCount()-1);sheetFlipStartedAt=0}
 }else if(!goblinRewoundPage&&currentSheetPage<sheetPageCount()-1&&sheetPageIsFull())sheetFlipStartedAt=now;
}
function showStaffHints(){return currentLevel().hints}
function sheetPitch(index){
 const chord=chordAt(index);
 return chord?chord.pitches[index-chord.start]:currentLevel().pitches[index%SHEET_PAGE_SIZE];
}
function sheetSlotX(index){
 const chord=chordAt(index);
 if(chord)return chordX(chord);
 if(currentLevel().pitches.length===3)return 260+index*220;
 return 154+index*102;
}
function sheetSlotY(index){
 return pitchY(sheetPitch(index),sheetStaffBottom(),sheetStaffStep(),currentLevel().clef);
}

function drawMusicSheet(now){
 const start=sheetPageStart(),end=sheetPageEnd();
 ctx.save();
 ctx.fillStyle='rgba(247,233,202,.96)';ctx.fillRect(24,25,W-48,sheetPanelHeight()-25);
 ctx.strokeStyle='#594a3c';ctx.lineWidth=1;ctx.strokeRect(24,25,W-48,sheetPanelHeight()-25);
 ctx.fillStyle='#292019';ctx.strokeStyle='#40332a';ctx.font='bold 16px system-ui';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(roundGoal(),W/2,43);
 ctx.font='bold 11px system-ui';ctx.textAlign='left';ctx.fillText('C major',38,43);
 ctx.textAlign='right';ctx.fillText('Round '+roundNumber,W-38,43);
 drawNotation(start,end);
 if(sheetFlipStartedAt){
  const t=Math.min(1,(now-sheetFlipStartedAt)/620);
  ctx.globalAlpha=.36;ctx.fillStyle='#fffdf0';ctx.fillRect(50+(W-100)*t,64,13,112);
 }
 ctx.restore();
}

// Accept a correctly placed whole note
function restoreSheetNote(n,now){
 if(n.type!==0||sheetFlipStartedAt||n.x<STAFF_LEFT||n.x>STAFF_RIGHT)return false;
 if(n.targetY!==undefined&&n.targetY<=sheetPanelHeight()&&!n.reached)return false;
 const start=sheetPageStart(),end=sheetPageEnd();
 const chord=activeChord();
 if(roundChords.length&&!chord)return false;
 const first=chord?.start??start,last=chord?chord.start+chord.pitches.length:end;
 let closest=-1,distance=Infinity;
 for(let i=first;i<last;i++){
  const offset=Math.abs(n.y-sheetSlotY(i-start));
  if(offset<distance){closest=i;distance=offset}
 }
 // Resolve the closest pitch before checking whether it is already written.
 const mode=currentLevel().writeTheScore;
 if(closest<0||distance>sheetStaffStep()/STAFF_STEP*STAFF_HIT_MARGIN)return false;
 // Compare pitches so a repeated pitch can fill a later slot in a melody.
 if(mode){
  const target=scoreTarget();
  if(target===null||sheetPitch(target-start)!==sheetPitch(closest-start))return false;
  closest=target;
 }
 if(sheetNotes[closest])return false;
 notesPlacedThisRound++;
 if(notesPlacedThisRound===1)resetGoblinOpeningTimer(now);
 sheetNotes[closest]=true;goblinRewoundPage=false;recordScore('Notes',sheetSlotX(closest-start),sheetSlotY(closest-start),now);
 if(mode?.order==='random')pickNextPrompt();
 return true;
}
