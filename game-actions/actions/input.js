'use strict';

// Keyboard movement bindings
const arrow={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',KeyW:'u',KeyS:'d',KeyA:'l',KeyD:'r'};

// Keyboard, touch, and mouse bindings
addEventListener('keydown',e=>{
 if(!gameActive||pausedAt!==null||['INPUT','SELECT'].includes(e.target?.tagName))return;
 if(e.target?.tagName==='BUTTON'&&!arrow[e.code])return;
 if(arrow[e.code]||e.code==='Space'||e.key===' ')e.preventDefault();
 if(arrow[e.code])keys.add(arrow[e.code]);
 if((e.code==='Space'||e.key===' ')&&!e.repeat)startFire();
});
addEventListener('keyup',e=>{keys.delete(arrow[e.code]);if((e.code==='Space'||e.key===' ')&&!fireLocked)stopFire()});
function clearInputs(){
 keys.clear();touches.clear();mouseLeftHeld=false;mouseFirePoint=null;
 mouseAutoFiring=false;mouseMoveHeld=false;mouseTarget=null;stopFire();
}
addEventListener('blur',clearInputs);
const pauseButton=document.getElementById('pause');
function setPaused(paused){
 const now=performance.now();
 if(paused&&pausedAt===null){pausedAt=now;clearInputs()}
 if(!paused&&pausedAt!==null){pausedDuration+=now-pausedAt;pausedAt=null}
 pauseButton.textContent=paused?'Resume':'Pause';
}
pauseButton.addEventListener('click',()=>setPaused(pausedAt===null));
for(const button of document.querySelectorAll('[data-dir]')){
 button.addEventListener('pointerdown',e=>{if(!gameActive||pausedAt!==null)return;button.setPointerCapture(e.pointerId);touches.set(e.pointerId,button.dataset.dir)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>touches.delete(e.pointerId));
}
const fireButton=document.querySelector('#fire');
fireButton.addEventListener('pointerdown',e=>{if(!gameActive||pausedAt!==null)return;e.preventDefault();fireButton.setPointerCapture(e.pointerId);startFire()});
for(const event of ['pointerup','pointercancel','lostpointercapture'])fireButton.addEventListener(event,stopFire);
updateLifeDisplay();
function pointerWorld(e){
 const rect=canvas.getBoundingClientRect();
 return {x:Math.max(0,Math.min(W,(e.clientX-rect.left)*W/rect.width)),y:Math.max(0,Math.min(H,(e.clientY-rect.top)*H/rect.height))};
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>{if(mouseMoveHeld)e.preventDefault()});
canvas.addEventListener('pointerdown',e=>{
 if(!gameActive||pausedAt!==null)return;
 canvas.focus({preventScroll:true});
 if(e.button===2){e.preventDefault();mouseMoveHeld=true;mouseTarget=pointerWorld(e);canvas.setPointerCapture(e.pointerId);return}
 if(e.button===0){e.preventDefault();beginMouseFire(e)}
});
function fireTowardPointer(e){
 const p=pointerWorld(e);mouseFirePoint=p;
 fire(gameNow(),null,p);
}
function beginMouseFire(e){
 if(mouseLeftHeld)return;
 mouseLeftHeld=true;mouseAutoFiring=false;fireLocked=false;mouseFirePoint=pointerWorld(e);
 try{canvas.setPointerCapture(e.pointerId)}catch{}
 fireTowardPointer(e);
 clearTimeout(mouseHoldTimer);
 mouseHoldTimer=setTimeout(()=>{
   if(!mouseLeftHeld||playerDead||roundWon)return;
   mouseAutoFiring=true;fireLocked=true;fireHeld=true;currentNote=autoNoteIndex();
   nextAllowedShotAt=gameNow()+noteTypes[currentNote].interval;
   syncFireCadence();
 },180);
}
function endMouseFire(){
 mouseLeftHeld=false;mouseFirePoint=null;clearTimeout(mouseHoldTimer);mouseHoldTimer=0;
 if(mouseAutoFiring)stopFire();
 mouseAutoFiring=false;fireLocked=false;
}
canvas.addEventListener('pointermove',e=>{
 if(mouseMoveHeld)mouseTarget=pointerWorld(e);
 if(mouseLeftHeld)mouseFirePoint=pointerWorld(e);
 // A second mouse button may arrive as pointermove while the right button owns capture.
 const leftDown=(e.buttons&1)!==0;
 if(mouseMoveHeld&&leftDown&&!mouseLeftHeld)beginMouseFire(e);
 if(!leftDown&&mouseLeftHeld)endMouseFire();
});
canvas.addEventListener('pointerup',e=>{if(e.button===2)mouseMoveHeld=false;if(e.button===0)endMouseFire()});
canvas.addEventListener('pointercancel',()=>{mouseMoveHeld=false;endMouseFire()});
