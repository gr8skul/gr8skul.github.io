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

const fireStick=document.getElementById('fireStick');
const fireKnob=fireStick.querySelector('.joystick-knob');
const fireStickState={id:null,x:0,y:0,tier:-1,firedAt:null};
const stickLabels=['1','1/2','1/4','1/8','1/16'];
const touchHelp=document.querySelector('.touch-instructions');
const freeHelp=touchHelp.innerHTML,freeLabel=fireStick.getAttribute('aria-label');
function continuousFireEnabled(){
 return mazeActive&&(mazeMode===WALK_SELECTION||mazeWave?.number===7);
}
function configureFireControl(){
 const tapOnly=mazeActive&&mazeMode===WALK_SELECTION;
 fireStick.hidden=tapOnly;
 if(tapOnly){
  resetFireStick();
  touchHelp.innerHTML='<span>Stick to move</span><span>Tap to shoot · Hold for auto</span>';
  return;
 }
 fireStick.classList.toggle('fire-button',mazeActive);
 fireStick.setAttribute('role',mazeActive?'button':'group');
 fireStick.setAttribute('aria-label',continuousFireEnabled()?'Fire. Hold for automatic fire and aim with the left stick.':mazeActive?'Fire. Hold to stand still and aim with the left stick.':freeLabel);
 touchHelp.innerHTML=mazeActive?`<span>Tap to shoot</span><span>${continuousFireEnabled()?"Hold for auto":"Hold to aim"}</span><span>Left stick aims while firing</span>`:freeHelp;
}
function aimWhileFiring(){
 const moving=joystickMove.x||joystickMove.y;
 const angle=Math.round(Math.atan2(moving?joystickMove.y:hero.dy,moving?joystickMove.x:hero.dx)/(Math.PI/4))*(Math.PI/4);
 setFacing(Math.round(Math.cos(angle)),Math.round(Math.sin(angle)));
 return {x:hero.dx,y:hero.dy};
}
function resetFireStick(){
 fireStickState.id=null;
 fireStickState.tier=-1;
 fireStick.style.removeProperty('--stick-x');
 fireStick.style.removeProperty('--stick-y');
 fireStick.classList.remove('engaged');
 fireKnob.textContent='Fire';
}
function moveFireStick(e){
 const stick=fireStickState;
 if(e.pointerId!==stick.id)return;
 e.preventDefault();
 const box=fireStick.getBoundingClientRect(),radius=box.width/2;
 const x=e.clientX-box.left-radius,y=e.clientY-box.top-radius;
 const d=Math.hypot(x,y),strength=Math.min(1,d/radius);
 // Snap only the angle. Raw thumb distance selects the note tier.
 const angle=Math.round(Math.atan2(y,x)/(Math.PI/4))*(Math.PI/4);
 stick.x=Math.round(Math.cos(angle));
 stick.y=Math.round(Math.sin(angle));
 const length=Math.hypot(stick.x,stick.y);
 stick.x/=length;stick.y/=length;
 const offset=strength<=.09?0:strength*radius*.6;
 fireStick.style.setProperty('--stick-x',stick.x*offset+'px');
 fireStick.style.setProperty('--stick-y',stick.y*offset+'px');
 if(strength<=.09){stick.tier=-1;fireKnob.textContent='Fire';return}
 stick.tier=Math.min(4,Math.floor((strength-.09)*5/.91));
}
function updateFireStick(now){
 if(typeof gamepadAutoFire==='function'&&gamepadAutoFire(now))return;
 const stick=fireStickState;
 // Use the game clock for all arena repeats, including mouse and Space.
 if(continuousFireEnabled()&&gameActive&&pausedAt===null&&!playerDead&&!roundWon){
  const direction=stick.id!==null?aimWhileFiring():null;
  if((direction||mouseLeftHeld||fireHeld)&&now-lastShot>=noteTypes[allowedNoteIndex()].interval){
   fire(now,direction,direction?null:mouseFirePoint,true);
  }
  return;
 }
 if(stick.id===null)return;
 if(playerDead||roundWon||!gameActive||pausedAt!==null){resetFireStick();return}
 if(mazeActive){
  aimWhileFiring();return;
 }
 if(stick.tier<0)return;
 // Movement has already used the left stick for this frame.
 setFacing(stick.x,stick.y);
 const tier=Math.min(stick.tier,allowedNoteIndex());
 if(fireKnob.textContent!==stickLabels[tier])fireKnob.textContent=stickLabels[tier];
 // Only a successful stick shot starts the repeat interval.
 if(stick.firedAt!==null&&now-stick.firedAt<noteTypes[tier].interval)return;
 if(fire(now,stick,null,true,tier))stick.firedAt=now;
}
// Safari can still zoom on rapid taps. Gameplay uses pointer events.
for(const surface of [fireStick,joystick,canvas]){
  const preventZoom=e=>{if(e.cancelable)e.preventDefault()};
  for(const type of ['touchstart','touchend','dblclick','gesturestart','gesturechange']){
    surface.addEventListener(type,preventZoom,{passive:false});
  }
}
fireStick.addEventListener('pointerdown',e=>{
 if(fireStickState.id!==null||!gameActive||pausedAt!==null||playerDead||roundWon)return;
 endPointerFire();stopFire();
 fireStickState.id=e.pointerId;
 try{fireStick.setPointerCapture(e.pointerId)}catch{}
 fireStick.classList.add('engaged');
 if(mazeActive){
  e.preventDefault();
  fireStickState.pressedAt=gameNow();
  hero.phase=0;
  fire(fireStickState.pressedAt,aimWhileFiring());
  return;
 }
 moveFireStick(e);
 updateFireStick(gameNow());
});
// Also handle short flicks that end before the next animation frame.
window.addEventListener('pointermove',e=>{
 if(mazeActive||e.pointerId!==fireStickState.id)return;
 moveFireStick(e);
 updateFireStick(gameNow());
},{passive:false});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
 window.addEventListener(type,e=>{if(e.pointerId===fireStickState.id)resetFireStick()});
}
function resetJoystick(){
 const id=joystickPointer;
 joystickPointer=null;
 if(id!==null&&joystick.hasPointerCapture?.(id)){
  try{joystick.releasePointerCapture(id)}catch{}
 }
 centerJoystick();
 joystick.classList.remove('engaged');
}
function centerJoystick(){
 joystickMove.x=joystickMove.y=0;
 joystick.style.setProperty('--stick-x','0px');
 joystick.style.setProperty('--stick-y','0px');
}
function clearInputs(){
 if(typeof clearGamepadInput==='function')clearGamepadInput();
 keys.clear();resetJoystick();resetFireStick();fireStickState.firedAt=null;endPointerFire();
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
function moveJoystick(e){
 if(e.pointerId!==joystickPointer)return;
 if(e.buttons===0)return resetJoystick();
 if(e.cancelable)e.preventDefault();
 const rect=joystick.getBoundingClientRect(),radius=rect.width*.35,deadZone=radius*.15;
 const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
 const distance=Math.hypot(x,y);
 // Keep tracking the captured thumb. The knob and speed clamp at the rim.
 if(!radius)return centerJoystick();
 const offset=distance?Math.min(distance,radius)/distance:0;
 const strength=distance>deadZone?(Math.min(distance,radius)-deadZone)/(radius-deadZone)/distance:0;
 joystickMove.x=x*strength;joystickMove.y=y*strength;
 joystick.style.setProperty('--stick-x',x*offset+'px');
 joystick.style.setProperty('--stick-y',y*offset+'px');
}
joystick.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&e.isPrimary&&joystickPointer!==null)resetJoystick();
 if(e.pointerType!=='touch'||joystickPointer!==null||!gameActive||pausedAt!==null||playerDead)return;
 joystickPointer=e.pointerId;
 try{joystick.setPointerCapture(e.pointerId)}catch{}
 joystick.classList.add('engaged');
 moveJoystick(e);
});
// Capture-phase listeners also see releases outside the control if capture failed.
window.addEventListener('pointermove',moveJoystick,{capture:true,passive:false});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
 window.addEventListener(type,e=>{if(e.pointerId===joystickPointer)resetJoystick()},true);
}
for(const type of ['touchend','touchcancel']){
 window.addEventListener(type,e=>{
  if(joystickPointer!==null&&!Array.from(e.touches).some(t=>joystick.contains(t.target)))resetJoystick();
 },{capture:true,passive:true});
}
window.addEventListener('pagehide',resetJoystick);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInputs()});
updateLifeDisplay();
function pointerWorld(e){
 const rect=canvas.getBoundingClientRect();
 return {
  x:Math.max(0,Math.min(W,(e.clientX-rect.left)*W/rect.width)),
  y:Math.max(0,Math.min(H,(e.clientY-rect.top)*H/rect.height)),
  touch:e.pointerType==='touch',
  // A captured pointer outside the arena is not a precise desktop click.
  mouse:e.pointerType==='mouse'&&e.clientX>=rect.left&&e.clientX<=rect.right&&
   e.clientY>=rect.top&&e.clientY<=rect.bottom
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
  if(fireStickState.id!==null||touchAimPointer!==null||mouseLeftHeld)return;
  touchAimPointer=e.pointerId;
  beginPointerFire(e);
  return;
 }
 canvas.focus({preventScroll:true});
 if(e.button===2){e.preventDefault();mouseMoveHeld=true;mouseTarget=pointerWorld(e);canvas.setPointerCapture(e.pointerId);return}
 if(e.button===0&&touchAimPointer===null){e.preventDefault();beginPointerFire(e)}
});
function beginPointerFire(e){
 if(fireStickState.id!==null)return;
 if(mouseLeftHeld)return;
 mouseLeftHeld=true;mouseAutoFiring=false;fireLocked=false;mouseFirePoint=pointerWorld(e);
 try{canvas.setPointerCapture(e.pointerId)}catch{}
 fire(gameNow(),null,mouseFirePoint);
 clearTimeout(mouseHoldTimer);
 if(mazeActive)return;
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
