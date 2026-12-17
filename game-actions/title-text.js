'use strict';

const titleTextSelectors=[
 '#gameHeader strong','#gameShell:not(.intro) #gameMessage','#totalScore','#score > span',
 '#lifeCount','#creativityCount','.meter-label',
 '#hiScores summary','#hiScoreList li > span','#hiScoreEntry label','#hiScoreOwner label',
 'button:not([data-dir])'
].join(',');

function makeTitleWord(word,atlas){
 const group=document.createElement('span');
 group.className='title-word';
 const numeric=/^[+-]?\d[\d,./:]*[!?]?$/.test(word);
 for(const character of word.toUpperCase()){
  const glyph=atlas.glyphs[character];
  const letter=document.createElement('span');
  if(glyph){
   const [x,y,width]=glyph;
   letter.className=numeric&&/[0-9]/.test(character)?'title-letter title-digit':'title-letter';
   letter.style.width=width/atlas.glyphHeight+'em';
   letter.style.backgroundPosition=(-x/atlas.glyphHeight)+'em '+(-y/atlas.glyphHeight)+'em';
  }else{
   letter.className='title-punctuation';
   letter.textContent=character;
  }
  group.append(letter);
 }
 return group;
}

function applyTitleText(element,atlas){
 if(element.querySelector(':scope > .title-text-source'))return;
 const words=element.textContent.trim().split(/\s+/);
 if(!words.some(word=>/[a-z0-9]/i.test(word)))return;
 const source=document.createElement('span');
 source.className='title-text-source';
 source.textContent=element.textContent;
 const styled=document.createElement('span');
 styled.className='title-text-visual';
 styled.setAttribute('aria-hidden','true');
 for(const [index,word] of words.entries()){
  if(index)styled.append(' ');
  styled.append(makeTitleWord(word,atlas));
 }
 element.replaceChildren(source,styled);
}

// Each palette shares the original glyph pixels, alpha, and spacing.
function tintTitleAtlas(image,[red,green,blue]){
 const bitmap=document.createElement('canvas');
 bitmap.width=image.naturalWidth;bitmap.height=image.naturalHeight;
 const context=bitmap.getContext('2d');
 context.drawImage(image,0,0);
 const pixels=context.getImageData(0,0,bitmap.width,bitmap.height);
 const data=pixels.data;
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  // The original atlas blends red fill (green 63) into peach outline (green 171).
  const edge=Math.max(0,Math.min(1,(data[i+1]-63)/108));
  data[i]=red+(26-red)*edge;
  data[i+1]=green+(20-green)*edge;
  data[i+2]=blue+(18-blue)*edge;
 }
 context.putImageData(pixels,0,0);
 return bitmap;
}

let titleCanvasAtlas=null;
function drawTitlePoints(context,points,x,y,height){
 if(!titleCanvasAtlas)return false;
 const {bitmap,glyphs,glyphHeight}=titleCanvasAtlas;
 const digits=Array.from(String(points),digit=>glyphs[digit]);
 const scale=height/glyphHeight, gap=height*.045, plus=height*.65;
 const width=digits.reduce((sum,digit)=>sum+digit[2]*scale+gap,plus);
 let left=x-width/2;
 context.font='900 '+height+'px system-ui';
 context.textAlign='left';context.textBaseline='middle';
 context.lineWidth=3;context.strokeStyle='#1a1412';context.fillStyle='#fff1d1';
 context.strokeText('+',left,y);context.fillText('+',left,y);left+=plus;
 for(const [sx,sy,w] of digits){
  context.drawImage(bitmap,sx,sy,w,glyphHeight,left,y-height/2,w*scale,height);
  left+=w*scale+gap;
 }
 return true;
}

async function loadTitleText(){
 try{
  const response=await fetch('assets/title-text/atlas.json?v=f73166bbd157');
  if(!response.ok)return;
  const atlas=await response.json();
  const url=new URL(atlas.image,response.url);
  const preloaded=new Image();
  preloaded.src=url.href;
  await preloaded.decode();
  if(atlas.width!==preloaded.naturalWidth||atlas.height!==preloaded.naturalHeight)return;
  const cream=tintTitleAtlas(preloaded,[255,241,209]);
  const button=tintTitleAtlas(preloaded,[94,122,134]);
  titleCanvasAtlas={...atlas,bitmap:cream};
  gameShell.style.setProperty('--title-atlas','url("'+url.href+'")');
  gameShell.style.setProperty('--title-atlas-button','url("'+button.toDataURL()+'")');
  gameShell.style.setProperty('--title-atlas-cream','url("'+cream.toDataURL()+'")');
  gameShell.style.setProperty('--title-atlas-size',(atlas.width/atlas.glyphHeight)+'em '+(atlas.height/atlas.glyphHeight)+'em');

  for(const element of gameShell.querySelectorAll(titleTextSelectors))applyTitleText(element,atlas);
  const observer=new MutationObserver(changes=>{
   const updated=new Set();
   for(const change of changes){
    const parent=change.target.nodeType===1?change.target:change.target.parentElement;
    if(parent?.matches(titleTextSelectors))updated.add(parent);
    for(const node of change.addedNodes){
     if(node.nodeType!==1)continue;
     if(node.matches(titleTextSelectors))updated.add(node);
     for(const element of node.querySelectorAll(titleTextSelectors))updated.add(element);
    }
   }
   for(const element of updated)applyTitleText(element,atlas);
  });
  observer.observe(gameShell,{subtree:true,childList:true,characterData:true});
  syncFullscreenLayout();
 }catch{
  // Native labels still render if the sprite sheet is unavailable.
 }
}
loadTitleText();
