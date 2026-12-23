import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDownloadOnlyWallet} from './wallet-download-only.mjs';
const key='fictional_member_key_12345678';
const base={secret:Buffer.alloc(32,7),config:{teamIdentifier:'TESTTEAM12',passTypeIdentifier:'pass.example.test'},authorizeMember:async()=>({memberKey:key,testAccount:false}),authorizeScanner:async()=>true,listMemberKeys:async()=>[key],lookup:async()=>({kind:'active',profile:{firstName:'Test',lastName:'Member',status:'Active',year:'2026'}}),sign:async p=>p};
test('download-only remains explicitly disabled by default',async()=>{
 const w=createDownloadOnlyWallet({...base,authorizeMember:async()=>{throw Error('not called');}});
 assert.deepEqual(await w.issue({}),{kind:'disabled'});
 assert.deepEqual(await w.verify({},'x'),{kind:'disabled'});
});
test('renewed download replaces same pass and QR remains stable without an update URL',async()=>{
 let year='2026';const w=createDownloadOnlyWallet({...base,enabled:true,lookup:async()=>({kind:'active',profile:{firstName:'Test',lastName:'Member',status:'Active',year}})});
 const a=(await w.issue({})).bytes;year='2027';const b=(await w.issue({})).bytes;
 assert.equal(a.serialNumber,b.serialNumber);assert.equal(a.barcodes[0].message,b.barcodes[0].message);
 assert.equal(b.generic.auxiliaryFields[0].value,'2027');assert.equal(b.webServiceURL,undefined);
 assert.deepEqual(await w.verify({},b.barcodes[0].message.split('#t=')[1]),{kind:'active',name:'Test Member',year:'2027'});
});
test('test accounts and unauthorized officers are blocked',async()=>{
 const w=createDownloadOnlyWallet({...base,enabled:true,authorizeMember:async()=>({memberKey:key,testAccount:true}),authorizeScanner:async()=>false});
 assert.deepEqual(await w.issue({}),{kind:'denied'});assert.deepEqual(await w.verify({},'x'),{kind:'denied'});
});
test('old QR is checked against current roster, not the downloaded card',async()=>{
 let state=await base.lookup();const w=createDownloadOnlyWallet({...base,enabled:true,lookup:async()=>state});
 const a=(await w.issue({})).bytes;const qr=a.barcodes[0].message.split('#t=')[1];
 state={kind:'inactive'};assert.deepEqual(await w.verify({},qr),{kind:'inactive'});assert.deepEqual(await w.issue({}),{kind:'denied'});
 state={kind:'unavailable'};assert.deepEqual(await w.verify({},qr),{kind:'unavailable'});assert.deepEqual(await w.issue({}),{kind:'unavailable'});
});
