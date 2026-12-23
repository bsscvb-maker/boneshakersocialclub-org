import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,chmod,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readPrivateWalletConfig,createWalletHostConnections,checkWalletHost,prepareConfiguredWalletRuntime} from './wallet-host.mjs';
import {prepareWalletRuntime} from './wallet-runtime.mjs';
const b={uid:'fictional-uid',memberKey:'private-demo-key-aaaaaaaaaaaaaaaaaa',firstName:'Test',lastName:'Rider',rosterEmail:'demo@example.invalid',walletScanner:true};
const config={firebaseProjectId:'bssc-members-portal',spreadsheetId:'fictional-spreadsheet-id-xxxxxxxxxxxx',sparkSessionURL:'https://script.google.com/macros/s/demo-endpoint/exec',bindings:[b]};
const token='fictional_firebase_token_aaaaaaaaaaaa';
const rows=status=>[
 {values:[['Status','Last Name','First Name','Road Name'],[status,'Rider','Test','Demo']]},
 {values:[['Start Year'],['2024']]},{values:[['Director Position'],['President']]},{values:[['Membership Type'],['General']]},
 {values:[['Email'],[b.rosterEmail]]},{values:[['Test Mode'],['']]}
];
async function fixture(){
 let year='2026',status='Active',disabled=false,role='admin',outage=false;
 const seen=[];
 const firebaseAppModule={applicationDefault:()=> 'fixture-adc',initializeApp:(opts)=>{assert.equal(opts.projectId,config.firebaseProjectId);assert.equal(opts.credential,'fixture-adc');return {};},deleteApp:async()=>{}};
 const firebaseAuthModule={getAuth:()=>({getUser:async uid=>({uid,email:b.rosterEmail,emailVerified:true,disabled}),verifyIdToken:async(t,revoked)=>{assert.equal(revoked,true);if(t!==token||disabled)throw Error('Denied');return {uid:b.uid,email:b.rosterEmail,email_verified:true};}})};
 const googleAuthModule={GoogleAuth:class{constructor(o){assert.deepEqual(o.scopes,['https://www.googleapis.com/auth/spreadsheets.readonly']);}async getClient(){return {getAccessToken:async()=>({token:'fictional-google-token'})};}}};
 const fetcher=async(url,o)=>{const u=new URL(url);seen.push(u.origin);if(u.origin==='https://script.google.com'){assert.equal(JSON.parse(o.body).idToken,token);return Response.json({ok:true,data:{sparkReadOnly:true,role,testAccount:false,profile:{firstName:b.firstName,lastName:b.lastName,status,year}}});}assert.equal(u.origin,'https://sheets.googleapis.com');assert.equal(o.headers.Authorization,'Bearer fictional-google-token');assert.equal(o.headers['x-goog-user-project'],config.firebaseProjectId);return outage?new Response(null,{status:503}):Response.json({spreadsheetId:config.spreadsheetId,valueRanges:rows(status)});};
 const connections=await createWalletHostConnections({config,firebaseAppModule,firebaseAuthModule,googleAuthModule,fetcher,getYear:()=>year});
 return {connections,seen,year:y=>year=y,status:s=>status=s,disabled:v=>disabled=v,role:v=>role=v,outage:v=>outage=v};
}
test('host configuration is owner-only, rejects wrong project and never enables production automatically',async()=>{
 const d=await mkdtemp(join(tmpdir(),'wallet-config-test-'));try{
  const p=join(d,'private.json');await writeFile(p,JSON.stringify(config),{mode:0o600});assert.deepEqual(await readPrivateWalletConfig(p),config);
  await chmod(p,0o644);await assert.rejects(readPrivateWalletConfig(p),/owner-only/);
  await chmod(p,0o600);await writeFile(p,JSON.stringify({...config,firebaseProjectId:'wrong'}));await assert.rejects(readPrivateWalletConfig(p),/BSSC/);
  await assert.rejects(prepareConfiguredWalletRuntime({config,connections:null}),/disabled/);
 }finally{await rm(d,{recursive:true,force:true});}
});
test('read-only host preflight needs an actual approved session and matches Firebase and annual roster',async()=>{
 const f=await fixture();try{
  let r=await checkWalletHost({config,connections:f.connections});assert.equal(r.firebaseVerified,1);assert.equal(r.rosterActive,1);assert.equal(r.ready,false);assert.equal(r.sessionVerified,null);
  r=await checkWalletHost({config,connections:f.connections,sessionToken:token});assert.equal(r.ready,true);assert.equal(r.sessionScanner,true);
  f.role('member');r=await checkWalletHost({config,connections:f.connections,sessionToken:token});assert.equal(r.sessionScanner,false);
  f.disabled(true);r=await checkWalletHost({config,connections:f.connections,sessionToken:token});assert.equal(r.ready,false);assert.equal(r.sessionVerified,false);
  f.disabled(false);f.outage(true);r=await checkWalletHost({config,connections:f.connections,sessionToken:token});assert.equal(r.unavailable,1);assert.equal(r.ready,false);
  assert.ok(!JSON.stringify(r).includes(b.rosterEmail));assert.ok(!JSON.stringify(r).includes(token));
 }finally{await f.connections.close();}
});
test('full private loopback HTTP: real PKCS7 test signing, QR authorization, annual rollover, outage and revocation',async()=>{
 const d=await mkdtemp(join(tmpdir(),'wallet-loopback-test-'));let runtime;const f=await fixture();
 const cert=join(d,'certificate.pem'),key=join(d,'key.pem'),intermediate=join(d,'intermediate.pem'),intermediateKey=join(d,'intermediate-key.pem'),csr=join(d,'test.csr');
 const e=(args)=>execFileSync('openssl',args,{stdio:'ignore'});
 const passConfig={passTypeIdentifier:'pass.org.example.bssc.test',teamIdentifier:'DEMO123456',webServiceURL:'https://wallet.example.invalid/wallet'};
 try{
  e(['req','-x509','-newkey','rsa:2048','-nodes','-keyout',intermediateKey,'-out',intermediate,'-days','1','-subj','/CN=PRIVATE TEST CA']);
  e(['req','-newkey','rsa:2048','-nodes','-keyout',key,'-out',csr,'-subj','/CN=PRIVATE TEST PASS']);
  e(['x509','-req','-in',csr,'-CA',intermediate,'-CAkey',intermediateKey,'-CAcreateserial','-out',cert,'-days','1']);
  const icon=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVoQAAAAASUVORK5CYII=','base64');
  runtime=await prepareWalletRuntime({enabled:true,pushEnabled:false,config:passConfig,storePath:join(d,'private.sqlite'),credentials:{certificate:cert,privateKey:key,wwdrCertificate:intermediate},images:{'icon.png':icon},firebaseAuth:f.connections.firebaseAuth,roster:f.connections.roster,allowedOrigins:['https://boneshakerssocialclub.org']});
  assert.equal(runtime.server.listening,false);
  await new Promise(resolve=>runtime.server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+runtime.server.address().port+'/wallet/';
  const call=(path,method='GET',auth,body)=>fetch(base+path,{method,headers:{...(auth?{Authorization:auth}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const decode=async response=>{
   assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/vnd.apple.pkpass');
   const file=join(d,'test.pkpass');await writeFile(file,Buffer.from(await response.arrayBuffer()));const get=n=>execFileSync('unzip',['-p',file,n]);
   await writeFile(join(d,'manifest.json'),get('manifest.json'));await writeFile(join(d,'signature'),get('signature'));
   e(['smime','-verify','-binary','-inform','DER','-in',join(d,'signature'),'-content',join(d,'manifest.json'),'-CAfile',intermediate,'-out',join(d,'verified.json')]);
   const pass=JSON.parse(get('pass.json'));assert.ok(!JSON.stringify(pass).includes(b.rosterEmail));return pass;
  };
  assert.equal((await call('member/issue','POST')).status,403);
  assert.equal((await call('member/issue','POST','Bearer '+token+'x')).status,403);
  const pass=await decode(await call('member/issue','POST','Bearer '+token));
  const serial=pass.serialNumber,auth='ApplePass '+pass.authenticationToken,qr=new URL(pass.barcodes[0].message).hash.slice(3);
  f.role('member');assert.equal((await call('member/verify','POST','Bearer '+token,{token:qr})).status,403);
  f.role('admin');assert.equal((await (await call('member/verify','POST','Bearer '+token,{token:qr})).json()).valid,true);
  const device='test_device_identifier_12345',list='v1/devices/'+device+'/registrations/'+passConfig.passTypeIdentifier;
  const getPass='v1/passes/'+passConfig.passTypeIdentifier+'/'+serial;
  assert.equal((await call(list+'/'+serial,'POST','ApplePass wrong',{pushToken:'ab'.repeat(32)})).status,401);
  assert.equal((await call(list+'/'+serial,'POST',auth,{pushToken:'ab'.repeat(32)})).status,201);
  const before=await (await call(list)).json();
  f.year('2027');await runtime.worker.runOnce();
  const changed=await (await call(list+'?passesUpdatedSince='+before.lastUpdated)).json();assert.deepEqual(changed.serialNumbers,[serial]);
  const renewed=await decode(await call(getPass,'GET',auth));assert.equal(renewed.serialNumber,serial);assert.equal(renewed.authenticationToken,pass.authenticationToken);assert.equal(renewed.generic.auxiliaryFields[0].value,'2027');
  f.outage(true);assert.equal((await call(getPass,'GET',auth)).status,503);
  f.outage(false);f.status('Inactive');await runtime.service.refresh();const revoked=await decode(await call(getPass,'GET',auth));assert.equal(revoked.voided,true);assert.ok(!revoked.barcodes);
  assert.equal((await call('member/issue','POST','Bearer '+token)).status,403);
 }finally{await runtime?.close();await f.connections.close();await rm(d,{recursive:true,force:true});}
});
