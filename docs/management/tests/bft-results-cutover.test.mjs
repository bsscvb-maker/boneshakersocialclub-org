import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectHistoricalBftResults,createBftResultsCutoverClient,BFT_RESULT_COLLECTIONS,BFT_2026_ACCEPTANCE_COUNTS} from '../bft-results-cutover.mjs';
const doc=(id,sourceRow,fields)=>({id,data:{sourceRow,referenceOnly:true,schemaVersion:1,...fields}});
const sale={saleId:'synthetic-sale',dateTimeEt:'2026-10-10',activity:'Synthetic',item:'Sample',grossReceived:25,processingFee:1,netReceived:24,status:'Recorded',paymentMethod:'Test'};
const input=()=>({year:'2026',complete:true,expectedCounts:{Sales:2,Tickets:1,Payments:1,Adjustments:1},records:{
  Sales:[doc('s2',3,{...sale,saleId:'second'}),doc('s1',2,sale)],
  Tickets:[doc('t1',2,{raffle:'Test',ticketNumber:'0001',purchaser:'Synthetic'})],
  Payments:[doc('p1',2,{raffle:'Test',purchaser:'Synthetic',ticketCount:1,recordedAmount:25})],
  Adjustments:[doc('a1',2,{entryId:'synthetic-adjustment',activity:'Test',description:null,eventDate:'2026-10-10',grossReceived:10,processingFee:0,payoutCost:2,status:'Recorded'})]
}});
test('verified collections and expected 2026 reference counts',()=>{assert.equal(Object.values(BFT_2026_ACCEPTANCE_COUNTS).reduce((a,b)=>a+b,0),347);assert.equal(Object.keys(BFT_RESULT_COLLECTIONS).length,4);});
test('typed rows preserve original column order, leading zeroes, blanks, and source order',()=>{const r=projectHistoricalBftResults(input());assert.equal(r.views.Sales[1][0],'synthetic-sale');assert.equal(r.views.Sales[1][6],24);assert.equal(r.views.Tickets[1][1],'0001');assert.equal(r.views.Adjustments[1][2],'');assert.equal(r.referenceOnly,true);assert.deepEqual(Object.keys(r.views),['Sales','Tickets','Payments','Adjustments']);});
for(const [name,mutate] of [
  ['partial query',x=>x.complete=false],
  ['wrong year',x=>x.year='2027'],
  ['missing record',x=>x.records.Sales.pop()],
  ['duplicate ID',x=>x.records.Sales[1].id='s2'],
  ['duplicate source row',x=>x.records.Sales[1].data.sourceRow=3],
  ['non-reference transaction',x=>x.records.Sales[0].data.referenceOnly=false],
  ['unsupported schema',x=>x.records.Sales[0].data.schemaVersion=2],
  ['missing field',x=>delete x.records.Sales[0].data.status],
  ['unexpected field',x=>x.records.Sales[0].data.unexpected='private'],
  ['malformed scalar',x=>x.records.Sales[0].data.netReceived=Infinity],
  ['invalid manifest',x=>x.expectedCounts.Sales=1000]
])test('reject '+name,()=>{const x=input();mutate(x);assert.throws(()=>projectHistoricalBftResults(x));});
const response=()=>({ok:true,source:'firestore',...projectHistoricalBftResults(input())});
function client(status,list=response()) {const calls=[];return {calls,api:createBftResultsCutoverClient({request:async(action,body)=>{calls.push([action,body]);return action==='portalBftResultsStatus'?status:list;}})};}
test('explicit Sheets authority does not call Firestore',async()=>{const c=client({ok:true,read:true,source:'sheets'});assert.deepEqual(await c.api.load('2026'),{source:'sheets'});assert.equal(c.calls.length,1);});
test('authorized Firestore returns only projected rows',async()=>{const c=client({ok:true,read:true,source:'firestore'});const r=await c.api.load('2026');assert.equal(r.referenceOnly,true);assert.equal(r.views.Tickets.length,2);assert.equal(c.calls.length,2);});
test('denied or hold does not issue list call',async()=>{for(const s of [{ok:true,read:false,source:'firestore'},{ok:true,read:true,source:'hold'}]){const c=client(s);await assert.rejects(c.api.load('2026'));assert.equal(c.calls.length,1);}});
test('malformed or wrong-source responses fail closed',async()=>{for(const bad of [{...response(),source:'sheets'},{...response(),referenceOnly:false},{...response(),year:'2027'},{...response(),counts:{Sales:2,Tickets:2,Payments:1,Adjustments:1}},{...response(),views:{...response().views,Sales:[['bad']]}}]){const c=client({ok:true,read:true,source:'firestore'},bad);await assert.rejects(c.api.load('2026'));assert.equal(c.calls.length,2);}});
test('2027 rejects even valid nonempty historical rows',async()=>{const c=client({ok:true,read:true,source:'firestore'},{...response(),year:'2027'});await assert.rejects(c.api.load('2027'));});
