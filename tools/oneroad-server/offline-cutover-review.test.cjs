'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {MODULES,COMMON,reconcile,review}=require('./offline-cutover-review.cjs');
const record=(id,fields)=>({id,fields});
test('review order, six module contracts, and permanent non-authorizing status',()=>{
 assert.deepEqual(Object.keys(MODULES),['sponsorships','taskTracker','storageInventory','marketplace','membership','finance']);
 for(const module of Object.keys(MODULES)){
  const evidence=Object.fromEntries([...COMMON,...MODULES[module]].map(key=>[key,true]));
  assert.equal(review(module,evidence).checklistComplete,true);
  assert.equal(review(module,evidence).productionAuthorized,false);
  delete evidence['production-quota'];
  assert.equal(review(module,evidence).checklistComplete,false);
  assert.ok(review(module,evidence).missing.includes('production-quota'));
 }
});
test('exact records preserve typed values, dates, blank and null without row position',()=>{
 const a=[record('row-a',{serial:46300,paid:false,amount:0,notes:'',ref:null}),record('row-b',{date:'2026-12-26',nested:{x:1,y:'1'}})];
 assert.equal(reconcile(a,[structuredClone(a[1]),structuredClone(a[0])]).exact,true);
 for(const fields of [{...a[0].fields,serial:'46300'},{...a[0].fields,paid:0},{...a[0].fields,notes:null},{...a[0].fields,ref:''}]){
  assert.equal(reconcile(a,[record('row-a',fields),a[1]]).changed,1);
 }
});
test('duplicates, missing records, extra IDs, malformed values and missing fields fail',()=>{
 const a=record('id-a',{quantity:0,reference:'synthetic'});
 assert.equal(reconcile([a,a],[a]).duplicates,1);
 assert.equal(reconcile([a],[a,a]).exact,false);
 assert.equal(reconcile([a],[]).missing,1);
 assert.equal(reconcile([],[a]).extra,1);
 assert.equal(reconcile([a],[record('id-a',{quantity:0})]).changed,1);
 assert.equal(reconcile([record('id-a',{x:undefined})],[]).invalid,1);
 assert.equal(reconcile([record(1,{x:1})],[]).invalid,1);
 assert.equal(reconcile([record('id-a',{x:NaN})],[]).invalid,1);
 assert.equal(reconcile([record('id-a',{x:new Date()})],[]).invalid,1);
 const cycle={};cycle.self=cycle;
 assert.equal(reconcile([record('id-a',cycle)],[]).invalid,1);
});
test('review requires exact true for every check; no inherited evidence or other modules',()=>{
 assert.throws(()=>review('invalid'));
 const inherited=Object.create({'production-quota':true});
 assert.ok(review('finance',inherited).missing.includes('production-quota'));
 assert.ok(review('sponsorships',{'production-quota':'true'}).missing.includes('production-quota'));
});
const root=path.resolve(__dirname,'../..');
const html=fs.readFileSync(path.join(root,'docs/forms-live/sponsors.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function mockSponsor(response){
 const nodes=new Map(),alerts=[],requests=[];
 const node=id=>{if(!nodes.has(id))nodes.set(id,{style:{},disabled:false,innerText:'',events:{},resetCount:0,reset(){this.resetCount++},addEventListener(event,handler){this.events[event]=handler}});return nodes.get(id)};
 const context={document:{getElementById:node},FormData:class{},fetch(...args){requests.push(args);return response()},console:{error(){}},alert:x=>alerts.push(x)};
 vm.runInNewContext(script,context);
 const form=node('bsscCorporateForm'),submit=node('bsscSubmitBtn');
 return {form,submit,requests,alerts,send:()=>form.events.submit({preventDefault(){}})};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('actual public sponsorship form confirms success only after a verified response; double click sends once',async()=>{
 const m=mockSponsor(()=>Promise.resolve({ok:true,json:async()=>({ok:true})}));
 m.send();m.send();await flush();
 assert.equal(m.requests.length,1);assert.equal(m.form.resetCount,1);assert.match(m.submit.innerText,/Request Sent/);
});
for(const [name,response] of [
 ['HTTP failure',()=>Promise.resolve({ok:false,json:async()=>({ok:true})})],
 ['backend rejection',()=>Promise.resolve({ok:true,json:async()=>({ok:false})})],
 ['ambiguous network error',()=>Promise.reject(Error('connection lost'))],
 ['malformed JSON',()=>Promise.resolve({ok:true,json:async()=>{throw Error('invalid')}})]
]){
 test('actual public sponsorship form preserves inquiry on '+name,async()=>{
  const m=mockSponsor(response);m.send();await flush();
  assert.equal(m.requests.length,1);assert.equal(m.form.resetCount,0);assert.equal(m.submit.disabled,false);assert.equal(m.alerts.length,1);
 });
}
const tracker=fs.readFileSync(path.join(root,'docs/management/task-tracker-command.html'),'utf8');
const persist=tracker.split('\n').find(line=>line.startsWith('async function persist(next)'));
const signature=tracker.split('\n').find(line=>line.startsWith('function taskSignature('));
const fixture=[{id:'synthetic',text:'Test',tier:'A',status:'ready',notes:'',owner:'original'}];
const nativeSignature=tracker.split('\n').find(line=>line.startsWith('function nativeTaskSignature('));
const acceptNative=tracker.split('\n').find(line=>line.startsWith('function acceptNative('));
function mockTracker(reads,{stale=false}={}){
 const posted=[],notices=[];
 const state={ready:true,busy:false,tasks:structuredClone(fixture),baseline:JSON.stringify(fixture),nativeRevision:'rev-1',Date,read:async()=>structuredClone(reads.at(-1)||fixture),nativeRequest:async(action,data)=>{posted.push({action,data});if(stale)throw Error('Tasks changed in another session; refresh');return {source:'firestore',revision:'rev-2',tasks:structuredClone(reads.at(-1)),verifiedWrites:1}},lock(){},note:(...args)=>notices.push(args),$:()=>({}),render(){}};
 vm.createContext(state);vm.runInContext(signature+'\n'+nativeSignature+'\n'+acceptNative+'\n'+persist,state);
 return {state,posted,notices};
}
test('actual task tracker refuses a stale version without replaying a write',async()=>{
 const m=mockTracker([[{...fixture[0],owner:'changed externally'}]],{stale:true});
 assert.equal(await m.state.persist(fixture),false);assert.equal(m.posted.length,1);
 assert.equal(m.posted[0].data.revision,'rev-1');
});
test('actual task tracker posts only once and verifies a changed known field',async()=>{
 const next=[{...fixture[0],text:'Updated'}];const m=mockTracker([fixture,next]);
 assert.equal(await m.state.persist(next),true);assert.equal(m.posted.length,1);
 assert.equal(m.posted[0].action,'portalTaskNativeSave');
});
test('tracker readback now detects changes in additional fields',()=>{
 const m=mockTracker([]),changed=[{...fixture[0],owner:'different'}];
 assert.notEqual(m.state.taskSignature(fixture),m.state.taskSignature(changed));
 assert.equal(reconcile(fixture.map(({id,...fields})=>({id,fields})),changed.map(({id,...fields})=>({id,fields}))).exact,false);
});


test('sponsorship form refuses a truthy string and malformed success payload',async()=>{
 for(const payload of [{ok:'false'},{ok:'true'},null,{}]){
  const m=mockSponsor(()=>Promise.resolve({ok:true,json:async()=>payload}));m.send();await flush();
  assert.equal(m.form.resetCount,0);assert.equal(m.alerts.length,1);
 }
});
test('sponsorship review disables partial exports and supports real refresh',()=>{
 const src=fs.readFileSync(path.join(root,'docs/management/sponsorships-new.js'),'utf8');
 const fn=src.split('\n').find(l=>l.startsWith('function exportDonors()'));
 for(const status of [{loading:true,loaded:true,reviewedReady:true,failed:[]},{loading:false,loaded:true,reviewedReady:true,failed:['missing source']},{loading:false,loaded:true,reviewedReady:false,failed:[]}]){
  const context={...status,downloadCsv(){throw Error('Partial export attempted')},filteredDonors:()=>[]};
  vm.runInNewContext(fn+';exportDonors()',context);
 }
 let exports=0;
 const context={loading:false,loaded:true,reviewedReady:true,failed:[],downloadCsv(){exports++},filteredDonors:()=>[]};
 vm.runInNewContext(fn+';exportDonors()',context);
 assert.equal(exports,1);const adapter=src.split('\n').find(l=>l.startsWith('window.portalViewAdapters.sponsorships='));
 const calls=[],ctx={window:{portalViewAdapters:{}},loaded:false,overview12:()=>calls.push('summary'),load:force=>calls.push(force)};
 vm.runInNewContext(adapter,ctx);
 ctx.window.portalViewAdapters.sponsorships.refresh();
 ctx.loaded=true;ctx.window.portalViewAdapters.sponsorships.refresh();
 assert.deepEqual(calls,['summary',true]);
});
test('native tracker checks additional fields and legacy bookmarks redirect without Sheets writes',()=>{
 const src=fs.readFileSync(path.join(root,'docs/management/task-tracker-command.html'),'utf8');
 const fn=src.split('\n').find(l=>l.startsWith('function taskSignature('));const ctx={};vm.runInNewContext(fn,ctx);
 assert.equal(ctx.taskSignature(fixture),ctx.taskSignature([{owner:'original',notes:'',status:'ready',tier:'A',text:'Test',id:'synthetic'}]));
 assert.notEqual(ctx.taskSignature(fixture),ctx.taskSignature([{...fixture[0],owner:'different'}]));
 assert.notEqual(ctx.taskSignature(fixture),ctx.taskSignature([fixture[0],fixture[0]]));
 for(const file of ['task-tracker-visible-edit.html','task-tracker.html']){
  const legacy=fs.readFileSync(path.join(root,'docs/management',file),'utf8');
  assert.match(legacy,/location\.replace/);assert.match(legacy,/#tracker/);assert.doesNotMatch(legacy,/saveAll|script\.google\.com/);
 }
});
test('task tracker mismatching additional field is not reported saved',async()=>{
 const next=[{...fixture[0],text:'Updated',owner:'expected'}],m=mockTracker([fixture,[{...next[0],owner:'unexpected'}]]);
 assert.equal(await m.state.persist(next),false);assert.equal(m.posted.length,1);
});
const management=fs.readFileSync(path.join(root,'docs/management/index.html'),'utf8');
function extract(start,end){
 const a=management.indexOf(start),b=management.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a);return management.slice(a,b).trim();
}
test('storage load is read-only on missing, empty, mismatched and valid inventory sources',async()=>{
 const code=extract('let storageDemandToken=null;','function buildStorageCatalog(');
 const header=['Item ID','Item','Category','Quantity','Color','Location','Status','Notes','Last Checked','Updated At','Photo'];
 for(const [exists,rows,ok] of [[false,[],false],[true,[],false],[true,[header.slice(0,10)],false],[true,[header,['id','Item']],true]]){
  const writes=[],message={};
  const ctx={storageLoading:false,storageShared:false,storageRows:[],storageSeed:[],storageState:{category:'',query:''},storageBrowseAll:true,storageHeaders:header,storageNativeMode:'unknown',window:{},renderModuleLoading(){},getStorageMode:async()=> 'sheets',renderStorage(){},accessToken:'synthetic',MEMBERSHIP_SPREADSHEET_ID:'synthetic',fetch:async()=>({ok:true,json:async()=>({sheets:exists?[{properties:{title:'Storage Inventory'}}]:[]})}),getSheetValues:async()=>rows,writePortalSheetRequest:async(...args)=>writes.push(args),document:{getElementById:()=>message},AbortSignal};
  vm.createContext(ctx);vm.runInContext(code,ctx);await ctx.loadStorage();
  assert.equal(writes.length,0);assert.equal(ctx.storageShared,ok);assert.equal(ctx.storageLoading,false);assert.equal(ctx.window.BSSCOperationalSources.storage,ok?'sheets':'unavailable');
 }
});
test('Sheets validation distinguishes confirmed empty range from malformed or incomplete data',async()=>{
 const code=extract('function verifiedSheetRows(entry)','let portalSearchCache');
 const ctx={URLSearchParams,fetchSheetRead:async()=>ctx.payload};vm.createContext(ctx);vm.runInContext(code,ctx);
 assert.equal(ctx.verifiedSheetRows({range:'A1:A2'}).length,0);
 assert.throws(()=>ctx.verifiedSheetRows({}));assert.throws(()=>ctx.verifiedSheetRows({range:'A1',values:'bad'}));assert.throws(()=>ctx.verifiedSheetRows({range:'A1',values:[null]}));
 ctx.payload={valueRanges:[{range:'A1',values:[['yes']]}]};await assert.rejects(ctx.getSheetRanges(['A1','B1'],'synthetic'));
 ctx.payload={valueRanges:[{range:'A1',values:[['yes']]},{range:'B1'}]};const rows=await ctx.getSheetRanges(['A1','B1'],'synthetic');assert.equal(rows[0][0][0],'yes');assert.equal(rows[1].length,0);
});
test('finance PayPal review flags only confirmed zero amounts without changing rows',()=>{
 const code=extract('function countLegacyPayPalReviewRows(rows)','function buildFinanceTransactionOptions');
 const updates=[];
 const ctx={updateSheetRanges:async(...args)=>updates.push(args)};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const head=['Description','Payee/Payer','Amount','Type','Note'];
 const row=amount=>Object.freeze(['PayPal to bank transfer','PayPal',amount,'Transfer In','PayPal bank transfer: $42.00']);
 for(const a of ['', ' ', '()','not recorded'])assert.equal(ctx.countLegacyPayPalReviewRows([head,row(a)]),0);
 for(const a of ['$0.00',0]){const r=row(a);assert.equal(ctx.countLegacyPayPalReviewRows([head,r]),1);assert.equal(r[2],a);}
 assert.equal(updates.length,0);
});

test('active native inventory loads only from broker and disables mutations on failure',async()=>{
 const code=extract('let storageDemandToken=null;','function buildStorageCatalog(');
 for(const ok of [true,false]){
  let legacyReads=0,nativeReads=0;const message={};
  const header=['Item ID','Item','Category','Quantity','Color','Location','Status','Notes','Last Checked','Updated At','Photo'];
  const ctx={storageLoading:false,storageShared:false,storageRows:[],storageSeed:[],storageState:{category:'',query:''},storageBrowseAll:true,storageHeaders:header,storageNativeKeys:[],storageSections:[],storageNativeRevision:'',storageNativeMode:'unknown',getStorageMode:async()=> 'firestore',accessToken:'synthetic',window:{bsscNativeStorageRequest:async()=>{nativeReads++;return ok?{source:'firestore',tag:'fixture',headers:header,rows:[Array(11).fill('')],keys:['doc'],sections:[],revision:'verified'}:{source:'firestore'}}},fetch:async()=>{legacyReads++;throw Error('legacy read forbidden')},renderStorage(){},renderModuleLoading(){},document:{getElementById:()=>message}};
  vm.createContext(ctx);vm.runInContext(extract('function acceptStorageNative(result){','async function verifyStorageWriteSource(')+'\n'+code,ctx);await ctx.loadStorage();
  assert.equal(ctx.window.BSSCOperationalSources.storage,ok?'firestore':'unavailable');assert.equal(nativeReads,1);assert.equal(legacyReads,0);assert.equal(ctx.storageShared,ok);
 }
});

test('Inventory selects only the requested scope, rechecks grants and drops stale data',async()=>{
 const code=extract('let storageDemandToken=null;','function buildStorageCatalog(');
 const calls=[];let denied=false,display=null;
 const ctx={storageState:{category:'Awards & Keepsakes',query:''},storageBrowseAll:false,accessToken:'fixture',storageRows:[],storageNativeKeys:[],storageShared:false,storageLoading:false,storageNativeMode:'unknown',renderStorage(){},renderModuleLoading(){},document:{getElementById:()=>({})},getStorageMode:async()=>'firestore',acceptStorageNative:r=>{display=r},window:{bsscNativeStorageRequest:async(action,d)=>{
 calls.push([action,d]);if(denied)throw Error('Denied');return d.cached14?{tag:d.cached14,unchanged14:true}:{tag:d.category||d.query,rows:[[d.category||d.query]],keys:['one']};
 }}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 await ctx.loadStorage(false);assert.equal(display.tag,'Awards & Keepsakes');
 ctx.storageState={category:'',query:'tickets'};await ctx.loadStorage(false);assert.equal(display.tag,'tickets');
 await ctx.loadStorage(false);assert.equal(calls[2][1].cached14,'tickets');
 assert(calls.every(([a,r])=>a==='portalStorageSelect14'&&!r.all));assert.equal(calls[0][1].query,'');assert.equal(calls[1][1].category,'');
 denied=true;await ctx.loadStorage(false);assert.equal(ctx.storageShared,false);assert.equal(ctx.storageRows.length,0);
 denied=false;await ctx.loadStorage(false);assert.equal(calls.at(-1)[1].cached14,'');
 ctx.accessToken='new';await ctx.loadStorage(false);assert.equal(calls.at(-1)[1].cached14,'');
 ctx.storageState.query='';await ctx.loadStorage(false);assert.equal(calls.length,6);
});
