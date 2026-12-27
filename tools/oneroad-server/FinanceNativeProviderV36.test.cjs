const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root='projects/synthetic/databases/(default)/documents/',prefix=root+'financeTransactions/',rev='2026-12-27T00:00:00.000001Z',later='2026-12-27T00:00:01.000002Z',actor='treasurer@example.invalid',book='synthetic-book',op='synthetic-provider-001',headers=['Date','Month','Year','Category','Description','Subcategory','Fund','Activity','Payee/Payer','Amount','Cleared Balance','Projected Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const cells=['2026-12-27','December',2026,'Other','Synthetic','Other','General Fund','Test','Test',1.25,'','','Income','Check','No','',''];
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function blob(x){const b=Buffer.isBuffer(x)?x:typeof x==='string'?Buffer.from(x):Buffer.from(x);return {getBytes:()=>b,getDataAsString:()=>b.toString()};}
function fixture({mode='firestore-native-verified-v36',hold=false,wrongToken=false}={}){
 const calls=[],reservations=[],data=new Map(),cache=new Map(),properties=new Map(),p={getProperty:k=>properties.get(k)||null};
 const set=(k,v)=>properties.set(k,typeof v==='string'?v:JSON.stringify(v));
 set('ONEROAD_PLAN_POLICY','spark-only-20261226');set('ONEROAD_FINANCE_MODE',mode);set('ONEROAD_PRIVATE_JOURNAL_ID','journal');set('ONEROAD_FINANCE_CUTOVER_ACCEPTED_V36',{schema:1,transactionsVerified:true,legacyWritersFenced:true,controlsVerified:true,bankAndTallyVerified:true,livePortalVerified:true,sparkOnly:true});
 set('ONEROAD_FINANCE_PRIVATE_WRITER_FENCE_V38',zlib.gzipSync(JSON.stringify({schema:1,phase:mode==='sheets'?'open':'native',generation:2,leases:[]})).toString('base64'));
 set('ONEROAD_FINANCE_WRITER_ACCEPTED_V38',{schema:1,generation:2,verified:true,sparkOnly:true});set('ONEROAD_FINANCE_REPORT_ACCEPTED_V38',{schema:1,generation:2,liveControlsVerified:true,legacyWritersFenced:true,reportParityVerified:true,sparkOnly:true});
 set('ONEROAD_FINANCE_METADATA_V1_INDEX',{count:1073,project:'synthetic',unresolvedSourceAnchors:0,duplicateAnchors:0,digest:'source-digest',sheet:'Map'});set('ONEROAD_FINANCE_NATIVE_READ_PREVIEW_V35',{verified:true,mismatch:0});
 const map=[];
 for(let i=0;i<930;i++){const row=i+2,name=prefix+'old-'+row;map.push(['financeTransactions',name,rev,'Transactions-2026',row,book,'verified-source-anchor']);data.set(name,{name,updateTime:rev,data:{sourceWorkbookId:book,sourceSheet:'Transactions-2026',sourceRow:row,sourceHeaders:headers,sourceCells:cells.slice()}});}
 const ledgerName=root+'financeNativeLedgerState/transactions-2026';data.set(ledgerName,{name:ledgerName,updateTime:rev,data:{nextRow:946,lastOperation:''}});
 const journal={getSheetByName:n=>n==='Map'?{getDataRange:()=>({getValues:()=>[[],...map]})}:{getLastRow:()=>5+reservations.length,getRange:()=>{let row;return {setValues:v=>{row=v;reservations.push(v[0]);},getValues:()=>row};}}};
 let luid=0;
 const mock={OR_QUICK_PREFIX_:root,ONEROAD_READONLY:{project:'synthetic'},OR_PRIVATE_SOURCE_V1:[['finance',book]],PropertiesService:{getScriptProperties:()=>p},DriveApp:{getFileById:()=>({})},portalControlRequest_:()=>({email:actor,permissions:{finance:'write','finance/transactions2026':'write'}}),orEvtStageFileAccess_:()=> 'write',UrlFetchApp:{fetch:()=>({getResponseCode:()=>wrongToken?403:200,getContentText:()=>JSON.stringify({spreadsheetId:book})})},SpreadsheetApp:{openById:()=>journal,flush:()=>{}},oneRoadEvaluate_:()=>({quotaExecutionReady:!hold,hold:hold?['held']:[],missing:[],quotaDay:'today'}),oneRoadRead_:()=>[],oneRoadReadByteException_:()=>null,oneRoadDay_:()=>'today',orPrivateSourceHash_:hash,orQuickToken_:()=> 'synthetic-token',orQuickQuery_:()=>({structuredQuery:{}}),orQuickDoc_:d=>d,CacheService:{getScriptCache:()=>({get:k=>cache.get(k),getAll:ks=>Object.fromEntries(ks.filter(k=>cache.has(k)).map(k=>[k,cache.get(k)])),put:(k,v)=>cache.set(k,v),putAll:obj=>Object.entries(obj).forEach(([k,v])=>cache.set(k,v))})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},Utilities:{getUuid:()=>String(++luid).padStart(32,'0'),newBlob:blob,gzip:b=>blob(zlib.gzipSync(b.getBytes())),ungzip:b=>blob(zlib.gunzipSync(b.getBytes())),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64')},orFinanceNativeContractLoadV34_:()=>({importEndRow:945,modern:{firstReconciledRow:358},legacy:[]}),orFinanceNativeCalculatorsV34_:()=>({legacy:()=>[],modern:rows=>rows.slice(357).map((r,i)=>({row:i+358,clearedCents:r[0]?125:null,projectedCents:r[0]?125:null})),formatCents:c=>c/100})};
 const unwrap=v=>v.stringValue!==undefined?v.stringValue:v.integerValue!==undefined?Number(v.integerValue):v.doubleValue!==undefined?v.doubleValue:v.booleanValue!==undefined?v.booleanValue:v.nullValue!==undefined?null:v.arrayValue?.values?.map(unwrap)??[];
 const response=(code,x)=>({getResponseCode:()=>code,getContentText:()=>JSON.stringify(x)});
 mock.orQuickFetch_=(method,path,token,payload)=>{
  calls.push([method,path]);
  assert.equal(token,'synthetic-token');
  if(method==='get'){const d=data.get(root+path.slice(1));return response(d?200:404,d||{});}
  if(path===':runQuery'){const {field,value}=payload.structuredQuery.where.fieldFilter;return response(200,[...data.values()].filter(d=>d.name.startsWith(prefix)&&d.data[field.fieldPath]===value.stringValue).map(document=>({document}))); }
  assert.equal(path,':commit');
  for(const w of payload.writes){const d=data.get(w.update.name);if(w.currentDocument.exists===false)assert.equal(d,undefined);else assert.equal(d.updateTime,w.currentDocument.updateTime);}
  for(const w of payload.writes){const d=data.get(w.update.name),f=Object.fromEntries(Object.entries(w.update.fields).map(([key,val])=>[key,unwrap(val)]));data.set(w.update.name,{name:w.update.name,updateTime:later,data:w.updateMask?{...d.data,...f}:f});}
  return response(200,{writeResults:payload.writes.map(()=>({updateTime:later}))});
 };
 vm.createContext(mock);for(const f of ['FinanceNativeMutationPlan.gs','FinanceNativeAtomicCommit.gs','FinanceNativeLedgerProjection.gs','FinanceLegacyWriterFenceV38.gs','FinanceLegacyWriterStoreV38.gs','FinanceCutoverAuthorityV38.gs','FinanceNativeLiveContract.gs','FinanceNativeProviderV36.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),mock);
 const request=(r)=>JSON.parse(JSON.stringify(mock.orFinanceNativeBrokerDispatchV36_({sheet:'Transactions-2026',token:'synthetic-workbook-token',...r},actor)));
 return {request,calls,reservations,data,cache,properties};
}
test('native provider remains inactive until explicit coordinated acceptance; no Firebase requests',()=>{
 const x=fixture({mode:'sheets'});assert.equal(x.request({action:'portalFinanceNativeStatus'}).source,'sheets');assert.throws(()=>x.request({action:'portalFinanceNativeRead'}),/not enabled/);assert.equal(x.calls.length,0);
 const y=fixture();y.properties.delete('ONEROAD_FINANCE_CUTOVER_ACCEPTED_V36');assert.equal(y.request({action:'portalFinanceNativeStatus'}).source,'hold');assert.equal(y.calls.length,0);
});
test('fails closed if quota held or original workbook authorization expired',()=>{
 const x=fixture({hold:true});assert.throws(()=>x.request({action:'portalFinanceNativeRead'}),/quota held/);assert.deepEqual(x.calls,[]);
 const y=fixture({wrongToken:true});assert.throws(()=>y.request({action:'portalFinanceNativeStatus'}),/Previous Finance workbook access denied/);assert.deepEqual(y.calls,[]);
});
test('authorized native reads use disjoint scoped queries and cache only exact live ledger revision',()=>{
 const x=fixture();const a=x.request({action:'portalFinanceNativeRead'});assert.equal(a.records.length,930);assert.equal(a.ledgerRevision,rev);assert.equal(x.calls.filter(c=>c[1]===':runQuery').length,2);assert.equal(x.reservations.length,2);
 const b=x.request({action:'portalFinanceNativeRead'});assert.equal(b.records.length,930);assert.equal(x.calls.filter(c=>c[1]===':runQuery').length,2);
});
test('mock provider atomic save is reserved, confirmed by actual readback, and exact retry does not duplicate',()=>{
 const x=fixture(),r={action:'portalFinanceNativeMutate',mutation:'append',operationId:op,expectedLedgerRevision:rev,rows:[cells]};
 const q=x.request(r);assert.equal(q.verified,true);assert.equal(q.ledgerRevision,later);assert.equal(x.calls.filter(c=>c[1]===':commit').length,1);assert.equal(x.data.get(root+'financeNativeLedgerState/transactions-2026').data.nextRow,947);
 const b=x.request(r);assert.equal(b.duplicate,true);assert.equal(x.calls.filter(c=>c[1]===':commit').length,1);
 const next=x.request({action:'portalFinanceNativeRead'});assert.equal(next.records.length,931);assert.equal(next.ledgerRevision,later);
});

test('missing private writer state or report acceptance prevents all provider traffic',()=>{for(const k of ['ONEROAD_FINANCE_PRIVATE_WRITER_FENCE_V38','ONEROAD_FINANCE_REPORT_ACCEPTED_V38','ONEROAD_FINANCE_WRITER_ACCEPTED_V38']){const x=fixture();x.properties.delete(k);assert.equal(x.request({action:'portalFinanceNativeStatus'}).source,'hold');assert.throws(()=>x.request({action:'portalFinanceNativeRead'}),/not enabled/);assert.deepEqual(x.calls,[]);}});
