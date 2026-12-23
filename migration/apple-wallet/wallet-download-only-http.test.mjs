import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createDownloadOnlyWallet} from './wallet-download-only.mjs';
import {createDownloadOnlyHTTP} from './wallet-download-only-http.mjs';
import {createWalletHTTPServer} from './wallet-http.mjs';
import {createFirebaseWalletAdapters} from './wallet-auth.mjs';
import {requestMembershipPass,verifyMembershipQR} from './wallet-client.mjs';
import {signPass,manifestFor} from './wallet-pass.mjs';
const exec=promisify(execFile);
const base='https://wallet.example.invalid/wallet';
const key='fictional_member_key_12345678';
const token='fictional_firebase_member_token_00000';
const officer='fictional_firebase_officer_token_00000';
const img=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1kAAAAASUVORK5CYII=','base64');
test('end-to-end private one-tap refresh with signed fixture, same serial and current QR',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wallet-one-tap-'));
 let s;
 try{
  // Self-signed fictional CA and leaf, never Apple's certificate or a club member.
  await exec('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.pem','-subj','/CN=Fictional test CA','-days','1'],{cwd:dir});
  await exec('openssl',['req','-newkey','rsa:2048','-nodes','-keyout','leaf.key','-out','leaf.csr','-subj','/CN=Fictional test pass'],{cwd:dir});
  await exec('openssl',['x509','-req','-in','leaf.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-out','leaf.pem','-days','1'],{cwd:dir});
  let year='2026',state='active',revoked=false;
  const roster={
   lookup:async()=>state==='active'?{kind:'active',profile:{firstName:'Fictional',lastName:'Member',status:'Active',year}}:{kind:state},
   resolveGrant:async(identity)=>({uid:identity.uid,authorized:true,active:true,testAccount:false,memberKey:key,walletScanner:identity.uid==='officer'})};
  const adapters=createFirebaseWalletAdapters({firebaseAuth:{verifyIdToken:async(t,checkRevoked)=>{assert.equal(checkRevoked,true);if(revoked||![token,officer].includes(t))throw Error('invalid');return {uid:t===officer?'officer':'member',email:'fictional@example.invalid',email_verified:true};}},roster});
  const wallet=createDownloadOnlyWallet({enabled:true,secret:Buffer.alloc(32,9),config:{passTypeIdentifier:'pass.example.test',teamIdentifier:'TESTTEAM12'},...adapters,listMemberKeys:async()=>[key],sign:p=>signPass({pass:p,images:{'icon.png':img},credentials:{certificate:join(dir,'leaf.pem'),privateKey:join(dir,'leaf.key'),wwdrCertificate:join(dir,'ca.pem')},enabled:true})});
  const service=createDownloadOnlyHTTP({wallet,serviceURL:base,enabled:true});s=createWalletHTTPServer({service,serviceURL:base});await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+s.address().port;
  const fetcher=(url,opts)=>fetch(root+new URL(url).pathname,{...opts,headers:{...opts.headers,Origin:'https://boneshakerssocialclub.org'}});
  async function card(tag){
   const blob=await requestMembershipPass({base,identityToken:token,fetcher});
   assert.equal(blob.type,'application/vnd.apple.pkpass');
   const file=join(dir,tag+'.pkpass');await writeFile(file,Buffer.from(await blob.arrayBuffer()),{mode:0o600});
   const path=join(dir,tag);await exec('unzip',['-q',file,'-d',path]);
   const data=await readFile(join(path,'pass.json')),icon=await readFile(join(path,'icon.png')),manifest=JSON.parse(await readFile(join(path,'manifest.json'),'utf8'));
   assert.deepEqual(manifest,manifestFor({'pass.json':data,'icon.png':icon}));
   await exec('openssl',['smime','-verify','-binary','-inform','DER','-in',join(path,'signature'),'-content',join(path,'manifest.json'),'-CAfile',join(dir,'ca.pem'),'-out','/dev/null']);
   return JSON.parse(data);
  }
  const first=await card('first');year='2027';const renewal=await card('renewed');
  assert.equal(first.serialNumber,renewal.serialNumber);assert.equal(first.barcodes[0].message,renewal.barcodes[0].message);assert.equal(renewal.generic.auxiliaryFields[0].value,'2027');assert.equal(renewal.webServiceURL,undefined);
  const qr=first.barcodes[0].message;
  assert.deepEqual(await verifyMembershipQR({base,identityToken:officer,qr,fetcher}),{valid:true,status:'active',name:'Fictional Member',year:'2027'});
  await assert.rejects(verifyMembershipQR({base,identityToken:token,qr,fetcher}),/Officer/);
  state='inactive';assert.deepEqual(await verifyMembershipQR({base,identityToken:officer,qr,fetcher}),{valid:false,status:'inactive'});await assert.rejects(requestMembershipPass({base,identityToken:token,fetcher}));
  state='unavailable';await assert.rejects(verifyMembershipQR({base,identityToken:officer,qr,fetcher}),/Roster/);await assert.rejects(requestMembershipPass({base,identityToken:token,fetcher}));
  state='active';revoked=true;await assert.rejects(requestMembershipPass({base,identityToken:token,fetcher}));
  const denied=await fetch(root+'/wallet/member/issue',{method:'POST',headers:{Origin:'https://wrong.invalid'}});assert.equal(denied.status,403);
  const off=createDownloadOnlyHTTP({wallet,serviceURL:base});assert.equal((await off.handle(new Request(base+'/member/issue',{method:'POST'}))).status,503);
 }finally{if(s?.listening)await new Promise(resolve=>s.close(resolve));await rm(dir,{recursive:true,force:true});}
});
