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
