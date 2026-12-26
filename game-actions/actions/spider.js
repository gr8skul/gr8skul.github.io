'use strict';

const spiderSprite=new Image();
spiderSprite.src='assets/characters/spider/spider.webp?v=d44734bb43c5';
const spiderStepSprite=new Image();
spiderStepSprite.src='assets/characters/spider/spider-step.webp?v=86ecb4018aac';
const spiderHitSprite=new Image();
spiderHitSprite.src='assets/characters/spider/spider-hit.webp?v=26148660fbcd';
const spiderContactSprite=new Image();
spiderContactSprite.src='assets/characters/spider/spider-pounce.webp?v=1';
const spiderRecoilSprite=new Image();
spiderRecoilSprite.src='assets/characters/spider/spider-recoil.webp?v=1';
const SPIDER_HIT_FRAME_MS=72;

function showSpiderHitPose(spider,now){
 if(now>=spider.flashUntil)spider.flashUntil=now+SPIDER_HIT_FRAME_MS*3;
}

// Spawn and burst a spider
const SPIDER_LIMIT=3;
function spawnSpider(x,y,reinforcement=false){
  if(spiders.filter(s=>!!s.reinforcement===reinforcement).length>=SPIDER_LIMIT)return;
  const offset=(spiders.length%5)*7;
  spiders.push({reinforcement,id:nextSpiderId++,x:x+offset,y:y-offset,radius:38,hp:SPIDER_MAX_HITS,flashUntil:0,phase:Math.random()*Math.PI*2});
 }
 function burstSpider(spider,now){
  recordScore('Spiders',spider.x,spider.y,now);
  const pieces=[];
  for(let i=0;i<8;i++){
    const angle=(Math.PI*2*i/8)+Math.random()*.25,speed=90+Math.random()*170;
    pieces.push({kind:'leg',x:spider.x,y:spider.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-45,angle:angle+Math.PI/2,spin:(Math.random()-.5)*12,length:18+Math.random()*12,life:.95+Math.random()*.4});
  }
  for(let i=0;i<4;i++){
    const angle=Math.random()*Math.PI*2,speed=65+Math.random()*125;
    pieces.push({kind:'piece',x:spider.x,y:spider.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-60,angle,spin:(Math.random()-.5)*10,size:5+Math.random()*7,life:.7+Math.random()*.45});
  }
  const x=spider.x,y=spider.y;spiderBursts.push({x,y,start:now,pieces});
  spiders=spiders.filter(s=>s!==spider);
  if(!freePlay){
   life=Math.min(MAX_LIFE,life+1);
   updateLifeDisplay();launchHudBolt(x,y,'lifeBar','#ff78c8',now);
  }
 }

// Chase the player, separate the swarm, and update burst particles
 function updateSpider(dt,now){
 const spacing=92,forces=spiders.map(()=>({x:0,y:0}));
 for(let i=0;i<spiders.length;i++)for(let j=i+1;j<spiders.length;j++){
  const a=spiders[i],b=spiders[j];let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
  if(d>=spacing)continue;
  if(d<.01){const angle=((a.id*31+b.id*17)%360)*Math.PI/180;dx=Math.cos(angle);dy=Math.sin(angle);d=1}
  const push=(spacing-d)/spacing*120,ux=dx/d,uy=dy/d;
  forces[i].x+=ux*push;forces[i].y+=uy*push;forces[j].x-=ux*push;forces[j].y-=uy*push;
 }
 for(let i=0;i<spiders.length;i++){
  const spider=spiders[i],dx=hero.x-spider.x,dy=hero.y-28-spider.y,d=Math.hypot(dx,dy)||1;
  let vx=dx/d*62+forces[i].x,vy=dy/d*62+forces[i].y,speed=Math.hypot(vx,vy);
  if(speed>118){vx=vx/speed*118;vy=vy/speed*118}
  const x=spider.x,y=spider.y;
  spider.x=Math.max(spider.radius,Math.min(W-spider.radius,spider.x+vx*dt));spider.y=Math.max(spider.radius,Math.min(H-spider.radius,spider.y+vy*dt));spider.phase+=dt*9;
  advanceEnemyWalk(spider,x,y);
 }
 for(let i=spiderBursts.length-1;i>=0;i--){
  const burst=spiderBursts[i],age=(now-burst.start)/1000;
  for(const p of burst.pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=210*dt;p.angle+=p.spin*dt;p.life-=dt}
  if(age>1.4)spiderBursts.splice(i,1);
 }
}

// Draw spiders and their bursts
 function drawSpider(group=spiders){
  const now=gameNow();
  for(const spider of group){
   const bob=Math.sin(spider.phase)*2;
   ctx.save();ctx.globalAlpha=.34;ctx.fillStyle='#120a07';ctx.beginPath();ctx.ellipse(spider.x,spider.y+20,34,9,0,0,Math.PI*2);ctx.fill();ctx.restore();
   const hitTimeLeft=spider.flashUntil-now;
   const reacting=hitTimeLeft>0;
   const peak=hitTimeLeft>SPIDER_HIT_FRAME_MS&&hitTimeLeft<=SPIDER_HIT_FRAME_MS*2&&spiderRecoilSprite.complete&&spiderRecoilSprite.naturalWidth;
   const hitPose=peak?spiderRecoilSprite:spiderHitSprite;
   const size=peak?1.23:1;
   const phase=enemyWalkPhase(spider,13);
   const pose=enemyWalkSprite(phase,spiderSprite,spiderStepSprite);
   const opposite=phase===3&&pose===spiderStepSprite&&!reacting;
   if(!drawEnemyContactStrike(spiderContactSprite,spider,now,spider.x,spider.y+bob-4,78,24,29)&&
      !drawEnemySprite(pose,hitPose,spider.x,spider.y+bob-4,114*size,76*size,reacting,opposite)){
    drawLetter('S',spider.x,spider.y+bob,60,reacting?'#fff':'#a4e264');
   }
   const max=spider.factoryMaxHits??SPIDER_MAX_HITS;
   if((typeof factoryAssaultActive==='function'&&factoryAssaultActive())||spider.hp<max)drawEnemyHealthBar(spider.x,spider.y-52,spider.hp/max,48,'#ff9b62');
  }
 }
 function drawSpiderBurst(){
  for(const burst of spiderBursts){
   for(const p of burst.pieces){if(p.life<=0)continue;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.translate(p.x,p.y);ctx.rotate(p.angle);
    if(p.kind==='leg'){ctx.strokeStyle='#392431';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-p.length/2,0);ctx.lineTo(p.length/2,0);ctx.stroke();ctx.strokeStyle='#a35f6b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-p.length/2,0);ctx.lineTo(p.length/2,0);ctx.stroke()}
    else{ctx.fillStyle='#75414e';ctx.beginPath();ctx.ellipse(0,0,p.size,p.size*.65,0,0,Math.PI*2);ctx.fill()}
    ctx.restore();
   }

  }
 }
