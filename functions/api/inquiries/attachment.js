import {failure} from '../../../lib/content.js';
export async function onRequestGet({request,env,data}) {
 if(!data?.user) return new Response('Unauthorized',{status:401});
 if(!['admin','sales_manager'].includes(data.user.role))return new Response('Forbidden',{status:403});
 const q=new URL(request.url).searchParams,id=Number(q.get('id')),fileId=q.get('file');
 if(!Number.isInteger(id)||id<1)return new Response('Inquiry ID required',{status:400});
 const db=env.DB||env.apparel_db,r2=env.ATTACHMENTS||env.MEDIA;
 try {
  const inquiry=await db.prepare('SELECT file_url FROM inquiries WHERE id = ?').bind(id).first();
  if(!inquiry)return failure(404);
  let file=fileId?await db.prepare('SELECT file_name,mime_type,storage,r2_key,data_url FROM inquiry_files WHERE id = ? AND inquiry_id = ?').bind(Number(fileId),id).first():await db.prepare('SELECT file_name,mime_type,storage,r2_key,data_url FROM inquiry_files WHERE inquiry_id = ? ORDER BY id LIMIT 1').bind(id).first();
  if(!file&&!fileId)file=await db.prepare('SELECT file_name,mime_type,storage,r2_key,data_url FROM inquiry_attachments WHERE inquiry_id = ?').bind(id).first();
  if(!file&&!fileId&&inquiry.file_url?.startsWith('data:'))file={data_url:inquiry.file_url,file_name:'legacy-tech-pack'};
  if(!file&&!fileId&&inquiry.file_url?.startsWith('r2:'))file={storage:'r2',r2_key:inquiry.file_url.slice(3)};
  if(!file)return failure(404);
  let body,type=file.mime_type||'application/octet-stream';
  if(file.storage==='r2') {if(!r2)return failure();const object=await r2.get(file.r2_key);if(!object)return failure(404);body=object.body;}
  else {const m=String(file.data_url||'').match(/^data:([^;]+);base64,([a-z0-9+/=\s]+)$/i);if(!m)return failure(404);type=m[1];body=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));}
  const name=String(file.file_name||'tech-pack').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120);
  return new Response(body,{headers:{'Content-Type':type,'Content-Disposition':`attachment; filename="${name}"`,'Content-Security-Policy':"sandbox; default-src 'none'",'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
 }catch{return failure();}
}
