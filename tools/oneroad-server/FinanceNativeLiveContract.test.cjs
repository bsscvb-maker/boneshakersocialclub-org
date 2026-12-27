const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const sandbox={};vm.createContext(sandbox);
for(const f of ['FinanceNativeMutationPlan.gs','FinanceNativeAtomicCommit.gs','FinanceNativeLedgerProjection.gs','FinanceNativeLiveContract.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const plain=x=>JSON.parse(JSON.stringify(x));
const root='projects/synthetic/databases/(default)/documents/',prefix=root+'financeTransactions/',rev='2026-12-27T00:00:00.123456Z',nextRev='2026-12-27T00:00:05.123456Z',op='synthetic-operation-0001',actor='treasurer@example.invalid';
const headers=['Date','Month','Year','Category','Description','Subcategory','Fund','Activity','Payee/Payer','Amount','Cleared Balance','Projected Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const cells=['2026-12-27','December',2026,'Other','Synthetic','Other','General','Test','Test',1.25,'','','Income','Check','No','',''];
const old={document:prefix+'old-2',updateTime:rev,fields:{sourceWorkbookId:'book',sourceSheet:'Transactions-2026',sourceRow:2,sourceHeaders:headers,sourceCells:cells.slice()}};
const context={authorized:true,nativeAuthority:true,source:'firebase',sheet:'Transactions-2026',ledgerRevision:rev,dataPrefix:prefix,workbookId:'book',headers,nextRow:3,importEndRow:2,importManifest:[{document:old.document,row:2}],modernContract:{firstReconciledRow:2},legacyContract:{},legacyBalanceRows:[]};
const calculators={legacy:()=>[],modern:rows=>rows.slice(1).map((r,i)=>({row:i+2,clearedCents:r[0]?125:null,projectedCents:r[0]?125:null})),formatCents:c=>c/100};
const writer={verifiedEmail:actor,identity:{email:actor,permissions:{finance:'write','finance/transactions2026':'write'}},direct:'write',workbookTokenVerified:true};
const viewer={...writer,identity:{email:actor,permissions:{finance:'read','finance/transactions2026':'none'}},direct:'read'};
const readOnly={...viewer,identity:{email:actor,permissions:{finance:'read','finance/transactions2026':'read'}}};
const request={sheet:'Transactions-2026',action:'portalFinanceNativeMutate',mutation:'append',operationId:op,expectedLedgerRevision:rev,rows:[cells]};
const read={sheet:'Transactions-2026',action:'portalFinanceNativeRead'};
const status={...read,action:'portalFinanceNativeStatus'};
const dispatch=(r,s,io)=>plain(sandbox.orFinanceNativeLiveDispatchV36_(r,s,io));
const receipt={schema:1,source:'firebase',operationId:op,actor,action:'append',documents:[prefix+'native-'+op+'-0'],rowOrdinals:[3],nextRow:4};
function transport(overrides={}){
  const calls=[]; const io={calls,authority:()=>'firebase-native-verified',sparkOnly:()=>true,withLock:f=>{calls.push('lock');return f();},readSnapshot:()=>{calls.push('read');return {context,documents:[old],calculators};},digest:x=>crypto.createHash('sha256').update(x).digest('hex'),readReceipt:()=>{calls.push('receipt');return null;},config:{documentsRoot:root,ledgerDocument:root+'financeNativeLedgerState/transactions-2026',receiptCollection:root+'financeNativeOperationReceipts/',transactionCollection:prefix},commit:(body,plan)=>{calls.push('commit');assert.equal(body.writes.length,3);assert.equal(plan.nextRow,4);return {confirmed:true,ledgerRevision:nextRev,digest:body.writes[2].update.fields.requestDigest.stringValue};},verifyCommit:(plan,response)=>{calls.push('verify');return {verified:true,ledgerRevision:nextRev,receipt:{...receipt,requestDigest:response.digest}};},...overrides};return io;
}
test('preserves actual configured restricted Finance subtab; denies missing subtab, no direct access, wrong identity, or expired workbook token',()=>{
 for(const s of [viewer,{...writer,direct:'none'},{...writer,verifiedEmail:'other@example.invalid'},{...writer,workbookTokenVerified:false},{...writer,identity:{email:actor,permissions:{finance:'write'}}}]){
  const io=transport();assert.throws(()=>dispatch(status,s,io),/access denied/);assert.deepEqual(io.calls,[]);
 }
});
test('explicit read-only cannot edit; web administrator owner permission preserved',()=>{
 const io=transport();assert.equal(dispatch(status,readOnly,io).rights.write,false);assert.throws(()=>dispatch(request,readOnly,io),/read-only/);
 assert.equal(dispatch(status,{...writer,identity:{email:actor,isAdmin:true},direct:'owner'},io).rights.write,true);assert.deepEqual(io.calls,[]);
});
test('status is source-aware, staging cannot call provider with a read or mutation',()=>{
 const io=transport({authority:()=>'sheets'});assert.equal(dispatch(status,writer,io).source,'sheets');assert.throws(()=>dispatch(read,writer,io),/not enabled/);assert.throws(()=>dispatch(request,writer,io),/not enabled/);assert.deepEqual(io.calls,[]);
});
test('actual permission and verified snapshot produce projected view without private contract/helper values',()=>{
 const io=transport(),x=dispatch(read,writer,io);assert.equal(x.ledgerRevision,rev);assert.equal(x.rows[1][10],1.25);assert.equal(x.records[0].document,old.document);assert.ok(!('originalHelperCells' in x.records[0]));assert.ok(!('context'in x));assert.deepEqual(io.calls,['lock','read']);
});
test('append simulates projection, then performs exact atomic write and verified readback',()=>{
 const io=transport(),x=dispatch(request,writer,io);assert.equal(x.verified,true);assert.equal(x.duplicate,false);assert.equal(x.ledgerRevision,nextRev);assert.deepEqual(io.calls,['lock','receipt','read','commit','verify']);
});
test('identical receipt retry returns existing operation and does not reread or write ledger',()=>{
 const io=transport();const digest=io.digest(sandbox.orFinanceStableRequestV36_(sandbox.orFinanceNativeRequestV36_(request)));io.readReceipt=()=>({...receipt,requestDigest:digest});
 const x=dispatch(request,writer,io);assert.equal(x.duplicate,true);assert.deepEqual(io.calls,['lock']);
 assert.throws(()=>dispatch({...request,rows:[[...cells.slice(0,9),2.5,...cells.slice(10)]]},writer,io),/does not match/);
});
test('rejects stale revision, invalid derived projection, uncertain commit, mismatched readback',()=>{
 const stale=transport();assert.throws(()=>dispatch({...request,expectedLedgerRevision:nextRev},writer,stale),/refresh/);assert.ok(!stale.calls.includes('commit'));
 const bad=transport({readSnapshot:()=>({context,documents:[old],calculators:{...calculators,modern:r=>r.length>2?[]:calculators.modern(r)}})});assert.throws(()=>dispatch(request,writer,bad),/Incomplete/);assert.ok(!bad.calls.includes('commit'));
 const uncertain=transport({commit:()=>({confirmed:false})});assert.throws(()=>dispatch(request,writer,uncertain),/same operation ID/);assert.ok(!uncertain.calls.includes('verify'));
 const mismatch=transport({verifyCommit:()=>({verified:false})});assert.throws(()=>dispatch(request,writer,mismatch),/readback not confirmed/);
});
test('rechecks native authority inside lock before any provider access',()=>{
 let calls=0;const io=transport({authority:()=>++calls===1?'firebase-native-verified':'sheets'});assert.throws(()=>dispatch(read,writer,io),/authority changed/);assert.deepEqual(io.calls,['lock']);
});

test('hold or wrong plan status never reports Sheets and denies reads',()=>{ for(const o of [{authority:()=>'hold'},{sparkOnly:()=>false}]){const io=transport(o);assert.equal(dispatch(status,writer,io).source,'hold');assert.throws(()=>dispatch(read,writer,io),/not enabled/);assert.deepEqual(io.calls,[]);} });
