'use strict';
const depthSheet=new Image();
depthSheet.src='assets/characters/girl/walk-depth.webp';
const CROSS_HEIGHT=168;
function drawDepthShadow(context,height){
 context.fillStyle='#23132055';
 context.beginPath();context.ellipse(0,0,height*.18,height*.029,0,0,2*Math.PI);context.fill();
}
function drawDepthStep(context,away,step,x,feet,height){
 // The rear poses were drawn with the planted leg progressing in reverse.
 const phase=(away?8-step%8:step)%8,col=phase%4,row=Number(away);
 const flip=(phase>=4)!==(away&&col===3);
 const center=away?[101,99,100,98][col]:[100,99,99,99][col];
 const k=height/(away?244:col===0?240:238);
 context.save();
 context.translate(x,feet);
 drawDepthShadow(context,height);
 context.scale(flip?-k:k,k);
 context.drawImage(depthSheet,col*192,row*256,192,256,-center,away?-248:col?-244:-246,192,256);
 context.restore();
}

// Depth runs from the storefront wall to the bottom of the street.
function streetScaleAt(depth,barbie){
 const d=Math.max(0,Math.min(1,depth));
 const crossing=barbie?Math.max(0,d-.06):0;
 return .84+.25*d+.21*d*d+.45*crossing*crossing;
}
