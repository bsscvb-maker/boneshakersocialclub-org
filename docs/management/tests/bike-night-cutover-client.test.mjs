import test from 'node:test';
import assert from 'node:assert/strict';
import {createBikeNightCutoverClient} from '../bike-night-cutover-client.mjs';
const ids=Array.from({length:149},(_,i)=>'bn_'+i.toString(16).padStart(32,'0')),rev='2026-12-25T20:00:00Z',next='2026-12-25T20:01:00Z';
const rights={dashboard:{read:true,write:false},scorecard:{read:true,write:false},raw:{read:true,write:true}};
const header=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
function fixture({initial='firestore',grants=rights,malformed=false}={}){
 let source=initial;const calls=[];
 const request=async(action,payload)=>{
  calls.push([action,payload]);
  if(action==='portalBikeCutoverStatus')return {ok:true,source,rights:grants};
  if(action==='portalBikeCutoverList')return {ok:true,source,views:Object.fromEntries(payload.tabs.map(t=>[t,t==='raw'?{values:[header,...ids.map(()=>['Synthetic','12/31/2026','7 PM','December','Thursday','Place'])],records:ids.map(id=>({id,revision:rev})).slice(0,malformed?148:149)}:{values:[['summary']]}]))};
  return {ok:true,source:'firestore',record:{id:payload.id,revision:next,record:{visited:payload.value}}};
 };
 return {client:createBikeNightCutoverClient({request,uuid:()=> '2c6a118b-95d3-4a2d-8e59-53ed68a36cbf'}),calls,setSource:v=>source=v};
}
test('one combined request, stable mapped ID and revision for raw save, checkbox parsed explicitly',async()=>{
 const f=fixture();await f.client.load();assert.deepEqual(f.calls[1][1].tabs,['dashboard','scorecard','raw']);
 const r=await f.client.save({rowNumber:3,column:7,value:'TRUE'});
 assert.equal(r.source,'firestore');const p=f.calls.at(-1)[1];assert.equal(p.id,ids[1]);assert.equal(p.expectedRevision,rev);assert.equal(p.value,true);
});
test('Sheets is an explicit source, not a fallback after failed status',async()=>{
 const f=fixture({initial:'sheets'});assert.equal((await f.client.load()).source,'sheets');assert.equal((await f.client.save({rowNumber:2,column:7,value:true})).source,'sheets');
 assert(f.calls.every(([a])=>a==='portalBikeCutoverStatus'));
 f.setSource('firestore');await assert.rejects(f.client.save({rowNumber:2,column:7,value:true}),/source changed/);
});
test('source hold refuses all new operations, stale form in either direction blocked',async()=>{
 const f=fixture();await f.client.load();f.setSource('hold');await assert.rejects(f.client.save({rowNumber:2,column:7,value:true}),/no spreadsheet fallback/);
 f.setSource('sheets');await assert.rejects(f.client.save({rowNumber:2,column:7,value:true}),/Open current/);
});
test('summary-only permissions never request raw rows and cannot save',async()=>{
 const f=fixture({grants:{dashboard:{read:true,write:false},scorecard:{read:false,write:false},raw:{read:false,write:false}}});const r=await f.client.load();assert.deepEqual(f.calls[1][1].tabs,['dashboard']);assert.deepEqual(Object.keys(r.views),['dashboard']);
 await assert.rejects(f.client.save({rowNumber:2,column:7,value:true}),/write restricted/);
});
test('malformed mapping fails and cannot be used for a write',async()=>{
 const f=fixture({malformed:true});await assert.rejects(f.client.load(),/mapping unavailable/);await assert.rejects(f.client.save({rowNumber:2,column:7,value:true}),/invalid or stale/i);assert(!f.calls.some(([a])=>a==='portalBikeCutoverSave'));
});
