/** Private OneRoad table snapshots for Firestore. No live provider access or credentials here. */
import {createHash} from 'node:crypto';
export const FORMAT='oneroad-journal-v1';
export const COLLECTION='oneRoadJournalV1';
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const utf8=s=>Buffer.byteLength(s,'utf8');
const MAX_BYTES=400_000;
const isCell=v=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
export function normalizeRows(input,width){
  if(!Number.isSafeInteger(width)||width<1||width>256||!Array.isArray(input))throw Error('Invalid table');
  return input.map(row=>{
    if(!Array.isArray(row)||row.length>width||row.some(v=>!isCell(v)))throw Error('Invalid table cell or width');
    // Keep explicit blanks and row positions. The Sheets API omits trailing blanks.
    return Array.from({length:width},(_,i)=>i<row.length&&row[i]!==null?row[i]:'');
  });
}
export function snapshotPlan({key,width,rows,formulaRows=rows,maxBytes=MAX_BYTES}){
  if(typeof key!=='string'||!/^[a-z][a-z0-9-]{1,75}$/.test(key)||!Number.isSafeInteger(maxBytes)||maxBytes<64||maxBytes>MAX_BYTES)throw Error('Invalid snapshot parameters');
  const values=normalizeRows(rows,width),formulas=normalizeRows(formulaRows,width);
  if(values.length!==formulas.length)throw Error('Values/formula row count drift');
  const hash=digest(JSON.stringify({width,values,formulas}));
  const parts=[]; let start=0,group=[];
  const serialize=p=>JSON.stringify(p);
  function flush(){if(!group.length)return;const data=serialize(group);parts.push({id:`${key}-${hash.slice(0,24)}-${parts.length.toString().padStart(3,'0')}`,data,sha256:digest(data),start,rowCount:group.length});start+=group.length;group=[];}
  for(let i=0;i<values.length;i++){
    const pair=[values[i],formulas[i]];
    if(utf8(serialize([pair]))>maxBytes)throw Error('Individual row exceeds safe Firestore document size');
    if(group.length&&utf8(serialize([...group,pair]))>maxBytes)flush();
    group.push(pair);
  }
  flush();
  if(parts.length>80||parts.reduce((n,p)=>n+utf8(p.data),0)>7_000_000)throw Error('Snapshot exceeds safe atomic import budget');
  return {manifest:{format:FORMAT,key,width,rowCount:values.length,sha256:hash,partIds:parts.map(p=>p.id)},parts};
}
export function recoverSnapshot(manifest,parts){
  if(!manifest||manifest.format!==FORMAT||!Array.isArray(manifest.partIds)||!Array.isArray(parts)||parts.length!==manifest.partIds.length||new Set(manifest.partIds).size!==manifest.partIds.length)throw Error('Invalid manifest');
  let next=0;const values=[],formulas=[];
  for(let i=0;i<parts.length;i++){
    const p=parts[i];if(!p||p.id!==manifest.partIds[i]||p.start!==next||!Number.isSafeInteger(p.rowCount)||p.rowCount<1||typeof p.data!=='string'||utf8(p.data)>MAX_BYTES||digest(p.data)!==p.sha256)throw Error('Snapshot part missing, reordered, or corrupted');
    const rows=JSON.parse(p.data);if(!Array.isArray(rows)||rows.length!==p.rowCount||rows.some(r=>!Array.isArray(r)||r.length!==2))throw Error('Invalid snapshot part rows');
    for(const [v,f] of rows){values.push(v);formulas.push(f)}next+=p.rowCount;
  }
  if(next!==manifest.rowCount)throw Error('Snapshot row count mismatch');
  const rebuilt=snapshotPlan({key:manifest.key,width:manifest.width,rows:values,formulaRows:formulas});
  if(rebuilt.manifest.sha256!==manifest.sha256)throw Error('Snapshot digest mismatch');
  return {values:normalizeRows(values,manifest.width),formulas:normalizeRows(formulas,manifest.width)};
}
// Initial seeding is create-only. A conflicting destination is never overwritten.
export async function importSnapshot(store,plan,{apply=false}={}){
  const existing=await store.get(plan.manifest.key);
  if(existing){
    if(existing.sha256!==plan.manifest.sha256)throw Error('Destination changed: refusing overwrite');
    const parts=await Promise.all(existing.partIds.map(id=>store.get(id)));
    recoverSnapshot(existing,parts);
    return {status:'already-verified',rows:existing.rowCount,writes:0};
  }
  if(!apply)return {status:'ready',rows:plan.manifest.rowCount,writes:0,wouldWrite:plan.parts.length+1};
  // Store adapter must support an atomic, create-only commit for all entries.
  await store.createAtomically([{id:plan.manifest.key,...plan.manifest},...plan.parts]);
  const manifest=await store.get(plan.manifest.key);
  if(!manifest||manifest.sha256!==plan.manifest.sha256)throw Error('Manifest readback failed');
  const parts=await Promise.all(manifest.partIds.map(id=>store.get(id)));
  recoverSnapshot(manifest,parts);
  return {status:'verified',rows:manifest.rowCount,writes:parts.length+1};
}
