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
function mockTracker(reads){
 const posted=[],notices=[];
 const state={ready:true,busy:false,tasks:structuredClone(fixture),baseline:JSON.stringify(fixture),ENDPOINT:'https://example.invalid',Date,URLSearchParams,AbortSignal,read:async()=>structuredClone(reads.shift()),fetch:async(...args)=>{posted.push(args);return {ok:true}},lock(){},note:(...args)=>notices.push(args),$:()=>({}),render(){}};
 vm.createContext(state);vm.runInContext(signature+'\n'+persist,state);
 return {state,posted,notices};
}
test('actual task tracker refuses stale source before any write',async()=>{
 const m=mockTracker([[{...fixture[0],owner:'changed externally'}]]);
 assert.equal(await m.state.persist(fixture),false);assert.equal(m.posted.length,0);
});
test('actual task tracker posts only once and verifies a changed known field',async()=>{
 const next=[{...fixture[0],text:'Updated'}];const m=mockTracker([fixture,next]);
 assert.equal(await m.state.persist(next),true);assert.equal(m.posted.length,1);
});
test('cutover readiness audit detects fields omitted by current tracker signature',()=>{
 const m=mockTracker([]),changed=[{...fixture[0],owner:'different'}];
 // Current deployed signature intentionally covers only five fields. This is a
 // regression-risk discovery, not acceptance of the real backend or a cutover.
 assert.equal(m.state.taskSignature(fixture),m.state.taskSignature(changed));
 assert.equal(reconcile(fixture.map(({id,...fields})=>({id,fields})),changed.map(({id,...fields})=>({id,fields}))).exact,false);
});
