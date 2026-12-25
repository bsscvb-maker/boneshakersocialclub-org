/* Operational cutover data contract. Pure transformations; no network, credentials or production writes.
 * Keep inactive until the existing role broker, conditional-write and rollback acceptance tests pass. */
const BIKE_HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
const SCORE_HEADER=['CLUB','TIMES VISITED','LAST VISIT','THIS MONTH','HISTORY STATUS','NEXT BIKE NIGHT','TIME','LOCATION'];
export const EVENT_SCHEMAS=Object.freeze({
 'Club Events':['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],
 'Volunteer Assignments':['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],
 'Event Checklist':['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At']
});
const field=(x,name)=>typeof x==='string'?x:fail('Invalid '+name);
const fail=message=>{throw Error(message);};
const tx=v=>v==null?'':String(v);
const dateFromSerial=n=>{if(!Number.isSafeInteger(n))fail('Invalid date serial');const d=new Date((n-25569)*86400000);if(!Number.isFinite(+d))fail('Invalid date');return d;};
const dayString=d=>d.toISOString().slice(0,10);
const dateLocal=d=>d.getUTCMonth()+1+'/'+d.getUTCDate()+'/'+d.getUTCFullYear();
const flag=v=>v===true?'TRUE':v===false?'FALSE':'';
const fmt=(d,options)=>d.toLocaleDateString('en-US',{...options,timeZone:'UTC'});
function validBike(r){
 if(!r||r.schemaVersion!==1||typeof r.club!=='string'||!r.club.trim()||typeof r.location!=='string'||typeof r.timeText!=='string'||![true,false,null].includes(r.visited)||![true,false,null].includes(r.planToAttend)||dayString(dateFromSerial(r.dateSerial))!==r.dateLocal)fail('Invalid Bike Nights record.');
 return r;
}
export function bikeRawRows(records){
 if(!Array.isArray(records))fail('Missing Bike Nights records.');
 return [BIKE_HEADER,...records.map(record=>{
  const r=validBike(record),d=dateFromSerial(r.dateSerial);
  return [r.club,dateLocal(d),r.timeText,fmt(d,{month:'long'}),fmt(d,{weekday:'long'}),r.location,flag(r.visited),flag(r.planToAttend)];
 })];
}
export function bikeDerivedScorecard(records,today,monthlyGoal=2){
 if(!Array.isArray(records)||!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(Date.parse(today+'T00:00:00Z'))||!Number.isInteger(monthlyGoal)||monthlyGoal<=0)fail('Invalid reporting period.');
 const month=today.slice(0,7),byClub=new Map();let visits=0,planned=0,monthVisits=0,monthPlanned=0;
 records.forEach(record=>{const r=validBike(record);if(!byClub.has(r.club))byClub.set(r.club,[]);byClub.get(r.club).push(r);if(r.visited)visits++;if(r.dateLocal.startsWith(month)){if(r.visited)monthVisits++;if(r.planToAttend)monthPlanned++;}});
 const rows=[...byClub.entries()].sort((a,b)=>a[0].localeCompare(b[0],'en-US')).map(([club,nights])=>{
  const completed=nights.filter(r=>r.visited).sort((a,b)=>b.dateSerial-a.dateSerial),next=nights.filter(r=>r.dateLocal>=today).sort((a,b)=>a.dateSerial-b.dateSerial)[0];
  const plannedMonth=nights.some(r=>r.dateLocal.startsWith(month)&&r.planToAttend);if(plannedMonth)planned++;
  return [club,String(completed.length),completed.length?dateLocal(dateFromSerial(completed[0].dateSerial)):'',plannedMonth?'PLANNED':'',completed.length?'VISITED':'NEVER VISITED',next?dateLocal(dateFromSerial(next.dateSerial)):'',next?.timeText||'',next?.location||''];
 });
 const never=rows.filter(r=>r[4]==='NEVER VISITED').length;
 return {rows:[SCORE_HEADER,...rows],unique:rows.length,never,visits,plannedClubs:planned,monthVisits,monthPlanned,stillNeeded:Math.max(0,monthlyGoal-monthVisits),monthlyGoal};
}
const eventKeys=['eventId','event','date','location','lead','status','notes','updatedAt'];
const assignmentKeys=['assignmentId','eventId','member','role','shiftStart','shiftEnd','status','hours','notes','updatedAt'];
const checklistKeys=['checklistId','eventId','task','owner','dueDate','status','notes','updatedAt'];
const keysBySheet={'Club Events':eventKeys,'Volunteer Assignments':assignmentKeys,'Event Checklist':checklistKeys};
const statuses={'Club Events':['','Planning','Scheduled','Completed','Cancelled'],'Volunteer Assignments':['','Open','Assigned','Confirmed','Completed','Cancelled'],'Event Checklist':['','Open','In progress','Completed','Cancelled']};
const dateOnly=s=>s===''||/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&dayString(new Date(s+'T00:00:00Z'))===s;
export function normalizeOperationalEvent(sheet,record){
 const keys=keysBySheet[sheet];if(!keys||!record||record.schemaVersion!==1||Object.keys(record).length!==keys.length+1||!keys.every(k=>Object.hasOwn(record,k)))fail('Event record schema mismatch.');
 const result=Object.fromEntries(keys.map(k=>[k,field(record[k],k)]));
 if(!/^[A-Za-z0-9_-]{1,120}$/.test(result[keys[0]])||!statuses[sheet].includes(result.status))fail('Invalid event record status or ID.');
 if(sheet==='Club Events'&&(!result.event.trim()||!dateOnly(result.date)))fail('Invalid event.');
 if(sheet!=='Club Events'&&!/^[A-Za-z0-9_-]{1,120}$/.test(result.eventId))fail('Invalid parent event.');
 if(sheet==='Volunteer Assignments'&&(!result.member.trim()||result.hours!==''&&(!Number.isFinite(Number(result.hours))||Number(result.hours)<0)))fail('Invalid assignment.');
 if(sheet==='Event Checklist'&&(!result.task.trim()||!dateOnly(result.dueDate)))fail('Invalid checklist item.');
 if(!result.updatedAt||!Number.isFinite(Date.parse(result.updatedAt)))fail('Invalid update time.');
 if(Object.values(result).some(v=>v.length>20000))fail('Record too large.');
 return {...result,schemaVersion:1};
}
export function operationalEventRows(recordsBySheet){
 const rows={},eventIds=new Set();
 for(const [sheet,headers] of Object.entries(EVENT_SCHEMAS)){
  const records=recordsBySheet[sheet];if(!Array.isArray(records))fail('Missing '+sheet);
  const ids=new Set(),keys=keysBySheet[sheet];
  rows[sheet]=[headers,...records.map(input=>{
   const r=normalizeOperationalEvent(sheet,input);const id=r[keys[0]];
   if(ids.has(id))fail('Duplicate record ID.');ids.add(id);
   if(sheet==='Club Events')eventIds.add(r.eventId);
   else if(!eventIds.has(r.eventId))fail('Orphaned event record.');
   return keys.map(k=>r[k]);
  })];
 }
 return rows;
}
export function eventFromRow(sheet,row){
 const keys=keysBySheet[sheet];if(!keys||!Array.isArray(row)||row.length!==keys.length)fail('Invalid operational row.');
 return normalizeOperationalEvent(sheet,{...Object.fromEntries(keys.map((key,i)=>[key,tx(row[i])])),schemaVersion:1});
}
