// Staging adapter for existing Events & Volunteers UI. Instantiate with the
// already-authenticated portal broker request() closure; never supply a token,
// role, service secret, or source flag from the browser. Not wired into the
// live portal until the broker, rules and source-freeze acceptance pass.
export const EVENTS_CUTOVER_TABS=Object.freeze(['Club Events','Volunteer Assignments','Event Checklist']);
const KINDS=['events','assignments','checklist'];
const HEADERS=[
 ['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],
 ['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],
 ['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At']
];
const validRevision=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v)&&Number.isFinite(Date.parse(v));
const idOk=v=>typeof v==='string'&&/^[-A-Za-z0-9_]{1,120}$/.test(v);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(m);};
function tabInfo(tab){const i=EVENTS_CUTOVER_TABS.indexOf(tab);if(i<0)fail('Not an Events tab');return {kind:KINDS[i],header:HEADERS[i]};}
function validatedRecord(row,header){
 if(!row||!idOk(row.id)||!validRevision(row.revision)||!Array.isArray(row.values)||row.values.length!==header.length||row.values.some(v=>typeof v!=='string')||row.values[0]!==row.id)fail('Invalid Events service response.');
 return {id:row.id,revision:row.revision,values:row.values.slice()};
}
export function createEventsCutoverClient({request,legacyRead,legacySave,uuid=()=>crypto.randomUUID()}){
 if(typeof request!=='function'||typeof legacyRead!=='function'||typeof legacySave!=='function')fail('Events routes not configured.');
 let selected=null;const snapshot=new Map();
 async function status(){
  const s=await request('portalEventsStatus');
  if(!s?.ok||!['sheets','firestore','hold'].includes(s.source)||!s.rights||!KINDS.every(k=>typeof s.rights[k]?.read==='boolean'&&typeof s.rights[k]?.write==='boolean'))fail('Cannot verify Events source authority.');
  if(selected!==s.source){snapshot.clear();selected=s.source;}
  if(s.source==='hold')fail('Events temporarily on hold; no spreadsheet fallback.');
  return s;
 }
 async function load(tab,{expectedSource=null}={}){
  const {kind,header}=tabInfo(tab),s=await status();
  if(expectedSource&&s.source!==expectedSource)fail('Events source changed during load. Refresh.');
  if(!s.rights[kind].read)fail('Events section access denied.');
  if(s.source==='sheets'){
   const rows=await legacyRead(tab);
   if(!Array.isArray(rows)||!same(rows[0],header))fail('Spreadsheet source schema changed.');
   return rows;
  }
  const list=await request('portalEventsList',{kind});
  if(!list?.ok||list.source!=='firestore'||list.kind!==kind||!same(list.headers,header)||!Array.isArray(list.records)||list.records.length>1999)fail('Firebase Events list unavailable; no spreadsheet fallback.');
  const docs=list.records.map(row=>validatedRecord(row,header)),byId=new Map();
  for(const row of docs){if(byId.has(row.id))fail('Duplicate Events ID.');byId.set(row.id,row);}
  snapshot.set(kind,byId);
  return [header.slice(),...docs.map(d=>d.values.slice())];
 }
 async function save(tab,{original=null,row,legacyContext=null,expectedSource=null}){
  const {kind,header}=tabInfo(tab),openedSource=expectedSource??selected;
  if(!openedSource)fail('Load current Events data before editing.');
  const s=await status();
  if(s.source!==openedSource)fail('Events source changed. Refresh and reopen.');
  if(!s.rights[kind].write)fail('Events section is read-only.');
  if(!Array.isArray(row)||row.length!==header.length||row.some(v=>typeof v!=='string')||!idOk(row[0]))fail('Invalid Events row.');
  if(original&&original[0]!==row[0])fail('Record identity changed.');
  if(s.source==='sheets')return legacySave(tab,{original,row,legacyContext});
  const previous=original?snapshot.get(kind)?.get(row[0]):null;
  if(original&&(!previous||!same(previous.values,original)))fail('Event changed. Refresh and reopen.');
  const saved=await request('portalEventsSave',{kind,id:row[0],expectedRevision:previous?.revision??null,values:row.slice(1,-1),requestId:uuid()});
  if(!saved?.ok||saved.source!=='firestore'||saved.kind!==kind)fail('Save outcome uncertain. Refresh; never retry or fall back automatically.');
  const actual=validatedRecord(saved.record,header);
  if(actual.id!==row[0]||!same(actual.values.slice(1,-1),row.slice(1,-1)))fail('Save outcome uncertain. Refresh.');
  snapshot.get(kind)?.set(actual.id,actual);
  return actual.values.slice();
 }
 return {status,load,save,source:()=>selected,clear(){snapshot.clear();selected=null;}};
}
