// Provider-neutral Fetch API handler for a trusted same-origin HTTPS edge/server.
// The relay secret lives in server configuration, never the GitHub Pages files.
const deny=()=>new Response(JSON.stringify({error:'Unavailable'}),{status:403,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const reply=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const limits={phone:35,address:180,city:80,state:60,zip:20,roadName:80,membershipType:80};
function validateChanges(changes){
 if(!changes||typeof changes!=='object'||Array.isArray(changes))return false;
 const keys=Object.keys(changes);
 return keys.length>=1&&keys.length<=7&&keys.every(k=>Object.hasOwn(limits,k)&&typeof changes[k]==='string'&&changes[k].length<=limits[k]&&!/[\x00-\x1f\x7f]/.test(changes[k]));
}
export function createRelay({origin,endpoint,secret,fetcher=fetch,profileRequests=false}){
 const upstream=new URL(endpoint);
 if(upstream.origin!=='https://script.google.com'||!/^\/(?:a\/macros\/[A-Za-z0-9.-]+\/s|macros\/s)\/[A-Za-z0-9_-]+\/exec$/.test(upstream.pathname)||upstream.search||upstream.hash||upstream.username||upstream.password||typeof secret!=='string'||secret.length<43)throw Error('Invalid configuration');
 return async req=>{try{
  const url=new URL(req.url),config=url.pathname==='/api/member/config',session=url.pathname==='/api/member/session',profile=url.pathname==='/api/member/profile';
  if(url.origin!==origin||url.search||(!config&&!session&&!profile)||(profile&&profileRequests!==true)||req.method!==(config?'GET':'POST')||req.headers.get('Sec-Fetch-Site')==='cross-site'||(req.headers.has('Origin')&&req.headers.get('Origin')!==origin))return deny();
  const data={action:config?'config':session?'session':'profile',relaySecret:secret};
  if(!config){
   if(req.headers.get('Origin')!==origin||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))return deny();
   const raw=await req.text();if(raw.length>9000)return deny();const input=JSON.parse(raw);
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==(session?1:2)||typeof input.idToken!=='string'||input.idToken.length>6000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(input.idToken))return deny();
   data.idToken=input.idToken;
   if(profile){if(!validateChanges(input.changes))return deny();data.changes=input.changes;}
  }
  let result=await fetcher(upstream.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if([302,303].includes(result.status)){const redirect=new URL(result.headers.get('Location'));if(redirect.origin!=='https://script.googleusercontent.com'||redirect.pathname!=='/macros/echo')return deny();result=await fetcher(redirect.href,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});}
  if(!result.ok)return deny();const body=await result.json();
  if(config)return body?.mode==='pilot'&&/^[A-Za-z0-9_-]{20,100}$/.test(body.apiKey||'')?reply({mode:'pilot',apiKey:body.apiKey}):deny();
  if(profile)return body?.status==='Pending review'&&typeof body.id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(body.id)?reply({id:body.id,status:body.status}):deny();
  return body?.role==='member'&&body.profile?reply({...body,profileRequestsEnabled:profileRequests===true&&body.profileRequestsEnabled===true}):deny();
 }catch{return deny();}};
}
