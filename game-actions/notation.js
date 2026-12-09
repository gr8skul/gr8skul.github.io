'use strict';

// VexFlow engraves both the reference score and the player's staff with Leland.
const notationLayer=document.createElement('canvas');
const notationContext=notationLayer.getContext('2d');
let notationKey='';

function pitchY(pitch,bottom,step){
 const diatonicStep=STAFF_PITCHES.indexOf(pitch)-STAFF_PITCHES.indexOf('C4');
 return bottom+(2-diatonicStep)*step;
}

function drawEngravedStaff({bottom,scale,reference,notes}){
 const {Barline,CanvasContext,Dot,ModifierContext,Stave,StaveNote,TickContext}=Vex.Flow;
 notationContext.save();
 notationContext.translate(STAFF_LEFT,bottom-40*scale);
 notationContext.scale(scale,scale);
 notationContext.fillStyle=notationContext.strokeStyle='#40332a';
 const context=new CanvasContext(notationContext);
 const stave=new Stave(0,0,(STAFF_RIGHT-STAFF_LEFT)/scale,{
  space_above_staff_ln:0,left_bar:false,right_bar:false,fill_style:'#40332a'
 });
 stave.addClef('treble');
 if(reference)stave.addTimeSignature(reference.meter.join('/'));
 stave.setContext(context).draw();

 for(const entry of notes){
  const key=entry.pitch.replace(/^([A-G])/,(_,letter)=>letter.toLowerCase()+'/');
  const duration=String(entry.duration)+(entry.dotted?'d':'');
  const note=new StaveNote({keys:[key],duration,auto_stem:true}).setStave(stave).setContext(context);
  if(entry.dotted)Dot.buildAndAttach([note]);
  note.addToModifierContext(new ModifierContext());
  const tick=new TickContext().addTickable(note).preFormat().setX(0);
  tick.setX((entry.x-STAFF_LEFT)/scale-note.getAbsoluteX()-note.getGlyphWidth()/2);
  if(entry.ledgerOnly){
   for(const head of note.noteHeads)head.setX(note.getNoteHeadBeginX());
   note.drawLedgerLines();
  }else{
   const ink=entry.guide?'#826157':entry.active?'#963a20':'#40332a';
   note.setStyle({fillStyle:ink,strokeStyle:ink});
   note.setLedgerLineStyle({strokeStyle:ink});
   note.draw();
  }
 }

 if(reference){
  for(const index of reference.barEnds){
   const bar=new Barline(Barline.type.SINGLE);
   bar.setX((sheetSlotX(index)+42-STAFF_LEFT)/scale).draw(stave);
  }
 }
 notationContext.restore();
}

function drawNotation(start,end){
 const key=[roundNumber,currentSheetPage,sheetNotes.join(''),scoreTarget()].join(':');
 if(key!==notationKey){
  const reference=currentLevel().writeTheScore?.reference;
  notationLayer.width=W*2;
  notationLayer.height=sheetPanelHeight()*2;
  notationContext.setTransform(2,0,0,2,0,0);
  const written=[],example=[];
  const next=scoreTarget();
  for(let i=start;i<end;i++){
   const local=i-start;
   const note={
    pitch:sheetPitch(local),x:sheetSlotX(local),
    duration:reference?.durations[local]??1,dotted:reference?.dotted.includes(local)
   };
   if(reference)example.push({...note,active:i===next});
   if(sheetNotes[i])written.push(note);
   else if(showStaffHints()&&(!reference||i===next))written.push({...note,guide:true});
   else if(!reference)written.push({...note,ledgerOnly:true});
  }
  if(reference)drawEngravedStaff({bottom:112,scale:1,reference,notes:example});
  drawEngravedStaff({bottom:sheetStaffBottom(),scale:sheetStaffStep()/5,reference,notes:written});

  notationContext.fillStyle='#69483c';
  notationContext.font='bold 12px system-ui';
  notationContext.textBaseline='middle';
  for(const note of written){
   if(showStaffHints()&&(!reference||note.guide)){
    const label=reference?note.pitch:note.pitch[0];
    notationContext.fillText(label,note.x+23,pitchY(note.pitch,sheetStaffBottom(),sheetStaffStep()));
   }
  }
  notationKey=key;
 }
 ctx.drawImage(notationLayer,0,0,W,sheetPanelHeight());
}
