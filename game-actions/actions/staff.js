'use strict';

// Staff positions, pitches, and page turns
function sheetPanelHeight(){return currentLevel().writeTheScore?.reference?250:224}
function sheetStaffBottom(){return currentLevel().writeTheScore?.reference?210:STAFF_BOTTOM}
function sheetStaffStep(){return currentLevel().writeTheScore?.reference?5:STAFF_STEP}
const STAFF_LEFT=50, STAFF_RIGHT=W-50;
let promptedNote=null;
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
function sheetPageStart(){return currentSheetPage*SHEET_PAGE_SIZE}
function sheetPageEnd(){return Math.min(sheetNoteCount,sheetPageStart()+SHEET_PAGE_SIZE)}
function sheetPageCount(){return Math.ceil(sheetNoteCount/SHEET_PAGE_SIZE)}
function sheetPageIsFull(){const start=sheetPageStart(),end=sheetPageEnd();return end>start&&sheetNotes.slice(start,end).every(Boolean)}
function updateSheetPage(now){
 if(sheetFlipStartedAt){
  if(!sheetPageIsFull()){sheetFlipStartedAt=0;return}
  if(now-sheetFlipStartedAt>=620){currentSheetPage=Math.min(currentSheetPage+1,sheetPageCount()-1);sheetFlipStartedAt=0}
 }else if(!goblinRewoundPage&&currentSheetPage<sheetPageCount()-1&&sheetPageIsFull())sheetFlipStartedAt=now;
}
function showStaffHints(){return currentLevel().hints}
function sheetPitch(index){return currentLevel().pitches[index%SHEET_PAGE_SIZE]}
function sheetSlotX(index){
 if(currentLevel().pitches.length===3)return 260+index*220;
 return 154+index*102;
}
function sheetSlotY(index){
 return pitchY(sheetPitch(index),sheetStaffBottom(),sheetStaffStep());
}

function drawMusicSheet(now){
 const start=sheetPageStart(),end=sheetPageEnd();
 ctx.save();
 ctx.fillStyle='rgba(247,233,202,.96)';ctx.fillRect(24,25,W-48,sheetPanelHeight()-25);
 ctx.strokeStyle='#594a3c';ctx.lineWidth=1;ctx.strokeRect(24,25,W-48,sheetPanelHeight()-25);
 for(const kind of trophyKinds){
  ctx.fillStyle='#ffe5b5';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(trophyLabels[kind]+': '+trophyCounts[kind],trophyTallyX(kind),13);
 }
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
 let closest=-1,distance=Infinity;
 for(let i=start;i<end;i++){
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
