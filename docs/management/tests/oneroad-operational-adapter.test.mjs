import test from 'node:test';
import assert from 'node:assert/strict';
import {eventRequest,bikeRequest,decodePilotDocument,verifyReadback,assessSyntheticQuota,createPilotRehearsal,PILOT_RESERVATION} from '../oneroad-operational-adapter.mjs';
import {BUDGET_METRICS} from '../oneroad-budget.mjs';

const now=Date.parse('2026-12-26T01:00:00.000Z'),rev='2026-12-26T00:50:00.000Z',newRev='2026-12-26T01:00:00.001Z';
const eventId='11111111-2222-4333-8444-555555555555',event={eventId,event:'Synthetic event',date:'2026-12-28',location:'Example',lead:'',status:'Planning',notes:'',updatedAt:rev,schemaVersion:1};
const bikeId='bn_'+'a'.repeat(32),bike={club:'Synthetic MC',dateLocal:'2026-12-28',dateSerial:Math.floor(Date.parse('2026-12-28')/86400000)+25569,timeText:'7 PM',location:'Example',visited:null,planToAttend:null,schemaVersion:1};
const bikeArgs={id:bikeId,record:bike,updateTime:rev,asOfDate:'2026-12-25',next:true};
const quota=()=>({synthetic:true,values:Object.fromEntries(BUDGET_METRICS.map(m=>[m.id,{value:0,observedAt:now}]))});
const identity={synthetic:true,role:'admin',uid:'synthetic-admin'};
const argsForCreate={kind:'events',record:event};
const runner=initial=>createPilotRehearsal({initial,clock:()=>now});
const runArgs=(kind,args,id='synthetic-001')=>({kind,args,id,quota:quota(),identity});
test('Event create encodes Firestore native types, stable ID and create-only precondition',()=>{
 const p=eventRequest(argsForCreate),w=p.request.body.writes[0];
 assert.equal(p.request.database,'projects/bssc-members-portal/databases/(default)');
 assert.equal(w.update.name,p.request.database+'/documents/clubEvents/'+eventId);
 assert.deepEqual(w.currentDocument,{exists:false});
 assert.deepEqual(w.update.fields.schemaVersion,{integerValue:'1'});
 assert.deepEqual(w.update.fields.updatedAt,{stringValue:rev});
 assert.equal(w.updateMask,undefined);
});
test('Event edit encodes only changed fields and previous revision',()=>{
 const p=eventRequest({kind:'events',record:{...event,status:'Completed',updatedAt:newRev},previous:event,updateTime:rev}),w=p.request.body.writes[0];
 assert.deepEqual(w.updateMask.fieldPaths,['status','updatedAt']);
 assert.deepEqual(w.currentDocument,{updateTime:rev});
 assert.deepEqual(w.update.fields.status,{stringValue:'Completed'});
 assert.equal(w.update.fields.eventId,undefined);
});
test('Event missing date, oversized record and unmapped child writes fail closed',()=>{
 assert.throws(()=>eventRequest({kind:'events',record:{...event,date:''}}),/Event date/);
 assert.throws(()=>eventRequest({kind:'events',record:{...event,notes:'x'.repeat(20000)}}),/size/);
 const child={checklistId:eventId,eventId,task:'Synthetic',owner:'',dueDate:'',status:'Open',notes:'',updatedAt:rev,schemaVersion:1};
 assert.throws(()=>eventRequest({kind:'checklist',record:child,parents:[eventId]}),/mapping/);
});
test('Bike planning patch has exactly one field and preserves attendance and nulls',()=>{
 const p=bikeRequest(bikeArgs),w=p.request.body.writes[0];
 assert.equal(w.update.name,p.request.database+'/documents/bikeNights/'+bikeId);
 assert.deepEqual(w.updateMask,{fieldPaths:['planToAttend']});
 assert.deepEqual(w.update.fields,{planToAttend:{booleanValue:true}});
 assert.deepEqual(w.currentDocument,{updateTime:rev});
 assert.equal(p.expected.visited,null);
});
test('Event create and later conditional edit round trip; duplicate cannot replay',async()=>{
 const r=runner([]),created=await r.run(runArgs('events',argsForCreate));
 assert.deepEqual(created.verified.record,event);
 assert.equal(created.rollbackBaseline,null);
 assert.equal(r.journal().length,2);
 await assert.rejects(r.run(runArgs('events',argsForCreate)),/already exists/);
 await assert.rejects(r.run(runArgs('events',argsForCreate,'synthetic-002')),/Conflict/);
 const updated={...event,notes:'Synthetic edited',updatedAt:newRev};
 const result=await r.run(runArgs('events',{kind:'events',record:updated,previous:event,updateTime:created.verified.updateTime},'synthetic-003'));
 assert.deepEqual(result.verified.record,updated);
 assert.deepEqual(result.rollbackBaseline,event);
 assert.equal(r.journal().length,4);
});
test('Bike toggle round trip and stale revision or changed baseline fail closed',async()=>{
 const r=runner([{kind:'bike',id:bikeId,record:bike,updateTime:rev}]);
 const changed=await r.run(runArgs('bike',bikeArgs));
 assert.deepEqual(changed.verified.record,{...bike,planToAttend:true});
 assert.deepEqual(changed.rollbackBaseline,bike);
 assert.deepEqual(r.snapshot('bike',bikeId).fields.visited,{nullValue:null});
 await assert.rejects(r.run(runArgs('bike',bikeArgs,'synthetic-002')),/Conflict/);
 await assert.rejects(r.run(runArgs('bike',{...bikeArgs,record:changed.verified.record,next:false},'synthetic-003')),/Conflict/);
 const toggled=await r.run(runArgs('bike',{...bikeArgs,record:changed.verified.record,updateTime:changed.verified.updateTime,next:false},'synthetic-004'));
 assert.equal(toggled.verified.record.planToAttend,false);
});
test('A non-admin, real identity or production mode cannot execute or reserve',async()=>{
 const r=runner([]);
 for(const value of [{...identity,role:'member'},{...identity,synthetic:false}]){
  await assert.rejects(r.run({...runArgs('events',argsForCreate),identity:value}),/administrator/);
 }
 await assert.rejects(r.run({...runArgs('events',argsForCreate),mode:'migration'}),/Production disabled/);
 assert.equal(r.journal().length,1);assert.equal(r.commitAttempts(),0);
});
test('Every missing, stale or cap-breaching actual metric blocks execution before reservation',async()=>{
 const r=runner([]);
 for(const metric of BUDGET_METRICS){
  for(const issue of ['missing','stale','cap']){
   const q=quota();
   if(issue==='missing')delete q.values[metric.id];
   if(issue==='stale')q.values[metric.id].observedAt=now-25*3600000;
   if(issue==='cap')q.values[metric.id].value=metric.limit-PILOT_RESERVATION[metric.id];
   await assert.rejects(r.run({...runArgs('events',argsForCreate),quota:q}),/HOLD/);
  }
 }
 assert.equal(r.journal().length,1);assert.equal(r.commitAttempts(),0);
});
test('Freshness includes provider quota day/month and cannot accept a future sample',()=>{
 const q=quota();q.values.reads.observedAt=now+1;assert.throws(()=>assessSyntheticQuota(q,now),/HOLD/);
 const monthBoundary=Date.parse('2027-01-01T08:01:00Z'),p=quota();
 for(const sample of Object.values(p.values))sample.observedAt=monthBoundary;
 p.values.egress.observedAt=monthBoundary-120000;
 assert.throws(()=>assessSyntheticQuota(p,monthBoundary),/HOLD/);
});
test('Ambiguous commit response freezes the runner, keeps reservation and does not replay',async()=>{
 const r=runner([]);
 await assert.rejects(r.run({...runArgs('events',argsForCreate),failure:'lost-response'}),/uncertain/);
 assert.equal(r.isHeld(),true);assert.equal(r.commitAttempts(),1);assert.equal(r.journal().length,2);
 assert.ok(r.snapshot('events',eventId));
 await assert.rejects(r.run(runArgs('events',argsForCreate,'synthetic-002')),/ambiguous/);
 assert.equal(r.commitAttempts(),1);
});
test('Readback mismatch after a commit freezes all further pilot operations',async()=>{
 const r=runner([]);
 await assert.rejects(r.run({...runArgs('events',argsForCreate),failure:'readback-mismatch'}),/mismatch/);
 assert.equal(r.isHeld(),true);assert.equal(r.journal().length,2);
 await assert.rejects(r.run(runArgs('events',argsForCreate,'synthetic-002')),/ambiguous/);
});
test('Readback rejects wrong document, wrong revision, malformed field or unexpected fields',()=>{
 const p=eventRequest(argsForCreate),doc={...p.request.body.writes[0].update,updateTime:newRev},commit={writeResults:[{updateTime:newRev}]};
 assert.deepEqual(verifyReadback(p,commit,doc).record,event);
 assert.throws(()=>verifyReadback(p,commit,{...doc,name:'wrong'}),/wrong document/);
 assert.throws(()=>verifyReadback(p,commit,{...doc,updateTime:rev}),/mismatch/);
 assert.throws(()=>verifyReadback(p,commit,{...doc,fields:{...doc.fields,schemaVersion:{integerValue:'1',stringValue:'1'}}}),/Malformed/);
 assert.throws(()=>verifyReadback(p,commit,{...doc,fields:{...doc.fields,extra:{stringValue:'extra'}}}),/mismatch/);
 assert.throws(()=>verifyReadback(p,{},doc),/uncertain/);
 assert.throws(()=>decodePilotDocument({...doc,fields:{schemaVersion:{doubleValue:1}}},p.name),/Unsupported/);
});

test('Rollback restores exact event baseline and uses a separate reservation',async()=>{
 const r=runner([{kind:'events',id:eventId,record:event,updateTime:rev}]);
 const updated={...event,status:'Completed',notes:'changed',updatedAt:newRev};
 await r.run(runArgs('events',{kind:'events',record:updated,previous:event,updateTime:rev},'synthetic-forward'));
 const result=await r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota()});
 assert.deepEqual(result.verified.record,event);
 assert.equal(result.removedSyntheticCreate,false);
 assert.equal(r.journal().length,3);assert.equal(r.commitAttempts(),2);
 await assert.rejects(r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback-2',identity,quota:quota()}),/No eligible/);
});
test('Bike rollback restores original null flag and does not touch visited',async()=>{
 const r=runner([{kind:'bike',id:bikeId,record:bike,updateTime:rev}]);
 await r.run(runArgs('bike',bikeArgs,'synthetic-forward'));
 const result=await r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota()});
 assert.deepEqual(result.verified.record,bike);
 assert.deepEqual(r.snapshot('bike',bikeId).fields.planToAttend,{nullValue:null});
 assert.deepEqual(r.snapshot('bike',bikeId).fields.visited,{nullValue:null});
});
test('Only explicit synthetic create cleanup uses an independent delete reservation',async()=>{
 const r=runner([]);await r.run(runArgs('events',argsForCreate,'synthetic-forward'));
 const input={originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota()};
 await assert.rejects(r.rollback(input),/confirmation required/);
 const q=quota();q.values.deletes.value=BUDGET_METRICS.find(m=>m.id==='deletes').limit-1;
 await assert.rejects(r.rollback({...input,confirmSyntheticDeletion:true,quota:q}),/HOLD/);
 assert.ok(r.snapshot('events',eventId));
 const result=await r.rollback({...input,confirmSyntheticDeletion:true});
 assert.equal(result.removedSyntheticCreate,true);assert.equal(r.snapshot('events',eventId),null);
 const reservation=r.journal().at(-1);assert.equal(reservation[4],0);assert.equal(reservation[5],1);
});
test('Rollback denies member, anonymous, arbitrary checkpoint and production mode',async()=>{
 const r=runner([]);await r.run(runArgs('events',argsForCreate,'synthetic-forward'));
 const input={originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota(),confirmSyntheticDeletion:true};
 await assert.rejects(r.rollback({...input,identity:null}),/administrator/);
 await assert.rejects(r.rollback({...input,identity:{...identity,role:'member'}}),/administrator/);
 await assert.rejects(r.rollback({...input,originalId:'forged-checkpoint'}),/No eligible/);
 await assert.rejects(r.rollback({...input,mode:'migration'}),/Production disabled/);
 assert.equal(r.commitAttempts(),1);
});
test('Rollback cannot erase a later change, even when requested by authorized administrator',async()=>{
 const r=runner([{kind:'bike',id:bikeId,record:bike,updateTime:rev}]);
 const first=await r.run(runArgs('bike',bikeArgs,'synthetic-forward'));
 const later=await r.run(runArgs('bike',{...bikeArgs,record:first.verified.record,updateTime:first.verified.updateTime,next:false},'synthetic-later'));
 await assert.rejects(r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota()}),/newer change/);
 assert.deepEqual(decodePilotDocument(r.snapshot('bike',bikeId),bikeRequest(bikeArgs).name),later.verified);
 assert.equal(r.commitAttempts(),2);
});
test('Unknown forward or rollback outcome freezes retry and preserves reservations',async()=>{
 const r=runner([{kind:'bike',id:bikeId,record:bike,updateTime:rev}]);
 await r.run(runArgs('bike',bikeArgs,'synthetic-forward'));
 await assert.rejects(r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota(),failure:'lost-response'}),/uncertain/);
 assert.ok(r.isHeld());assert.equal(r.journal().length,3);
 await assert.rejects(r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback-2',identity,quota:quota()}),/ambiguous/);
 const ambiguous=runner([]);await assert.rejects(ambiguous.run({...runArgs('events',argsForCreate,'synthetic-forward'),failure:'lost-response'}),/uncertain/);
 await assert.rejects(ambiguous.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:quota(),confirmSyntheticDeletion:true}),/ambiguous/);
});
test('Missing storage or egress blocks rollback before a new reservation',async()=>{
 const r=runner([{kind:'bike',id:bikeId,record:bike,updateTime:rev}]);
 await r.run(runArgs('bike',bikeArgs,'synthetic-forward'));
 for(const k of ['storage','egress']){
  const q=quota();delete q.values[k];
  await assert.rejects(r.rollback({originalId:'synthetic-forward',id:'synthetic-rollback',identity,quota:q}),/HOLD/);
 }
 assert.equal(r.journal().length,2);assert.equal(r.commitAttempts(),1);
});
