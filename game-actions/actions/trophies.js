'use strict';

// Convert enemies into trophies, collect them, and update the tally
const TROPHY_FLIGHT_MS=420;
// Existing trophy keys also identify their scores and saved pickups.
const trophyArtwork={
 record:{name:'Boombox',width:142,height:104,file:'boombox.png?v=fa172cb5bf6d'},
 book:{name:'Holy Bible',width:106,height:124,file:'holy-bible.png?v=f9ad62e244c3'},
 computer:{name:'DOS Computer',width:160,height:140,file:'dos-computer.png?v=695f779de521'}
};
for(const artwork of Object.values(trophyArtwork)){
 artwork.image=new Image();
 artwork.image.src='assets/trophies/'+artwork.file;
}
function trophyPosition(trophy,now){
 const amount=Math.min(1,(now-trophy.start)/350);
 const bob=Math.sin(now/175+trophy.phase)*3*amount;
 return {x:trophy.originX+(trophy.x-trophy.originX)*amount,
         y:trophy.originY+(trophy.y-trophy.originY)*amount+bob};
}
function addRoundClearEffect(kind,x,y,now){
 const artwork=trophyArtwork[kind],margin=artwork.width/2+4;
 roundClearEffects.push({kind,originX:x,originY:y,
  x:Math.max(margin,Math.min(W-margin,x)),
  y:Math.max(65,artwork.height/2+4,Math.min(H-87,y)),
  start:now,pickedAt:null,phase:Math.random()*Math.PI*2});
 const colors=['#f3d36d','#f5f1dd','#54b779','#f27b5f','#7bc9e3','#cc83be'];
 for(let i=0;i<38;i++){
  const a=Math.random()*Math.PI*2,speed=45+Math.random()*190,size=3+Math.random()*6,life=1.35+Math.random()*1.1;
  roundClearConfetti.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-65,size,life,maxLife:life,angle:Math.random()*6.28,spin:(Math.random()-.5)*12,color:colors[i%colors.length]});
 }
}
function updateRoundClearEffects(dt,now){
 if(roundWon){
  for(let i=roundClearEffects.length-1;i>=0;i--){
   const trophy=roundClearEffects[i];
   if(trophy.pickedAt!==null){
    if(now-trophy.pickedAt>=TROPHY_FLIGHT_MS){
     trophyCounts[trophy.kind]++;
     pulseHud(trophyTallyIds[trophy.kind]);
     updateScore();flashPoints(trophyPoints[trophy.kind],trophy.pickupX,trophy.pickupY,now);
     roundClearEffects.splice(i,1);
    }
    continue;
   }
   if(now-trophy.start<350)continue;
   const position=trophyPosition(trophy,now);
   const radius=trophy.kind==='computer'?65:48;
   if(Math.hypot(hero.x-position.x,hero.y-55-position.y)<=radius){
    trophy.pickedAt=now;trophy.pickupX=position.x;trophy.pickupY=position.y;
   }
  }
  if(!roundClearEffects.length&&now-collectionStartedAt>=650){continueRound(now);return}
 }
 for(let i=roundClearConfetti.length-1;i>=0;i--){
  const p=roundClearConfetti[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=145*dt;p.angle+=p.spin*dt;p.life-=dt;
  if(p.life<=0)roundClearConfetti.splice(i,1);
 }
}

// Share the trophy artwork between the arena and the HUD overlay.
function drawTrophy(ctx,e,now,x,y,scale){
 const {image,name,width,height}=trophyArtwork[e.kind];
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.rotate(Math.sin(now/230+e.phase)*.035);
 if(image.complete&&image.naturalWidth){
  const fit=Math.min(width/image.naturalWidth,height/image.naturalHeight);
  const w=image.naturalWidth*fit,h=image.naturalHeight*fit;
  ctx.drawImage(image,-w/2,-h/2,w,h);
 }else{
  ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=3;ctx.strokeStyle='#261c16';ctx.fillStyle='#fff1d1';
  ctx.strokeText(name,0,0);ctx.fillText(name,0,0);
 }
 ctx.restore();
}

function drawTrophyFlights(now){
 if(!roundWon)return;
 const field=canvas.getBoundingClientRect(),scale=field.width/W;
 for(const trophy of roundClearEffects){
  if(trophy.pickedAt===null)continue;
  const tally=document.getElementById(trophyTallyIds[trophy.kind]).getBoundingClientRect();
  const startX=field.left+trophy.pickupX*scale,startY=field.top+trophy.pickupY*field.height/H;
  const t=Math.min(1,(now-trophy.pickedAt)/TROPHY_FLIGHT_MS),travel=t*t;
  const x=startX+(tally.left+tally.width/2-startX)*travel;
  const y=startY+(tally.top+tally.height/2-startY)*travel;
  drawTrophy(hudFxCtx,trophy,now,x,y,scale*(1-.76*t));
 }
}

function drawRoundClearEffects(now){
 if(!roundWon)return;
 for(const trophy of roundClearEffects){
  if(trophy.pickedAt!==null)continue;
  const {x,y}=trophyPosition(trophy,now);
  drawTrophy(ctx,trophy,now,x,y,1);
 }
 for(const p of roundClearConfetti){
  const alpha=Math.max(0,Math.min(1,p.life/p.maxLife));ctx.save();ctx.globalAlpha=alpha;ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size*.65);ctx.restore();
 }
}
