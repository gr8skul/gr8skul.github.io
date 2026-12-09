'use strict';

const titleTextSelectors=[
 '#gameHeader strong','#gameMessage','#totalScore','#score',
 '#lifeCount','#creativityCount','.meter-label',
 '#hiScores summary','#hiScoreList li > span','#hiScoreEntry label',
 'button:not([data-dir])'
].join(',');

function makeTitleWord(word,atlas){
 const group=document.createElement('span');
 group.className='title-word';
 for(const character of word.toUpperCase()){
  const glyph=atlas.glyphs[character];
  const letter=document.createElement('span');
  if(glyph){
   const [x,y,width]=glyph;
   letter.className='title-letter';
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
 context.lineWidth=2;context.strokeStyle='#ffab7a';context.fillStyle='#cd3f42';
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
  titleCanvasAtlas={...atlas,bitmap:preloaded};
  gameShell.style.setProperty('--title-atlas','url("'+url.href+'")');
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
