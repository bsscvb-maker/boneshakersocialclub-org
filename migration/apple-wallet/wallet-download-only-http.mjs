// Private test adapter for the optional download-only flow.
// Not an Apps Script deployment. No Apple update endpoints are exposed.
const privateHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const reply=(status,body,headers={})=>new Response(body,{status,headers:{...privateHeaders,...headers}});
const json=(status,body)=>reply(status,JSON.stringify(body),{'Content-Type':'application/json'});
export function createDownloadOnlyHTTP({wallet,serviceURL,enabled=false}={}){
 if(typeof wallet?.issue!=='function'||typeof wallet?.verify!=='function')throw Error('Download-only wallet required');
 const base=new URL(serviceURL);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('HTTPS service URL required');
 const prefix=base.pathname.replace(/\/$/,'');
 return {async handle(req){
  if(enabled!==true)return reply(503,'Unavailable');
  try{
   const u=new URL(req.url);
   if(u.origin!==base.origin||u.search||req.method!=='POST')return reply(404,'Not found');
   if(u.pathname===prefix+'/member/issue'){
    const r=await wallet.issue(req);
    if(r.kind==='denied')return reply(403,'Not authorized');
    if(r.kind!=='ready')return reply(503,'Unavailable');
    if(!Buffer.isBuffer(r.bytes)||r.bytes.length<4||r.bytes.subarray(0,4).toString('hex')!=='504b0304')return reply(503,'Unavailable');
    return reply(200,r.bytes,{'Content-Type':'application/vnd.apple.pkpass','Content-Disposition':'attachment; filename="BSSC-Membership.pkpass"'});
   }
   if(u.pathname===prefix+'/member/verify'){
    const raw=await req.text();if(raw.length>4096)return reply(413,'Too large');
    let token;try{token=JSON.parse(raw).token;}catch{return reply(400,'Invalid request');}
    const r=await wallet.verify(req,token);
    if(r.kind==='denied')return reply(403,'Not authorized');
    if(r.kind==='unknown')return reply(404,'Unknown');
    if(r.kind==='active')return json(200,{valid:true,status:'active',name:r.name,year:r.year});
    if(r.kind==='inactive')return json(200,{valid:false,status:'inactive'});
    return reply(503,'Unavailable');
   }
   return reply(404,'Not found');
  }catch{return reply(503,'Unavailable');}
 }};
}
