// Staging-only, private comparison contract. No data, network, or write APIs.
// Source tables must be current Sheets UNFORMATTED_VALUE responses. Raw
// Firestore documents must come from the scoped broker, not a client preview.
import {projectHistoricalBftResults,BFT_RESULT_COLLECTIONS} from './bft-results-cutover.mjs';
const views=Object.keys(BFT_RESULT_COLLECTIONS);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exactKeys=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=m=>{throw Error(m)};
const scalar=v=>typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v));
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
function normalize(row,width,view){
 if(!Array.isArray(row)||row.length>width)fail('Unexpected source columns: '+view);
 return Array.from({length:width},(_,i)=>{
  const value=row[i];
  if(value===undefined||value===null)return '';
  if(!scalar(value))fail('Unexpected source cell type: '+view);
  return value;
 });
}
export function reconcileHistoricalBftResults({sourceTables,records,year,complete}){
 if(!exactKeys(sourceTables,views)||!exactKeys(records,views))fail('Missing source or target collection.');
 const expectedCounts={};
 const expected={};
 for(const view of views){
  const table=sourceTables[view];
  if(!Array.isArray(table)||!Array.isArray(table[0])||!table[0].length||table.length>1000)fail('Unverified source range: '+view);
  const width=table[0].length;
  const entries=[];
  for(let i=1;i<table.length;i++){
   const row=normalize(table[i],width,view);
   if(row.some(v=>v!==''))entries.push({sourceRow:i+1,row});
  }
  expectedCounts[view]=entries.length;
  expected[view]=entries;
 }
 const projected=projectHistoricalBftResults({year,records,complete,expectedCounts});
 for(const view of views){
  if(!same(sourceTables[view][0],projected.views[view][0]))fail('Source header mismatch: '+view);
  const ordered=[...records[view]].sort((a,b)=>a.data.sourceRow-b.data.sourceRow);
  const rows=expected[view];
  if(!rows.every((r,i)=>r.sourceRow===ordered[i].data.sourceRow&&same(r.row,projected.views[view][i+1])))
    fail('Typed source row mismatch: '+view);
 }
 // Only aggregate receipts may leave the private comparison context.
 return {year,verified:true,referenceOnly:true,counts:{...expectedCounts},total:views.reduce((sum,v)=>sum+expectedCounts[v],0)};
}
