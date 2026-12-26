// Offline-only rehearsal for two data-copied modules. No SDK, network, credentials,
// production collection rules, or write executor. Never import into the live portal.
// The event parent mapping is verified; child collection names must be independently
// established before a production adapter can be wired.
const specs=Object.freeze({
 events:{id:'eventId',fields:['eventId','event','date','location','lead','status','notes','updatedAt'],required:['event'],statuses:['','Planning','Scheduled','Completed','Cancelled']},
 assignments:{id:'assignmentId',fields:['assignmentId','eventId','member','role','shiftStart','shiftEnd','status','hours','notes','updatedAt'],required:['eventId','member'],statuses:['','Open','Assigned','Confirmed','Completed','Cancelled']},
 checklist:{id:'checklistId',fields:['checklistId','eventId','task','owner','dueDate','status','notes','updatedAt'],required:['eventId','task'],statuses:['','Open','In progress','Completed','Cancelled']}
});
const fail=message=>{throw new Error(message)};
const validId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(value);
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const dateOnly=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const instant=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value)&&Number.isFinite(Date.parse(value));
const localShift=value=>value===''||typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)&&dateOnly(value.slice(0,10));
export const EVENT_TABS=Object.freeze({events:['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],assignments:['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],checklist:['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At']});
function eventRecord(kind,record,{newWrite=false}={}){
 const spec=specs[kind];if(!spec||!record||Object.keys(record).length!==spec.fields.length+1||record.schemaVersion!==1||spec.fields.some(f=>typeof record[f]!=='string')||!validId(record[spec.id])||spec.required.some(f=>!record[f].trim()))fail('Record schema invalid');
 if(kind!=='events'&&!validId(record.eventId))fail('Invalid parent event ID');
 for(const f of ['date','dueDate'])if(f in record&&record[f]!==''&&!dateOnly(record[f]))fail('Date invalid');
 if(kind==='assignments'){
  if(!localShift(record.shiftStart)||!localShift(record.shiftEnd)||record.shiftStart&&record.shiftEnd&&record.shiftEnd<record.shiftStart)fail('Shift invalid');
  if(record.hours!==''&&(!/^\d+(?:\.\d+)?$/.test(record.hours)||!Number.isFinite(Number(record.hours))||Number(record.hours)<0||Number(record.hours)*4%1!==0))fail('Hours invalid');
 }
 if(!instant(record.updatedAt)&&!(dateOnly(record.updatedAt)&&!newWrite))fail('Updated At invalid');
 if(newWrite&&!spec.statuses.includes(record.status))fail('Status invalid');
 return Object.fromEntries([...spec.fields.map(f=>[f,record[f]]),['schemaVersion',1]]);
}
export function normalizeEventTabs(tabs){
 const result={};
 for(const [kind,header] of Object.entries(EVENT_TABS)){
  const rows=tabs?.[kind];if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(header))fail('Source tab layout changed');
  const spec=specs[kind],seen=new Set();result[kind]=rows.slice(1).filter(row=>Array.isArray(row)&&row.some(v=>v!==''&&v!=null)).map(row=>{
   if(row.length>header.length||row.some(v=>typeof v!=='string'&&v!=null))fail('Source type changed');
   const value=eventRecord(kind,Object.fromEntries([...spec.fields.map((f,i)=>[f,row[i]??'']),['schemaVersion',1]]));
   if(seen.has(value[spec.id]))fail('Duplicate ID');seen.add(value[spec.id]);return value;
  });
 }
 const parents=new Set(result.events.map(r=>r.eventId));
 for(const r of [...result.assignments,...result.checklist])if(!parents.has(r.eventId))fail('Orphan child record');
 return result;
}
export function eventTabsFromRecords(records){
 return Object.fromEntries(Object.entries(EVENT_TABS).map(([kind,header])=>[kind,[header.slice(),...records[kind].map(r=>{const record=eventRecord(kind,r);return specs[kind].fields.map(f=>record[f]);})]]));
}
// A pure, unexecutable plan with a stable ID and Firestore-style precondition.
// For child records use only logical kinds, not an assumed deployed collection path.
export function planEventMutation({kind,record,previous=null,updateTime=null,parents=[]}){
 const spec=specs[kind],next=eventRecord(kind,record,{newWrite:true});const id=next[spec.id];
 if(kind!=='events'&&!parents.includes(next.eventId))fail('Parent event must exist');
 if(previous===null){
  if(!uuid(id)||updateTime!==null)fail('New records require a stable UUID and no previous revision');
 }else{
  const old=eventRecord(kind,previous);
  if(old[spec.id]!==id||!instant(updateTime))fail('ID or revision changed');
 }
 return Object.freeze({rehearsalOnly:true,kind,id,record:next,precondition:previous===null?{exists:false}:{updateTime}});
}
const BIKE_KEYS=['club','dateLocal','dateSerial','timeText','location','visited','planToAttend','schemaVersion'];
export function planBikeToggle({id,record,updateTime,asOfDate,next}){
 if(!/^bn_[0-9a-f]{32}$/.test(id)||!instant(updateTime)||!dateOnly(asOfDate)||typeof next!=='boolean'||!record||Object.keys(record).length!==BIKE_KEYS.length||BIKE_KEYS.some(k=>!Object.hasOwn(record,k))||record.schemaVersion!==1||!dateOnly(record.dateLocal)||!Number.isSafeInteger(record.dateSerial)||!['club','timeText','location'].every(k=>typeof record[k]==='string')||![true,false,null].includes(record.visited)||![true,false,null].includes(record.planToAttend))fail('Bike Night record invalid');
 if(new Date((record.dateSerial-25569)*86400000).toISOString().slice(0,10)!==record.dateLocal||record.dateLocal<asOfDate)fail('Past or inconsistent event date');
 if(next===(record.planToAttend===true))fail('No state change');
 return Object.freeze({rehearsalOnly:true,kind:'bike',id,record:{...record,planToAttend:next},fieldMask:['planToAttend'],precondition:{updateTime}});
}
// A deliberately isolated local simulation. No network call can be made here.
export function simulateConditionalWrite(store,plan,newUpdateTime){
 if(!(store instanceof Map)||!plan?.rehearsalOnly||!instant(newUpdateTime))fail('Rehearsal inputs invalid');
 const key=plan.kind+':'+plan.id,old=store.get(key);
 if(plan.precondition.exists===false?!!old:!old||old.updateTime!==plan.precondition.updateTime)fail('Conflict; refresh rather than retry');
 if(plan.kind==='bike'&&JSON.stringify({...old.record,planToAttend:plan.record.planToAttend})!==JSON.stringify(plan.record))fail('Bike planning toggle changed other fields');
 const saved={record:structuredClone(plan.record),updateTime:newUpdateTime};store.set(key,saved);
 return structuredClone(saved);
}
