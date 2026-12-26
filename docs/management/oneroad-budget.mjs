// Free OneRoad migration reservations. Never claim these as provider-wide usage.
export const GIB=1073741824;
// Owner-approved 90% migration ceiling; Spark remains free. Independent reservation warning/stop at 60%/80%.
export const MAX_FREE_USAGE=.90;
export const ACTUAL_CAUTION_RATIO=.80;
const cap=free=>Math.floor(free*MAX_FREE_USAGE);
export const BUDGET_METRICS=Object.freeze([
 {id:'reads',label:'Document reads',limit:cap(50000),freeLimit:50000,period:'daily',bytes:false},
 {id:'writes',label:'Document writes',limit:cap(20000),freeLimit:20000,period:'daily',bytes:false},
 {id:'deletes',label:'Document deletes',limit:cap(20000),freeLimit:20000,period:'daily',bytes:false},
 {id:'storage',label:'Database storage',limit:cap(GIB),freeLimit:GIB,period:'persistent',bytes:true},
 {id:'egress',label:'Outbound data transfer',limit:cap(10*GIB),freeLimit:10*GIB,period:'monthly',bytes:true}
]);
export const LEDGER_HEADER=Object.freeze(['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind']);
export const LEDGER_MODES=Object.freeze(['migration','rehearsal']);
export const MAX_LEDGER_EVENTS=10000;
const integer=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const pacific=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
export function budgetDay(ts=Date.now()){
 const p=Object.fromEntries(pacific.formatToParts(new Date(ts)).map(({type,value})=>[type,value]));
 return p.year+'-'+p.month+'-'+p.day;
}
export function validateBudgetValues(values){
 if(!values||!BUDGET_METRICS.every(m=>integer(values[m.id])))throw Error('All five non-negative integer reservations are required');
 return Object.fromEntries(BUDGET_METRICS.map(m=>[m.id,values[m.id]]));
}
export function reserveRow(id,at,mode,values){
 if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{8,100}$/.test(id)||!Number.isFinite(at)||!Number.isFinite(new Date(at).getTime())||!LEDGER_MODES.includes(mode))throw Error('Invalid reservation identity');
 const v=validateBudgetValues(values);
 if(!Object.values(v).some(x=>x>0))throw Error('Empty reservation');
 return [id,new Date(at).toISOString(),mode,v.reads,v.writes,v.deletes,v.storage,v.egress,'reserved'];
}
export function parseLedger(rows,now=Date.now()){
 if(!Array.isArray(rows)||rows.length<1||rows.length>MAX_LEDGER_EVENTS+1||JSON.stringify(rows[0])!==JSON.stringify(LEDGER_HEADER))throw Error('Journal missing, full or schema changed');
 const ids=new Set(),events=[];
 for(const row of rows.slice(1)){
  if(!Array.isArray(row)||row.length!==9)throw Error('Incomplete journal row');
  const [id,iso,mode,reads,writes,deletes,storage,egress,kind]=row;
  const at=Date.parse(iso),values=validateBudgetValues({reads,writes,deletes,storage,egress});
  if(!Number.isFinite(at)||new Date(at).toISOString()!==iso||at>now+60000||kind!=='reserved'||ids.has(id)||JSON.stringify(reserveRow(id,at,mode,values))!==JSON.stringify(row))throw Error('Invalid or duplicate journal event');
  ids.add(id);events.push({id,at,day:budgetDay(at),mode,values});
 }
 return events.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
export function budgetForDay(events,day,mode='migration'){
 if(!LEDGER_MODES.includes(mode)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00Z'))||new Date(day+'T00:00Z').toISOString().slice(0,10)!==day)throw Error('Invalid journal day');
 const values=Object.fromEntries(BUDGET_METRICS.map(m=>[m.id,0]));
 let eventCount=0;
 for(const e of events){
  if(e.mode!==mode||e.day>day)continue;
  if(e.day===day)eventCount++;
  for(const m of BUDGET_METRICS){
   if(m.period==='daily'&&e.day!==day||m.period==='monthly'&&e.day.slice(0,7)!==day.slice(0,7))continue;
   values[m.id]+=e.values[m.id];if(!integer(values[m.id]))throw Error('Journal total overflow');
  }
 }
 return {day,values,eventCount};
}
export function budgetState(value,limit){return !integer(value)?'unknown':value>=limit*.8?'red':value>=limit*.6?'yellow':'green';}
export function budgetRemaining(value,limit){return integer(value)?Math.max(0,limit-value):null;}
export function assessBudget(values,additional){
 const used=validateBudgetValues(values),planned=validateBudgetValues(additional);
 const rows=BUDGET_METRICS.map(m=>{const total=used[m.id]+planned[m.id];if(!integer(total))throw Error('Budget overflow');return {metric:m,total,remaining:budgetRemaining(total,m.limit),state:budgetState(total,m.limit)}});
 return {status:rows.some(r=>r.state==='red')?'hold':rows.some(r=>r.state==='yellow')?'caution':'green',rows};
}
// Reservation is durable BEFORE a bounded task runs. Ambiguous writes or invalid
// journals stop rather than replay. The production runner must supply a server-
// side exclusive lock, a verified baseline, and independently approved quota gates.
export async function reserveBeforeRun({read,append,exclusive,mode='rehearsal',id,now=()=>Date.now(),values,run}){
 if(mode==='migration')throw Error('Production execution is disabled until the server-side migration runner is verified');
 if(typeof exclusive!=='function'||typeof read!=='function'||typeof append!=='function'||typeof run!=='function')throw Error('Durable exclusive journal required');
 return exclusive(async()=>{
  const at=now(),row=reserveRow(id,at,mode,values);
  const events=parseLedger(await read(),at);
  if(events.some(e=>e.id===id))throw Error('Reservation already exists; do not replay');
  const result=assessBudget(budgetForDay(events,budgetDay(at),mode).values,values);
  if(result.status==='hold')throw Error('HOLD: projected reservations reach 80% of the migration allowance');
  if(budgetDay(now())!==budgetDay(at))throw Error('Quota-day changed; retry with a new preflight');
  await append(row);
  const check=parseLedger(await read(),now());
  const written=check.find(e=>e.id===id);
  if(!written||JSON.stringify(reserveRow(written.id,written.at,written.mode,written.values))!==JSON.stringify(row))throw Error('Reservation not verified; do not run');
  if(budgetDay(now())!==budgetDay(at))throw Error('Quota-day changed; reserved but no operation run');
  // Count the reservation even if the operation fails: safe upper-budget accounting.
  return run({id,at,values:validateBudgetValues(values)});
 });
}
export const REHEARSAL_RESERVATION=Object.freeze({reads:4500,writes:1800,deletes:1200,storage:100*1024*1024,egress:900*1024*1024});