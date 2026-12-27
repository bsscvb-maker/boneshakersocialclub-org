const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={};vm.createContext(ctx);
for(const name of ['FinanceNativeMutationPlan','FinanceNativeAtomicCommit','FinanceNativeLiveContract','FinanceLegacyWriterFenceV38','FinanceOperationalRowsV39'])vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.gs','utf8'),ctx);
const session={writer:'bank',signedWriterVerified:true,actor:'bank'},base={kind:'bank-status',key:'a'.repeat(64),operationId:'test-operation-001',scope:'bankSync',revision:0,cells:['status',5]};
function setup(){
 let record=null,writes=0;
 const io={config:{documentsRoot:'projects/example/databases/(default)/documents/'},authority:()=>'firebase-native-verified',reserve(){},get:()=>record,fetch(method,path,{writes:[w]}){
 assert.equal(path,':commit');assert.ok(w.update.name.includes('/financeOperationalRows2026/'));assert.equal(w.updateTransforms[0].setToServerValue,'REQUEST_TIME');
 assert.equal(record?w.currentDocument.updateTime:w.currentDocument.exists,record?'version':false);
 const f=w.update.fields;
 record={data:{kind:f.kind.stringValue,key:f.key.stringValue,revision:Number(f.revision.integerValue),operationId:f.operationId.stringValue,cells:f.cells.arrayValue.values.map(x=>Object.values(x)[0]).map(x=>x==='5'?5:x)},updateTime:'version'};
 writes++;return {code:200,body:'{"writeResults":[{}]}'};
 }};
 return {io,execute:(r=base,s=session)=>ctx.orFinanceOperationV39_(s,r,io),count:()=>writes};
}
test('create, exact retry and update use a precondition',()=>{const t=setup();assert.equal(t.execute().revision,1);assert.equal(t.execute().duplicate,true);assert.equal(t.execute({...base,revision:1,operationId:'test-operation-002'}).revision,2);assert.equal(t.count(),2)});
test('deny unsigned or out-of-scope requests',()=>{const t=setup();assert.throws(()=>t.execute(base,{}));assert.throws(()=>t.execute({...base,kind:'tally'}));assert.equal(t.count(),0)});
test('no fallback on source change or quota failure',()=>{const t=setup();t.io.authority=()=>'sheets';assert.throws(()=>t.execute());t.io.authority=()=>'firebase-native-verified';t.io.reserve=()=>{throw Error('held')};assert.throws(()=>t.execute());assert.equal(t.count(),0)});
test('same reference cannot change values; stale revision denied',()=>{const t=setup();t.execute();assert.throws(()=>t.execute({...base,cells:['changed',5]}));assert.throws(()=>t.execute({...base,operationId:'test-operation-003'}));assert.equal(t.count(),1)});
