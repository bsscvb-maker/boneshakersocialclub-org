import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectHistoricalBftResults} from '../bft-results-cutover.mjs';
import {reconcileHistoricalBftResults} from '../bft-results-reconciliation.mjs';
const doc=(id,sourceRow,fields)=>({id,data:{sourceRow,schemaVersion:1,referenceOnly:true,...fields}});
function input(){
 const records={Sales:[doc('s',3,{saleId:'S',dateTimeEt:'2026-10-10',activity:'Synthetic',item:'Test',grossReceived:10,processingFee:0,netReceived:10,status:'Recorded',paymentMethod:null})],
 Tickets:[doc('t',2,{raffle:'Test',ticketNumber:'0001',purchaser:'Synthetic'})],
 Payments:[doc('p',2,{raffle:'Test',purchaser:'Synthetic',ticketCount:1,recordedAmount:10})],
 Adjustments:[doc('a',2,{entryId:'A',activity:'Test',description:'',eventDate:'2026-10-10',grossReceived:10,processingFee:0,payoutCost:2,status:'Recorded'})]};
 const r=projectHistoricalBftResults({year:'2026',records,complete:true,expectedCounts:{Sales:1,Tickets:1,Payments:1,Adjustments:1}});
 const sourceTables=structuredClone(r.views);sourceTables.Sales.splice(1,0,[]);sourceTables.Sales[2].pop();
 return {year:'2026',complete:true,records,sourceTables};
}
test('exact typed reconciliation respects source-row gaps and trailing blanks',()=>{assert.deepEqual(reconcileHistoricalBftResults(input()),{year:'2026',verified:true,referenceOnly:true,counts:{Sales:1,Tickets:1,Payments:1,Adjustments:1},total:4});});
for(const [name,mutate] of [
 ['different numeric type',x=>x.sourceTables.Payments[1][3]='10'],
 ['lost leading zero',x=>x.sourceTables.Tickets[1][1]=1],
 ['changed literal',x=>x.sourceTables.Sales[2][3]='Other'],
 ['header rename',x=>x.sourceTables.Tickets[0][1]='Number'],
 ['row shifted',x=>x.sourceTables.Sales.splice(1,1)],
 ['extra source record',x=>x.sourceTables.Payments.push(['Test','Synthetic 2',1,10])],
 ['missing source collection',x=>delete x.sourceTables.Adjustments],
 ['extra source column',x=>x.sourceTables.Tickets[1].push('unexpected')],
 ['not complete',x=>x.complete=false]
])test('reject '+name,()=>{const x=input();mutate(x);assert.throws(()=>reconcileHistoricalBftResults(x));});
