import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMemberClient} from '../../docs/assets/js/member-domain-client.mjs';
import {createRelay} from './relay.mjs';
const origin='https://example.invalid',endpoint='https://script.google.com/macros/s/SYNTHETIC/exec',secret='x'.repeat(43),token='synthetic.token.signature',key='synthetic_public_key_00001';
const json=(value,status=200)=>new Response(JSON.stringify(value),{status});
const req=(path,body,requestOrigin=origin)=>new Request(origin+path,body===undefined?{}:{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('client never sends password to relay and requires verified member role',async()=>{const seen=[];const c=createMemberClient({fetcher:async(url,opts)=>{seen.push([url,opts]);return url==='/api/member/config'?json({mode:'pilot',apiKey:key}):url.startsWith('https://identitytoolkit.googleapis.com/')?json({idToken:token,expiresIn:3600}):json({role:'member',profile:{firstName:'Synthetic'}});}});await c.initialize();assert.equal((await c.signIn('member@example.invalid','synthetic-password')).role,'member');assert.deepEqual(JSON.parse(seen[2][1].body),{idToken:token});assert.ok(c.remaining()>0&&c.remaining()<=900000);c.signOut();assert.equal(c.remaining(),0);});
test('client fails closed if no pilot configuration or server denies role',async()=>{const blocked=createMemberClient({fetcher:async()=>json({mode:'cohort',apiKey:key})});await assert.rejects(blocked.initialize());await assert.rejects(blocked.signIn('member@example.invalid','synthetic'));const c=createMemberClient({fetcher:async url=>url==='/api/member/config'?json({mode:'pilot',apiKey:key}):url.startsWith('https://')?json({idToken:token,expiresIn:3600}):json({role:'admin',profile:{firstName:'Synthetic'}})});await c.initialize();await assert.rejects(c.signIn('member@example.invalid','synthetic'));assert.equal(c.remaining(),0);});
test('relay strictly limits endpoint, action, credential shape and origin',async()=>{let calls=0;const relay=createRelay({origin,endpoint,secret,fetcher:async(url,opts)=>{calls++;assert.equal(url,endpoint);const body=JSON.parse(opts.body);assert.equal(body.relaySecret,secret);return json({role:'member',profile:{firstName:'Synthetic'}});}});for(const request of [req('/api/member/admin',{idToken:token}),req('/api/member/session',{idToken:token},'https://evil.invalid'),req('/api/member/session',{idToken:token,role:'admin'}),req('/api/member/session',{idToken:'invalid'}),req('/api/member/session')])assert.equal((await relay(request)).status,403);assert.equal(calls,0);const response=await relay(req('/api/member/session',{idToken:token}));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(calls,1);});
test('relay follows only expected one-hop Google content redirect without forwarding secret',async()=>{const relay=createRelay({origin,endpoint,secret,fetcher:async(url,opts)=>{if(url===endpoint)return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?synthetic=yes'}});assert.equal(opts.method,'GET');assert.equal(opts.body,undefined);return json({mode:'pilot',apiKey:key});}});assert.equal((await relay(req('/api/member/config'))).status,200);const bad=createRelay({origin,endpoint,secret,fetcher:async()=>new Response(null,{status:302,headers:{Location:'https://evil.invalid/'}})});assert.equal((await bad(req('/api/member/config'))).status,403);});
test('relay rejects backend error/admin and invalid upstream',async()=>{assert.throws(()=>createRelay({origin,endpoint:'https://evil.invalid',secret}));for(const payload of [{role:'admin',profile:{}},{error:'Unavailable'},null]){const relay=createRelay({origin,endpoint,secret,fetcher:async()=>json(payload)});assert.equal((await relay(req('/api/member/session',{idToken:token}))).status,403);}});

test('profile client requires enabled session, forwards only the token and changes, and clears on sign-out/expiry',async()=>{
 let now=1000,enabled=true,calls=[];const c=createMemberClient({now:()=>now,fetcher:async(url,opts)=>{
  calls.push([url,opts]);if(url==='/api/member/config')return json({mode:'pilot',apiKey:key});
  if(url.startsWith('https://'))return json({idToken:token,expiresIn:3600});
  if(url==='/api/member/session')return json({role:'member',profile:{firstName:'Synthetic'},profileRequestsEnabled:enabled});
  return json({id:'synthetic-request',status:'Pending review',private:'must be discarded'});
 }});
 await c.initialize();await assert.rejects(c.requestProfileChanges({city:'Example'}));
 await c.signIn('member@example.invalid','synthetic');assert.deepEqual(await c.requestProfileChanges({city:'Example'}),{id:'synthetic-request',status:'Pending review'});
 assert.deepEqual(JSON.parse(calls.at(-1)[1].body),{idToken:token,changes:{city:'Example'}});
 c.signOut();await assert.rejects(c.requestProfileChanges({city:'Example'}));
 enabled=false;await c.signIn('member@example.invalid','synthetic');await assert.rejects(c.requestProfileChanges({city:'Example'}));
 enabled=true;await c.signIn('member@example.invalid','synthetic');now+=900000;await assert.rejects(c.requestProfileChanges({city:'Example'}));
 assert.equal(calls.filter(([url])=>url==='/api/member/profile').length,1);
});
test('late login and request results cannot revive an old session; concurrent submissions are rejected',async()=>{
 let release;const c=createMemberClient({fetcher:async(url)=>{
  if(url==='/api/member/config')return json({mode:'pilot',apiKey:key});
  if(url.startsWith('https://'))return json({idToken:token,expiresIn:3600});
  if(url==='/api/member/session')return new Promise(r=>release=r);
  return new Promise(r=>release=r);
 }});await c.initialize();
 const result={role:'member',profile:{firstName:'Synthetic'},profileRequestsEnabled:true};
 let pending=c.signIn('member@example.invalid','synthetic');while(!release)await new Promise(r=>setTimeout(r,0));
 c.signOut();release(json(result));await assert.rejects(pending);assert.equal(c.remaining(),0);
 release=null;pending=c.signIn('member@example.invalid','synthetic');while(!release)await new Promise(r=>setTimeout(r,0));release(json(result));await pending;
 release=null;pending=c.requestProfileChanges({city:'Example'});while(!release)await new Promise(r=>setTimeout(r,0));await assert.rejects(c.requestProfileChanges({city:'Other'}));
 c.signOut();release(json({id:'synthetic-request',status:'Pending review'}));await assert.rejects(pending);
});
test('profile relay defaults closed, masks enabled status, and enforces exact payload, action and allowlisted fields',async()=>{
 let calls=0;const fetcher=async(url,opts)=>{calls++;const data=JSON.parse(opts.body);
  if(data.action==='session')return json({role:'member',profile:{firstName:'Synthetic'},profileRequestsEnabled:true});
  assert.deepEqual(data,{action:'profile',relaySecret:secret,idToken:token,changes:{city:'Example'}});
  return json({id:'synthetic-request',status:'Pending review',privateValue:'not returned'});
 };
 const closed=createRelay({origin,endpoint,secret,fetcher});
 assert.equal((await closed(req('/api/member/profile',{idToken:token,changes:{city:'Example'}}))).status,403);assert.equal(calls,0);
 assert.equal((await (await closed(req('/api/member/session',{idToken:token}))).json()).profileRequestsEnabled,false);
 const open=createRelay({origin,endpoint,secret,fetcher,profileRequests:true});calls=0;
 for(const body of [{idToken:token,changes:{}},{idToken:token,changes:{role:'admin'}},{idToken:token,changes:{email:'other@example.invalid'}},{idToken:token,changes:{dateOfBirth:'1990-01-01'}},{idToken:token,changes:{city:'Example',dues:'Paid'}},{idToken:token,changes:{phone:42}},{idToken:token,changes:{city:'x'.repeat(81)}},{idToken:token,changes:{city:'one\ntwo'}},{idToken:token,changes:{city:'Example'},uid:'synthetic-uid'}]){
  assert.equal((await open(req('/api/member/profile',body))).status,403);
 }
 assert.equal((await open(req('/api/member/profile',{idToken:token,changes:{city:'Example'}},'https://evil.invalid'))).status,403);assert.equal(calls,0);
 const response=await open(req('/api/member/profile',{idToken:token,changes:{city:'Example'}}));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(await response.json(),{id:'synthetic-request',status:'Pending review'});
});
test('profile relay rejects unexpected responses',async()=>{
 for(const body of [null,{status:'Approved',id:'request'},{status:'Pending review',id:''},{status:'Pending review',id:'<script>'},{error:'Unavailable'}]){
  const relay=createRelay({origin,endpoint,secret,profileRequests:true,fetcher:async()=>json(body)});
  assert.equal((await relay(req('/api/member/profile',{idToken:token,changes:{city:'Example'}}))).status,403);
 }
});
test('Apps Script adapter independently defaults closed and accepts only the verified single account and existing guarded request',async()=>{
 const vm=await import('node:vm'),fs=await import('node:fs/promises');
 const code=await fs.readFile(new URL('./backend-adapter.gs',import.meta.url),'utf8');
 const config={mode:'pilot',apiKey:key,pilotUids:['synthetic-uid']};let enabled=false,uid='synthetic-uid',configured=true,calls=0;
 const context={PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='BSSC_DOMAIN_RELAY_SECRET'?secret:enabled?'true':'false'})},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})},
  portalAuthConfig_:()=>config,portalAuthorizedContext_:()=>uid?{identity:{uid},config}:null,portalAccessStillConfigured_:()=>configured,
  portalMemberDashboardSession:()=>({role:'member',profile:{firstName:'Synthetic'},profileRequestsEnabled:true}),
  portalMemberSubmitProfileRequest:payload=>{calls++;assert.deepEqual(JSON.parse(JSON.stringify(payload)),{idToken:token,changes:{city:'Example'}});return {id:'synthetic-request',status:'Pending review'};}
 };
 vm.createContext(context);vm.runInContext(code,context);
 const post=(payload)=>context.doPost({postData:{contents:JSON.stringify({relaySecret:secret,...payload})}});
 const change={action:'profile',idToken:token,changes:{city:'Example'}};
 assert.equal(post({action:'session',idToken:token}).profileRequestsEnabled,false);assert.equal(post(change).error,'Unavailable');assert.equal(calls,0);
 enabled=true;uid='someone-else';assert.equal(post(change).error,'Unavailable');uid='synthetic-uid';configured=false;assert.equal(post(change).error,'Unavailable');
 configured=true;assert.equal(post({...change,email:'other@example.invalid'}).error,'Unavailable');assert.equal(post({...change,relaySecret:'bad-secret'}).error,'Unavailable');
 config.mode='cohort';assert.equal(post(change).error,'Unavailable');config.mode='pilot';assert.equal(calls,0);
 assert.equal(post({action:'session',idToken:token}).profileRequestsEnabled,true);
 assert.deepEqual(post(change),{id:'synthetic-request',status:'Pending review'});assert.equal(calls,1);
});
test('refresh reauthorizes using the in-memory session only and does not extend expiry',async()=>{
 let now=1000,calls=0,allow=true;const c=createMemberClient({now:()=>now,fetcher:async(url,opts)=>{
 if(url==='/api/member/config')return json({mode:'pilot',apiKey:key});
 if(url.startsWith('https://'))return json({idToken:token,expiresIn:3600});
 calls++;assert.deepEqual(JSON.parse(opts.body),{idToken:token});return json(allow?{role:'member',profile:{firstName:'Synthetic'}}:{role:'admin',profile:{firstName:'Denied'}});
 }});await c.initialize();await c.signIn('member@example.invalid','synthetic');now+=2000;assert.equal((await c.refreshSession()).role,'member');assert.equal(c.remaining(),898000);
 allow=false;await assert.rejects(c.refreshSession());c.signOut();await assert.rejects(c.refreshSession());assert.equal(calls,3);
});
