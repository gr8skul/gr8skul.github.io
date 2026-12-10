import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:8879';
const assets=process.env.TEST_FIXTURES_DIR;
if(!assets)throw new Error('Set TEST_FIXTURES_DIR to the directory with supabase.js, vexflow-leland.js, and tone.wav.');
const [supabase,vexflow,tone]=await Promise.all(['supabase.js','vexflow-leland.js','tone.wav'].map(name=>readFile(resolve(assets,name))));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const cors={'access-control-allow-origin':'*','access-control-allow-methods':'*','access-control-allow-headers':'*'};
const accounts={
 A:{connected:true,account_id:'fixture-a',channel_id:'UC_TEST_SHARED',access_token:'fake-a',expires_in:3600},
 B:{connected:true,account_id:'fixture-b',channel_id:'UC_TEST_SHARED',access_token:'fake-b',expires_in:3600}
};
const art=[{id:'art-test',title:'Preview Artwork',description:'Test only',artwork_images:[{id:'img1',image_path:'fixture.svg',thumbnail_path:'fixture.svg',created_at:'2026-01-01',display_order:0}]}];
const image='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="100"><rect width="120" height="100" fill="#777"/></svg>';
const videoA={id:'a1234567890',snippet:{title:'Account A Video',description:'Test',channelId:'UC_TEST_SHARED'},status:{privacyStatus:'private'}};
for(const mobile of [false,true]){
 const context=await browser.newContext(mobile?{isMobile:true,hasTouch:true,viewport:{width:820,height:390},deviceScaleFactor:2}:{viewport:{width:1280,height:850}});
 let current='A', frameLoads=0, signedRequests=0, youtubeWrites=0;
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());const reply=(json,status=200)=>route.fulfill({json,status,headers:cors});
  if(u.origin===origin){
   if(u.pathname==='/publisher-stage/embedded.html')frameLoads++;
   if(u.pathname.startsWith('/api/auth/')){
    if(u.pathname.endsWith('/logout')){current=null;return reply({success:true});}
    if(u.pathname.endsWith('/start')){current='B';return route.fulfill({status:302,headers:{location:'/publisher-stage/connected.html'}});}
    return reply(accounts[current]||{connected:false});
   }
   return route.continue();
  }
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return route.fulfill({body:supabase,contentType:'text/javascript'});
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('vexflow'))return route.fulfill({body:vexflow,contentType:'text/javascript',headers:cors});
  if(u.pathname.endsWith('/listener-audio-url')){signedRequests++;return reply({url:'https://media-fixture.test/signed.wav'});}
  if(u.hostname==='media-fixture.test')return route.fulfill({body:tone,contentType:'audio/wav',headers:cors});
  if(u.pathname==='/rest/v1/artworks')return reply(art);
  if(u.pathname.endsWith('/fixture.svg'))return route.fulfill({body:image,contentType:'image/svg+xml'});
  if(u.hostname==='www.googleapis.com'){
   const token=req.headers().authorization;
   if(u.pathname.endsWith('/channels'))return reply({items:[{id:'UC_TEST_SHARED',snippet:{title:token==='Bearer fake-a'?'Studio A':'Studio B'},contentDetails:{relatedPlaylists:{uploads:token==='Bearer fake-a'?'playlist-a':'playlist-b'}}}]});
   if(u.pathname.endsWith('/playlistItems'))return reply({items:token==='Bearer fake-a'?[{contentDetails:{videoId:videoA.id}}]:[]});
   if(u.pathname.endsWith('/videos')&&req.method()==='GET')return reply({items:token==='Bearer fake-a'?[videoA]:[]});
   youtubeWrites++;
   return reply({error:{message:'The preview never writes real YouTube data'}},400);
  }
  if(u.hostname.endsWith('.supabase.co'))return reply([]);
  return route.abort();
 });
 const page=await context.newPage();
 await page.goto(origin+'/integration-preview.html');
 await page.waitForFunction(()=>typeof tracks!=='undefined'&&tracks.length>0);
 const music=await page.evaluate(async()=>{
  const node=document.getElementById('audioPlayer');window.previewAudio=node;
  await selectTrack(0,true,true);
  setRepeat(currentTrackFile,true);
  shuffleQueue=[1,2,3];window.previewQueue=shuffleQueue;
  document.getElementById('gr8skulTrackSearch').value='fixture search value';
  return currentTrackFile;
 });
 await page.waitForFunction(()=>previewAudio.currentTime>.08&&!previewAudio.paused);
 const startAt=await page.evaluate(()=>previewAudio.currentTime);
 await page.locator('#artTab').click();
 const gallery=page.frameLocator('#artFrame');
 await gallery.getByText('Preview Artwork',{exact:true}).waitFor();
 await gallery.getByRole('img',{name:'Preview Artwork'}).click();
 await gallery.locator('#viewer').waitFor({state:'visible'});
 await gallery.locator('#close').click();
 await page.locator('#videoTab').click();
 let publisher=page.frameLocator('#videoFrame');
 await publisher.getByText(/Connected channel: Studio A/).waitFor();
 const frame=page.frames().find(f=>f.url().includes('/publisher-stage/embedded'));
 await frame.evaluate(async()=>{
  localStorage.setItem(storeKey('caption-draft:a1234567890'),'private draft A');
  await browserAPI('/api/preferences',{method:'PUT',body:JSON.stringify({header:'private A'})});
 });
 await page.locator('#gameTab').click();
 const game=page.frameLocator('#gameFrame');
 await game.locator('#startGame').click();
 await game.locator('#gameMenu').waitFor({state:'hidden'});
 const gameplay=page.frames().find(f=>f.url().includes('/game-actions/game.html'));
 const firstX=await gameplay.evaluate(()=>hero.x);
 if(mobile){
  const stick=game.locator('#joystick');
  await stick.waitFor();
  const box=await stick.boundingBox();
  const cdp=await context.newCDPSession(page);
  const x=box.x+box.width*.5,y=box.y+box.height*.5;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+box.width*.28,y}]});
  await gameplay.waitForFunction(x=>hero.x>x+3,firstX);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  await page.keyboard.down('ArrowRight');
  await gameplay.waitForFunction(x=>hero.x>x+3,firstX);
  await page.keyboard.up('ArrowRight');
 }
 await game.locator('#pause').click();
 await game.locator('#pauseRules').waitFor({state:'visible'});
 await page.locator('#videoTab').click();
 await publisher.getByText(/Connected channel: Studio A/).waitFor();
 assert.equal(frameLoads,1);
 assert.equal(await frame.evaluate(()=>localStorage.getItem(storeKey('caption-draft:a1234567890'))),'private draft A');
 const before=await page.evaluate(()=>({same:previewAudio===audioPlayer,time:audioPlayer.currentTime,playing:!audioPlayer.paused,track:currentTrackFile,repeat:repeatedTracks[currentTrackFile],queue:shuffleQueue===previewQueue,query:document.querySelector('#gr8skulTrackSearch').value}));
 assert(before.same&&before.time>startAt&&before.playing&&before.track===music&&before.repeat&&before.queue&&before.query==='fixture search value');
 assert(signedRequests>0);
 await page.reload();
 await publisher.getByText(/Connected channel: Studio A/).waitFor();
 const aFrame=page.frames().find(f=>f.url().includes('/publisher-stage/embedded'));
 assert.equal(await aFrame.evaluate(async()=> (await (await browserAPI('/api/preferences')).json()).header),'private A');
 const switchResult=await aFrame.evaluate(async()=> (await (await browserAPI('/api/connections/youtube/logout',{method:'POST'})).ok));
 assert(switchResult);
 await publisher.getByText('Not connected',{exact:true}).first().waitFor();
 const [popup]=await Promise.all([context.waitForEvent('page'),publisher.getByRole('button',{name:'CONNECT',exact:true}).click()]);
 await popup.waitForURL('**/publisher-stage/connected.html');
 await popup.close();
 await page.locator('#musicTab').click();
 await page.locator('#videoTab').click();
 await publisher.getByText(/Connected channel: Studio B/).waitFor();
 const bFrame=page.frames().find(f=>f.url().includes('/publisher-stage/embedded'));
 const isolated=await bFrame.evaluate(async()=>{
  const prefs=await (await browserAPI('/api/preferences')).json();
  const draft=localStorage.getItem(storeKey('caption-draft:a1234567890'));
  const library=await (await browserAPI('/api/library/youtube')).json();
  const foreign=await browserAPI('/api/library/youtube/a1234567890/metadata',{method:'PUT',body:JSON.stringify({title:'forbidden'})});
  return {prefs,draft,library,foreign:foreign.ok};
 });
 assert.deepEqual(isolated,{prefs:{},draft:null,library:{videos:[]},foreign:false});
 assert.equal(youtubeWrites,0);
 console.log((mobile?'Touch landscape':'Desktop')+': four sections, active signed-audio flow, queue/repeat and UI state, gallery viewer, game start/pause, Publisher reload/switch/logout and fixture account separation passed.');
 await context.close();
}
await browser.close();
