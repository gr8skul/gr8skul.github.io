'use strict';
// Purely visual desktop cursor, never used by pointerWorld or hit detection.
(()=>{
 const desktop=matchMedia('(pointer:fine) and (hover:hover)');
 const marker=new Image();
 marker.alt='';marker.setAttribute('aria-hidden','true');
 Object.assign(marker.style,{position:'fixed',display:'none',pointerEvents:'none',
  transform:'translate(-50%,-50%)',opacity:'.95',zIndex:'1001',maxWidth:'none',maxHeight:'none',
  filter:'drop-shadow(0 0 2px #ff1493) drop-shadow(0 0 5px #ff007f) drop-shadow(0 0 8px #ff1493)'});
 marker.src='assets/ui/targeting.png?v=gr8-reticle1';
 gameShell.appendChild(marker);
 let point=null,visible=false;
 function hide(){
  if(!visible)return;
  visible=false;marker.style.display='none';canvas.style.removeProperty('cursor');
 }
 function refresh(){
  if((typeof gamepadReticleActive==='function'&&gamepadReticleActive())||!desktop.matches||!point||!gameActive||pausedAt!==null||playerDead||!gameMenu.hidden||
     !marker.complete||!marker.naturalWidth||document.elementFromPoint(point.x,point.y)!==canvas){
   hide();return;
  }
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height){hide();return}
  const isStreet=mazeActive&&mazeMode===WALK_SELECTION;
  const depth=isStreet?streetScaleAt(((point.y-rect.top)*H/rect.height-BCB_SHOP_HEIGHT)/(H-BCB_SHOP_HEIGHT),false):1;
  // A normally posed spider is 114 world units wide. The PNG has a little
  // transparent padding, so compensate to size the visible reticle to 75%.
  const size=114*(mazeActive?MAZE_SPIDER_SCALE:1)*depth*.75*(rect.width/W)/.82;
  marker.style.width=marker.style.height=size+'px';
  marker.style.left=point.x+'px';marker.style.top=point.y+'px';
  if(!visible){visible=true;marker.style.display='block';canvas.style.cursor='none'}
 }
 function track(e){
  if(e.pointerType!=='mouse'){point=null;hide();return}
  point={x:e.clientX,y:e.clientY};refresh();
 }
 window.addEventListener('pointermove',track,{passive:true});
 window.addEventListener('pointerdown',track,{passive:true});
 window.addEventListener('pointerout',e=>{if(!e.relatedTarget){point=null;hide()}});
 window.addEventListener('blur',()=>{point=null;hide()});
 window.addEventListener('pointercancel',()=>{point=null;hide()});
 function tick(){if(point||visible)refresh();requestAnimationFrame(tick)}
 requestAnimationFrame(tick);
})();

