import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialRosterAdapter,projectOfficialRoster} from './wallet-official-roster.mjs';
import {createFirebaseWalletAdapters} from './wallet-auth.mjs';
const binding={uid:'user-1',memberKey:'private-key-aaaaaaaaaaaaaaaaaaaa',rosterEmail:'member@example.invalid',firstName:'Test',lastName:'Rider',walletScanner:true};
const id='fake-spreadsheet-id-aaaaaaaaaaaaaaaa';
const spark='https://script.google.com/macros/s/test-endpoint/exec';
const data=(status='Active',testMode='',duplicate=false)=>[
 {values:[['Status','Last Name','First Name','Road Name'],[status,'Rider','Test','Road'], ...(duplicate?[[status,'Rider','Test','Road']]:[])]},
 {values:[['Start Year'],['2022']]},{values:[['Director Position'],['President']]},{values:[['Membership Type'],['General']]},
 {values:[['Email'],[binding.rosterEmail],...(duplicate?[[binding.rosterEmail]]:[])]},{values:[['Test Mode'],[testMode]]}
];
test('official roster projection uses unique verified row, no contact info',()=>{
 const r=projectOfficialRoster(data(),'2027',binding.rosterEmail,binding);
 assert.equal(r.kind,'active');assert.equal(r.profile.year,'2027');assert.equal(r.profile.memberSince,'2022');assert.equal(r.profile.email,undefined);
 assert.deepEqual(projectOfficialRoster(data('Suspended'),'2027',binding.rosterEmail,binding),{kind:'inactive'});
 for(const rows of [data('Active','yes'),data('Active','',true),data('Pending'),data().slice(0,4)])assert.equal(projectOfficialRoster(rows,'2027',binding.rosterEmail,binding).kind,'unavailable');
 assert.equal(projectOfficialRoster(data(),'2027','other@example.invalid',binding).kind,'unavailable');
});
function fixture({status='Active',sessionStatus='Active',role='admin',testAccount=false,year='2027',sessionYear=year,up=true,redirect='https://script.googleusercontent.com/macros/echo?key=example'}={}){
 const calls=[];
 const adapter=createOfficialRosterAdapter({spreadsheetId:id,getGoogleAccessToken:async()=>'private-google-token',sparkSessionURL:spark,bindings:[binding],getYear:()=>year,fetcher:async(url,options)=>{
  const u=new URL(url);calls.push([u,options]);
  if(u.origin==='https://script.google.com')return new Response(null,{status:302,headers:{location:redirect}});
  if(u.origin==='https://script.googleusercontent.com')return Response.json({ok:true,data:{sparkReadOnly:true,role,testAccount,profile:{firstName:'Test',lastName:'Rider',status:sessionStatus,year:sessionYear}}});
  if(!up)return new Response(null,{status:503});
  return Response.json({spreadsheetId:id,valueRanges:data(status)});
 }});
 const identity={uid:binding.uid,email:binding.rosterEmail,emailVerified:true};return {adapter,identity,calls};
}
test('private allowlist, existing Spark session and Google read-only roster must all agree',async()=>{
 const {adapter,identity,calls}=fixture();const g=await adapter.resolveGrant(identity,'verified-token');assert.equal(g.walletScanner,true);
 assert.equal(calls[0][1].redirect,'manual');assert.equal(JSON.parse(calls[0][1].body).operation,'session');
 assert.equal(calls[1][1].body,undefined);assert.equal(calls[1][1].headers,undefined);
 assert.equal(calls[2][0].searchParams.getAll('ranges').length,6);assert.equal(calls[2][1].headers.Authorization,'Bearer private-google-token');
 for(const i of [{...identity,uid:'other'},{...identity,emailVerified:false},{...identity,email:'other@example.invalid'}])assert.equal(await adapter.resolveGrant(i,'token'),null);
 assert.equal(calls.length,3);
});
test('test accounts, year mismatch, inactive, bad redirect and outage cannot issue',async()=>{
 for(const v of [{testAccount:true},{sessionYear:'2026'},{status:'Inactive'},{sessionStatus:'Inactive'},{redirect:'https://evil.invalid/'},{up:false}]){
  const {adapter,identity}=fixture(v);assert.equal(await adapter.resolveGrant(identity,'token'),null);
 }
 const {adapter,identity}=fixture({role:'member'});assert.equal((await adapter.resolveGrant(identity,'token')).walletScanner,false);
});
test('annual renewal uses current roster year without changing member key or charging dues',async()=>{
 for(const year of ['2026','2027']){
  const {adapter,identity}=fixture({year});const g=await adapter.resolveGrant(identity,'token');assert.equal(g.memberKey,binding.memberKey);assert.equal((await adapter.lookup(g.memberKey)).profile.year,year);
 }
});
test('Firebase verified token is forwarded only to trusted roster adapter',async()=>{
 const {adapter,calls}=fixture();const a=createFirebaseWalletAdapters({firebaseAuth:{verifyIdToken:async()=>({uid:binding.uid,email:binding.rosterEmail,email_verified:true})},roster:adapter});
 const token='a'.repeat(32);const req=new Request('https://wallet.invalid',{headers:{Authorization:'Bearer '+token}});
 assert.equal((await a.authorizeMember(req)).memberKey,binding.memberKey);assert.equal(JSON.parse(calls[0][1].body).idToken,token);
});
