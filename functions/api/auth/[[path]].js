const routes=new Map([
 ['start','GET'],['callback','GET'],['status','GET'],['token','POST'],
 ['logout','POST'],['disconnect','POST']
]);

export async function onRequest({request,env}) {
 const url=new URL(request.url);
 const origin=env.PUBLISHER_STAGE_ORIGIN;
 const endpoint=url.pathname.slice('/api/auth/'.length);
 if(!origin||url.origin!==origin||!url.pathname.startsWith('/api/auth/')||routes.get(endpoint)!==request.method){
  return new Response('Not found',{status:404});
 }
 if(request.method==='POST'&&(request.headers.get('Origin')!==origin||request.headers.get('X-GR8SKUL-Request')!=='1')){
  return new Response('Forbidden',{status:403});
 }
 if(!env.AUTH)return new Response('Authorization service unavailable',{status:503});
 const headers=new Headers();
 for(const name of ['Cookie','Origin','X-GR8SKUL-Request']){
  const value=request.headers.get(name);
  if(value)headers.set(name,value);
 }
 const upstream=await env.AUTH.fetch(new Request('https://publisher-auth.internal'+url.pathname+url.search,{
  method:request.method,headers,redirect:'manual'
 }));
 const location=upstream.headers.get('Location');
 if(location){
  const destination=new URL(location,origin);
  const googleStart=endpoint==='start'&&destination.origin==='https://accounts.google.com';
  if(!googleStart&&destination.origin!==origin)return new Response('Publisher origin is misconfigured',{status:502});
 }
 const response=new Response(upstream.body,upstream);
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
