'use strict';

// Only use this project's browser-safe URL and publishable key.
const leaderboardConfig={url:'https://ycgaojujbhxarvdobymb.supabase.co',publishableKey:'sb_publishable_nM5gQIstbqiHwkM8_jpdag_dBgwaOTW'};
const hiScores=document.getElementById('hiScores');
const hiScoreList=document.getElementById('hiScoreList');
const hiScoreStatus=document.getElementById('hiScoreStatus');
const hiScoreEntry=document.getElementById('hiScoreEntry');
const hiScoreInitials=document.getElementById('hiScoreInitials');
const hiScoreResult=document.getElementById('hiScoreResult');
const hiScoreSubmit=document.getElementById('hiScoreSubmit');
const hiScoreOwner=document.getElementById('hiScoreOwner');
const hiScoreOwnerEmail=document.getElementById('hiScoreOwnerEmail');
const hiScoreOwnerPassword=document.getElementById('hiScoreOwnerPassword');
const hiScoreOwnerLogin=document.getElementById('hiScoreOwnerLogin');
const hiScoreSignOut=document.getElementById('hiScoreSignOut');
const initialsFormat=/^[A-Z0-9]{1,8}$/;
const hiScoreNumberFormat=new Intl.NumberFormat('en-US');
let leaderboardClientPromise;
let finishedRun=null, hiScoreRunId=null;
let leaderboardLoad=0;

function leaderboardClient(){
 if(!leaderboardConfig.url||!leaderboardConfig.publishableKey)return Promise.resolve(null);
 if(!leaderboardClientPromise){
  leaderboardClientPromise=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm')
   .then(({createClient})=>createClient(leaderboardConfig.url,leaderboardConfig.publishableKey,{
    auth:{storageKey:'gr8skul-hi-score-owner',detectSessionInUrl:false}
   }))
   .catch(error=>{leaderboardClientPromise=null;throw error});
 }
 return leaderboardClientPromise;
}

async function leaderboardRpc(client,name,args){
 const {data,error}=await client.rpc(name,args);
 if(error)throw error;
 return data;
}

async function moderateHiScore(client,entry,remove){
 const value=remove
  ? (confirm('Remove '+entry.initials+' from Hi-Score?')?null:undefined)
  : prompt('Edit initials',entry.initials)?.trim().toUpperCase();
 if(value===undefined)return;
 if(value!==null&&!initialsFormat.test(value)){
  hiScoreStatus.textContent='Use 1–8 letters or numbers.';
  return;
 }
 try{
  await leaderboardRpc(client,'game_hi_score_moderate',{p_id:entry.id,p_initials:value});
  await loadHiScores();
 }catch{
  hiScoreStatus.textContent='Could not update this entry.';
 }
}

let hiScoreOwnerAuthorized=false;
function setHiScoreOwnerAuthorized(value){hiScoreOwnerAuthorized=value===true;const row=document.getElementById('storyLevelRow');if(row)row.hidden=!hiScoreOwnerAuthorized||(typeof storyFreePlayActive==='function'&&storyFreePlayActive())}
async function loadHiScores(){
 setHiScoreOwnerAuthorized(false);
 const request=++leaderboardLoad;
 hiScoreStatus.textContent='Loading scores…';
 try{
  const client=await leaderboardClient();
  if(!client){hiScoreStatus.textContent='The shared leaderboard is not connected yet.';return}
  const {data:{session}}=await client.auth.getSession();
  const [entries,owner]=await Promise.all([
   leaderboardRpc(client,'game_hi_score_list'),
   session?leaderboardRpc(client,'game_hi_score_is_owner').catch(()=>false):false
  ]);
  if(request!==leaderboardLoad)return;
  setHiScoreOwnerAuthorized(Boolean(session)&&owner===true);
  hiScoreList.replaceChildren();
  hiScoreSignOut.hidden=!session;
  hiScoreOwnerLogin.hidden=Boolean(session);
  for(const entry of entries){
   const row=document.createElement('li');
   const label=document.createElement('span');
   label.textContent=entry.initials+' · '+hiScoreNumberFormat.format(entry.score);
   row.append(label);
   if(owner){
    for(const [text,remove] of [['Edit',false],['Delete',true]]){
     const button=document.createElement('button');
     button.type='button';button.textContent=text;
     button.setAttribute('aria-label',text+' '+entry.initials+' score');
     button.addEventListener('click',()=>moderateHiScore(client,entry,remove));
     row.append(button);
    }
   }
   hiScoreList.append(row);
  }
  hiScoreStatus.textContent=entries.length?'':'No scores yet.';
 }catch{
  if(request===leaderboardLoad)hiScoreStatus.textContent='Could not load Hi-Score. Close and reopen to retry.';
 }
}

async function showHiScoreEntry(finished,onlyIfQualified=false){
 const score=totalGameScore();
 const practice=typeof storyFreePlayActive==='function'&&storyFreePlayActive();
 const run=!practice&&finished&&(!onlyIfQualified||score>0)?{id:(hiScoreRunId??=crypto.randomUUID()),score}:null;
 finishedRun=run;
 hiScoreEntry.hidden=!run||onlyIfQualified;
 hiScoreResult.textContent='';
 hiScoreSubmit.disabled=false;
 if(!run||!onlyIfQualified)return;
 try{
  const client=await leaderboardClient();
  if(!client)return;
  const entries=await leaderboardRpc(client,'game_hi_score_list');
  if(finishedRun===run&&(entries.length<20||score>entries[19].score))hiScoreEntry.hidden=false;
 }catch{
  // Keep Quit available if qualification cannot be confirmed.
 }
}

hiScores.addEventListener('toggle',()=>{if(hiScores.open)loadHiScores()});
hiScoreEntry.addEventListener('submit',async event=>{
 event.preventDefault();
 const run=finishedRun;
 if(!run||hiScoreSubmit.disabled)return;
 const initials=hiScoreInitials.value.trim().toUpperCase();
 if(!initialsFormat.test(initials)){hiScoreResult.textContent='Use 1–8 letters or numbers.';return}
 hiScoreSubmit.disabled=true;
 quitResume.disabled=true;
 try{
  const client=await leaderboardClient();
  if(!client){hiScoreResult.textContent='The shared leaderboard is not connected yet.';return}
  const placed=await leaderboardRpc(client,'game_hi_score_submit',{p_id:run.id,p_initials:initials,p_score:run.score});
  if(finishedRun!==run)return;
  finishedRun=null;
  quitResume.hidden=placed&&!quitControls.hidden;
  if(quitResume.hidden)clearRunSave();
  quitResume.disabled=false;
  hiScoreResult.textContent=placed?'Score added to Hi-Score.':'This score fell below the top 20.';
  if(hiScores.open)loadHiScores();
  else hiScores.open=true;
 }catch{
  if(finishedRun===run)hiScoreResult.textContent='Could not submit your score. Try again.';
 }finally{
  if(finishedRun===run){hiScoreSubmit.disabled=false;quitResume.disabled=false}
 }
});
hiScoreOwner.addEventListener('submit',async event=>{
 event.preventDefault();
 try{
  const client=await leaderboardClient();
  if(!client)return;
  const {error}=await client.auth.signInWithPassword({
   email:hiScoreOwnerEmail.value.trim(),password:hiScoreOwnerPassword.value
  });
  if(error)throw error;
  await loadHiScores();
 }catch{
  hiScoreStatus.textContent='Could not sign in. Use your game admin email and password.';
 }finally{
  hiScoreOwnerPassword.value='';
 }
});
hiScoreSignOut.addEventListener('click',async()=>{
 setHiScoreOwnerAuthorized(false);
 try{
  const client=await leaderboardClient();
  const {error}=await client.auth.signOut();
  if(error)throw error;
  await loadHiScores();
 }catch{
  hiScoreStatus.textContent='Could not sign out.';
 }
});

