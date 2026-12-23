import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {requestGoogleMembershipPass,googleWalletURL} from './wallet-client.mjs';
const source=await readFile(new URL('./wallet-google-delivery.gs',import.meta.url),'utf8');
const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},console:{log:()=>{}}});
vm.runInContext(source,c);
test('Apps Script private self-test passes with release disabled',()=>{c.walletPrivateSelfTest();});
const req={operation:'walletDownload',idToken:'fictional_firebase_token_123456789'};
const deps={enabled:true,identity:()=>({uid:'me',emailVerified:true}),grant:()=>({uid:'me',active:true,testAccount:false,year:'2027'}),card:()=>({year:'2027',base64:'UEsDBA=='})};
test('Google gateway blocks wrong UID, denied/test/disabled identity, and stale records before file retrieval',()=>{
 let reads=0;const d={...deps,card:()=>{reads++;return deps.card();}};
 for(const variant of [{enabled:false},{identity:()=>null},{identity:()=>({uid:'me',emailVerified:false})},{grant:()=>({uid:'other',active:true,testAccount:false})},{grant:()=>({uid:'me',active:true,testAccount:true})}])assert.equal(c.walletDeliveryCore_(req,{...d,...variant}).ok,false);
 assert.equal(c.walletDeliveryCore_({...req,fileId:'other'},d).ok,false);assert.equal(reads,0);
 assert.equal(c.walletDeliveryCore_(req,d).ok,true);assert.equal(reads,1);
 assert.equal(c.walletDeliveryCore_(req,{...d,card:()=>({year:'2026',base64:'UEsDBA=='})}).ok,false);
});
const base='https://script.google.com/macros/s/fictional/exec',good='https://script.googleusercontent.com/macros/echo?fixture=1';
function response(body,url=good){const r=new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});Object.defineProperty(r,'url',{value:url});return r;}
test('Google download sends only token and operation and reconstructs a private pkpass blob',async()=>{
 const file=await requestGoogleMembershipPass({base,identityToken:req.idToken,fetcher:async(url,opts)=>{assert.equal(url,base);assert.equal(opts.credentials,'omit');assert.equal(opts.headers['Content-Type'],'text/plain;charset=UTF-8');assert.deepEqual(JSON.parse(opts.body),req);return response({ok:true,data:{year:'2027',mime:'application/vnd.apple.pkpass',base64:'UEsDBA=='}});}});
 assert.equal(file.type,'application/vnd.apple.pkpass');assert.equal(Buffer.from(await file.arrayBuffer()).toString('hex'),'504b0304');
});
test('Google client refuses wrong endpoint, redirects, error, wrong MIME, and oversized/corrupt data',async()=>{
 assert.throws(()=>googleWalletURL('https://example.invalid/macros/s/fake/exec'));
 const body={ok:true,data:{year:'2027',mime:'application/vnd.apple.pkpass',base64:'UEsDBA=='}};
 for(const [b,u] of [[body,'https://other.invalid/'],[{ok:false},good],[{...body,data:{...body.data,mime:'text/plain'}},good],[{...body,data:{...body.data,base64:'notzip'}},good]])await assert.rejects(requestGoogleMembershipPass({base,identityToken:req.idToken,fetcher:async()=>response(b,u)}));
});
test('Firebase lookup must return verified correct-project UID and non-revoked auth time',()=>{
 const claims={aud:'bssc-members-portal',iss:'https://securetoken.google.com/bssc-members-portal',sub:'me',auth_time:1700000010};
 const token='x.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.x';
 const user={localId:'me',email:'fictional@example.invalid',emailVerified:true,validSince:'1700000000'};
 c.Utilities={base64DecodeWebSafe:x=>Buffer.from(x,'base64url'),newBlob:b=>({getDataAsString:()=>Buffer.from(b).toString()})};
 let responseUser=user;
 c.UrlFetchApp={fetch:(u,o)=>{assert.match(u,/identitytoolkit.googleapis.com\/v1\/accounts:lookup/);assert.equal(o.followRedirects,false);assert.deepEqual(JSON.parse(o.payload),{idToken:token});return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({users:[responseUser]})};}};
 assert.equal(c.walletIdentity_(token,{firebaseApiKey:'fictional'}).uid,'me');
 for(const v of [{...user,validSince:'1700000020'},{...user,validSince:null},{...user,disabled:true},{...user,emailVerified:false},{...user,localId:'wrong'}]){responseUser=v;assert.equal(c.walletIdentity_(token,{firebaseApiKey:'fictional'}),null);}
});
test('Spark grant posts to exact endpoint then follows only trusted GET redirect with no token',()=>{
 const cfg={sparkURL:'https://script.google.com/macros/s/example/exec',bindings:{me:{loginEmail:'fictional@example.invalid',firstName:'Test',lastName:'Member'}}};
 const identity={uid:'me',email:'fictional@example.invalid'};
 let redirect='https://script.googleusercontent.com/macros/echo?x=1',data={sparkReadOnly:true,testAccount:false,profile:{status:'Active',year:'2027',firstName:'Test',lastName:'Member'}};
 c.Utilities={formatDate:()=> '2027'};
 const trace=[];
 c.UrlFetchApp={fetch:(u,o)=>{trace.push({u,o});return trace.length%2?{getResponseCode:()=>302,getAllHeaders:()=>({Location:redirect})}:{getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,data})};}};
 assert.equal(c.walletGrant_('token',identity,cfg).active,true);
 assert.equal(trace[1].o.method,'get');assert.equal(trace[1].o.payload,undefined);
 data={...data,testAccount:true};assert.equal(c.walletGrant_('token',identity,cfg),null);
 trace.length=0;redirect='https://attacker.invalid/';assert.equal(c.walletGrant_('token',identity,cfg),null);assert.equal(trace.length,1);
});
