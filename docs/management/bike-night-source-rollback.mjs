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
 const frozenCount=dataRows(frozen.values).length;
 if(frozenCount>docs.length||dataRows(frozen.values.slice(0,frozenCount+1)).length!==frozenCount)fail('archive row count or contiguous order differs.');
 if(frozen.formulas.slice(1,frozenCount+1).some(r=>!r[3]||!r[4]))fail('Month/Day formulas missing in archived rows.');
 if(docs.length>219)fail('legacy annual sheet capacity exceeded; export and verify each year before reopening.');
 const newRows=deriveBikeNightViews(docs.map(d=>d.record),{today,formatted:false}).raw.map(pad);
 // Preserve all existing fields and formulas; permit added rows only where
 // archived editable cells were blank. If capacity/formulas are missing,
 // require an exact native template expansion before any restore.
 const expectedFormulas=frozen.formulas.map(r=>r.slice());
 const formulaWrites=[];
 for(let i=frozenCount+1;i<=docs.length;i++){
  if(i<frozen.values.length&&EDITABLE.some(c=>frozen.values[i][c]!==''))fail('archive row reserved by another writer.');
  if(!expectedFormulas[i])expectedFormulas[i]=Array(8).fill('');
  const row=expectedFormulas[i];
  if(!row[3]||!row[4]){
   // Generate canonical compatible month/day formulas for new rows only.
   const left='=IF(B'+(i+1)+'="","",TEXT(B'+(i+1)+',"mmmm"))',right='=IF(B'+(i+1)+'="","",TEXT(B'+(i+1)+',"dddd"))';
   if(!row[3]){row[3]=left;formulaWrites.push({row:i+1,column:4,formula:left});}
   if(!row[4]){row[4]=right;formulaWrites.push({row:i+1,column:5,formula:right});}
  }
 }
 const payload=newRows.slice(1).map(r=>({left:r.slice(0,3),right:r.slice(5,8)}));
 // A:C/F:H replace editable data only. Additional Month/Day formulas and
 // rows are explicit in the plan; the restore executor must verify them.
 return {rowCount:docs.length,payload,expected:newRows,formulaSnapshot:expectedFormulas,emptyTail:editable(frozen.values.slice(docs.length+1)),appendRows:Math.max(0,docs.length+1-frozen.values.length),formulaWrites};
}

export function verifyBikeSourceRollback(plan,readback){
 const actual=archive(readback);
 if(actual.values.length!==plan.formulaSnapshot.length||!same(actual.formulas,plan.formulaSnapshot)||!same(actual.values.slice(0,plan.rowCount+1),plan.expected)||!same(editable(actual.values.slice(plan.rowCount+1)),plan.emptyTail))fail('Bike Nights restoration readback differs; do not reopen Sheets.');
 return {verified:true,rows:plan.rowCount};
}

// Multi-year rollback export manifest. The protected annual archive for EACH
// year must be materialized successfully by an owner-only restore executor,
// and full typed record+stable-ID readback must pass before any legacy reopen.
// This manifest never activates a sheet or mixes archived years into one view.
export function planBikeAnnualExport({currentFirestore,order}){
 const documents=orderBikeDocuments(currentFirestore,order),years={};
 for(const doc of documents){
  const year=doc.record.dateLocal.slice(0,4);
  if(!/^20[0-9]{2}$/.test(year))fail('unsupported annual export year.');
  (years[year]??=[]).push(doc);
 }
 const result=Object.entries(years).sort(([a],[b])=>a.localeCompare(b)).map(([year,docs])=>{
  if(docs.length>219)fail('annual export exceeds existing workbook capacity.');
  return {year,ids:docs.map(d=>d.id),records:docs.map(d=>({id:d.id,record:d.record})),values:deriveBikeNightViews(docs.map(d=>d.record),{today:year+'-12-31',formatted:false}).raw.map(pad)};
 });
 if(result.reduce((a,y)=>a+y.ids.length,0)!==order.length)fail('annual export count differs.');
 return {source:'hold',total:order.length,years:result};
}
export function verifyBikeAnnualExport(plan,readback){
 if(!Array.isArray(readback)||readback.length!==plan.years.length||!same(readback,plan.years))fail('annual record or stable-ID export differs; do not reopen Sheets.');
 return {verified:true,restored:plan.total,years:plan.years.map(y=>y.year),source:'hold'};
}
