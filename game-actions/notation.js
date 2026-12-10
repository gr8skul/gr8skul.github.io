'use strict';

// VexFlow engraves the game's staff with Leland.
const notationLayer=document.createElement('canvas');
const notationContext=notationLayer.getContext('2d');
let notationKey='';

function notationInk(note){
 if(!note.guide)return '#191511';
 return note.active?'#811044':'#a01158';
}

function pitchY(pitch,bottom,step,clef){
 const bottomPitch=clef==='bass'?'G2':'E4';
 const diatonicStep=STAFF_PITCHES.indexOf(pitch)-STAFF_PITCHES.indexOf(bottomPitch);
 return bottom-diatonicStep*step;
}

function drawEngravedStaff({bottom,scale,clef,rhythm,notes}){
 const {Barline,CanvasContext,Dot,ModifierContext,Stave,StaveNote,TickContext}=Vex.Flow;
 notationContext.save();
 notationContext.translate(STAFF_LEFT,bottom-40*scale);
 notationContext.scale(scale,scale);
 notationContext.fillStyle=notationContext.strokeStyle='#40332a';
 const context=new CanvasContext(notationContext);
 const stave=new Stave(0,0,(STAFF_RIGHT-STAFF_LEFT)/scale,{
  space_above_staff_ln:0,left_bar:false,right_bar:false,fill_style:'#40332a'
 });
 stave.addClef(clef);
 if(rhythm)stave.addTimeSignature(rhythm.meter.join('/'));
 stave.setContext(context).draw();

 for(const entry of notes){
  const keys=(entry.pitches??[entry.pitch]).map(pitch=>pitch.replace(/^([A-G])/,(_,letter)=>letter.toLowerCase()+'/'));
  const duration=String(entry.duration)+(entry.dotted?'d':'');
  const note=new StaveNote({keys,clef,duration,auto_stem:true}).setStave(stave).setContext(context);
  if(entry.dotted)Dot.buildAndAttach([note]);
  note.addToModifierContext(new ModifierContext());
  const tick=new TickContext().addTickable(note).preFormat().setX(0);
  tick.setX((entry.x-STAFF_LEFT)/scale-note.getAbsoluteX()-note.getGlyphWidth()/2);
  if(entry.ledgerOnly){
   for(const head of note.noteHeads)head.setX(note.getNoteHeadBeginX());
   note.drawLedgerLines();
  }else{
   const ink=notationInk(entry);
   note.setStyle({fillStyle:ink,strokeStyle:ink});
   note.setLedgerLineStyle({strokeStyle:ink});
   note.draw();
  }
 }

 if(rhythm){
  for(const index of rhythm.barEnds){
   const bar=new Barline(Barline.type.SINGLE);
   bar.setX((sheetSlotX(index)+42-STAFF_LEFT)/scale).draw(stave);
  }
 }
 notationContext.restore();
}

function drawNotation(start,end){
 const key=[freePlay,roundNumber,currentSheetPage,sheetNotes.join(''),scoreTarget(),roundChords.map(chord=>chord.symbol)].join(':');
 if(key!==notationKey){
  const {clef,writeTheScore}=currentLevel();
  const rhythm=writeTheScore?.rhythm;
  notationLayer.width=W*2;
  notationLayer.height=sheetPanelHeight()*2;
  notationContext.setTransform(2,0,0,2,0,0);
  const written=[];
  const next=scoreTarget();
  for(let i=start;!roundChords.length&&i<end;i++){
   const local=i-start;
   const note={
    pitch:sheetPitch(local),x:sheetSlotX(local),
    duration:rhythm?.durations[local]??1,dotted:rhythm?.dotted.includes(local)
   };
   if(sheetNotes[i])written.push(note);
   else if(showStaffHints())written.push({...note,guide:true,active:Boolean(rhythm)&&i===next});
   else if(!rhythm)written.push({...note,ledgerOnly:true});
  }
  if(roundChords.length){
   const current=activeChord();
   for(const chord of roundChords){
    const x=chordX(chord);
    const pitches=chord.pitches.filter((pitch,i)=>sheetNotes[chord.start+i]);
    if(pitches.length)written.push({pitches,x,duration:1});
    if(showStaffHints()&&chord===current){
     const missing=chord.pitches.filter((pitch,i)=>!sheetNotes[chord.start+i]);
     written.push({pitches:missing,x,duration:1,guide:true});
    }
   }
  }
  drawEngravedStaff({bottom:STAFF_BOTTOM,scale:STAFF_STEP/5,clef,rhythm,notes:written});

  notationContext.fillStyle='#69483c';
  notationContext.font='bold 12px system-ui';
  notationContext.textBaseline='middle';
  for(const note of written){
   if(showStaffHints()&&(!rhythm||note.guide)){
    if(roundChords.length&&!note.guide)continue;
    for(const pitch of note.pitches??[note.pitch]){
     const label=rhythm||roundChords.length?pitch:pitch[0];
     const x=note.x+23,y=pitchY(pitch,STAFF_BOTTOM,STAFF_STEP,clef);
     notationContext.strokeStyle=SHEET_PAPER_COLOR;notationContext.lineWidth=3;notationContext.lineJoin='round';
     notationContext.strokeText(label,x,y);
     notationContext.fillStyle=notationInk(note);
     notationContext.fillText(label,x,y);
    }
   }
  }
  if(roundChords.length&&showStaffHints()){
   notationContext.fillStyle='#50657b';
   notationContext.textAlign='center';
   notationContext.font='bold 18px system-ui';
   for(const chord of roundChords)notationContext.fillText(chord.symbol,chordX(chord),72);
  }
  notationKey=key;
 }
 ctx.drawImage(notationLayer,0,0,W,sheetPanelHeight());
}
