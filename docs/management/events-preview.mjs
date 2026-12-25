import {normalizeConfig,firebaseSignIn} from './bike-preview.mjs?v=20261225-dashboard1';
import {assessBudget,budgetDay,budgetForDay,parseLedger,reserveRow} from './oneroad-budget.mjs?v=20261225-meter1';
const HEADERS=[
 ['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],
 ['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],
 ['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At']
];
export const EVENT_QUERY_LIMIT=2;
export const EVENT_RESERVATION=Object.freeze({reads:2,writes:0,deletes:0,storage:0,egress:1024*1024});
const KEYS=['eventId','event','date','location','lead','status','notes','updatedAt','schemaVersion'];
const fail=message=>{throw Error(message);};
const dateOnly=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function record(value){
 if(!value||Object.keys(value).length!==KEYS.length||!KEYS.every(k=>Object.hasOwn(value,k)))fail('Event schema changed.');
 if(!KEYS.slice(0,-1).every(k=>typeof value[k]==='string')||!/^[A-Za-z0-9_-]{1,120}$/.test(value.eventId)||!value.event.trim()||!dateOnly(value.date)||!dateOnly(value.updatedAt)||value.schemaVersion!==1)fail('Invalid event record.');
 return Object.fromEntries(KEYS.map(k=>[k,value[k]]));
}
export function normalizeEventSource(tabs){
 if(!Array.isArray(tabs)||tabs.length!==3)fail('Event source unavailable.');
 const rows=tabs.map((tab,i)=>{
  if(!Array.isArray(tab)||tab.length>2000||JSON.stringify(tab[0])!==JSON.stringify(HEADERS[i]))fail('Event source schema changed.');
  return tab.slice(1).filter(r=>Array.isArray(r)&&r.some(v=>v!==''&&v!=null));
 });
 if(rows[0].length!==1||rows[1].length!==0||rows[2].length!==0)fail('HOLD: event source changed since the verified pilot. Keep Sheets active.');
 const r=rows[0][0];
 if(r.length!==8||r.some(v=>typeof v!=='string'))fail('Event source changed.');
 return record(Object.fromEntries([...KEYS.slice(0,-1).map((key,i)=>[key,r[i]]),['schemaVersion',1]]));
}
const docRoot=projectId=>'projects/'+projectId+'/databases/(default)/documents';
export function decodeEventQuery(body,projectId){
 if(!Array.isArray(body))fail('Unexpected Firebase response.');
 const documents=[],ids=new Set(),prefix=docRoot(projectId)+'/clubEvents/';
 for(const row of body){
  if(!row||row.error||row.skippedResults)fail('Event query incomplete.');
  if(!row.document)continue;
  const {name,fields}=row.document;
  if(typeof name!=='string'||!name.startsWith(prefix)||!fields||ids.has(name))fail('Invalid event document.');
  const value={};
  for(const [key,encoded] of Object.entries(fields)){
   if(!encoded||Object.keys(encoded).length!==1)fail('Invalid event field.');
   if(key==='schemaVersion'&&encoded.integerValue==='1')value[key]=1;
   else if(typeof encoded.stringValue==='string')value[key]=encoded.stringValue;
   else fail('Unexpected event field type.');
  }
  const normalized=record(value);
  if(name!==prefix+normalized.eventId)fail('Source ID does not match the Firebase document.');
  ids.add(name);documents.push(normalized);
  if(documents.length>EVENT_QUERY_LIMIT)fail('Event query exceeded limit.');
 }
 return documents;
}
export function compareEventRecords(source,target){
 const expected=record(source);
 const actual=target.map(record);
 return {source:1,target:actual.length,complete:actual.length<EVENT_QUERY_LIMIT,passed:actual.length===1&&JSON.stringify(expected)===JSON.stringify(actual[0]),records:actual};
}
export async function reserveEventPreview({read,append,exclusive,id,now=()=>Date.now(),authorized,run}){
 if(!authorized()||typeof exclusive!=='function'||!/^ev-preview-[a-zA-Z0-9-]{8,70}$/.test(id))fail('Administrator sign-in and browser locking required.');
 return exclusive(async()=>{
  if(!authorized())fail('Administrator sign-in changed.');
  const at=now(),day=budgetDay(at),row=reserveRow(id,at,'migration',EVENT_RESERVATION);
  const prior=parseLedger(await read(),now());
  if(prior.some(e=>e.id===id))fail('Duplicate preview reservation; no read performed.');
  if(assessBudget(budgetForDay(prior,day,'migration').values,EVENT_RESERVATION).status==='hold')fail('HOLD: event preview would reach the migration allowance stop threshold.');
  if(!authorized()||budgetDay(now())!==day)fail('Preview authorization or quota day changed.');
  await append(row);
  const verified=parseLedger(await read(),now());
  const exact=verified.find(e=>e.id===id);
  if(!exact||JSON.stringify(reserveRow(exact.id,exact.at,exact.mode,exact.values))!==JSON.stringify(row))fail('Reservation could not be verified; no Firebase read.');
  if(assessBudget(budgetForDay(verified,day,'migration').values,{reads:0,writes:0,deletes:0,storage:0,egress:0}).status==='hold')fail('HOLD: migration allowance reached the stop threshold.');
  if(!authorized()||budgetDay(now())!==day)fail('Preview authorization or quota day changed.');
  return run();
 });
}
export async function readEventFirebase({token,privateConfig,authorized,signal,fetcher=fetch}){
 if(!authorized()||!token)fail('Administrator sign-in required.');
 const response=await fetcher('https://firestore.googleapis.com/v1/'+docRoot(privateConfig.projectId)+':runQuery',{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({structuredQuery:{from:[{collectionId:'clubEvents'}],limit:EVENT_QUERY_LIMIT}})});
 if(!response.ok||!authorized())fail('Event read blocked or unavailable.');
 return decodeEventQuery(await response.json(),privateConfig.projectId);
}
function el(p,t,txt='',cls=''){const n=document.createElement(t);if(txt)n.textContent=txt;if(cls)n.className=cls;p.append(n);return n;}
export function mountEventsPreview(host,config,onJournalChanged=()=>{}){
 if(!config?.authorized?.())return ()=>{};
 const heading=el(host,'div','','or-row');el(heading,'h2','Events & Volunteers — Firebase preview');el(heading,'span','Read-only','or-status verified');
 el(host,'p','1/1 baseline copied · Current module: Google Sheets.','or-muted');
 const form=el(host,'form','','or-actions');const label=el(form,'label','Administrator password');
 const pw=el(label,'input');pw.type='password';pw.required=true;pw.autocomplete='current-password';pw.setAttribute('aria-label','Events Firebase administrator password');
 const button=el(form,'button','Compare event');button.type='submit';
 const clear=el(form,'button','Clear preview','or-secondary');clear.type='button';
 const status=el(host,'p','Read-only check · 2 reads reserved before comparing.','or-muted or-description');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const result=el(host,'div');let controller=null,generation=0,closed=false;
 const authorized=()=>!closed&&host.isConnected&&config.authorized();
 function reset(){generation++;controller?.abort();controller=null;pw.value='';result.replaceChildren();button.disabled=false;status.className='or-muted or-description';status.textContent='Preview cleared.';}
 clear.onclick=reset;
 const observer=new MutationObserver(()=>{if(!authorized())close();});
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 function close(){if(closed)return;closed=true;reset();observer.disconnect();}
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled||!authorized())return;
  if(!navigator.locks||!crypto.randomUUID){status.className='or-notice red';status.textContent='Preview requires a supported browser.';return;}
  const current=++generation;controller=new AbortController();const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(60000)]);const active=()=>authorized()&&generation===current&&!signal.aborted;
  let password=pw.value;pw.value='';button.disabled=true;result.replaceChildren();status.className='or-muted or-description';status.textContent='Checking administrator identity and current source…';
  try{
   const privateConfig=normalizeConfig(await config.readConfig());
   if(privateConfig.projectId!=='bssc-members-portal')fail('Unexpected preview project.');
   let token=await firebaseSignIn({email:config.email,password,privateConfig,authorized:active,signal});password='';
   const source=normalizeEventSource(await config.readSource());
   if(!active())return;
   status.textContent='Reserving the bounded read…';
   const target=await reserveEventPreview({read:config.readJournal,append:config.appendPreview,exclusive:fn=>navigator.locks.request('bssc-oneroad-preview',fn),id:'ev-preview-'+crypto.randomUUID(),authorized:active,run:()=>readEventFirebase({token,privateConfig,authorized:active,signal})});
   token='';if(!active())return;
   const check=compareEventRecords(source,target);
   status.className=check.passed?'or-notice green':'or-notice red';
   status.textContent=check.passed?'PASS — 1 of 1 event matches every migrated field.':'HOLD — current event records differ. Keep Sheets active.';
   const counts=el(result,'div','','or-grid');
   for(const [title,num] of [['Source events',1],['Firebase events',check.complete?check.target:'2+'],['Exact match',check.passed?1:0]]){const card=el(counts,'div','','or-panel');el(card,'div',title,'or-muted');el(card,'strong',String(num),'or-value');}
   if(check.passed){
    const details=el(result,'div','','or-panel or-description');
    const doc=check.records[0];
    for(const [label,key] of [['Event','event'],['Date','date'],['Location','location'],['Lead','lead'],['Status','status'],['Notes','notes'],['Updated','updatedAt']]){const line=el(details,'div','','or-history-metric');el(line,'span',label,'or-muted');el(line,'strong',doc[key]||'—');}
    el(result,'p','No source volunteer assignments or checklist items; those collections remain locked.','or-muted or-description');
   }
  }catch(err){if(active()){status.className='or-notice red';status.textContent=err instanceof Error&&err.message.startsWith('HOLD:')?err.message:'Preview could not be verified. Check the existing Firebase administrator password; no records were edited.';}}
  finally{password='';if(authorized()&&generation===current){button.disabled=false;onJournalChanged();}}
 };
 return close;
}
