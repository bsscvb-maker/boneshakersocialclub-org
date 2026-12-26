// Pure verification and restoration planning; does not read or modify Sheets
// or Firestore. Caller must hold the verified service lock, freeze all writers,
// reconcile pending journal entries and obtain a scoped current export.
import {orderBikeDocuments} from './bike-night-cutover.mjs';
import {deriveBikeNightViews} from './bike-night-views.mjs';
const HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
const EDITABLE=[0,1,2,5,6,7];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(`HOLD: ${m}`)};
const cell=v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
function grid(v,label){
 if(!Array.isArray(v)||!v.length||v.length>220||v.some(r=>!Array.isArray(r)||r.length!==8||r.some(x=>!cell(x))))fail(`invalid ${label} grid.`);
 return v;
}
function formulas(v){
 if(!Array.isArray(v)||!v.length||v.length>220||v.some(r=>!Array.isArray(r)||r.length!==8||r.some(x=>typeof x!=='string'||x!==''&&!x.startsWith('='))))fail('invalid formula snapshot.');
 return v;
}
function archive(snapshot){
 if(!snapshot||!same(snapshot.values?.[0],HEADER))fail('raw header changed.');
 const values=grid(snapshot.values,'raw'),f=formulas(snapshot.formulas);
 if(values.length!==f.length||f[0].some(Boolean)||f.slice(1).some(row=>EDITABLE.some(c=>row[c]!=='')))fail('unexpected formula in editable columns.');
 // Source formulas are verified independently from their volatile results.
 // Computed Month/Day cells must remain formula-backed for each existing row.
 return {values,formulas:f};
}
function editable(v){return v.map(row=>EDITABLE.map(c=>row[c]));}
function dataRows(v){return v.slice(1).filter(row=>EDITABLE.some(c=>row[c]!==''));}
function pad(row){return Array.from({length:8},(_,i)=>row[i]??'');}
export function planBikeSourceRollback({frozenArchive,currentArchive,currentFirestore,order,today}){
 const frozen=archive(frozenArchive),current=archive(currentArchive);
 if(!same(frozen.formulas,current.formulas)||!same(editable(frozen.values),editable(current.values)))fail('protected Bike Nights archive diverged.');
 const docs=orderBikeDocuments(currentFirestore,order);
 if(dataRows(frozen.values).length!==docs.length||frozen.values.length<docs.length+1||dataRows(frozen.values.slice(0,docs.length+1)).length!==docs.length)fail('archive row count, contiguous order or capacity differs.');
 if(frozen.formulas.slice(1,docs.length+1).some(r=>!r[3]||!r[4]))fail('Month/Day formulas missing in archived rows.');
 const newRows=deriveBikeNightViews(docs.map(d=>d.record),{today,formatted:false}).raw.map(pad);
 const payload=newRows.slice(1).map(r=>({left:r.slice(0,3),right:r.slice(5,8)}));
 // Only A:C and F:H are ever replaced. D:E formula and any trailing
 // formatting/validation remain untouched; no whole-tab replace or clear.
 return {rowCount:docs.length,payload,expected:newRows,formulaSnapshot:frozen.formulas,emptyTail:editable(frozen.values.slice(docs.length+1))};
}
export function verifyBikeSourceRollback(plan,readback){
 const actual=archive(readback);
 if(actual.values.length!==plan.formulaSnapshot.length||!same(actual.formulas,plan.formulaSnapshot)||!same(actual.values.slice(0,plan.rowCount+1),plan.expected)||!same(editable(actual.values.slice(plan.rowCount+1)),plan.emptyTail))fail('Bike Nights restoration readback differs; do not reopen Sheets.');
 return {verified:true,rows:plan.rowCount};
}
