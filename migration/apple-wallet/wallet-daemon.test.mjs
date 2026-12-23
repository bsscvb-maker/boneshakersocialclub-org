import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {startWalletDaemon,validateHostRelease} from './wallet-daemon.mjs';
const config={production:{enabled:true,storePath:'/var/lib/wallet/state.sqlite',credentials:{certificate:'/private/cert',privateKey:'/private/key',wwdrCertificate:'/private/chain'},images:{'icon.png':'/private/icon'},passConfig:{webServiceURL:'https://wallet.example.invalid'}}};
test('no release means no private read, credential access or listener',async()=>{
 let called=false;
 await assert.rejects(startWalletDaemon({env:{},readConfig:async()=>{called=true;}}),/disabled/);
 assert.equal(called,false);
});
test('private release gate still blocks connection',async()=>{
 let called=false;
 await assert.rejects(startWalletDaemon({env:{BSSC_WALLET_RELEASE_APPROVED:'YES'},readConfig:async()=>({production:{enabled:false}}),connect:async()=>{called=true;}}),/disabled/);
 assert.equal(called,false);
});
test('validates HTTPS, absolute paths and port; always loopback',()=>{
 const env={BSSC_WALLET_RELEASE_APPROVED:'YES'};
 assert.deepEqual(validateHostRelease({env,config}),{host:'127.0.0.1',port:8080});
 assert.throws(()=>validateHostRelease({env:{...env,BSSC_WALLET_PORT:'80'},config}),/port/);
 assert.throws(()=>validateHostRelease({env,config:{production:{...config.production,storePath:'relative'}}}),/paths/);
 assert.throws(()=>validateHostRelease({env,config:{production:{...config.production,passConfig:{webServiceURL:'http://example.invalid'}}}}),/HTTPS/);
});
test('startup and graceful shutdown using fictional loopback runtime',async()=>{
 const events=[];
 const server=createServer();
 const daemon=await startWalletDaemon({env:{BSSC_WALLET_RELEASE_APPROVED:'YES',BSSC_WALLET_PORT:'18182'},readConfig:async()=>config,connect:async()=>({close:async()=>events.push('disconnect')}),prepare:async()=>({server,worker:{start(){events.push('start');}},async close(){await new Promise(resolve=>server.close(resolve));events.push('close');}})});
 try{assert.equal(server.address().address,'127.0.0.1');assert.deepEqual(events,['start']);}finally{await daemon.close();}
 assert.deepEqual(events,['start','close','disconnect']);
});
