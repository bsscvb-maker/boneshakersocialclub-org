import test from 'node:test';
import assert from 'node:assert/strict';
import {createFirebaseWalletAdapters,createPrivateRosterGateway} from './wallet-auth.mjs';
import {createWalletHTTPServer} from './wallet-http.mjs';
import {prepareWalletRuntime} from './wallet-runtime.mjs';
import {walletUIAllowed,mountWalletDownload,mountWalletVerifier} from './wallet-ui.mjs';

const authToken='demo_test_firebase_token_1234567890';
const req=new Request('https://wallet.example.invalid/wallet/member/issue',{headers:{Authorization:'Bearer '+authToken}});
const grant={uid:'demo-uid',authorized:true,active:true,testAccount:false,memberKey:'internal-demo',walletScanner:false};
const claims={uid:'demo-uid',email:'DEMO@example.invalid',email_verified:true};
function adapters(c=claims,g=grant){
 let seen;
 const result=createFirebaseWalletAdapters({firebaseAuth:{verifyIdToken:async(token,revoked)=>{assert.equal(token,authToken);assert.equal(revoked,true);if(c instanceof Error)throw c;return c;}},roster:{resolveGrant:async identity=>{seen=identity;return g;},lookup:async()=>({kind:'active',profile:{status:'Active'}})}});
 return {result,seen:()=>seen};
}
test('Firebase issuer enforces revocation verification, authoritative UID and role',async()=>{
 const a=adapters();assert.deepEqual(await a.result.authorizeMember(req),{memberKey:'internal-demo',testAccount:false});assert.deepEqual(a.seen(),{uid:'demo-uid',email:'demo@example.invalid',emailVerified:true});assert.equal(await a.result.authorizeScanner(req),false);
 assert.equal(await adapters(claims,{...grant,walletScanner:true}).result.authorizeScanner(req),true);
 for(const g of [{...grant,uid:'different'},{...grant,testAccount:true},{...grant,active:false},{...grant,authorized:false},{...grant,testAccount:undefined}])assert.equal(await adapters(claims,g).result.authorizeMember(req),null);
 assert.equal(await adapters(new Error('revoked')).result.authorizeMember(req),null);
});
test('unverified email denied except explicitly verified personal alias',async()=>{
 const c={...claims,email_verified:false};assert.equal(await adapters(c).result.authorizeMember(req),null);assert.ok(await adapters(c,{...grant,personalAliasVerified:true}).result.authorizeMember(req));
});
test('private bridge uses service credential and does not interpret failure as inactivity',async()=>{
 const seen=[];const bridge=createPrivateRosterGateway({baseURL:'https://private.example.invalid/api',serviceCredential:'x'.repeat(40),fetcher:async(url,opts)=>{seen.push({url,opts});return Response.json({kind:'inactive'});}});
 assert.deepEqual(await bridge.lookup('member'),{kind:'inactive'});assert.equal(seen[0].url,'https://private.example.invalid/api/wallet/lookup');assert.equal(seen[0].opts.redirect,'error');assert.equal(JSON.parse(seen[0].opts.body).memberKey,'member');assert.throws(()=>createPrivateRosterGateway({baseURL:'http://bad.example.invalid',serviceCredential:'x'.repeat(40)}));
 const a=createFirebaseWalletAdapters({firebaseAuth:{verifyIdToken:async()=>claims},roster:{resolveGrant:async()=>grant,lookup:async()=>{throw Error('outage');}}});assert.deepEqual(await a.lookup('member'),{kind:'unavailable'});
});
test('HTTP wrapper rejects unauthorized origins and oversized payloads; permits Wallet requests without Origin',async()=>{
 let calls=0;const service={handle:async request=>{calls++;return Response.json({origin:new URL(request.url).origin,auth:request.headers.get('Authorization')});}};
 const s=createWalletHTTPServer({service,serviceURL:'https://wallet.example.invalid/wallet',maxBodyBytes:16});await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+s.address().port;
 try{let r=await fetch(base+'/wallet/v1/pass',{headers:{Origin:'https://wrong.invalid'}});assert.equal(r.status,403);assert.equal(calls,0);
 r=await fetch(base+'/wallet/member/issue',{method:'OPTIONS',headers:{Origin:'https://boneshakerssocialclub.org'}});assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),'https://boneshakerssocialclub.org');
 r=await fetch(base+'/wallet/member/issue',{method:'POST',headers:{Origin:'https://boneshakerssocialclub.org'},body:'x'.repeat(30)});assert.equal(r.status,413);
 r=await fetch(base+'/wallet/v1/pass',{headers:{Authorization:'ApplePass demo'}});assert.equal(r.status,200);assert.deepEqual(await r.json(),{origin:'https://wallet.example.invalid',auth:'ApplePass demo'});assert.equal(r.headers.get('cache-control'),'private, no-store');
 }finally{await new Promise(resolve=>s.close(resolve));}
});
test('runtime fails closed before starting with disabled config or missing private assets',async()=>{await assert.rejects(prepareWalletRuntime({}),/disabled/);await assert.rejects(prepareWalletRuntime({enabled:true,storePath:'private.sqlite',config:{passTypeIdentifier:'pass.org.example.test',teamIdentifier:'DEMO123456',webServiceURL:'https://wallet.example.invalid'}}),/assets/);});
const cfg={enabled:true,baseURL:'https://wallet.example.invalid/wallet'};
const user={uid:'demo-uid',getIdToken:async refresh=>{assert.equal(refresh,true);return 'token';}};
const session={authorizedUid:user.uid,testAccount:false,profile:{status:'Active'}};
test('Wallet control hidden when disabled, inactive, test account or switched UID',()=>{assert.equal(walletUIAllowed({config:cfg,session,user}),true);for(const s of [{...session,testAccount:true},{...session,authorizedUid:'other'},{...session,profile:{status:'Inactive'}}])assert.equal(walletUIAllowed({config:cfg,session:s,user}),false);assert.equal(walletUIAllowed({config:{...cfg,enabled:false},session,user}),false);assert.equal(walletUIAllowed({config:{...cfg,baseURL:'http://wallet.invalid'},session,user}),false);});
class FakeNode{constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.listeners={};this.dataset={};this.isConnected=true;this.value='';this.disabled=false;}append(...ns){for(const n of ns){n.parent=this;this.children.push(n);}}setAttribute(){}addEventListener(k,fn){this.listeners[k]=fn;}remove(){this.isConnected=false;}find(tag){return this.tagName===tag?this:this.children.map(c=>c.find(tag)).find(Boolean);}}
const doc={createElement:tag=>new FakeNode(doc,tag)};
test('member flow uses fresh verified token, rejects switched session and downloads signed MIME',async()=>{const container=doc.createElement('div');let downloaded=false;let current=user;const h=mountWalletDownload({container,config:cfg,getSession:()=>session,getUser:()=>current,fetcher:async()=>new Response('fixture',{headers:{'Content-Type':'application/vnd.apple.pkpass'}}),download:async b=>{assert.equal(b.type,'application/vnd.apple.pkpass');downloaded=true;}});assert.ok(h);const btn=container.find('button');await btn.listeners.click();assert.equal(downloaded,true);downloaded=false;current={...user,uid:'different'};await btn.listeners.click();assert.equal(downloaded,false);h.dispose();});
test('scanner denies non-officer and reports unknown credential without exposing details',async()=>{const container=doc.createElement('div');assert.equal(mountWalletVerifier({container,config:cfg,getUser:()=>user,canScan:()=>false}),null);const qr='https://boneshakerssocialclub.org/verify-member/#t='+'a'.repeat(25);let cleared=false;const h=mountWalletVerifier({container,config:cfg,getUser:()=>user,canScan:()=>true,initialQR:qr,clearFragment:()=>{cleared=true;},fetcher:async()=>new Response(null,{status:404})});await new Promise(resolve=>setImmediate(resolve));assert.equal(cleared,true);assert.equal(container.children[0].children.at(-1).textContent,'NOT VERIFIED — Unknown credential');h.dispose();});


test('one-tap refresh view explains manual replacement and downloads only on deliberate click',async()=>{const container=doc.createElement('div');let n=0;const h=mountWalletDownload({container,config:{...cfg,mode:'download-only'},getSession:()=>session,getUser:()=>user,fetcher:async()=>new Response('fixture',{headers:{'Content-Type':'application/vnd.apple.pkpass'}}),download:async()=>{n++;}});assert.ok(h);const btn=container.find('button');assert.equal(btn.textContent,'Add or refresh Apple Wallet card');assert.equal(n,0);assert.match(container.children[0].children.at(-1).textContent,/After renewing/);await btn.listeners.click();assert.equal(n,1);assert.match(container.children[0].children[1].textContent,/Updated card prepared/);h.dispose();});
