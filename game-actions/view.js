'use strict';

// Fullscreen layout and HUD animation
function resizeHudFx(){const dpr=Math.max(1,window.devicePixelRatio||1);hudFx.width=Math.round(innerWidth*dpr);hudFx.height=Math.round(innerHeight*dpr);hudFxCtx.setTransform(dpr,0,0,dpr,0,0)}
resizeHudFx();addEventListener('resize',resizeHudFx);
const embeddedGame=window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
let hostFullscreen=false,hostPausedRun=false;
if(embeddedGame)document.body.classList.add('game-embedded');
function setHostFullscreen(active){
 try{
  if(typeof window.parent.gr8skulGameFullscreen==='function'){
   window.parent.gr8skulGameFullscreen(active);
   return true;
  }
 }catch{}
 return false;
}
if(embeddedGame)window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='gr8skul-game-view')return;
 hostFullscreen=event.data.fullscreen;
 if(gameActive&&!playerDead){
  if(!event.data.active&&pausedAt===null){hostPausedRun=true;setPaused(true);saveRunProgress()}
  if(event.data.active&&hostPausedRun){hostPausedRun=false;setPaused(false)}
 }else hostPausedRun=false;
 syncFullscreenLayout();
});
function syncFullscreenLayout(){
 const active=hostFullscreen||document.fullscreenElement===gameShell||gameShell.classList.contains('pseudo-fullscreen');
 gameShell.classList.toggle('game-fullscreen',active);
 fullscreenToggle.textContent=active?'Exit full screen':'Full screen';fullscreenToggle.setAttribute('aria-label',active?'Exit full screen':'Enter full screen');

}
function finishFullscreenChange(){
 syncFullscreenLayout();
 if(gameActive)canvas.focus({preventScroll:true});
}
document.getElementById('mobileExitFullscreen')?.addEventListener('click',()=>fullscreenToggle.click());
fullscreenToggle.addEventListener('click',async()=>{
 if(embeddedGame&&setHostFullscreen(!hostFullscreen)){if(gameActive)canvas.focus({preventScroll:true});return}
 if(document.fullscreenElement===gameShell){try{await document.exitFullscreen()}catch{}}
 else if(gameShell.classList.contains('pseudo-fullscreen'))gameShell.classList.remove('pseudo-fullscreen');
 else if(gameShell.requestFullscreen){try{await gameShell.requestFullscreen()}catch{gameShell.classList.add('pseudo-fullscreen')}}
 else gameShell.classList.add('pseudo-fullscreen');
 finishFullscreenChange();
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(embeddedGame&&hostFullscreen&&setHostFullscreen(false))return;
 if(gameShell.classList.contains('pseudo-fullscreen')){gameShell.classList.remove('pseudo-fullscreen');finishFullscreenChange()}
});
document.addEventListener('fullscreenchange',finishFullscreenChange);
function launchHudBolt(x,y,targetId,color,now){const rect=canvas.getBoundingClientRect(),target=document.getElementById(targetId),bar=target.getBoundingClientRect();hudBolts.push({x1:rect.left+x*rect.width/W,y1:rect.top+y*rect.height/H,x2:bar.left+bar.width/2,y2:bar.top+bar.height/2,start:now,duration:520,color,targetId})}
function pulseHud(id){
 const target=document.getElementById(id);
 target.classList.remove('hud-pulse');
 void target.offsetWidth;
 target.classList.add('hud-pulse');
}
function clearHudEffects(){
 // Clear actual device pixels, not CSS viewport dimensions. The banner
 // uses its own transform, especially on mobile/embedded fullscreen.
 hudFxCtx.save();hudFxCtx.setTransform(1,0,0,1,0,0);
 hudFxCtx.clearRect(0,0,hudFx.width,hudFx.height);hudFxCtx.restore();
}
function drawHudBolts(now){clearHudEffects();for(let i=hudBolts.length-1;i>=0;i--){const b=hudBolts[i],t=Math.min(1,(now-b.start)/b.duration),ease=1-Math.pow(1-t,2),x=b.x1+(b.x2-b.x1)*ease,y=b.y1+(b.y2-b.y1)*ease,dx=x-b.x1,dy=y-b.y1,len=Math.hypot(dx,dy)||1,n=Math.max(5,Math.ceil(len/20));let seed=(Math.floor(now/22)+i*977)|0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};hudFxCtx.save();hudFxCtx.globalAlpha=1-t*.55;hudFxCtx.lineCap='round';hudFxCtx.lineJoin='round';hudFxCtx.strokeStyle=b.color;hudFxCtx.shadowColor=b.color;hudFxCtx.shadowBlur=15;hudFxCtx.lineWidth=6;hudFxCtx.beginPath();hudFxCtx.moveTo(b.x1,b.y1);for(let j=1;j<n;j++){const q=j/n,off=(rand()-.5)*16;hudFxCtx.lineTo(b.x1+dx*q-dy/len*off,b.y1+dy*q+dx/len*off)}hudFxCtx.lineTo(x,y);hudFxCtx.stroke();hudFxCtx.strokeStyle='#fff';hudFxCtx.lineWidth=2;hudFxCtx.beginPath();hudFxCtx.moveTo(b.x1,b.y1);hudFxCtx.lineTo(x,y);hudFxCtx.stroke();hudFxCtx.restore();if(t>=1){pulseHud(b.targetId);hudBolts.splice(i,1)}}}

// Field, drawing primitives, and character letters
function paintField(){
 ground=document.createElement('canvas');
 ground.width=canvas.width; ground.height=canvas.height;
 const g=ground.getContext('2d');
 g.scale(1.5,1.5);
 const dusk=g.createLinearGradient(0,0,0,H);
 dusk.addColorStop(0,'#000'); dusk.addColorStop(.18,'#191919');
 dusk.addColorStop(.52,'#828282'); dusk.addColorStop(1,'#fff');
 g.fillStyle=dusk;g.fillRect(0,0,W,H);
 let seed=54031;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<6800;i++){
   const x=random()*W,y=random()*H,depth=y/H;
   g.fillStyle=random()<.5?'#eee':'#191919';
   g.globalAlpha=depth*(.02+random()*.15);
   g.fillRect(x,y,.3+random()*depth*4,.35+depth*.65);
 }
}
function oval(x,y,rx,ry,color,rotation=0){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,2*Math.PI);ctx.fill();
}
function stroke(x,y,a,b,width,color){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
}
function shade(x,y,r,light,dark){
 const g=ctx.createRadialGradient(x-r*.26,y-r*.37,0,x,y,r);
 g.addColorStop(0,light);g.addColorStop(1,dark);return g;
}
function flower(x,y,size,light,dark){
 for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   oval(x+Math.cos(a)*size*.58,y+Math.sin(a)*size*.58,size*.56,size*.27,shade(x,y,size,light,dark),a);
 }
 oval(x,y,size*.29,size*.29,shade(x,y,size*.31,'#e3c574','#6b592b'));
}
function advanceEnemyWalk(enemy,x,y){
 const distance=Math.hypot(enemy.x-x,enemy.y-y);
 enemy.walking=distance>.001;
 if(enemy.walking)enemy.walkDistance=(enemy.walkDistance??0)+distance;
}
function enemyWalkPhase(enemy,stepDistance){
 return enemy.walking?Math.floor(enemy.walkDistance/stepDistance)%4:0;
}
function enemyWalkSprite(phase,idle,step,opposite=step){
 const pose=phase===1?step:phase===3?opposite:idle;
 return pose.complete&&pose.naturalWidth?pose:idle;
}
function drawEnemySprite(sprite,hitSprite,x,y,width,height,reacting,flipped=false){
 const pose=reacting&&hitSprite.complete&&hitSprite.naturalWidth?hitSprite:sprite;
 if(!pose.complete||!pose.naturalWidth)return false;
 ctx.save();
 ctx.translate(x,y);
 if(flipped)ctx.scale(-1,1);
 if(reacting&&pose===sprite)ctx.filter='brightness(2.3)';
 ctx.drawImage(pose,-width/2,-height/2,width,height);
 ctx.restore();
 return true;
}

const ENEMY_CONTACT_STRIKE_MS=360;

function drawEnemyContactStrike(sprite,enemy,now,x,y,height,lunge,lift=0){
 const windup=enemy.gauntletPunch;
 if(windup&&!windup.resolved&&now>=windup.start&&now<windup.strikeAt){
  // Keep the planted-feet punch windup, without the amber ring.
  return false;
 }
 const hit=enemy.contactStrike;
 if(!hit||!sprite.complete||!sprite.naturalWidth)return false;
 const width=height*sprite.naturalWidth/sprite.naturalHeight;
 const progress=(now-hit.start)/ENEMY_CONTACT_STRIKE_MS;
 if(progress<0||progress>=1)return false;
 // Reach quickly, then settle back without moving the enemy's collision position.
 const extension=Math.min(progress/.34,(1-progress)/.66);
 const attackX=x+hit.dx*lunge*extension;
 const attackY=y+hit.dy*lunge*extension-Math.sin(progress*Math.PI)*lift;
 return drawEnemySprite(sprite,null,Math.max(width/2,Math.min(W-width/2,attackX)),
  Math.max(height/2,Math.min(H-height/2,attackY)),width,height,false,hit.dx<0);
}

function drawLetter(letter,x,y,size,color){
 ctx.save();
 ctx.font='bold '+size+'px system-ui';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
 if(y<=sheetPanelHeight()){
  ctx.lineWidth=3;ctx.strokeStyle='#392b24';ctx.strokeText(letter,x,y);
 }
 ctx.fillText(letter,x,y);
 ctx.restore();
}

function totalGameScore(){
 const actionTotal=Object.entries(score).reduce((total,[category,count])=>total+count*actionPoints[category],0);
 const trophyTotal=trophyKinds.reduce((total,kind)=>total+trophyCounts[kind]*trophyPoints[kind],0);
 return actionTotal+trophyTotal;
}
function updateScore(){
 document.getElementById('totalScore').textContent='Score: '+totalGameScore().toLocaleString();
 for(const [label,count] of Object.entries(score)){
  const tally=document.getElementById('tally'+label),text=label+': '+count;
  if(!tally||tally.querySelector('.title-text-source')?.textContent===text||tally.textContent===text)continue;
  tally.textContent=text;
 }
}
const pointAwards=[];
function flashPoints(points,x,y,now){
 const left=Math.max(40,Math.min(W-40,x));
 const top=Math.max(48,Math.min(H-12,y));
 const nearby=pointAwards.filter(award=>now-award.start<250&&Math.abs(award.x-left)<50&&Math.abs(award.y-top)<42).length;
 pointAwards.push({points,x:left,y:top,start:now,offset:nearby*19});
}
function drawPointAwards(now){
 for(let i=pointAwards.length-1;i>=0;i--){
  const award=pointAwards[i],elapsed=now-award.start;
  if(elapsed>=850){pointAwards.splice(i,1);continue}
  const y=Math.max(22,award.y-12-award.offset-elapsed*.032);
  ctx.save();
  ctx.globalAlpha=Math.min(1,(850-elapsed)/280);
  const height=elapsed<140?28:24;
  if(y>sheetPanelHeight()&&drawTitlePoints(ctx,award.points,award.x,y,height)){ctx.restore();continue}
  ctx.font='bold '+height+'px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=4;ctx.strokeStyle='#241811';ctx.fillStyle=elapsed<140?'#fff8ce':'#ffcf65';
  const label='+'+award.points.toLocaleString('en-US');
  ctx.strokeText(label,award.x,y);ctx.fillText(label,award.x,y);ctx.restore();
 }
}
function recordScore(category,x,y,now){
 score[category]++;
 updateScore();flashPoints(actionPoints[category],x,y,now);
}

// Life and creativity indicators
function updateLifeDisplay(){
 const bar=document.getElementById('lifeBar'),count=document.getElementById('lifeCount');
 bar.value=life;count.textContent=life+' / '+MAX_LIFE;
 const mobileJoy=document.getElementById('mobileJoyLabel');if(mobileJoy)mobileJoy.textContent='Joy '+life+'/'+MAX_LIFE;
 bar.style.accentColor=life<=5?'#f35b88':life<=10?'#f278af':'#ef82bd';
 if(mazeActive)return;
 const cbar=document.getElementById('creativityBar'),ccount=document.getElementById('creativityCount');cbar.max=MAX_CREATIVITY;cbar.value=creativity;ccount.textContent=creativity+' / '+cbar.max;cbar.style.accentColor=creativity<=2?'#ee9fdf':'#8bd9ff';
}

// Enemy health bars
function drawEnemyHealthBar(x,y,ratio,width=48,color='#ff9b62'){
 // Show life bars throughout the Showdown; hide them in the resurrection cinematic.
 if(typeof factoryRescueAnimating==='function'&&factoryRescueAnimating())return;
 const left=x-width/2;ctx.fillStyle='rgba(15,10,12,.82)';ctx.fillRect(left,y,width,6);
 ctx.fillStyle=color;ctx.fillRect(left+2,y+1,(width-4)*Math.max(0,Math.min(1,ratio)),4);
}

