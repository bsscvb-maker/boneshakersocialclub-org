import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBikeSourceOrder,orderBikeDocuments,bikeRights,planBikeRawEdit,verifyBikeRawEdit,renderBikeTab} from '../bike-night-cutover.mjs';
const oldRev='2026-12-25T20:00:00.000Z',newRev='2026-12-25T20:01:00.000Z';
const ids=Array.from({length:149},(_,i)=>'bn_'+i.toString(16).padStart(32,'0'));
const source=ids.map((id,i)=>({club:'Synthetic '+i,dateLocal:'2026-12-25',dateSerial:46381,timeText:'7 PM',location:'Place',visited:null,planToAttend:null,schemaVersion:1}));
// Use actual UTC-derived serial rather than guessing.
source.forEach(r=>r.dateSerial=Date.parse(r.dateLocal+'T00:00:00Z')/86400000+25569);
const target=source.map((record,i)=>({id:ids[i],revision:oldRev,record})).reverse();
const current=target.at(-1),rights=bikeRights({email:'test@example.invalid',isAdmin:true,permissions:{}},'owner');
test('exact 149-record baseline reconstructs immutable source ID order',()=>{
 const order=buildBikeSourceOrder(source,target);assert.deepEqual(order,ids);assert.deepEqual(orderBikeDocuments(target,order).map(d=>d.record),source);
 assert.throws(()=>buildBikeSourceOrder(source.slice(1),target));
 assert.throws(()=>buildBikeSourceOrder([...source.slice(0,148),source[0]],target));
 const mismatched=structuredClone(target);mismatched[0].record.club='changed';assert.throws(()=>buildBikeSourceOrder(source,mismatched));
});
test('post-cutover edits keep ID order, missing/new/duplicate documents hold',()=>{
 const changed=structuredClone(target);changed[0].record.club='renamed';
 assert.equal(orderBikeDocuments(changed,ids).at(-1).record.club,'renamed');
 assert.throws(()=>orderBikeDocuments(target.slice(1),ids));
 assert.throws(()=>orderBikeDocuments([...target.slice(1),target[1]],ids));
});
test('verified direct and scoped rights are restricted by existing grant',()=>{
 assert.equal(rights.raw.write,true);
 assert.equal(bikeRights({email:'x',isAdmin:true,permissions:{}},'read').raw.write,false);
 const restricted=bikeRights({email:'x',isAdmin:false,permissions:{bikenights:'write','bikenights/raw':'read','bikenights/dashboard':'none'}},'owner');
 assert.deepEqual(restricted.dashboard,{read:false,write:false});assert.deepEqual(restricted.raw,{read:true,write:false});
 assert.equal(bikeRights({email:'x',isAdmin:false,permissions:{bikenights:'write','bikenights/raw':'write'}},'none').raw.write,true);
 assert.equal(bikeRights({email:'x',isAdmin:false,permissions:{}},'none').raw.read,false);
 assert.equal(bikeRights(null,'owner').raw.read,false);
 assert.equal(bikeRights({email:'x',isAdmin:false,permissions:{finance:'write'}},'owner').raw.read,false);
 assert.equal(bikeRights({email:'x',isAdmin:false,permissions:{}},'owner').raw.write,false);
 assert.equal(bikeRights({email:'president@boneshakerssocialclub.com',isAdmin:false,permissions:{bikenights:'write'}},'none').raw.write,false);
});
test('planning and visited exact typed writes preserve all other fields and ID',()=>{
 for(const [column,key,value] of [[7,'visited',true],[8,'planToAttend',false]]){
 const plan=planBikeRawEdit({current,id:current.id,expectedRevision:oldRev,column,value,rights});
 assert.deepEqual(plan.write.updateMask.fieldPaths,[key]);assert.deepEqual(plan.write.update.fields,{[key]:{booleanValue:value}});
 assert.deepEqual(plan.after,{...current.record,[key]:value});assert.equal(plan.write.currentDocument.updateTime,oldRev);assert.equal(plan.reservation.writes,1);
 }
});
test('explicit blank restores null, not false',()=>{
 const d={...current,record:{...current.record,visited:false}};
 const p=planBikeRawEdit({current:d,id:d.id,expectedRevision:oldRev,column:7,value:null,rights});
 assert.deepEqual(p.write.update.fields,{visited:{nullValue:null}});
});
test('date edit updates both serial and ISO atomically; formulas cannot be edited',()=>{
 const p=planBikeRawEdit({current,id:current.id,expectedRevision:oldRev,column:2,value:'1/2/2027',rights});
 assert.deepEqual(p.write.updateMask.fieldPaths,['dateLocal','dateSerial']);assert.equal(p.after.dateLocal,'2027-01-02');assert.equal(p.after.dateSerial,Date.parse('2027-01-02T00:00:00Z')/86400000+25569);
 for(const column of [0,4,5,9])assert.throws(()=>planBikeRawEdit({current,id:current.id,expectedRevision:oldRev,column,value:'x',rights}));
 assert.throws(()=>planBikeRawEdit({current,id:current.id,expectedRevision:oldRev,column:2,value:'2/30/2027',rights}));
});
test('stale revision, wrong ID, unpermitted user, malformed flag and no-op all fail',()=>{
 const base={current,id:current.id,expectedRevision:oldRev,column:7,value:true,rights};
 for(const change of [{expectedRevision:newRev},{id:ids[1]},{rights:{raw:{read:true,write:false}}},{value:'TRUE'},{value:null}])assert.throws(()=>planBikeRawEdit({...base,...change}));
});
test('receipt and full readback must match exactly, newer/ambiguous outcomes hold',()=>{
 const p=planBikeRawEdit({current,id:current.id,expectedRevision:oldRev,column:8,value:true,rights});
 const saved={id:current.id,revision:newRev,record:p.after},receipt={writeResults:[{updateTime:newRev}]};
 assert.deepEqual(verifyBikeRawEdit(p,receipt,saved),saved);
 for(const change of [{revision:oldRev},{id:ids[1]},{record:{...p.after,visited:true}}])assert.throws(()=>verifyBikeRawEdit(p,receipt,{...saved,...change}));
 assert.throws(()=>verifyBikeRawEdit(p,{},saved));
});
test('summary-only tab cannot return hidden raw rows or revisions',()=>{
 const r=bikeRights({email:'x',isAdmin:false,permissions:{bikenights:'read','bikenights/raw':'none'}},'none');
 const result=renderBikeTab({documents:target,order:ids,tab:'dashboard',rights:r,today:'2026-12-25'});
 assert.deepEqual(Object.keys(result),['tab','values']);
 assert.throws(()=>renderBikeTab({documents:target,order:ids,tab:'raw',rights:r,today:'2026-12-25'}));
 const raw=renderBikeTab({documents:target,order:ids,tab:'raw',rights,today:'2026-12-25'});assert.equal(raw.records.length,149);assert.equal(raw.records[0].id,ids[0]);
});
