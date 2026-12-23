// Browser-side helpers for the authenticated member card and officer scanner.
// No certificate, token or member profile is shipped with this module.
const opaque=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(v);
export function parseMembershipQR(text){
  let u;try{u=new URL(text);}catch{throw Error('Not a BoneShakers membership QR');}
  if(u.origin!=='https://boneshakerssocialclub.org'||u.pathname!=='/verify-member/'||u.search||u.username||u.password||!u.hash.startsWith('#t='))throw Error('Not a BoneShakers membership QR');
  const token=u.hash.slice(3);
  if(!opaque(token))throw Error('Invalid membership QR');
  return token;
}
function endpoint(base,path){
  const url=new URL(base);
  if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw Error('Invalid private Wallet service configuration');
  return url.toString().replace(/\/$/,'')+'/member/'+path;
}
async function call(base,path,token,body,fetcher){
  if(!token)throw Error('Sign in first');
  return fetcher(endpoint(base,path),{method:'POST',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error'});
}
export async function requestMembershipPass({base,identityToken,fetcher=fetch}){
  const r=await call(base,'issue',identityToken,undefined,fetcher);
  if(!r.ok||!r.headers.get('Content-Type')?.startsWith('application/vnd.apple.pkpass'))throw Error('Wallet pass unavailable');
  return r.blob();
}
export async function verifyMembershipQR({base,identityToken,qr,fetcher=fetch}){
  const token=parseMembershipQR(qr);
  const r=await call(base,'verify',identityToken,{token},fetcher);
  if(r.status===403)throw Error('Officer access required');
  if(r.status===503)throw Error('Roster could not be verified; do not accept credential');
  if(r.status===404)return {valid:false,status:'unknown'};
  if(!r.ok)throw Error('Verification unavailable');
  const result=await r.json();
  if(result.valid===true&&result.status==='active'&&typeof result.name==='string')return {valid:true,status:'active',name:result.name,year:result.year};
  return {valid:false,status:'inactive'};
}


// Google Apps Script text transport. The server checks the Firebase token and
// current roster, then reads a private, pre-signed Drive file. Never accept a
// browser-provided member identifier or expose a Drive sharing link.
export function googleWalletURL(value){
 const u=new URL(value);
 if(u.origin!=='https://script.google.com'||!/^\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)||u.search||u.hash||u.username||u.password)throw Error('Invalid Google Wallet endpoint');
 return u.href;
}
export async function requestGoogleMembershipPass({base,identityToken,fetcher=fetch}){
 const url=googleWalletURL(base);
 if(typeof identityToken!=='string'||! /^[A-Za-z0-9_.-]{20,8192}$/.test(identityToken))throw Error('Sign in first');
 const result=await fetcher(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({operation:'walletDownload',idToken:identityToken}),cache:'no-store',credentials:'omit',redirect:'follow'});
 if(!result.ok||!result.headers.get('Content-Type')?.includes('application/json'))throw Error('Wallet pass unavailable');
 const final=new URL(result.url);
 if(final.href!==url&&(final.origin!=='https://script.googleusercontent.com'||final.username||final.password))throw Error('Unexpected Wallet response');
 const raw=await result.text();
 if(raw.length>710000)throw Error('Wallet pass unavailable');
 const data=JSON.parse(raw);
 const b=data?.data?.base64;
 if(data?.ok!==true||data?.data?.mime!=='application/vnd.apple.pkpass'||!/^20\d{2}$/.test(data?.data?.year??'')||typeof b!=='string'||b.length>700000||!/^UEsDB[A-Za-z0-9+/=]*$/.test(b))throw Error('Wallet pass unavailable');
 const bytes=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
 if(bytes.length<4||bytes.length>500000||bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw Error('Wallet pass unavailable');
 return new Blob([bytes],{type:'application/vnd.apple.pkpass'});
}

export async function verifyGoogleMembershipQR({base,identityToken,qr,fetcher=fetch}){
 const url=googleWalletURL(base),opaqueQR=parseMembershipQR(qr);
 if(typeof identityToken!=='string'||! /^[A-Za-z0-9_.-]{20,8192}$/.test(identityToken))throw Error('Sign in first');
 const r=await fetcher(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({operation:'walletVerify',idToken:identityToken,qr:opaqueQR}),cache:'no-store',credentials:'omit',redirect:'follow'});
 if(!r.ok||!r.headers.get('Content-Type')?.includes('application/json'))throw Error('Verification unavailable');
 const final=new URL(r.url);
 if(final.href!==url&&(final.origin!=='https://script.googleusercontent.com'||final.username||final.password))throw Error('Unexpected Wallet response');
 const raw=await r.text();
 if(raw.length>4096)throw Error('Verification unavailable');
 const result=JSON.parse(raw),d=result?.data;
 if(result?.ok!==true)throw Error(result?.error==='denied'?'Officer access required':'Roster verification unavailable');
 if(d?.valid===true&&d.status==='active'&&typeof d.name==='string'&&d.name.trim()&&/^20\d{2}$/.test(d.year))return {valid:true,status:'active',name:d.name,year:d.year};
 if(d?.valid===false&&['unknown','inactive'].includes(d.status))return {valid:false,status:d.status};
 throw Error('Verification unavailable');
}
