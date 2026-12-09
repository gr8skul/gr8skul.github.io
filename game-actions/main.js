'use strict';

// Frame order and startup.
function frame(realNow){
 if(pausedAt!==null){requestAnimationFrame(frame);return}
 const now=gameNow(realNow);
 const dt=last?Math.min(.04,(now-last)/1000):0;last=now;
 move(dt);
 updateSpider(dt,now);
 updateRobot(dt,now);
 updateGoblin(dt,now);
 updateGoblinEffects(dt,now);
 updateSheetPage(now);
 checkEnemyContact(now);

 updatePlayerDeath(dt,now);
 updateRoundClearEffects(dt,now);
 ctx.setTransform(1.5,0,0,1.5,0,0);
 ctx.drawImage(ground,0,0,W,H);
 drawMusicSheet(now);
 drawSpider();
 drawRobot();
 drawGoblin();
 drawGoblinFarts(now);
 drawChasingFartClouds();
 drawGoblinEatenNotes(now);
 drawRobotBolts(now);
 drawHero();
 updateAndDrawNotes(dt,now);
 drawSpiderBurst(now);
 drawRobotBurst(now);
 drawGoblinBurst(now);
 drawPlayerDeath(now);
 checkRoundProgress(now);
 drawRoundClearEffects(now);
 drawHudBolts(now);
 requestAnimationFrame(frame);
}
roundNumber=1;
syncFullscreenLayout();
const startedAt=performance.now();
startRound(gameNow(startedAt));
paintField();
updateLifeDisplay();
frame(startedAt);
document.getElementById('startupStatus').hidden=true;
