import { authenticate, permitted } from '../../lib/auth.js';
const catalog = new Set(['products','categories','blogs','services','portfolio','testimonials','faqs']);
const json = (error,status) => Response.json({error},{status});
export async function onRequest(context) {
 const {request} = context, url = new URL(request.url);
 const path = url.pathname.replace(/\/$/,''), resource = path.split('/')[2];
 const read = ['GET','HEAD'].includes(request.method);
 const publicRead = read && (catalog.has(resource) || ['site-state','settings'].includes(resource) || (resource === 'media' && path.startsWith('/api/media/file')));
 const publicPost = request.method === 'POST' && ['/api/inquiries','/api/auth'].includes(path);
 let response;
 if (request.method === 'OPTIONS') response = new Response(null,{status:204});
 else {
  const user = await authenticate(request,context.env); context.data.user = user;
  const requiresAuth = (!publicRead && !publicPost) || url.searchParams.get('all') === 'true';
  if (requiresAuth && !user) response = json('Unauthorized',401);
  else if (requiresAuth && !permitted(user.role,resource,request.method)) response = json('Forbidden',403);
  else {
   let downstreamRequest = request;
   if (!read && request.body) {
    const max = resource === 'inquiries' ? 36*1024*1024 : 8*1024*1024;
    const reader = request.body.getReader(); let size=0; const chunks=[];
    while(true) { const {value,done}=await reader.read(); if(done) break; size+=value.length; if(size>max) { await reader.cancel(); response=json('Request too large',413); break; } chunks.push(value); }
    if(!response) { const bytes=new Uint8Array(size); let at=0; for(const c of chunks) { bytes.set(c,at); at+=c.length; } downstreamRequest=new Request(request,{body:bytes}); }
   }
   if(!response) response=await context.next(downstreamRequest);
  }
 }
 const result = new Response(response.body,response);
 if (!path.startsWith('/api/media/file')) {
  result.headers.set('Cache-Control','private, no-store');
  result.headers.set('X-Robots-Tag','noindex, nofollow');
 }
 result.headers.set('X-Content-Type-Options','nosniff'); result.headers.delete('Access-Control-Allow-Origin');
 return result;
}
