'use strict';
// The car is a separate story encounter, never an ordinary enemy spawn.
const carFrames=['angry-1','angry-2','happy-1','happy-2'].map(name=>{
 const img=new Image();img.src='assets/characters/car/'+name+'.png?v=gr8-car1';return img;
});
const ROAD_CAR_WIDTH=330,ROAD_CAR_HITS=4;
function interludeTwoState(){return mazeActive&&mazeMode===WALK_SELECTION?mazeWave?.interludeTwo:null}
function roadCarOwner(){return (typeof interludeThreeState==='function'?interludeThreeState():null)??interludeTwoState()}
function roadCarState(){return roadCarOwner()?.car}
function roadCarLocked(){return ['attack','happy','crash'].includes(roadCarState()?.phase)}
function startInterludeTwo(now){
 if(!interludeOneActive()||mazeWave.interludeTwo)return;
 mazeWave.interludeTwo={startedAt:now,kids:0,cyclists:0};
 const i=initInterludeOne(now);i.rider=null;i.flurry=null;scheduleCyclist(i,now,true);
 delete mazeWave.sidewalkChild;scheduleSidewalkChild(now,true);
 captureStoryRoundCheckpoint('interlude-2',now);
}
function recordInterludeTwoSave(now,kind){
 const s=interludeTwoState();if(!s||s.car)return;
 if(kind==='kid')s.kids++;else if(kind==='cyclist')s.cyclists++;else return;
 if(s.kids>=3&&s.cyclists>=1)startRoadCar(now);
}
function roadDepth(){return Math.max(.12,Math.min(.94,(streetFeet(hero)-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT)))}
function startRoadCar(now){
 const s=roadCarOwner();if(!s||s.car)return;
 s.car={phase:'attack',hits:0,dir:-1,x:W+ROAD_CAR_WIDTH*.7,depth:roadDepth(),bornAt:now,passAt:now,particles:[]};
 mazeDot.walking=false;captureStoryRoundCheckpoint(typeof interludeThreeState==='function'&&interludeThreeState()?'car-2':'car',now);
}
function roadCarView(now){
 const c=roadCarState();if(!c||c.phase==='done')return null;
 const depth=streetScaleAt(c.depth,false),w=ROAD_CAR_WIDTH*depth,h=w*2/3;
 const feet=BCB_SHOP_HEIGHT+(H-BCB_SHOP_HEIGHT)*c.depth;
 const frame=(c.phase==='happy'?2:0)+Math.floor(Math.max(0,now-c.bornAt)/(c.phase==='happy'?260:160))%2;
 return {c,x:c.x,feet,w,h,depth,frame,dir:c.dir};
}
function drawRoadCar(a){
 if(!a)return;
 const img=carFrames[a.frame];if(!img.complete||!img.naturalWidth)return;
 ctx.save();ctx.fillStyle='rgba(22,13,25,.25)';ctx.beginPath();
 ctx.ellipse(a.x,a.feet,a.w*.42,7*a.depth,0,0,Math.PI*2);ctx.fill();
 ctx.translate(a.x,a.feet);ctx.scale(a.dir<0?1:-1,1);ctx.drawImage(img,-a.w/2,-a.h,a.w,a.h);ctx.restore();
}
function roadBurst(c,now,notesBurst=false){
 const a=roadCarView(now),x=notesBurst?a.x:hero.x,y=notesBurst?a.feet-a.h*.45:streetFeet(hero)-30;
 c.particles=Array.from({length:notesBurst?56:90},(_,i)=>{
  const angle=Math.random()*Math.PI*2,speed=65+Math.random()*190;
  return {x,y,vx:Math.cos(angle)*speed*a.depth,vy:(Math.sin(angle)*speed-85)*a.depth,
   size:(5+Math.random()*11)*a.depth,color:['#ffd84a','#ff759e','#66d1ef','#f8f2ba','#89ec95'][i%5],life:1.1+Math.random()*1.1,angle,spin:(Math.random()-.5)*8,note:notesBurst};
 });
}
function roadParticles(c,dt){for(const p of c.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=120*dt;p.angle+=p.spin*dt;p.life-=dt}}
function drawRoadParticles(){
 const c=roadCarState();if(!c)return;
 for(const p of c.particles){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.min(1,p.life);ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;if(p.note){ctx.font='bold '+p.size*2+'px serif';ctx.fillText('♪',0,0)}else ctx.fillRect(-p.size/2,-p.size/4,p.size,p.size/2);ctx.restore()}
}
function resolveRoadCarNote(n,x0,y0,now){
 const a=roadCarView(now);if(!a||a.c.phase!=='attack'||n.type!==0)return false;
 // Sweep against the same projected body as the art, not a fixed-size hitbox.
 const dx=n.x-x0,dy=n.y-y0,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
 for(let j=0;j<=steps;j++){
  const x=x0+dx*j/steps,y=y0+dy*j/steps;
  if(Math.abs(x-a.x)>a.w*.46||y<a.feet-a.h*.72||y>a.feet-a.h*.035)continue;
  if(++a.c.hits>=ROAD_CAR_HITS){a.c.phase='happy';a.c.bornAt=now;roadBurst(a.c,now,true)}
  return true;
 }
 return false;
}
function updateRoadCar(dt,now){
 const c=roadCarState();if(!c)return false;
 if(c.phase==='done'){if(!(typeof interludeThreeState==='function'&&interludeThreeState())&&typeof queueRecordTwo==='function')queueRecordTwo(now);return false}
 if(c.phase==='crash')return true; // death animation advances the departing car
 if(bcbProtected()||mazeDot.auraStart!=null){updateMazeAura(now);updateBcbCycle(dt,now);return true}
 const a=roadCarView(now),oldX=c.x;
 if(c.phase==='attack'){
  // Steer toward GS while distant, commit to a lane before reaching him.
  if(Math.abs(c.x-hero.x)>a.w*.77)c.depth+=Math.max(-dt*.31,Math.min(dt*.31,roadDepth()-c.depth));
  c.x+=c.dir*165*a.depth*dt;
  const view=roadCarView(now),reach=view.w*.43;
  if(hero.x>=Math.min(oldX,c.x)-reach&&hero.x<=Math.max(oldX,c.x)+reach&&Math.abs(streetFeet(hero)-view.feet)<29*view.depth){
   c.phase='crash';c.crashAt=now;c.bornAt=now;roadBurst(c,now);notes.length=0;hero.phase=0;killPlayer(now,'car');return true;
  }
  if((c.dir<0&&c.x<-a.w*.62)||(c.dir>0&&c.x>W+a.w*.62)){c.dir*=-1;c.passAt=now;c.depth=roadDepth()}
 }else{
  c.x+=c.dir*98*a.depth*dt;roadParticles(c,dt);
  if((c.dir<0&&c.x<-a.w*.6)||(c.dir>0&&c.x>W+a.w*.6)){c.phase='done';mazeDot.walking=true;mazeDot.stride=0;if(typeof interludeThreeState==='function'&&interludeThreeState()){interludeThreeState().afterCar=0;captureStoryRoundCheckpoint('interlude-3-after-car',now)}else if(typeof queueRecordTwo==='function')queueRecordTwo(now);saveRunProgress(true);return false}
 }
 return true;
}
function updateRoadCarDeath(dt,now){
 const c=roadCarState();if(!c)return;
 const a=roadCarView(now);c.x+=c.dir*240*a.depth*dt;roadParticles(c,dt);
 const passed=c.dir<0?c.x+a.w*.55<hero.x:c.x-a.w*.55>hero.x;
 if(passed)c.flat=true;
 if(c.flat&&c.particles.every(p=>p.life<=0)&&now-c.crashAt>2400)showGameMenu('Game over',levelSelection(freePlay,roundNumber),true);
}
function drawRoadFlattened(){
 const c=roadCarState();if(!c?.flat)return;
 const feet=streetFeet(hero);ctx.save();ctx.translate(hero.x,feet);ctx.scale(1.18,.13);ctx.translate(-hero.x,-feet);
 const dead=playerDead;try{playerDead=false;drawHero()}finally{playerDead=dead;ctx.restore()}
}
