'use strict';

// Staff positions, pitches, and page turns
function sheetPanelHeight(){return 126}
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
function sheetPitch(index){
 if(roundNumber===1)return 'C4';
 if(roundNumber===2)return ['E4','F4','B4','C5'][index];
 return C_MAJOR_SCALE[index%SHEET_PAGE_SIZE];
}
function sheetSlotX(index){
 if(roundNumber===1)return W/2;
 if(roundNumber===2)return [265,350,610,695][index];
 return 154+index*102;
}
function sheetSlotY(index){
 const diatonicStep=C_MAJOR_SCALE.indexOf(sheetPitch(index));
 return STAFF_BOTTOM+(2-diatonicStep)*STAFF_STEP;
}

// Draw the clef, notes, staff, and goals
function drawTrebleClef(){
 ctx.save();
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
 ctx.fillStyle='rgba(247,233,202,.96)';ctx.fillRect(24,25,W-48,sheetPanelHeight()-20);
 ctx.strokeStyle='#594a3c';ctx.lineWidth=1;ctx.strokeRect(24,25,W-48,sheetPanelHeight()-20);
 for(const kind of trophyKinds){
  ctx.fillStyle='#ffe5b5';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(trophyLabels[kind]+': '+trophyCounts[kind],trophyTallyX(kind),13);
 }
 ctx.fillStyle='#292019';ctx.strokeStyle='#40332a';ctx.font='bold 16px system-ui';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(roundGoal(),W/2,37);
 ctx.font='bold 11px system-ui';ctx.textAlign='left';ctx.fillText('C major',38,37);
 ctx.textAlign='right';ctx.fillText('Round '+roundNumber+' · '+(currentSheetPage+1)+'/'+sheetPageCount(),W-38,37);
 for(let j=0;j<5;j++){
  const y=STAFF_BOTTOM-j*STAFF_STEP*2;
  ctx.beginPath();ctx.moveTo(50,y);ctx.lineTo(W-50,y);ctx.stroke();
 }
 drawTrebleClef();
 for(let i=start;i<end;i++){
  const local=i-start,x=sheetSlotX(local),y=sheetSlotY(local);
  ctx.save();
  if(y>=STAFF_BOTTOM+STAFF_STEP*2){
   ctx.beginPath();ctx.moveTo(x-18,y);ctx.lineTo(x+18,y);ctx.stroke();
  }
  if(!sheetNotes[i]){ctx.strokeStyle='#9b6048';ctx.setLineDash([3,2]);ctx.globalAlpha=.76}
  drawWholeNote(x,y);
  ctx.restore();
  ctx.textAlign='center';ctx.font='bold 11px system-ui';ctx.fillText(sheetPitch(local)[0],x,117);
 }
 if(sheetFlipStartedAt){
  const t=Math.min(1,(now-sheetFlipStartedAt)/620);
  ctx.globalAlpha=.36;ctx.fillStyle='#fffdf0';ctx.fillRect(50+(W-100)*t,44,13,76);
 }
 ctx.restore();
}

// Accept a correctly placed whole note
function restoreSheetNote(n,now){
 if(n.type!==0||sheetFlipStartedAt)return false;
 if(n.targetY!==undefined&&n.targetY<=sheetPanelHeight()&&!n.reached)return false;
 const start=sheetPageStart(),end=sheetPageEnd();
 for(let i=start;i<end;i++){
  const local=i-start;if(sheetNotes[i])continue;
  if(Math.abs(n.x-sheetSlotX(local))>18||Math.abs(n.y-sheetSlotY(local))>5)continue;
  sheetNotes[i]=true;goblinRewoundPage=false;recordWrittenNote(now);return true;
 }
 return false;
}
