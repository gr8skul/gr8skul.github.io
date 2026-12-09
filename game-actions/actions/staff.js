'use strict';

// Staff positions, pitches, and page turns
function sheetPanelHeight(){return 190}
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
function showStaffHints(){return roundNumber!==2&&roundNumber!==4}
function sheetPitch(index){
 if(roundNumber<=2)return ['C4','C5','C6'][index];
 if(roundNumber<=4)return ['C4','E4','G4'][index];
 return C_MAJOR_SCALE[index%SHEET_PAGE_SIZE];
}
function sheetSlotX(index){
 if(roundNumber<=2)return 260+index*220;
 if(roundNumber<=4)return W/2;
 return 154+index*102;
}
function sheetSlotY(index){
 const diatonicStep=STAFF_PITCHES.indexOf(sheetPitch(index));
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
 for(let j=0;j<5;j++){
  const y=STAFF_BOTTOM-j*STAFF_STEP*2;
  ctx.beginPath();ctx.moveTo(50,y);ctx.lineTo(W-50,y);ctx.stroke();
 }
 drawTrebleClef();
 const hints=showStaffHints();
 for(let i=start;i<end;i++){
  const filled=sheetNotes[i];
  if(!filled&&!hints)continue;
  const local=i-start,x=sheetSlotX(local),y=sheetSlotY(local);
  ctx.save();
  if(!filled){ctx.strokeStyle='#9b6048';ctx.setLineDash([3,2]);ctx.globalAlpha=.76}
  drawLedgerLines(x,y);
  drawWholeNote(x,y);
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
function restoreSheetNote(n){
 if(n.type!==0||sheetFlipStartedAt)return false;
 if(n.targetY!==undefined&&n.targetY<=sheetPanelHeight()&&!n.reached)return false;
 const start=sheetPageStart(),end=sheetPageEnd();
 for(let i=start;i<end;i++){
  const local=i-start;if(sheetNotes[i])continue;
  const hitsColumn=showStaffHints()?Math.abs(n.x-sheetSlotX(local))<=18:n.x>=110&&n.x<=W-50;
  if(!hitsColumn||Math.abs(n.y-sheetSlotY(local))>STAFF_STEP/2)continue;
  sheetNotes[i]=true;goblinRewoundPage=false;recordScore('Notes');return true;
 }
 return false;
}
