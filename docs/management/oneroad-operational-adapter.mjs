// Draft-only: REST request/response contract and isolated operational rehearsal.
// Never import into a live portal or attach a real transport. No network, auth
// credentials, production journal, deployment, or rule changes in this module.
import {planEventMutation,planBikeToggle} from './oneroad-cutover-rehearsal.mjs';
import {BUDGET_METRICS,LEDGER_HEADER,assessBudget,budgetDay,budgetForDay,parseLedger,reserveBeforeRun} from './oneroad-budget.mjs';

const ROOT='projects/bssc-members-portal/databases/(default)';
const collections=Object.freeze({events:'clubEvents',bike:'bikeNights'});
const fail=message=>{throw Error(message)};
const own=(o,k)=>Object.hasOwn(o,k);
const revision=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v)&&Number.isFinite(Date.parse(v));
const same=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>own(b,k)&&a[k]===b[k]);
const safeName=(kind,id)=>{
 if(!own(collections,kind))fail('Child collection mapping is not independently verified');
 if(typeof id!=='string'||!/^[-A-Za-z0-9_]{1,120}$/.test(id)||kind==='bike'&&!/^bn_[0-9a-f]{32}$/.test(id))fail('Unsafe document identity');
 return ROOT+'/documents/'+collections[kind]+'/'+id;
};
function encode(value){
 if(value===null)return {nullValue:null};
 if(typeof value==='string')return {stringValue:value};
 if(typeof value==='boolean')return {booleanValue:value};
 if(Number.isSafeInteger(value))return {integerValue:String(value)};
 fail('Unsupported Firestore field type');
}
function decode(value){
 if(!value||Object.keys(value).length!==1)fail('Malformed Firestore field');
 if(own(value,'nullValue')&&value.nullValue===null)return null;
 if(own(value,'stringValue')&&typeof value.stringValue==='string')return value.stringValue;
 if(own(value,'booleanValue')&&typeof value.booleanValue==='boolean')return value.booleanValue;
 if(own(value,'integerValue')&&typeof value.integerValue==='string'&&/^-?(0|[1-9]\d*)$/.test(value.integerValue)&&Number.isSafeInteger(Number(value.integerValue)))return Number(value.integerValue);
 fail('Unsupported Firestore response field');
}
const fields=record=>Object.fromEntries(Object.entries(record).map(([k,v])=>[k,encode(v)]));
function compile(plan,previous){
 const name=safeName(plan.kind,plan.id);
 const mask=plan.fieldMask??(previous?Object.keys(plan.record).filter(k=>plan.record[k]!==previous[k]):null);
 if(mask!==null&&!mask.length)fail('No state change');
 const payload=mask?Object.fromEntries(mask.map(k=>[k,plan.record[k]])):plan.record;
 const write={update:{name,fields:fields(payload)},currentDocument:plan.precondition};
 if(mask)write.updateMask={fieldPaths:mask};
 const request={database:ROOT,body:{writes:[write]}};
 // A bounded pilot prevents arbitrary record sizes; deliberately conservative
 // rehearsal reservation is not a measured billable storage or egress estimate.
 if(new TextEncoder().encode(JSON.stringify(request)).length>16*1024)fail('Pilot request exceeds safe size');
 return {request,expected:structuredClone(plan.record),previous:previous?structuredClone(previous):null,name,kind:plan.kind};
}
export function eventRequest(args){
 const plan=planEventMutation(args);
 if(plan.kind!=='events')fail('Child collection mapping is not independently verified');
 if(!plan.record.date)fail('Event date required');
 return compile(plan,args.previous??null);
}
export function bikeRequest(args){
 if(!args.record?.club?.trim()||!args.record?.location?.trim())fail('Bike Night identity incomplete');
 return compile(planBikeToggle(args),args.record);
}
export function decodePilotDocument(doc,name){
 if(!doc||doc.name!==name||!revision(doc.updateTime)||!doc.fields||typeof doc.fields!=='object'||Array.isArray(doc.fields))fail('Invalid or wrong document response');
 return {record:Object.fromEntries(Object.entries(doc.fields).map(([k,v])=>[k,decode(v)])),updateTime:doc.updateTime};
}
export function verifyReadback(prepared,commit,doc){
 if(!commit||!Array.isArray(commit.writeResults)||commit.writeResults.length!==1||!revision(commit.writeResults[0]?.updateTime))fail('Commit outcome uncertain; do not retry');
 const actual=decodePilotDocument(doc,prepared.name);
 if(actual.updateTime!==commit.writeResults[0].updateTime||!same(actual.record,prepared.expected))fail('Readback mismatch; hold for reconciliation');
 return actual;
}
export const PILOT_RESERVATION=Object.freeze({reads:3,writes:1,deletes:0,storage:64*1024,egress:1024*1024});
// EXPLICITLY synthetic quota snapshot. This tests fail-closed behavior only.
// Production provider provenance, fresh timestamps and exclusive durable locking
// must be implemented server-side before reusing these contracts.
export function assessSyntheticQuota(actual,now){
 if(actual?.synthetic!==true||!Number.isFinite(now)||!BUDGET_METRICS.every(m=>{
  const sample=actual.values?.[m.id],age=now-sample?.observedAt;
  const maxAge=m.id==='storage'?24*3600000:m.id==='egress'?3600000:15*60000;
  return Number.isSafeInteger(sample?.value)&&sample.value>=0&&Number.isFinite(age)&&age>=0&&age<=maxAge&&
   (m.period==='persistent'||(m.period==='daily'?budgetDay(sample.observedAt)===budgetDay(now):budgetDay(sample.observedAt).slice(0,7)===budgetDay(now).slice(0,7)))&&
   sample.value+PILOT_RESERVATION[m.id]<m.limit;
 }))fail('HOLD: one or more actual quota readings missing, stale, or at cap');
}
// Simulated Firestore service — no injectable real transport, no fetch or SDK.
// In-memory state is discarded after rehearsal. Exposes only cloned snapshots.
export function createPilotRehearsal({initial=[],clock=()=>Date.now()}={}){
 const db=new Map(),ledger=[LEDGER_HEADER.slice()];let busy=false,sequence=0,held=false,attempts=0;
 for(const item of initial){
  const name=safeName(item.kind,item.id);
  if(db.has(name)||!revision(item.updateTime))fail('Invalid synthetic seed');
  db.set(name,{name,fields:fields(item.record),updateTime:item.updateTime});
 }
 const read=()=>structuredClone(ledger);
 const exclusive=async fn=>{if(busy)fail('Exclusive rehearsal busy');busy=true;try{return await fn()}finally{busy=false}};
 const current=name=>structuredClone(db.get(name)??null);
 function commit(prepared){
  attempts++;
  const {update,currentDocument,updateMask}=prepared.request.body.writes[0],old=db.get(update.name);
  if(currentDocument.exists===false?!!old:!old||old.updateTime!==currentDocument.updateTime)fail('Conflict; refresh rather than retry');
  const updateTime=new Date(clock()+ ++sequence).toISOString();
  const next={name:update.name,fields:updateMask?{...old.fields,...update.fields}:update.fields,updateTime};
  db.set(update.name,structuredClone(next));return {writeResults:[{updateTime}],commitTime:updateTime};
 }
 async function run({kind,args,id,identity,quota,mode='rehearsal',failure}){
  if(mode!=='rehearsal')fail('Production disabled');
  if(held)fail('HOLD: ambiguous prior outcome; reconcile before continuing');
  if(identity?.synthetic!==true||identity?.role!=='admin'||identity?.uid!=='synthetic-admin')fail('Synthetic administrator required');
  if(!['events','bike'].includes(kind))fail('Pilot module not approved');
  const prepared=kind==='events'?eventRequest(args):bikeRequest(args);
  assessSyntheticQuota(quota,clock());
  return reserveBeforeRun({read,append:async row=>{ledger.push(structuredClone(row))},exclusive,mode,id,now:clock,values:PILOT_RESERVATION,run:()=>{
   assessSyntheticQuota(quota,clock());
   if(assessBudget(budgetForDay(parseLedger(ledger,clock()),budgetDay(clock()),'rehearsal').values,{reads:0,writes:0,deletes:0,storage:0,egress:0}).status==='hold')fail('HOLD: independent reservation stop');
   // Check complete baseline as well as revision before editing.
   const old=current(prepared.name);
   if(prepared.previous&&(!old||!same(decodePilotDocument(old,prepared.name).record,prepared.previous)))fail('Conflict; baseline differs');
   const result=commit(prepared);
   try{
    if(failure==='lost-response')fail('Commit outcome uncertain; do not retry');
    const saved=current(prepared.name);
    if(failure==='readback-mismatch')saved.fields.schemaVersion={integerValue:'9'};
    const verified=verifyReadback(prepared,result,saved);
    return {verified,rollbackBaseline:prepared.previous};
   }catch(error){held=true;throw error}
  }});
 }
 return {run,snapshot:(kind,id)=>current(safeName(kind,id)),journal:read,commitAttempts:()=>attempts,isHeld:()=>held};
}
