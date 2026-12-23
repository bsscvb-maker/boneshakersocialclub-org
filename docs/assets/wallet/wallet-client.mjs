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

