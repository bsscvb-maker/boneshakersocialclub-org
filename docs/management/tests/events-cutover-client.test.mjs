import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventsCutoverClient} from '../events-cutover-client.mjs';
const tab='Club Events',kind='events',headers=['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],row=['event-001','Synthetic event','2026-12-31','Venue','','Planning','','2026-12-25'],rev='2026-12-26T01:23:00Z',uuid='2c6a118b-95d3-4a2d-8e59-53ed68a36cbf';
function make({mode='firestore',write=true,read=true,failList=false,failSave=false,wrongRecord=false}={}){
 const calls=[];let source=mode;
 const rights={events:{read,write},assignments:{read,write},checklist:{read,write}};
 const c=createEventsCutoverClient({
  uuid:()=>uuid,
  request:async(action,data)=>{calls.push([action,data]);if(action==='portalEventsStatus')return {ok:true,source,rights};
   if(action==='portalEventsList'){if(failList)throw Error('provider offline');return {ok:true,source,kind,headers,records:[{id:row[0],revision:rev,values:row.slice()}]};}
   if(failSave)throw Error('provider unavailable');return {ok:true,source,kind,record:{id:wrongRecord?'wrong':data.id,revision:'2026-12-26T01:24:00Z',values:[data.id,...data.values,'2026-12-26T01:24:00Z']}};
  },
  legacyRead:async t=>{calls.push(['legacy-read',t]);return [headers.slice(),row.slice()]},
  legacySave:async(t,p)=>{calls.push(['legacy-save',t,p]);return p.row}
 });
 return {c,calls,setMode:v=>source=v};
}
test('authoritative Firestore mode loads all fields and stable revision; no Sheet call',async()=>{
 const {c,calls}=make();assert.deepEqual(await c.load(tab),[headers,row]);
 const update=row.slice();update[5]='Scheduled';const saved=await c.save(tab,{original:row,row:update});
 assert.equal(saved[5],'Scheduled');const data=calls.find(v=>v[0]==='portalEventsSave')[1];assert.equal(data.expectedRevision,rev);assert.equal(data.id,row[0]);assert.equal(data.requestId,uuid);assert.ok(!calls.some(v=>v[0].startsWith('legacy')));
});
test('legacy source only when explicitly returned by trusted broker',async()=>{
 const {c,calls}=make({mode:'sheets'});await c.load(tab);await c.save(tab,{original:row,row:row.slice()});
 assert.deepEqual(calls.map(v=>v[0]),['portalEventsStatus','legacy-read','portalEventsStatus','legacy-save']);
});
test('no silent fallback on hold, provider error, or ambiguous response',async()=>{
 for(const opts of [{mode:'hold'},{failList:true}]){
  const {c,calls}=make(opts);await assert.rejects(c.load(tab));assert.ok(!calls.some(v=>v[0].startsWith('legacy')));
 }
 for(const opts of [{failSave:true},{wrongRecord:true}]){
  const {c,calls}=make(opts);await c.load(tab);await assert.rejects(c.save(tab,{original:row,row:row.slice()}));assert.equal(calls.filter(v=>v[0]==='portalEventsSave').length,1);assert.ok(!calls.some(v=>v[0].startsWith('legacy')));
 }
});
test('read-only secretary enforcement prevents save route; denied reads never use legacy fallback',async()=>{
 const f=make({write:false});await f.c.load(tab);await assert.rejects(f.c.save(tab,{original:row,row:row.slice()}),/read-only/);assert.ok(!f.calls.some(v=>v[0]==='portalEventsSave'));
 const g=make({read:false,mode:'sheets'});await assert.rejects(g.c.load(tab),/access denied/);assert.ok(!g.calls.some(v=>v[0].startsWith('legacy')));
});
test('stale open and source changes block saves; refreshed data required',async()=>{
 const f=make();await f.c.load(tab);const stale=row.slice();stale[5]='Cancelled';await assert.rejects(f.c.save(tab,{original:stale,row:row.slice()}),/changed/);
 f.setMode('sheets');await assert.rejects(f.c.save(tab,{original:row,row:row.slice()}),/source changed/);
 assert.ok(!f.calls.some(v=>v[0]==='portalEventsSave'||v[0]==='legacy-save'));
});
test('client never routes a non-Events tab; clearing session drops snapshots',async()=>{
 const f=make();await assert.rejects(f.c.load('Club Records'),/Not an Events tab/);await f.c.load(tab);f.c.clear();await assert.rejects(f.c.save(tab,{original:row,row:row.slice()}),/Load current/);
});
