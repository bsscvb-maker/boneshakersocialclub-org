import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinanceTransactionBridge,verifyFinanceNativeView,financeEditTargets,financeAppendRows,sliceFinanceTransactionRows} from '../docs/management/finance-transaction-native-portal.mjs';
const sheet='Transactions-2026',r1='2026-12-27T00:00:00Z',r2='2026-12-27T00:01:00Z',prefix='projects/test-project/databases/(default)/documents/financeTransactions/',op='test-operation-000001';
const header=['Date','Month','Year','Description','Category','Subcategory','Fund','Activity','Payee/Payer','Amount','Running Balance','Total Running Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const row=['12/27/2026','December',2026,'Example','Category','Subcategory','General','Activity','Example payer',10,'','','Income','Cash','Yes','',''];
const rawView=(write=true)=>({schema:1,source:'firebase',sheet,ledgerRevision:r1,nextRow:3,rights:{read:true,write},rows:[header.slice(),row.map((v,i)=>[10,11].includes(i)?10:v)],records:[{sourceRow:2,document:prefix+'test-old',updateTime:r1,archived:false,cells:row.slice()}]});
function setup({source='firebase',write=true,read=true}={}){
 let mode=source,session='test-session',failSave=false,malformed=false,rev=r1,legacyReads=0,attempts=[],statusCalls=0,readCalls=0,last;
 const bridge=createFinanceTransactionBridge({getSession:()=>session,uuid:()=>op,legacyRead:async()=>{legacyReads++;return [['legacy']];},request:async(action,body)=>{
  if(action==='portalFinanceNativeStatus'){statusCalls++;if(mode==='error')throw Error('unavailable');return {source:mode,sparkOnly:true,rights:{read,write}};}
  if(action==='portalFinanceNativeRead'){readCalls++;const view=rawView(write);view.ledgerRevision=rev;return view;}
  if(action==='portalFinanceNativeMutate'){attempts.push(structuredClone(body));if(failSave)throw Error('timeout');
   const docs=body.rows?body.rows.map((_,i)=>prefix+'native-'+body.operationId+'-'+i):body.targets.map(t=>t.document),ord=body.rows?body.rows.map((_,i)=>3+i):body.targets.map(()=>2);
   const receipt={source:'firebase',verified:!malformed,duplicate:!!last,operationId:body.operationId,documents:docs,rowOrdinals:ord,nextRow:body.rows?3+body.rows.length:3,ledgerRevision:r2};last=receipt;rev=r2;return receipt;
  }
  throw Error('Unexpected action');
 }});
 return {bridge,attempts,counts:()=>({legacyReads,statusCalls,readCalls}),setMode:m=>mode=m,setSession:s=>session=s,failSave:v=>failSave=v,malformed:v=>malformed=v};
}
test('legacy authority explicitly selected and allowed only with write rights',async()=>{const a=setup({source:'sheets'});assert.deepEqual(await a.bridge.readRange(sheet+'!A:Q'),[['legacy']]);assert.equal(await a.bridge.legacyWriteAllowed(),true);assert.equal(a.counts().legacyReads,1);const b=setup({source:'sheets',write:false});await assert.rejects(b.bridge.legacyWriteAllowed(),/disabled|unauthorized/);});
test('native range read checks authority once and never reads Sheets',async()=>{const a=setup();assert.deepEqual(await a.bridge.readRange(sheet+'!J2:L2'),[[10,10,10]]);assert.deepEqual(a.counts(),{legacyReads:0,statusCalls:1,readCalls:1});a.setMode('sheets');await assert.rejects(a.bridge.readRange(sheet+'!A:Q'),/authority changed/);assert.equal(a.counts().legacyReads,0);});
test('source error does not fall back to legacy writer or reader',async()=>{const a=setup({source:'error'});await assert.rejects(a.bridge.readRange(sheet+'!A:Q'),/unavailable/);await assert.rejects(a.bridge.legacyWriteAllowed(),/unavailable/);assert.equal(a.counts().legacyReads,0);});
test('read-only view cannot mutate and raw roles are not upgraded',async()=>{const a=setup({write:false});const s=await a.bridge.view();await assert.rejects(a.bridge.mutate(s,'append',[row]),/write access/);assert.equal(a.attempts.length,0);await assert.rejects(setup({read:false}).bridge.view(),/permissions/);});
test('scoped range slicing handles empty ranges, calculated display and rejects other sheets',()=>{assert.deepEqual(sliceFinanceTransactionRows([header],sheet+'!O2:O'),[]);assert.deepEqual(sliceFinanceTransactionRows([header,row],sheet+'!K2:L2','FORMULA'),[['=FIREBASE_DERIVED','=FIREBASE_DERIVED']]);assert.throws(()=>sliceFinanceTransactionRows([header], 'Control-2026!A:Q'),/Invalid Finance/);});
test('reject duplicate/missing identities, non-scalar values and changed data',()=>{const a=rawView();a.records.push({...a.records[0]});assert.throws(()=>verifyFinanceNativeView(a),/identity/);const b=rawView();b.records=[];assert.throws(()=>verifyFinanceNativeView(b),/lacks/);const c=rawView();c.records[0].cells[16]={};assert.throws(()=>verifyFinanceNativeView(c),/identity/);const d=rawView();d.rows[1][3]='changed';assert.throws(()=>verifyFinanceNativeView(d),/differs/);});
test('edits use original revision and reject altered originals, formulas or calculated columns',()=>{const a=verifyFinanceNativeView(rawView());assert.deepEqual(financeEditTargets(a,[{rowNumber:2,original:row,changes:[{column:3,value:'new'}]}]),[{document:prefix+'test-old',expectedRevision:r1,changes:[{column:3,value:'new'}]}]);assert.throws(()=>financeEditTargets(a,[{rowNumber:2,original:header,changes:[{column:3,value:'new'}]}]),/changed/);for(const ch of [{column:3,value:'=formula'},{column:10,value:10}])assert.throws(()=>financeEditTargets(a,[{rowNumber:2,original:row,changes:[ch]}]),/invalid Finance edit/);});
test('append requires 17 cells and blank calculated fields',()=>{assert.deepEqual(financeAppendRows([row]),[row]);const invalid=row.slice();invalid[10]=99;assert.throws(()=>financeAppendRows([invalid]),/blank calculated/);});
test('verified append uses one stable operation reference and confirms exact receipt',async()=>{const a=setup();const s=await a.bridge.view();assert.throws(()=>{s.rows[1][3]='tamper';},TypeError);a.failSave(true);await assert.rejects(a.bridge.mutate(s,'append',[row]),/not confirmed/);assert.equal(a.bridge.hasUnconfirmed(),true);const other=row.slice();other[3]='Different';await assert.rejects(a.bridge.mutate(s,'append',[other]),/previous Finance save/);a.failSave(false);const receipt=await a.bridge.mutate(s,'append',[row]);assert.equal(receipt.operationId,op);assert.deepEqual(a.attempts[0],a.attempts[1]);assert.equal(a.bridge.hasUnconfirmed(),false);});
test('bad receipt retains same request and confirms duplicate receipt on retry',async()=>{const a=setup();const s=await a.bridge.view();a.malformed(true);await assert.rejects(a.bridge.mutate(s,'archive',[2]),/receipt not verified/);a.malformed(false);const r=await a.bridge.mutate(s,'archive',[2]);assert.equal(r.duplicate,true);assert.deepEqual(a.attempts[0],a.attempts[1]);});
test('captured snapshots cannot be forged or used across sign-in changes',async()=>{const a=setup();const s=await a.bridge.view();await assert.rejects(a.bridge.mutate(structuredClone(s),'archive',[2]),/captured/);a.setSession('different');await assert.rejects(a.bridge.mutate(s,'archive',[2]),/captured/);assert.equal(a.attempts.length,0);});
test('native archive and restore target existing provider records without deleting raw data',async()=>{const a=setup();const s=await a.bridge.view();await a.bridge.mutate(s,'archive',[2]);assert.equal(a.attempts[0].mutation,'archive');assert.deepEqual(a.attempts[0].targets,[{document:prefix+'test-old',expectedRevision:r1}]);await assert.rejects(a.bridge.mutate(s,'restore',[2]),/changed or unavailable/);});

test('explicit recovery retries only the captured save and clears once verified',async()=>{
 const a=setup(),s=await a.bridge.view(),input=[row.slice()];
 a.failSave(true);
 await assert.rejects(a.bridge.mutate(s,'append',input),/not confirmed/);
 input[0][3]='different';a.failSave(false);
 await a.bridge.view();
 const receipt=await a.bridge.retryUnconfirmed();
 assert.equal(receipt.operationId,op);
 assert.deepEqual(a.attempts[0],a.attempts[1]);
 await assert.rejects(a.bridge.retryUnconfirmed(),/No pending/);
 assert.equal(a.attempts.length,2);
});
test('parallel recovery cannot replay a verified append twice',async()=>{
 const a=setup(),s=await a.bridge.view();a.failSave(true);
 await assert.rejects(a.bridge.mutate(s,'append',[row]),/not confirmed/);
 a.failSave(false);
 const results=await Promise.allSettled([a.bridge.retryUnconfirmed(),a.bridge.retryUnconfirmed()]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(a.attempts.length,2);
});

