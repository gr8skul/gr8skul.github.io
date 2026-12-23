'use strict';
// USB controller support (standard Xbox/F310 layout, with explicit raw F310 fallback).
const controller={index:null,active:false,u:null,v:null,lastReal:null,ownsMove:false,held:false,pressed:false,since:0,blockFire:false,buttons:{},aiming:false};
const controllerReticle=new Image();controllerReticle.src='assets/ui/targeting.png?v=gr8-reticle1';
function gamepadAxes(x,y,dead=.18,curve=1){
 x=Number.isFinite(x)?x:0;y=Number.isFinite(y)?y:0;
 const mag=Math.hypot(x,y);if(mag<=dead)return {x:0,y:0};
 const strength=Math.pow((Math.min(1,mag)-dead)/(1-dead),curve);
 return {x:x/mag*strength,y:y/mag*strength};
}
function gamepadButton(p,i,was=false){
 const b=p.buttons?.[i];return !!b&&(b.pressed||b.value>(was ? .35 : .50));
}
function gamepadReleaseMovement(){
 if(controller.ownsMove&&joystickPointer===null){joystickMove.x=joystickMove.y=0}
 controller.ownsMove=false;
}
function clearGamepadInput(){
 gamepadReleaseMovement();controller.blockFire=controller.blockFire||controller.held||controller.buttons.fire===true;
 controller.held=controller.pressed=controller.aiming=false;controller.active=false;controller.u=controller.v=null;
}
function gamepadMenuRoot(){return pauseMenu.open?pauseMenu:!gameMenu.hidden?gameMenu:null}
function gamepadMenuControls(root){
 return [...root.querySelectorAll('button,select,summary')].filter(e=>!e.disabled&&e.getClientRects().length&& !e.closest('[hidden]'));
}
function gamepadMenuAction(root,b,old){
 const edge=k=>b[k]&&!old[k],controls=gamepadMenuControls(root);
 if(!controls.length)return;
 const focused=document.activeElement,i=controls.indexOf(focused);
 if(edge('up')||edge('down')){
  const step=edge('up')?-1:1;controls[(i<0?(step<0?controls.length-1:0):(i+step+controls.length)%controls.length)].focus({preventScroll:true});return;
 }
 if(focused?.tagName==='SELECT'&&(edge('left')||edge('right'))){
  const options=[...focused.options],step=edge('left')?-1:1;
  for(let j=focused.selectedIndex+step;j>=0&&j<options.length;j+=step)if(!options[j].disabled){focused.selectedIndex=j;break}
  return;
 }
 if(edge('back')){
  if(pauseMenu.open)resumePlay();else if(!quitControls.hidden)quitResume.click();return;
 }
 if(edge('start')||edge('confirm')){
  const fallback=pauseMenu.open?document.getElementById('pauseResume'):!quitControls.hidden?quitResume:startButton;
  const el=edge('start')?fallback:i>=0?focused:fallback;
  if(el?.tagName==='SELECT'){if(el.value)el.dispatchEvent(new Event('change',{bubbles:true}));return}
  if(el&&!el.disabled&&el.getClientRects().length)el.click();
 }
}
function gamepadGameplayAllowed(){
 return gameActive&&pausedAt===null&&gameMenu.hidden&&!document.hidden&&!playerDead&&!roundWon&&
  !(typeof bcbProtected==='function'&&bcbProtected())&&
  !(typeof gauntletCutscene==='function'&&gauntletCutscene())&&
  !(typeof gauntletPeaceful==='function'&&gauntletPeaceful())&&
  !(typeof badAppleControlsLocked==='function'&&badAppleControlsLocked())&&
  !(typeof recordCutsceneActive==='function'&&recordCutsceneActive())&&
  !(typeof youboughtCutsceneActive==='function'&&youboughtCutsceneActive())&&
  !(typeof gamepadDuelControlsLocked==='function'&&gamepadDuelControlsLocked());
}
function gamepadPoint(){
 if(controller.u===null||controller.v===null){
  const origin=muzzlePoint();controller.u=Math.max(.015,Math.min(.985,(origin.x+(hero.dx||(!hero.dy?1:0))*100)/W));
  controller.v=Math.max(.015,Math.min(.985,(origin.y+(hero.dy||0)*100)/H));
 }
 return {x:controller.u*W,y:controller.v*H,mouse:true,gamepad:true};
}
function pollGamepad(realNow){
 const dt=controller.lastReal==null?0:Math.max(0,Math.min(.05,(realNow-controller.lastReal)/1000));controller.lastReal=realNow;
 let gp;
 try{
  const pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.axes.length>=2);
  gp=pads.find(p=>p.index===controller.index)||pads.find(p=>/F310|Logitech/i.test(p.id))||pads[0];
 }catch{}
 if(!gp||document.hidden){
  if(controller.index!==null){clearGamepadInput();controller.index=null;controller.buttons={}}
  return;
 }
 if(gp.index!==controller.index){clearGamepadInput();controller.index=gp.index;controller.buttons={}}
 const old=controller.buttons,rawF310=gp.mapping!=='standard'&&/F310|Logitech/i.test(gp.id);
 const standard=gp.mapping==='standard',left=gamepadAxes(gp.axes[0],gp.axes[1]),right=gamepadAxes(gp.axes[2],gp.axes[3],.16,1.55);
 const a=gamepadButton(gp,rawF310?1:0),rt=gamepadButton(gp,7,old.fire);
 const menu=gamepadMenuRoot(),b={
  fire:a||rt,confirm:a,back:gamepadButton(gp,rawF310?2:1),
  start:gamepadButton(gp,9),
  up:(standard&&gamepadButton(gp,12))||(!!menu&&left.y<-.55),
  down:(standard&&gamepadButton(gp,13))||(!!menu&&left.y>.55),
  left:(standard&&gamepadButton(gp,14))||(!!menu&&left.x<-.55),
  right:(standard&&gamepadButton(gp,15))||(!!menu&&left.x>.55)
 };
 controller.buttons=b;
 if(!b.fire)controller.blockFire=false;
 if(menu){gamepadReleaseMovement();controller.held=controller.pressed=controller.aiming=false;if(b.fire)controller.blockFire=true;gamepadMenuAction(menu,b,old);return}
 if(b.start&&!old.start&&gameActive&&!playerDead){controller.blockFire=true;openPauseMenu();return}
 if(!gameActive||pausedAt!==null||playerDead||roundWon){gamepadReleaseMovement();controller.held=controller.pressed=controller.aiming=false;if(b.fire)controller.blockFire=true;return}
 if(joystickPointer!==null){controller.ownsMove=false}
 else if(left.x||left.y||b.up||b.down||b.left||b.right){
  const digital=gamepadAxes(Number(b.right)-Number(b.left),Number(b.down)-Number(b.up),0);
  const motion=left.x||left.y?left:digital;
  joystickMove.x=motion.x;joystickMove.y=motion.y;controller.ownsMove=true;
 }else gamepadReleaseMovement();
 const aiming=!!(right.x||right.y);
 if(aiming||left.x||left.y||b.fire||b.up||b.down||b.left||b.right)controller.active=true;
 controller.aiming=aiming;
 if(aiming){
  gamepadPoint();
  const speed=Math.max(W,H)*.87;
  controller.u=Math.max(0,Math.min(1,controller.u+right.x*speed*dt/W));
  controller.v=Math.max(0,Math.min(1,controller.v+right.y*speed*dt/H));
 }
 if(!gamepadGameplayAllowed()){controller.held=controller.pressed=false;if(b.fire)controller.blockFire=true;return}
 if(b.fire&&!old.fire&&!controller.blockFire){controller.pressed=true;controller.since=gameNow(realNow)}
 controller.held=b.fire&&!controller.blockFire;
}
function gamepadAimAndTap(now){
 if(!controller.active||!gamepadGameplayAllowed())return;
 // Movement uses the analog left stick first. Aim is then independent.
 if(controller.aiming||controller.held||controller.pressed)facePoint(gamepadPoint());
 if(controller.pressed){controller.pressed=false;fire(now,null,gamepadPoint())}
}
function gamepadAutoFire(now){
 if(!controller.held||!gamepadGameplayAllowed())return false;
 // Taps retain the normal note spacing. Holding triggers the existing
 // allowed-note repeat cadence, including the Diddler quarter-note cap.
 if(now-controller.since>=220&&now-lastShot>=noteTypes[allowedNoteIndex()].interval){
  if(continuousFireEnabled())fire(now,null,gamepadPoint(),true);
  else if(!mazeActive)fire(now,null,gamepadPoint(),true,allowedNoteIndex());
 }
 return true;
}
function gamepadReticleActive(){return controller.active&&controller.u!==null&&gamepadGameplayAllowed()}
function drawGamepadReticle(){
 if(!gamepadReticleActive()||!controllerReticle.naturalWidth)return;
 const p=gamepadPoint(),depth=mazeActive&&mazeMode===WALK_SELECTION?streetScaleAt((p.y-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false):1;
 const size=Math.max(30,Math.min(77,73*depth));
 ctx.save();ctx.globalAlpha=.95;ctx.shadowColor='#ff1493';ctx.shadowBlur=9;
 ctx.drawImage(controllerReticle,p.x-size/2,p.y-size/2,size,size);ctx.restore();
}
window.addEventListener('pointerdown',()=>{if(!controller.held&&!controller.aiming)controller.active=false},{passive:true});
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!controller.held&&!controller.aiming)controller.active=false},{passive:true});
window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===controller.index){clearGamepadInput();controller.index=null;controller.buttons={}}});
