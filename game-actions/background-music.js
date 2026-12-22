'use strict';
// One persistent audio element for the entire story and Free Play.
// Use the original GR8SKUL catalog and public full-recording resolver;
// no Bandcamp preview, member credentials, or private R2 key is exposed.
(()=>{
 const CATALOG='/catalog.json';
 const RESOLVER='https://rijzolipyabfggrrhgab.supabase.co/functions/v1/listener-audio-url';
 const API_KEY='sb_publishable_JpYDjyTMxqW4EgbXfcPzCQ_NFfKiVpm';
 const PREF='gr8skul.game.music-muted.v1';
 const FILE=/^music\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp3)$/i;
 if(typeof Audio!=='function')return;
 const audio=new Audio();
 audio.preload='metadata';audio.volume=.55;audio.loop=false;
 let muted=false,wanted=false,catalog=[],bag=[],lastTrack=null,current=null,loading=null,playing=null,retry=0,failedMedia=0,needsGesture=false;
 try{muted=localStorage.getItem(PREF)==='1'}catch{}
 const toggle=document.getElementById('gameMusicToggle');
 function syncToggle(){
  if(!toggle)return;
  toggle.textContent=muted?'Music: Off':'Music: On';
  toggle.setAttribute('aria-pressed',String(!muted));
 }
 async function fetchJSON(url,options={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
   const response=await fetch(url,{...options,signal:controller.signal});
   if(!response.ok){const e=new Error('Recording request failed');e.status=response.status;throw e}
   return await response.json();
  }finally{clearTimeout(timer)}
 }
 async function loadCatalog(){
  const data=await fetchJSON(CATALOG,{cache:'no-cache'});
  if(!Array.isArray(data))throw Error('Catalog unavailable');
  catalog=[...new Set(data.map(row=>typeof row?.path==='string'?FILE.exec(row.path)?.[1]:null).filter(Boolean))];
  if(!catalog.length)throw Error('No recordings');
  bag=[];
 }
 function takeTrack(){
  if(!bag.length){
   bag=catalog.slice();
   for(let i=bag.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];
   }
   // Every recording plays once per shuffled pass. Avoid a repeat at the seam.
   if(bag.length>1&&bag[0]===lastTrack)[bag[0],bag[1]]=[bag[1],bag[0]];
  }
  return bag.shift();
 }
 function stopRetry(){if(retry){clearTimeout(retry);retry=0}}
 function later(){
  stopRetry();
  if(!wanted||muted)return;
  retry=setTimeout(()=>{retry=0;prepare()},30000);
 }
 function tryPlay(){
  if(!wanted||muted||!current||playing||(!audio.paused&&!audio.ended))return;
  const track=current;
  needsGesture=false;
  try{
   const job=audio.play();playing=Promise.resolve(job);
   playing.then(()=>{
    if(muted||!wanted)audio.pause();
   }).catch(error=>{
    if(current!==track||muted)return;
    if(error?.name==='NotAllowedError'||error?.name==='AbortError')needsGesture=true;
    else advance(true);
   }).finally(()=>{playing=null});
  }catch{needsGesture=true}
 }
 function advance(failed=false){
  if(!current)return;
  current=null;needsGesture=false;audio.pause();audio.removeAttribute('src');audio.load();
  if(failed)failedMedia++;else failedMedia=0;
  if(failedMedia>=Math.max(1,catalog.length)){
   failedMedia=0;later();return;
  }
  if(wanted&&!muted)prepare();
 }
 function prepare(){
  if(loading||current||muted||retry)return loading;
  loading=(async()=>{
   try{
    if(!catalog.length)await loadCatalog();
    let transient=0;
    for(let i=0;i<catalog.length&&!muted;i++){
     const filename=takeTrack();
     try{
      const data=await fetchJSON(RESOLVER,{method:'POST',headers:{apikey:API_KEY,'Content-Type':'application/json'},body:JSON.stringify({filename})});
      if(typeof data.url!=='string'||new URL(data.url).protocol!=='https:')throw Error('Invalid recording URL');
      if(muted){bag.unshift(filename);return}
      current={filename};lastTrack=filename;
      audio.src=data.url;
      if(wanted)tryPlay();
      return;
     }catch(error){
      // An inactive old catalog entry is skipped. A server outage backs off.
      if(error?.status!==404&&++transient>=3)break;
     }
    }
   }catch{}
   later();
  })().finally(()=>{
   loading=null;
   if(wanted&&!muted&&!current&&!retry)prepare();
  });
  return loading;
 }
 function start(){
  wanted=true;
  if(muted)return;
  if(current)tryPlay();
  else if(!retry)prepare();
 }
 function setMuted(value){
  muted=value;
  try{localStorage.setItem(PREF,muted?'1':'0')}catch{}
  syncToggle();
  if(muted){stopRetry();audio.pause()}
  else if(wanted)start();
  else prepare();
 }
 audio.addEventListener('ended',()=>advance());
 audio.addEventListener('error',()=>{if(audio.error&&current)advance(true)});
 audio.addEventListener('playing',()=>{failedMedia=0;needsGesture=false});
 toggle?.addEventListener('click',()=>setMuted(!muted));
 // Mobile autoplay may reject a delayed first URL or song transition.
 // Try again synchronously at the next real gameplay gesture, never block GS.
 const unlock=()=>{if(wanted&&!muted&&current&&(needsGesture||audio.paused))tryPlay()};
 document.addEventListener('pointerup',unlock,{passive:true,capture:true});
 document.addEventListener('keydown',unlock,{passive:true,capture:true});
 document.addEventListener('touchend',unlock,{passive:true,capture:true});
 syncToggle();
 // Prepare a signed first song before Start, so play() can use its gesture.
 if(!muted)prepare();
 window.gr8skulBackgroundMusic={start};
})();
