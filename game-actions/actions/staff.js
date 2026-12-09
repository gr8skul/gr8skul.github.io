'use strict';

// Staff positions, pitches, and page turns
function sheetPanelHeight(){return 224}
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
 const diatonicStep=STAFF_PITCHES.indexOf(sheetPitch(index))-STAFF_PITCHES.indexOf('C4');
 return STAFF_BOTTOM+(2-diatonicStep)*STAFF_STEP;
}
function drawLedgerLines(x,y){
 const gap=STAFF_STEP*2,top=STAFF_BOTTOM-4*gap;
 for(const [edge,direction] of [[top,-1],[STAFF_BOTTOM,1]]){
  for(let lineY=edge+direction*gap;direction*(y-lineY)>=0;lineY+=direction*gap){
   ctx.beginPath();ctx.moveTo(x-15,lineY);ctx.lineTo(x+15,lineY);ctx.stroke();
  }
 }
}

// Draw the clef, notes, staff, and goals
function drawTrebleClef(){
 ctx.save();
 ctx.translate(0,STAFF_BOTTOM-88);
 ctx.lineWidth=2.8;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();
 ctx.moveTo(78,76);
 ctx.bezierCurveTo(64,68,72,57,83,58);
 ctx.bezierCurveTo(104,60,99,83,81,83);
 ctx.bezierCurveTo(61,83,55,65,69,53);
 ctx.bezierCurveTo(79,44,96,33,88,24);
 ctx.bezierCurveTo(80,20,76,38,79,51);
 ctx.bezierCurveTo(81,66,92,91,87,100);
 ctx.bezierCurveTo(83,108,70,105,72,98);
 ctx.stroke();
 ctx.beginPath();ctx.arc(74,98,3.7,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function drawWholeNote(x,y){
 ctx.save();ctx.lineWidth=2.5;
 ctx.beginPath();ctx.ellipse(x,y,9,5.2,-.14,0,Math.PI*2);ctx.stroke();
 ctx.restore();
}
function drawMelodyNote(index,reference){
 const x=sheetSlotX(index),y=sheetSlotY(index),duration=reference.durations[index];
 const stemDown=y<STAFF_BOTTOM-4*STAFF_STEP;
 const stemX=x+(stemDown?-5.5:5.5),stemEnd=y+(stemDown?23:-23);
 drawLedgerLines(x,y);
 ctx.save();
 ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(x,y,5.5,3.6,-.22,0,Math.PI*2);
 if(duration<=2){
  ctx.fillStyle='#f7e9ca';ctx.fill();ctx.stroke();ctx.fillStyle=ctx.strokeStyle;
 }else ctx.fill();
 if(duration!==1){
  ctx.beginPath();ctx.moveTo(stemX,y);ctx.lineTo(stemX,stemEnd);ctx.stroke();
  if(duration===8){
   const side=stemDown?-1:1;
   ctx.beginPath();ctx.moveTo(stemX,stemEnd);
   ctx.quadraticCurveTo(stemX+9,stemEnd+side*5,stemX+7,stemEnd+side*11);ctx.stroke();
  }
 }
 if(reference.dotted.includes(index)){
  ctx.beginPath();ctx.arc(x+10,y,1.5,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}

function drawStaffLines(){
 for(let j=0;j<5;j++){
  const y=STAFF_BOTTOM-j*STAFF_STEP*2;
  ctx.beginPath();ctx.moveTo(STAFF_LEFT,y);ctx.lineTo(STAFF_RIGHT,y);ctx.stroke();
 }
 drawTrebleClef();
}

function drawMelodyBars(reference){
 ctx.save();
 ctx.font='bold 18px serif';ctx.textAlign='center';
 ctx.fillText(reference.meter[0],112,STAFF_BOTTOM-6*STAFF_STEP);
 ctx.fillText(reference.meter[1],112,STAFF_BOTTOM-2*STAFF_STEP);
 for(const index of reference.barEnds){
  const x=sheetSlotX(index)+51;
  ctx.beginPath();ctx.moveTo(x,STAFF_BOTTOM-8*STAFF_STEP);ctx.lineTo(x,STAFF_BOTTOM);ctx.stroke();
 }
 ctx.restore();
}

function drawMelodyReference(reference){
 ctx.save();ctx.translate(0,-18);ctx.scale(1,.65);
 drawStaffLines();drawMelodyBars(reference);
 const next=scoreTarget();
 for(let i=sheetPageStart();i<sheetPageEnd();i++){
  ctx.strokeStyle=ctx.fillStyle=i===next?'#963a20':'#40332a';
  drawMelodyNote(i-sheetPageStart(),reference);
 }
 ctx.restore();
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
 const reference=currentLevel().writeTheScore?.reference;
 if(reference)drawMelodyReference(reference);
 drawStaffLines();
 if(reference)drawMelodyBars(reference);
 const hints=showStaffHints();
 for(let i=start;i<end;i++){
  const filled=sheetNotes[i];
  const local=i-start,x=sheetSlotX(local),y=sheetSlotY(local);
  if(reference){if(filled)drawMelodyNote(local,reference);continue}
  ctx.save();
  if(!filled&&hints){ctx.strokeStyle='#9b6048';ctx.setLineDash([3,2]);ctx.globalAlpha=.76}
  drawLedgerLines(x,y);
  if(filled||hints)drawWholeNote(x,y);
  ctx.restore();
  if(hints){
   ctx.textAlign='left';ctx.font='bold 12px system-ui';ctx.fillText(sheetPitch(local)[0],x+23,y);
  }
 }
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
 if(closest<0||distance>STAFF_HIT_MARGIN)return false;
 // Compare pitches so a repeated pitch can fill a later slot in a melody.
 if(mode){
  const target=scoreTarget();
  if(target===null||sheetPitch(target-start)!==sheetPitch(closest-start))return false;
  closest=target;
 }
 if(sheetNotes[closest])return false;
 notesPlacedThisRound++;
 if(notesPlacedThisRound===1)resetGoblinOpeningTimer(now);
 sheetNotes[closest]=true;goblinRewoundPage=false;recordScore('Notes');
 if(mode?.order==='random')pickNextPrompt();
 return true;
}
