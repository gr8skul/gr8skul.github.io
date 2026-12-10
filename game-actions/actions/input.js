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
const joystick=document.getElementById('joystick');
let joystickPointer=null,touchAimPointer=null;

function resetJoystick(){
 joystickPointer=null;
 joystickMove.x=joystickMove.y=0;
 joystick.style.setProperty('--stick-x','0px');
 joystick.style.setProperty('--stick-y','0px');
 joystick.classList.remove('engaged');
}
function clearInputs(){
 keys.clear();resetJoystick();endPointerFire();
 mouseMoveHeld=false;mouseTarget=null;stopFire();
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
function moveJoystick(e){
 if(e.pointerId!==joystickPointer)return;
 e.preventDefault();
 const rect=joystick.getBoundingClientRect(),radius=rect.width*.35,deadZone=radius*.15;
 const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
 const distance=Math.hypot(x,y);
 const offset=distance?Math.min(distance,radius)/distance:0;
 const strength=distance>deadZone?(Math.min(distance,radius)-deadZone)/(radius-deadZone)/distance:0;
 joystickMove.x=x*strength;joystickMove.y=y*strength;
 joystick.style.setProperty('--stick-x',x*offset+'px');
 joystick.style.setProperty('--stick-y',y*offset+'px');
}
joystick.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||joystickPointer!==null||!gameActive||pausedAt!==null||playerDead)return;
 joystickPointer=e.pointerId;
 joystick.setPointerCapture(e.pointerId);
 joystick.classList.add('engaged');
 moveJoystick(e);
});
joystick.addEventListener('pointermove',moveJoystick);
for(const type of ['pointerup','pointercancel','lostpointercapture']){
 joystick.addEventListener(type,e=>{if(e.pointerId===joystickPointer)resetJoystick()});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInputs()});
updateLifeDisplay();
function pointerWorld(e){
 const rect=canvas.getBoundingClientRect();
 return {
  x:Math.max(0,Math.min(W,(e.clientX-rect.left)*W/rect.width)),
  y:Math.max(0,Math.min(H,(e.clientY-rect.top)*H/rect.height)),
  touch:e.pointerType==='touch'
 };
}
gameShell.addEventListener('contextmenu',e=>{
 if(!e.target.closest('input,textarea'))e.preventDefault();
});
document.addEventListener('contextmenu',e=>{if(mouseMoveHeld)e.preventDefault()});
canvas.addEventListener('pointerdown',e=>{
 if(!gameActive||pausedAt!==null||playerDead)return;
 if(e.pointerType==='touch'){
  e.preventDefault();
  if(touchAimPointer!==null||mouseLeftHeld)return;
  touchAimPointer=e.pointerId;
  beginPointerFire(e);
  return;
 }
 canvas.focus({preventScroll:true});
 if(e.button===2){e.preventDefault();mouseMoveHeld=true;mouseTarget=pointerWorld(e);canvas.setPointerCapture(e.pointerId);return}
 if(e.button===0&&touchAimPointer===null){e.preventDefault();beginPointerFire(e)}
});
function beginPointerFire(e){
 if(mouseLeftHeld)return;
 mouseLeftHeld=true;mouseAutoFiring=false;fireLocked=false;mouseFirePoint=pointerWorld(e);
 try{canvas.setPointerCapture(e.pointerId)}catch{}
 fire(gameNow(),null,mouseFirePoint);
 clearTimeout(mouseHoldTimer);
 mouseHoldTimer=setTimeout(()=>{
   if(!mouseLeftHeld||playerDead||roundWon)return;
   mouseAutoFiring=true;fireLocked=true;fireHeld=true;currentNote=autoNoteIndex();
   nextAllowedShotAt=gameNow()+noteTypes[currentNote].interval;
   syncFireCadence();
 },180);
}
function endPointerFire(){
 touchAimPointer=null;
 mouseLeftHeld=false;mouseFirePoint=null;
 clearTimeout(mouseHoldTimer);mouseHoldTimer=0;
 if(mouseAutoFiring)stopFire();
 mouseAutoFiring=false;fireLocked=false;
}
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'){
  if(e.pointerId===touchAimPointer){e.preventDefault();mouseFirePoint=pointerWorld(e)}
  return;
 }
 if(mouseMoveHeld)mouseTarget=pointerWorld(e);
 if(touchAimPointer!==null)return;
 if(mouseLeftHeld)mouseFirePoint=pointerWorld(e);
 // A second mouse button may arrive as pointermove while the right button owns capture.
 const leftDown=(e.buttons&1)!==0;
 if(mouseMoveHeld&&leftDown&&!mouseLeftHeld)beginPointerFire(e);
 if(!leftDown&&mouseLeftHeld)endPointerFire();
});
canvas.addEventListener('pointerup',e=>{
 if(e.pointerType==='touch'){
  if(e.pointerId===touchAimPointer)endPointerFire();
  return;
 }
 if(e.button===2)mouseMoveHeld=false;
 if(e.button===0&&touchAimPointer===null)endPointerFire();
});
for(const type of ['pointercancel','lostpointercapture']){
 canvas.addEventListener(type,e=>{
  if(e.pointerType==='touch'){
   if(e.pointerId===touchAimPointer)endPointerFire();
   return;
  }
  mouseMoveHeld=false;
  if(touchAimPointer===null)endPointerFire();
 });
}
