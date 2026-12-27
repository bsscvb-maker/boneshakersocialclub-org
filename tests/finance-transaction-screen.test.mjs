import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinanceTransactionScreen} from '../docs/management/finance-transaction-screen.mjs';
const sheet='Transactions-2026',rev='2026-12-27T00:00:00Z',newRev='2026-12-27T00:01:00Z',prefix='projects/example/databases/(default)/documents/financeTransactions/',id='transaction-screen-12345';
const header=['Date','Month','Year','Description','Category','Subcategory','Fund','Activity','Payee/Payer','Amount','Running Balance','Total Running Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const row=['12/27/2026','December',2026,'Example','Example','Example','General','Activity','Example payer',10,'','','Income','Cash','Yes','',''];
function mock({source='firebase',write=true}={}){
 let mode=source,uncertain=false,archived=false,seen=[],legacy=[],session='original',revision=rev;
 const screen=createFinanceTransactionScreen({getSession:()=>session,uuid:()=>id,legacyRead:async(range,render)=>{legacy.push({range,render});return [header,row];},request:async(action,body)=>{
  seen.push({action,body:structuredClone(body)});
  if(action==='portalFinanceNativeStatus')return {source:mode,sparkOnly:true,rights:{read:true,write}};
  if(action==='portalFinanceNativeRead')return {schema:1,source:mode,sheet,rights:{read:true,write},ledgerRevision:revision,nextRow:3,rows:[header,archived?Array(17).fill(''):row],records:[{document:prefix+'old',sourceRow:2,updateTime:revision,archived,cells:row}]};
  if(action==='portalFinanceNativeMutate'){
   if(uncertain)throw Error('connection dropped');
   let rows=body.rows?[3]:[2],docs=body.rows?[prefix+'native-'+id+'-0']:[prefix+'old'];
   if(body.mutation==='archive')archived=true;
   if(body.mutation==='restore')archived=false;
   revision=newRev;
   return {source:'firebase',verified:true,operationId:id,documents:docs,rowOrdinals:rows,nextRow:body.rows?4:3,duplicate:false,ledgerRevision:newRev};
  }
  throw Error('unexpected action');
 }});
 return {screen,seen,legacy,setMode:m=>mode=m,setUncertain:x=>uncertain=x,setSession:s=>session=s};
}
test('screen uses one status and one native projection, honors write permission, and never legacy reads',async()=>{const a=mock({write:false});const c=await a.screen.load();assert.equal(c.source,'firebase');assert.equal(c.write,false);assert.deepEqual(c.formulas[1].slice(10,12),['=FIREBASE_DERIVED','=FIREBASE_DERIVED']);assert.equal(a.legacy.length,0);assert.equal(a.seen.length,2);await assert.rejects(a.screen.submit(c,'append',[row]),/permission|writ/);});
test('legacy screen reads original range and refuses writes after authority change',async()=>{const a=mock({source:'sheets'});const c=await a.screen.load();assert.equal(c.source,'sheets');assert.equal(a.legacy.length,2);assert.equal(await a.screen.legacyWrite(c),true);a.setMode('firebase');await assert.rejects(a.screen.legacyWrite(c),/disabled|unauthorized/);});
test('unconfirmed linked transaction retries exact original payload without regenerating note IDs',async()=>{const a=mock();const c=await a.screen.load(),draft=row.slice();draft[16]='LINK-orig';a.setUncertain(true);await assert.rejects(a.screen.submit(c,'append',[draft]),/not confirmed/);draft[16]='LINK-changed';assert.equal(a.screen.hasPending(),true);await assert.rejects(a.screen.submit(c,'append',[draft]),/unconfirmed/);a.setUncertain(false);await a.screen.retryPending();const calls=a.seen.filter(x=>x.action==='portalFinanceNativeMutate');assert.deepEqual(calls[0].body,calls[1].body);assert.equal(calls[1].body.rows[0][16],'LINK-orig');assert.equal(a.screen.hasPending(),false);});
test('invalid drafts produce no mutation and do not block corrected form',async()=>{const a=mock();const c=await a.screen.load();const bad=row.slice();bad[10]=1;await assert.rejects(a.screen.submit(c,'append',[bad]),/blank calculated/);assert.equal(a.screen.hasPending(),false);assert.equal(a.seen.filter(x=>x.action==='portalFinanceNativeMutate').length,0);});
test('explicit archive followed by verified restore uses fresh archived identity',async()=>{const a=mock();const c=await a.screen.load();const receipt=await a.screen.submit(c,'archive',[2]);assert.equal(receipt.verified,true);const restore=await a.screen.captureRestore(receipt);assert.equal(restore.snapshot.records[0].archived,true);await a.screen.submit(restore,'restore',[2]);const req=a.seen.filter(x=>x.action==='portalFinanceNativeMutate');assert.equal(req[0].body.targets[0].expectedRevision,rev);assert.equal(req[1].body.targets[0].expectedRevision,newRev);});
test('retry after changed login does not replay previous private transaction to new identity',async()=>{const a=mock();const c=await a.screen.load();a.setUncertain(true);await assert.rejects(a.screen.submit(c,'append',[row]),/not confirmed/);a.setSession('different');a.setUncertain(false);await assert.rejects(a.screen.retryPending(),/previous Finance save/i);assert.equal(a.screen.hasPending(),true);assert.equal(a.seen.filter(x=>x.action==='portalFinanceNativeMutate').length,1);});
test('legacy write is not allowed using another login or forged captured screen',async()=>{const a=mock({source:'sheets'});const c=await a.screen.load();await assert.rejects(a.screen.legacyWrite({...c}),/captured view changed/);a.setSession('different');await assert.rejects(a.screen.legacyWrite(c),/sign-in/);});
