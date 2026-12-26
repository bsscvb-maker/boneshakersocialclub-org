import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventsCutoverWiring,isEventRange,isEventWrite} from '../events-cutover-wiring.mjs';
const book='synthetic-book',tab='Club Events',range="'Club Events'!A1:H2000",single="'Club Events'!A2:H2",record=['event-001','Synthetic event','2026-12-31','Venue','','Planning','','2026-12-25'],headers=['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'];
const url=(r,append=false)=>'https://sheets.googleapis.com/v4/spreadsheets/'+book+'/values/'+encodeURIComponent(r)+(append?':append':'')+'?valueInputOption=RAW';
const options=(row,method='PUT')=>({method,body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
const uuid='2c6a118b-95d3-4a2d-8e59-53ed68a36cbf',rev='2026-12-26T01:23:00Z';
function fixture(mode='firestore'){
 let source=mode;const calls=[],rights=Object.fromEntries(['events','assignments','checklist'].map(k=>[k,{read:true,write:true}]));
 const w=createEventsCutoverWiring({book,uuid:()=>uuid,request:async (a,data)=>{
   calls.push([a,data]);if(a==='portalEventsStatus')return {ok:true,source,rights};
   if(a==='portalEventsList')return {ok:true,source,kind:data.kind,headers,records:[{id:record[0],revision:rev,values:record}]};
   return {ok:true,source,kind:data.kind,record:{id:data.id,revision:rev,values:[data.id,...data.values,'2026-12-26T01:24:00Z']}};
  },
  legacyRead:async(...args)=>{calls.push(['legacy-read',...args]);return [headers,record]},
  legacyBatch:async(r,b)=>{calls.push(['legacy-batch',r,b]);return r.map(x=>[['other',x]])},
  legacyWrite:async(...args)=>{calls.push(['legacy-write',...args]);return {legacy:true}},
  audit:(...args)=>calls.push(['audit',...args])
 });
 return {w,calls,setMode:v=>source=v};
}
test('exact Events ranges recognized; other workbooks and unrelated ranges retain legacy routes',async()=>{
 const {w,calls}=fixture();assert(isEventRange(range));assert(!isEventRange("'Club Records'!A1:I2000"));assert(isEventWrite(url(single),book));
 await w.read(range,'other');assert.equal(calls[0][0],'legacy-read');await w.batch(["'Club Records'!A1:I2000"],book);assert.equal(calls.at(-1)[0],'legacy-batch');
});
test('mixed event-center batch preserves original order and leaves unrelated data on legacy route',async()=>{
 const f=fixture(),other="'Club Records'!A1:I2000";
 const output=await f.w.batch([range,other],book);
 assert.deepEqual(output[0],[headers,record]);assert.deepEqual(output[1],[['other',other]]);
 assert.deepEqual(f.calls.filter(c=>c[0]==='legacy-batch')[0][1],[other]);assert(!f.calls.some(c=>c[0]==='legacy-read'));
});
test('edit record path uses stable ID and Firestore revision, never Sheets write, logs audit',async()=>{
 const f=fixture();assert.deepEqual(await f.w.read(single,book),[record]);
 const changed=record.slice();changed[5]='Completed';
 const r=await f.w.write(url(single),options(changed),'Updated club record',tab,1);
 assert.equal(r.values[0][5],'Completed');const req=f.calls.find(c=>c[0]==='portalEventsSave')[1];assert.equal(req.id,record[0]);assert.equal(req.expectedRevision,rev);
 assert(!f.calls.some(c=>c[0]==='legacy-write'));assert.equal(f.calls.at(-1)[0],'audit');
});
test('legacy mode keeps original request and audit path',async()=>{
 const f=fixture('sheets');await f.w.read(single,book);assert.deepEqual(await f.w.write(url(single),options(record),'Updated',tab,1),{legacy:true});
 assert.equal(f.calls.filter(c=>c[0]==='legacy-write').length,1);assert(!f.calls.some(c=>c[0]==='audit'||c[0]==='portalEventsSave'));
});
test('append and malformed/stale row requests fail closed without fallback',async()=>{
 const f=fixture();await f.w.read(range,book);const created=record.slice();created[0]=uuid;
 const result=await f.w.write(url("'Club Events'!A:H",true),options(created,'POST'),'Created',tab,1);assert.equal(result.source,'firestore');
 assert.equal(f.calls.find(c=>c[0]==='portalEventsSave')[1].expectedRevision,null);
 await assert.rejects(f.w.write(url(single),options(created)),/row changed/);
 await assert.rejects(f.w.read("'Club Events'!A1:G10",book),/Unsupported Events/);
 await assert.rejects(f.w.write(url(single),options(record,'DELETE')),/Invalid Events write request/);
 assert(!f.calls.some(c=>c[0]==='legacy-write'));
});
test('source switch while editor open refuses both data paths',async()=>{
 const f=fixture();await f.w.read(single,book);f.setMode('sheets');await assert.rejects(f.w.write(url(single),options(record)),/source changed/);
 assert(!f.calls.some(c=>c[0]==='legacy-write'||c[0]==='portalEventsSave'));
});
