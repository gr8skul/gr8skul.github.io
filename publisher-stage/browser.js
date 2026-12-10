'use strict';
let access='',expiry=0,account='',channel='',uploads='',webBusy=0,connecting=false,connectionError='';
const nativeFetch=window.fetch.bind(window), jobsWeb=new Map();
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
function authWeb(){if(!access||Date.now()>=expiry)throw Error('Connect or reconnect YouTube first.');return {Authorization:'Bearer '+access};}
async function googleRequest(path,opts={},raw=false){await renewAccess();const r=await nativeFetch('https://www.googleapis.com/'+path,{...opts,headers:{...authWeb(),...opts.headers},cache:'no-store'});if(!r.ok){let j;try{j=await r.json()}catch{}const e=Error(j?.error?.message||'YouTube request failed: '+r.status);const errors=j?.error?.errors||[];e.code=errors.some(x=>x.reason==='quotaExceeded'||x.reason==='dailyLimitExceeded')?'quota_exceeded':errors.some(x=>x.domain==='youtube.caption'&&x.reason==='forbidden'&&x.location==='id')?'caption_update_forbidden':errors[0]?.reason;e.status=r.status;throw e;}return raw?await r.text():r.status===204?{}:await r.json();}
const yt=(path,params={},opts={},raw=false)=>googleRequest('youtube/v3/'+path+'?'+new URLSearchParams(params),opts,raw);
const json=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const storeKey=k=>'gr8skul-web:'+encodeURIComponent(account)+':'+encodeURIComponent(channel)+':'+k;
function readLocal(k,fallback){try{return JSON.parse(localStorage.getItem(storeKey(k)))??fallback}catch{return fallback}}
function writeLocal(k,v){localStorage.setItem(storeKey(k),JSON.stringify(v));}
function clearSession(){access='';expiry=0;account='';channel='';uploads='';jobsWeb.clear();}
let renewal=null, restored=false;
async function authServer(action,method='GET'){
 const r=await nativeFetch('/api/auth/'+action,{method,credentials:'same-origin',cache:'no-store',headers:method==='POST'?{'X-GR8SKUL-Request':'1'}:{}});
 const d=await r.json();if(!r.ok){const e=Error(d.error||'Authorization request failed');e.status=r.status;throw e;}return d;
}
function publisherAccount(status){
 // An opaque Worker account identifier keeps local state private even when users share a channel.
 const id=status.account_id;
 if(typeof id!=='string'||!id)throw Error('Publisher session lacks an account identifier.');
 return id;
}
async function confirmWebSession(){
 const status=await authServer('status');
 if(!status.connected||publisherAccount(status)!==account||status.channel_id!==channel){
  access='';expiry=0;
  throw Error('Publisher account changed. Reopen the Video tab to continue.');
 }
}
async function renewAccess(){
 await confirmWebSession();
 if(access&&Date.now()<expiry)return;
 if(!renewal)renewal=(async()=>{
  const d=await authServer('token','POST');
  if(!d.access_token||!Number.isFinite(Number(d.expires_in)))throw Error('Invalid authorization response.');
  if(publisherAccount(d)!==account||d.channel_id!==channel)throw Error('Publisher account changed.');
  access=d.access_token;expiry=Date.now()+Number(d.expires_in)*1000-60000;
 })().finally(()=>renewal=null);
 return renewal;
}
async function restoreWeb(){
 if(restored)return;restored=true;connecting=true;
 try{const status=await authServer('status');if(!status.connected)return;account=publisherAccount(status);channel=status.channel_id;if(!channel)throw Error('Publisher session has no channel.');await renewAccess();const d=await yt('channels',{part:'snippet,contentDetails',mine:true});if(d.items?.length!==1||d.items[0].id!==status.channel_id)throw Error('Channel identity mismatch');const c=d.items[0];channel=c.id;uploads=c.contentDetails.relatedPlaylists.uploads;document.getElementById('webChannel').textContent='Connected channel: '+c.snippet.title+' ('+channel+')';for(const j of readLocal('jobs',[])){if(['queued','uploading'].includes(j.state)){j.state='failed';j.error='Interrupted. Check YouTube before retrying.';}jobsWeb.set(j.job_id,j);}await loadPreferences();libraryLoaded=false;document.getElementById('libraryList').textContent='Refresh Library to load your videos.';document.getElementById('moreLibrary').hidden=true;}catch(e){clearSession();connectionError=e.message;}finally{connecting=false;loadConnections();}
}
async function refreshWebSession(){
 if(!restored||connecting||webBusy)return;
 try{
  const status=await authServer('status');
  const nextAccount=status.connected?publisherAccount(status):'';
  const nextChannel=status.connected?status.channel_id:'';
  if(nextAccount!==account||nextChannel!==channel){
   clearSession();location.reload();
  }
 }catch(error){
  access='';expiry=0;
  if(account){clearSession();location.reload();}
 }
}
function connectWeb(){
 if(webBusy||connecting)throw Error('Wait for active operations.');
 window.open('/api/auth/start','_blank','noopener');
}
window.addEventListener('DOMContentLoaded',restoreWeb,{once:true});
window.addEventListener('focus',refreshWebSession);
window.addEventListener('message',event=>{
 if(event.origin===location.origin&&event.source===window.parent&&event.data?.type==='gr8skul-publisher-visible')refreshWebSession();
});
function mapVideo(v){const s=v.snippet||{},t=v.status||{};return {id:v.id,title:s.title,description:s.description,tags:s.tags||[],category_id:s.categoryId,language:s.defaultLanguage||'',made_for_kids:t.selfDeclaredMadeForKids,synthetic:t.containsSyntheticMedia,paid_promotion:v.paidProductPlacementDetails?.hasPaidProductPlacement,license:t.license,embeddable:t.embeddable,published_at:s.publishedAt,visibility:t.privacyStatus,duration:v.contentDetails?.duration,thumbnail:(s.thumbnails?.medium||s.thumbnails?.default)?.url};}
async function owned(id,part='snippet,status'){const v=(await yt('videos',{part,id})).items?.[0];if(!v||v.snippet.channelId!==channel)throw Error('Video ownership could not be confirmed.');return v;}
async function thumbnail(id,file){const r=await googleRequest('upload/youtube/v3/thumbnails/set?'+new URLSearchParams({videoId:id,uploadType:'media'}),{method:'POST',headers:{'Content-Type':file.type||'image/jpeg'},body:file});return {success:true,thumbnail:(r.items?.[0]?.medium||r.items?.[0]?.default)?.url};}
function persistJobs(){try{writeLocal('jobs',[...jobsWeb.values()])}catch{}}
async function uploadWeb(f,j){webBusy++;try{const file=f.get('video'),mime=file.type||'video/mp4',s={title:j.title,description:j.description,categoryId:f.get('category_id'),tags:(f.get('tags')||'').split(',').filter(Boolean)},t={privacyStatus:j.visibility,selfDeclaredMadeForKids:f.get('made_for_kids')==='true',containsSyntheticMedia:f.get('synthetic')==='true',license:f.get('license'),embeddable:f.get('embeddable')==='true'};if(f.get('language'))s.defaultLanguage=f.get('language');const r=await nativeFetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',{method:'POST',headers:{...authWeb(),'Content-Type':'application/json','X-Upload-Content-Length':String(file.size),'X-Upload-Content-Type':mime},body:JSON.stringify({snippet:s,status:t})});if(!r.ok)throw Error('Upload initialization failed: '+r.status+' '+(await r.text()).slice(0,500));const url=r.headers.get('Location'),u=new URL(url);if(u.protocol!=='https:'||!['www.googleapis.com','youtube.googleapis.com','upload.youtube.com'].includes(u.hostname))throw Error('Unexpected upload destination.');j.state='uploading';let offset=0;while(offset<file.size){const end=Math.min(offset+8*1024*1024,file.size);await renewAccess();const a=await nativeFetch(url,{method:'PUT',headers:{...authWeb(),'Content-Type':mime,'Content-Range':`bytes ${offset}-${end-1}/${file.size}`},body:file.slice(offset,end)});if(a.status===308){const m=a.headers.get('Range')?.match(/^bytes=0-(\d+)$/);const n=m?Number(m[1])+1:0;if(n<=offset||n>end)throw Error('Invalid upload acknowledgement.');offset=n;j.progress=Math.floor(100*offset/file.size);persistJobs();}else if(a.ok){const d=await a.json();if(!d.id)throw Error('Missing video ID. Check Library.');j.video_id=d.id;j.progress=100;if(f.get('thumbnail'))try{await thumbnail(d.id,f.get('thumbnail'))}catch(e){j.error=e.message;}j.state='completed';return;}else throw Error('Upload stopped: '+a.status+' '+(await a.text()).slice(0,500));}throw Error('No final confirmation.');}catch(e){j.state='failed';j.error=e.message+' Check Library before retrying.';}finally{webBusy--;persistJobs();}}
async function route(path,opts){const u=new URL(path,location.origin),p=u.pathname,m=opts.method||'GET',b=typeof opts.body==='string'?JSON.parse(opts.body):opts.body;if(p==='/api/shutdown-token')return {token:'browser-local'};if(p==='/api/destinations')return {destinations:[{id:'youtube',name:'YouTube',enabled:true,formats:['.mp4','.mov','.m4v']}]};if(p==='/api/connections')return {connections:[{destination_id:'youtube',configured:!!channel}]};if(p.endsWith('/youtube/status'))return {connected:!!channel,state:connecting?'connecting':connectionError?'failed':'idle',error:connectionError};if(p.endsWith('/youtube/connect')){connectWeb();return {success:true};}if(p.endsWith('/youtube/logout')||p.endsWith('/youtube/disconnect')){if(webBusy||connecting)throw Error('Wait for active operations.');await confirmWebSession();await authServer(p.endsWith('/logout')?'logout':'disconnect','POST');clearSession();location.reload();return {success:true};}if(p==='/api/preferences'){if(!channel){if(m==='GET')return {};throw Error('Connect first.');}await confirmWebSession();if(m==='PUT'){writeLocal('preferences',b);return {success:true};}return readLocal('preferences',{});}if(p==='/api/jobs'){if(!account)return {jobs:[]};await confirmWebSession();return {jobs:[...jobsWeb.values()].reverse()};}if(p==='/api/jobs/history'){await confirmWebSession();let deleted=0;for(const [k,j] of jobsWeb)if(!['queued','uploading'].includes(j.state)){jobsWeb.delete(k);deleted++;}persistJobs();return {deleted};}if(p.startsWith('/api/status/')){await confirmWebSession();return jobsWeb.get(p.split('/').pop())||{state:'failed',error:'Transfer not found'};}if(!channel)throw Error('Connect first.');await renewAccess();if(p==='/api/publish'){if(webBusy)throw Error('Wait for active operations.');if(!b.get('video')?.size)throw Error('Choose a nonempty video.');if(!confirm('Upload as '+b.get('visibility')+' to the connected channel?'))throw Error('Upload cancelled.');const j={job_id:crypto.randomUUID(),filename:b.get('video').name,title:b.get('title'),description:b.get('description'),visibility:b.get('visibility'),created_at:new Date().toISOString(),state:'queued',progress:0};jobsWeb.set(j.job_id,j);persistJobs();uploadWeb(b,j);return {job_id:j.job_id};}if(p==='/api/library/youtube'){const q={part:'contentDetails',playlistId:uploads,maxResults:25};if(u.searchParams.get('page_token'))q.pageToken=u.searchParams.get('page_token');const a=await yt('playlistItems',q),ids=a.items.map(x=>x.contentDetails.videoId);const d=ids.length?await yt('videos',{part:'snippet,status,contentDetails,paidProductPlacementDetails',id:ids.join(',')}):{items:[]};return {videos:d.items.map(mapVideo),next_page_token:a.nextPageToken};}const match=p.match(/^\/api\/library\/youtube\/([\w-]{11})(?:\/(metadata|thumbnail|captions)(?:\/([^/]+))?)?$/);if(!match)throw Error('Unsupported operation');const [,id,kind,encoded]=match,cid=encoded?decodeURIComponent(encoded):null;webBusy++;try{const v=await owned(id);if(kind==='thumbnail')return await thumbnail(id,b.get('thumbnail'));if(!kind&&m==='DELETE'){if(v.snippet.title!==b.confirmation_title)throw Error('Title confirmation mismatch.');await yt('videos',{id},{method:'DELETE'});return {success:true};}if(kind==='metadata'){const s={},t={};for(const k of ['categoryId','tags','defaultLanguage','defaultAudioLanguage'])if(k in v.snippet)s[k]=v.snippet[k];Object.assign(s,{title:b.title,description:b.description});if(b.category_id)s.categoryId=b.category_id;if('tags'in b)s.tags=b.tags;if('language'in b){if(b.language)s.defaultLanguage=b.language;else delete s.defaultLanguage;}const fields={visibility:'privacyStatus',made_for_kids:'selfDeclaredMadeForKids',synthetic:'containsSyntheticMedia',license:'license',embeddable:'embeddable'};let changed=false;for(const k of ['privacyStatus','selfDeclaredMadeForKids','containsSyntheticMedia','license','embeddable','publicStatsViewable','publishAt'])if(k in v.status)t[k]=v.status[k];for(const [k,a] of Object.entries(fields))if(k in b&&b[k]!==t[a]){t[a]=b[k];changed=true;}if(t.privacyStatus!=='private')delete t.publishAt;const d=await yt('videos',{part:changed?'snippet,status':'snippet'},json('PUT',{id,snippet:s,...(changed?{status:t}:{})}));return {...mapVideo({...v,...d,status:d.status||v.status}),success:true};}if(kind==='captions'){const tracks=(await yt('captions',{part:'snippet',videoId:id})).items||[];if(cid){const track=tracks.find(x=>x.id===cid);if(!track||track.snippet.trackKind==='ASR')throw Error('Track unavailable for editing.');}if(m==='GET')return cid?{text:await yt('captions/'+encodeURIComponent(cid),{tfmt:'srt'},{},true)}:{tracks:tracks.map(x=>({id:x.id,...x.snippet}))};if(m==='DELETE'){await yt('captions',{id:cid},{method:'DELETE'});return {success:true};}const boundary='gr8skul_'+crypto.randomUUID(),meta=cid?{id:cid}:{snippet:{videoId:id,language:b.language,name:b.name||'',isDraft:false}},body=new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${b.text}\r\n--${boundary}--\r\n`]);const d=await googleRequest('upload/youtube/v3/captions?'+new URLSearchParams({part:cid?'id':'snippet',uploadType:'multipart'}),{method:cid?'PUT':'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});return {success:true,id:d.id};}throw Error('Unsupported operation');}finally{webBusy--;}}
// Explicit local adapter only; no HTTP API server or global fetch override.
async function browserAPI(path,opts={}){try{return response(await route(path,opts));}catch(e){return response({error:e.message,code:e.code},e.status>=400&&e.status<=599?e.status:400);}}
window.addEventListener('beforeunload',e=>{if(webBusy){e.preventDefault();e.returnValue='';}});
