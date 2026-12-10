import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const text=await readFile(new URL('../functions/api/auth/[[path]].js',import.meta.url),'utf8');
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const origin='https://integration.test';
const env={PUBLISHER_STAGE_ORIGIN:origin};
let upstreamRequest;
env.AUTH={fetch:async request=>{upstreamRequest=request;return new Response('{"connected":true}',{
 headers:{'Set-Cookie':'fixture=1; Secure; HttpOnly; SameSite=Lax; Path=/','Content-Type':'application/json'}
});}};
const run=(path,init,settings=env)=>onRequest({request:new Request(origin+path,init),env:settings});
assert.equal((await run('/api/auth/status',{},{})).status,404);
assert.equal((await run('/api/auth/status',{}, {PUBLISHER_STAGE_ORIGIN:origin})).status,503);
assert.equal((await run('/api/auth/token',{method:'POST'})).status,403);
assert.equal((await run('/api/auth/token',{method:'POST',headers:{Origin:'https://wrong.test','X-GR8SKUL-Request':'1'}})).status,403);
assert.equal((await run('/api/auth/disconnect')).status,404);
assert.equal((await run('/api/auth/unknown')).status,404);
const res=await run('/api/auth/token',{method:'POST',headers:{Origin:origin,'X-GR8SKUL-Request':'1',Cookie:'fixture=session','X-Foreign':'ignore'}});
assert.equal(res.headers.get('cache-control'),'private, no-store');
assert.match(res.headers.get('set-cookie'),/HttpOnly/);
assert.equal(upstreamRequest.headers.get('cookie'),'fixture=session');
assert.equal(upstreamRequest.headers.get('x-foreign'),null);
const redirects=destination=>({...env,AUTH:{fetch:async()=>Response.redirect(destination)}});
assert.equal((await run('/api/auth/start',{},redirects('https://accounts.google.com/o/oauth2/v2/auth'))).status,302);
assert.equal((await run('/api/auth/callback',{},redirects('https://gr8skul-publisher.pages.dev/'))).status,502);
console.log('Publisher bridge route, host, CSRF, cookie forwarding, cache and redirect checks passed.');
