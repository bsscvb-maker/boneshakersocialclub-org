// Optional no-push fallback. Server-side use only; no deployment or real credentials.
// Requires a trusted current roster and existing authenticated membership grants.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {makePass} from './wallet-pass.mjs';
const opaque=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(x);
export function createDownloadOnlyWallet({enabled=false,secret,config,authorizeMember,authorizeScanner,lookup,listMemberKeys,sign}={}){
 if(!Buffer.isBuffer(secret)||secret.length<32||![authorizeMember,authorizeScanner,lookup,listMemberKeys,sign].every(x=>typeof x==='function'))throw Error('Private adapters and secret required');
 const derived=(purpose,key)=>createHmac('sha256',secret).update(purpose+'\0'+key).digest('base64url');
 const match=(a,b)=>typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
 const active=r=>r?.kind==='active'&&String(r.profile?.status).toLowerCase()==='active';
 async function issue(request){
  if(enabled!==true)return {kind:'disabled'};
  const identity=await authorizeMember(request);
  if(!identity||identity.testAccount!==false||!opaque(identity.memberKey))return {kind:'denied'};
  const state=await lookup(identity.memberKey);
  if(!active(state))return {kind:state?.kind==='inactive'?'denied':'unavailable'};
  // Stable identifiers throughout multiple roster years, without a push endpoint.
  const pass=makePass({profile:state.profile,serial:derived('serial',identity.memberKey),verificationToken:derived('qr',identity.memberKey),passTypeIdentifier:config.passTypeIdentifier,teamIdentifier:config.teamIdentifier});
  const bytes=await sign(pass);
  return {kind:'ready',bytes};
 }
 async function verify(request,qr){
  if(enabled!==true)return {kind:'disabled'};
  if(await authorizeScanner(request)!==true)return {kind:'denied'};
  if(!opaque(qr))return {kind:'unknown'};
  const keys=await listMemberKeys();
  if(!Array.isArray(keys)||keys.length>1000||keys.some(k=>!opaque(k)))return {kind:'unavailable'};
  const matched=keys.filter(k=>match(derived('qr',k),qr));
  if(matched.length!==1)return {kind:'unknown'};
  const state=await lookup(matched[0]);
  if(!active(state))return {kind:state?.kind==='inactive'?'inactive':'unavailable'};
  return {kind:'active',name:[state.profile.firstName,state.profile.lastName].filter(Boolean).join(' '),year:state.profile.year};
 }
 return {issue,verify};
}
