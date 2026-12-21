// Provider-neutral Fetch API handler for a trusted same-origin HTTPS edge/server.
// The relay secret lives in server configuration, never the GitHub Pages files.
const deny=()=>new Response(JSON.stringify({error:'Unavailable'}),{status:403,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const reply=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
export function createRelay({origin,endpoint,secret,fetcher=fetch}){
 const upstream=new URL(endpoint);
 if(upstream.origin!=='https://script.google.com'||!/^\/(?:a\/macros\/[A-Za-z0-9.-]+\/s|macros\/s)\/[A-Za-z0-9_-]+\/exec$/.test(upstream.pathname)||upstream.search||upstream.hash||upstream.username||upstream.password||typeof secret!=='string'||secret.length<43)throw Error('Invalid configuration');
 return async req=>{try{
  const url=new URL(req.url),config=url.pathname==='/api/member/config',session=url.pathname==='/api/member/session';
  if(url.origin!==origin||url.search||(!config&&!session)||req.method!==(config?'GET':'POST')||req.headers.get('Sec-Fetch-Site')==='cross-site'||(req.headers.has('Origin')&&req.headers.get('Origin')!==origin))return deny();
  const data={action:config?'config':'session',relaySecret:secret};
  if(session){if(req.headers.get('Origin')!==origin||!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))return deny();const raw=await req.text();if(raw.length>7000)return deny();const input=JSON.parse(raw);if(Object.keys(input).length!==1||typeof input.idToken!=='string'||input.idToken.length>6000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(input.idToken))return deny();data.idToken=input.idToken;}
  let result=await fetcher(upstream.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if([302,303].includes(result.status)){const redirect=new URL(result.headers.get('Location'));if(redirect.origin!=='https://script.googleusercontent.com'||redirect.pathname!=='/macros/echo')return deny();result=await fetcher(redirect.href,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});}
  if(!result.ok)return deny();const body=await result.json();
  if(config)return body.mode==='pilot'&&/^[A-Za-z0-9_-]{20,100}$/.test(body.apiKey||'')?reply({mode:'pilot',apiKey:body.apiKey}):deny();
  return body?.role==='member'&&body.profile?reply(body):deny();
 }catch{return deny();}};
}
