// Offline, owner-only preparation. No upload, external calls, or live settings.
// Keep generated records and the signing secret out of GitHub and public hosting.
import {createHash,createHmac} from 'node:crypto';
import {makePass,signPass} from './wallet-pass.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const clean=v=>String(v??'').trim();
const norm=v=>clean(v).toLowerCase();
const opaque=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(v);
export function projectGoogleWalletProfile(p){
 const profile={year:clean(p?.year),status:'Active',lastName:clean(p?.lastName),firstName:clean(p?.firstName),roadName:clean(p?.roadName),memberSince:clean(p?.memberSince),currentOffice:clean(p?.currentOffice),membershipType:clean(p?.membershipType)};
 if(norm(p?.status)!=='active'||!/^20\d{2}$/.test(profile.year)||!profile.firstName||!profile.lastName)throw Error('Verified active profile required');
 return profile;
}
export async function preparePrivateGoogleCard({enabled=false,secret,binding,profile:raw,year,config,images,credentials,sign=signPass}={}){
 if(enabled!==true)throw Error('Private batch signing disabled');
 if(!Buffer.isBuffer(secret)||secret.length<32||!opaque(binding?.memberKey)||!binding?.uid||!binding?.rosterEmail||!binding?.loginEmail||binding.revoked===true||binding.testAccount!==false)throw Error('Verified private binding required');
 const profile=projectGoogleWalletProfile(raw);
 if(profile.year!==year||norm(profile.firstName)!==norm(binding.firstName)||norm(profile.lastName)!==norm(binding.lastName))throw Error('Roster mismatch');
 const derive=purpose=>createHmac('sha256',secret).update(purpose+'\0'+binding.memberKey).digest('base64url');
 const qr=derive('qr');
 const pass=makePass({profile,serial:derive('serial'),verificationToken:qr,passTypeIdentifier:config?.passTypeIdentifier,teamIdentifier:config?.teamIdentifier});
 const bytes=await sign({pass,images,credentials,enabled:true});
 if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.length>500000||bytes.subarray(0,4).toString('hex')!=='504b0304')throw Error('Invalid signing output');
 return {bytes,binding:{uid:binding.uid,rosterEmail:norm(binding.rosterEmail),loginEmail:norm(binding.loginEmail),firstName:profile.firstName,lastName:profile.lastName,walletScanner:binding.walletScanner===true,qrHash:hash(qr)},card:{year,sha256:hash(bytes),profileHash:hash(JSON.stringify(profile))}};
}
export function privateBindingProperties(prepared,fileId){
 const b=prepared?.binding,c=prepared?.card;
 if(!b?.uid||!b.loginEmail||!b.rosterEmail||!b.firstName||!b.lastName||!/^[a-f0-9]{64}$/.test(b.qrHash)||!/^20\d{2}$/.test(c?.year??'')||![c?.sha256,c?.profileHash].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v))||typeof fileId!=='string'||! /^[A-Za-z0-9_-]{20,}$/.test(fileId))throw Error('Private uploaded card metadata required');
 if(!Buffer.isBuffer(prepared.bytes)||hash(prepared.bytes)!==c.sha256)throw Error('Card contents changed');
 const value=JSON.stringify({...b,card:{...c,fileId}});
 if(Buffer.byteLength(value)>8500)throw Error('Private binding exceeds property limit');
 return {['WALLET_MEMBER_'+hash(b.uid)]:value,['WALLET_QR_'+b.qrHash]:b.uid};
}

// Review a complete property snapshot offline, after private upload and before
// any owner-authorized property write. Never print or publish the returned delta.
export function planPrivateGoogleIndex({enabled=false,year,existing,uploads,maxBytes=450000}={}){
 if(enabled!==true)throw Error('Private index planning disabled');
 if(!/^20\d{2}$/.test(year)||!existing||typeof existing!=='object'||Array.isArray(existing)||!Array.isArray(uploads)||!uploads.length||uploads.length>1000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>450000)throw Error('Complete private snapshot and current renewal year required');
 const snapshot=new Map(Object.entries(existing)), delta=new Map(), members=new Map(), qrOwners=new Map(), emails=new Map(), files=new Map(), seen=new Set();
 if(snapshot.get('WALLET_RELEASE_APPROVED')==='YES')throw Error('Disable issuance before preparing a property update');
 function index(key,value){
  let b;try{b=JSON.parse(value);}catch{throw Error('Invalid member binding');}
  if(!b?.uid||key!=='WALLET_MEMBER_'+hash(b.uid)||!b.qrHash||! /^[a-f0-9]{64}$/.test(b.qrHash)||!b.rosterEmail||!b.loginEmail||!b.firstName||!b.lastName||!/^20\d{2}$/.test(b.card?.year??'')||!b.card?.fileId)throw Error('Invalid indexed member binding');
  const roster=norm(b.rosterEmail),login=norm(b.loginEmail);
  for(const email of new Set([roster,login])){if(emails.has(email)&&emails.get(email)!==b.uid)throw Error('Duplicate identity email');emails.set(email,b.uid);}
  if(qrOwners.has(b.qrHash)&&qrOwners.get(b.qrHash)!==b.uid)throw Error('Duplicate QR');
  if(files.has(b.card.fileId)&&files.get(b.card.fileId)!==b.uid)throw Error('Duplicate private card file');
  qrOwners.set(b.qrHash,b.uid);files.set(b.card.fileId,b.uid);members.set(b.uid,b);
  return b;
 }
 for(const [k,v] of snapshot){
  if(typeof v!=='string'||Buffer.byteLength(v)>9000)throw Error('Invalid existing property');
  if(k.startsWith('WALLET_MEMBER_'))index(k,v);
 }
 for(const [qr,uid] of qrOwners)if(snapshot.get('WALLET_QR_'+qr)!==uid)throw Error('Existing QR index inconsistent');
 for(const [k,v] of snapshot)if(k.startsWith('WALLET_QR_')&&qrOwners.get(k.slice(10))!==v)throw Error('Orphan QR index');
 for(const u of uploads){
  const p=u?.prepared,b=p?.binding;
  if(!b?.uid||seen.has(b.uid)||p.card?.year!==year)throw Error('Duplicate member or stale renewal');
  seen.add(b.uid);
  const previous=members.get(b.uid);
  if(previous&&(previous.revoked===true||previous.qrHash!==b.qrHash||norm(previous.rosterEmail)!==norm(b.rosterEmail)||norm(previous.loginEmail)!==norm(b.loginEmail)||norm(previous.firstName)!==norm(b.firstName)||norm(previous.lastName)!==norm(b.lastName)||previous.walletScanner!==b.walletScanner||previous.card.year>year))throw Error('Identity or privilege change requires separate review');
  const props=privateBindingProperties(p,u.fileId);
  for(const [k,v] of Object.entries(props)){if(k.startsWith('WALLET_MEMBER_'))index(k,v);if(snapshot.get(k)!==v)delta.set(k,v);snapshot.set(k,v);}
 }
 const bytes=[...snapshot].reduce((n,[k,v])=>n+Buffer.byteLength(k)+Buffer.byteLength(v),0);
 if(bytes>maxBytes)throw Error('Private property storage safety limit exceeded');
 return {summary:{members:members.size,reviewed:uploads.length,changedProperties:delta.size,projectedBytes:bytes,byteBudget:maxBytes},privateDelta:Object.fromEntries(delta)};
}
