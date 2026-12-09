'use strict';

// Convert enemies into trophies, collect them, and update the tally
const TROPHY_FLIGHT_MS=420;
function trophyPosition(trophy,now){
 const amount=Math.min(1,(now-trophy.start)/350);
 const bob=Math.sin(now/175+trophy.phase)*3*amount;
 return {x:trophy.originX+(trophy.x-trophy.originX)*amount,
         y:trophy.originY+(trophy.y-trophy.originY)*amount+bob};
}
function addRoundClearEffect(kind,x,y,now){
 const margin=kind==='computer'?82:48;
 roundClearEffects.push({kind,originX:x,originY:y,
  x:Math.max(margin,Math.min(W-margin,x)),
  y:Math.max(65,Math.min(H-87,y)),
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
 const age=(now-e.start)/1000;
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(e.kind==='record'){
   const spin=age*.85;ctx.rotate(spin);ctx.shadowColor='#09090d';ctx.shadowBlur=10;ctx.fillStyle='#17171c';ctx.beginPath();ctx.arc(0,0,37,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
   ctx.strokeStyle='#45454d';ctx.lineWidth=1;for(let r=30;r>=14;r-=4){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()}
   ctx.fillStyle='#dfbd69';ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#392b23';ctx.beginPath();ctx.arc(0,0,2.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8a3944';ctx.beginPath();ctx.arc(0,0,4.5,0,Math.PI*2);ctx.fill();
  }else if(e.kind==='computer'){
   ctx.shadowColor='#000';ctx.shadowBlur=12;ctx.fillStyle='#a99672';ctx.strokeStyle='#544635';ctx.lineWidth=3;ctx.fillRect(-74,-54,148,106);ctx.strokeRect(-74,-54,148,106);ctx.shadowBlur=0;
   ctx.fillStyle='#514b3e';ctx.fillRect(-63,-45,126,61);ctx.fillStyle='#071b13';ctx.fillRect(-58,-41,116,52);ctx.strokeStyle='#527d45';ctx.lineWidth=1;ctx.strokeRect(-58,-41,116,52);
   ctx.fillStyle='#9de78b';ctx.textAlign='left';ctx.textBaseline='top';ctx.font='bold 9px monospace';ctx.fillText('MS-DOS 3.3',-51,-35);ctx.font='10px monospace';ctx.fillText('C:\\> DIR',-51,-20);ctx.fillText('C:\\> _',-51,-7);
   ctx.fillStyle='#c5b28b';ctx.fillRect(-78,53,156,30);ctx.strokeStyle='#65543b';ctx.strokeRect(-78,53,156,30);
   for(let row=0;row<2;row++)for(let col=0;col<11;col++){ctx.fillStyle='#e1d3b1';ctx.fillRect(-69+col*13,58+row*10,10,6)}
   ctx.fillStyle='#eee0bd';ctx.fillRect(-28,73,56,5);
  }else if(e.kind==='book'){
   ctx.rotate(Math.sin(now/230+e.phase)*.035);ctx.shadowColor='#000';ctx.shadowBlur=12;ctx.fillStyle='#d9d0b2';ctx.fillRect(-37,-50,78,102);ctx.shadowBlur=0;
   ctx.fillStyle='#6f2430';ctx.strokeStyle='#d4b65f';ctx.lineWidth=2;ctx.fillRect(-44,-56,78,105);ctx.strokeRect(-44,-56,78,105);
   ctx.fillStyle='#4e1824';ctx.fillRect(-44,-56,12,105);ctx.strokeStyle='#e2c774';ctx.lineWidth=1;ctx.strokeRect(-38,-49,66,91);ctx.beginPath();ctx.moveTo(-43,-43);ctx.lineTo(31,-43);ctx.moveTo(-43,35);ctx.lineTo(31,35);ctx.stroke();
   ctx.fillStyle='#e8ce7f';ctx.beginPath();ctx.arc(-1,-3,17,0,Math.PI*2);ctx.fill();ctx.fillStyle='#6f2430';ctx.font='bold 25px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('▶',-1,-3);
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
