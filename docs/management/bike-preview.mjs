import {assessBudget, budgetDay, budgetForDay, parseLedger, reserveRow} from './oneroad-budget.mjs?v=20261225-meter1';

const HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
export const QUERY_LIMIT=150;
export const PREVIEW_RESERVATION=Object.freeze({reads:QUERY_LIMIT,writes:0,deletes:0,storage:0,egress:8*1024*1024});
const KEYS=['club','dateLocal','dateSerial','timeText','location','visited','planToAttend','schemaVersion'];
const fail=msg=>{throw Error(msg);};
const own=(obj,key)=>Object.hasOwn(obj,key);
export function normalizeConfig(rows){
  if(!Array.isArray(rows)||rows.length!==2||rows[0]?.[0]!=='projectId'||rows[1]?.[0]!=='webApiKey')fail('Private preview configuration unavailable.');
  const projectId=rows[0][1],webApiKey=rows[1][1];
  if(typeof projectId!=='string'||!/^[a-z][a-z0-9-]{5,29}$/.test(projectId)||typeof webApiKey!=='string'||!/^AIza[0-9A-Za-z_-]{35}$/.test(webApiKey))fail('Invalid private preview configuration.');
  return {projectId,webApiKey};
}
const docRoot=projectId=>'projects/'+projectId+'/databases/(default)/documents';

const flag=v=>v===''||v==null?null:typeof v==='boolean'?v:fail('An attendance flag is invalid.');
function record(raw){
  if(!raw||Object.keys(raw).length!==KEYS.length||!KEYS.every(k=>own(raw,k)))fail('Record schema mismatch.');
  if(typeof raw.club!=='string'||!raw.club.trim()||typeof raw.location!=='string'||!raw.location.trim()||typeof raw.timeText!=='string'||!Number.isSafeInteger(raw.dateSerial)||raw.schemaVersion!==1)fail('Invalid Bike Nights record.');
  const day=new Date((raw.dateSerial-25569)*86400000);
  if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==raw.dateLocal)fail('Date mismatch.');
  if(![true,false,null].includes(raw.visited)||![true,false,null].includes(raw.planToAttend))fail('Invalid attendance status.');
  return Object.fromEntries(KEYS.map(k=>[k,raw[k]]));
}
export function normalizeSource(rows){
  if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(HEADER))fail('Bike Nights sheet header changed.');
  return rows.slice(1).filter(r=>Array.isArray(r)&&r.some(v=>v!==''&&v!=null)).map(r=>{
    if(!Number.isSafeInteger(r[1]))fail('Invalid source date.');
    return record({club:r[0],dateLocal:new Date((r[1]-25569)*86400000).toISOString().slice(0,10),dateSerial:r[1],timeText:r[2],location:r[5],visited:flag(r[6]),planToAttend:flag(r[7]),schemaVersion:1});
  });
}
function decode(v){
  if(!v||Object.keys(v).length!==1)fail('Unexpected Firestore field type.');
  if(own(v,'stringValue')&&typeof v.stringValue==='string')return v.stringValue;
  if(own(v,'integerValue')&&typeof v.integerValue==='string'&&/^-?\d+$/.test(v.integerValue)&&Number.isSafeInteger(Number(v.integerValue)))return Number(v.integerValue);
  if(own(v,'booleanValue')&&typeof v.booleanValue==='boolean')return v.booleanValue;
  if(own(v,'nullValue')&&v.nullValue===null)return null;
  fail('Unexpected Firestore field type.');
}
export function decodeQuery(body,projectId){
  if(!Array.isArray(body))fail('Unexpected Firestore response.');
  const ids=new Set(), docs=[];
  for(const row of body){
    if(!row||row.error||row.skippedResults)fail('Firestore query did not complete.');
    if(!row.document)continue;
    const d=row.document, prefix=docRoot(projectId)+'/bikeNights/';
    if(typeof d.name!=='string'||!d.name.startsWith(prefix)||!/^bn_[0-9a-f]{32}$/.test(d.name.slice(prefix.length))||ids.has(d.name)||!d.fields)fail('Invalid or duplicate Firestore document.');
    ids.add(d.name);docs.push(record(Object.fromEntries(Object.entries(d.fields).map(([k,v])=>[k,decode(v)]))));
  }
  if(docs.length>QUERY_LIMIT)fail('Query exceeded preview limit.');
  return docs;
}
const signature=r=>JSON.stringify(record(r));
export function compareRecords(source,target){
  const counts=new Map();
  for(const r of source){const k=signature(r);counts.set(k,(counts.get(k)||0)+1);}
  let matched=0;
  const rows=target.map(r=>{const k=signature(r);const available=counts.get(k)||0;if(available){counts.set(k,available-1);matched++;}return {record:r,match:available>0};});
  return {source:source.length,target:target.length,matched,sourceOnly:source.length-matched,targetOnly:target.length-matched,complete:target.length<QUERY_LIMIT,passed:source.length===149&&target.length===149&&matched===149,rows};
}
export async function reservePreview({read,append,exclusive,id,now=()=>Date.now(),authorized,run}){
  if(!authorized()||typeof exclusive!=='function'||!/^bn-preview-[a-zA-Z0-9-]{8,70}$/.test(id))fail('Administrator sign-in and browser locking required.');
  return exclusive(async()=>{
    if(!authorized())fail('Administrator sign-in changed.');
    const at=now(), day=budgetDay(at), row=reserveRow(id,at,'migration',PREVIEW_RESERVATION);
    const prior=parseLedger(await read(),now());
    if(prior.some(e=>e.id===id))fail('Preview reservation already exists; no duplicate read.');
    if(assessBudget(budgetForDay(prior,day,'migration').values,PREVIEW_RESERVATION).status==='hold')fail('HOLD: planned preview reaches the migration allowance stop threshold.');
    if(!authorized()||budgetDay(now())!==day)fail('Preview authorization or quota day changed.');
    await append(row);
    const verified=parseLedger(await read(),now());
    const exact=verified.find(e=>e.id===id);
    if(!exact||JSON.stringify(reserveRow(exact.id,exact.at,exact.mode,exact.values))!==JSON.stringify(row))fail('Preview reservation could not be verified; no Firebase read.');
    const current=budgetForDay(verified,day,'migration').values;
    if(assessBudget(current,{reads:0,writes:0,deletes:0,storage:0,egress:0}).status==='hold')fail('HOLD: migration allowance reached the stop threshold.');
    if(!authorized()||budgetDay(now())!==day)fail('Preview authorization or quota day changed.');
    return run();
  });
}
export async function firebaseSignIn({email,password,privateConfig,authorized,signal,fetcher=fetch}){
  if(!authorized()||typeof email!=='string'||!password)fail('Administrator sign-in required.');
  const r=await fetcher('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(privateConfig.webApiKey),{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  if(!r.ok||!authorized())fail('Firebase sign-in was not accepted. Check your existing Members Only administrator password.');
  const result=await r.json();
  if(result.registered!==true||result.email?.toLowerCase()!==email.toLowerCase()||typeof result.idToken!=='string'||!result.idToken||!authorized())fail('Firebase sign-in identity did not match.');
  return result.idToken;
}
export async function readFirebase({token,privateConfig,authorized,signal,fetcher=fetch}){
  if(!authorized()||!token)fail('Administrator sign-in required.');
  const r=await fetcher('https://firestore.googleapis.com/v1/'+docRoot(privateConfig.projectId)+':runQuery',{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({structuredQuery:{from:[{collectionId:'bikeNights'}],limit:QUERY_LIMIT}})});
  if(!r.ok||!authorized())fail('Firebase read was blocked or unavailable. The old Bike Nights module is unchanged.');
  return decodeQuery(await r.json(),privateConfig.projectId);
}
function el(parent,tag,text='',cls=''){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;}
const statusText=v=>v===null?'Not set':v?'Yes':'No';
export function mountBikePreview(host,config,onJournalChanged=()=>{}){
  if(!config?.authorized?.())return ()=>{};
  const heading=el(host,'div','','or-row');el(heading,'h2','Bike Nights — Firebase preview');el(heading,'span','Read-only','or-status verified');
  el(host,'p','149/149 baseline copied · Current module: Google Sheets.','or-muted');
  const form=el(host,'form','','or-actions');const label=el(form,'label','Administrator password');
  const pw=el(label,'input');pw.type='password';pw.required=true;pw.autocomplete='current-password';pw.setAttribute('aria-label','Firebase administrator password');
  const button=el(form,'button','Compare records');button.type='submit';
  const clear=el(form,'button','Clear preview','or-secondary');clear.type='button';
  const status=el(host,'p','Read-only check. Usage is reserved before comparing.','or-muted or-description');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const result=el(host,'div');let controller=null,generation=0,closed=false;
  const authorized=()=>!closed&&host.isConnected&&config.authorized();
  function reset(){generation++;controller?.abort();controller=null;pw.value='';result.replaceChildren();button.disabled=false;status.className='or-muted or-description';status.textContent='Preview cleared. No records were edited.';}
  clear.onclick=reset;
  let observer=new MutationObserver(()=>{if(!authorized()){close();observer.disconnect();}});
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  function close(){if(closed)return;closed=true;reset();observer.disconnect();}
  form.onsubmit=async e=>{
    e.preventDefault();if(button.disabled||!authorized()||!navigator.locks||!crypto.randomUUID)return;
    const current=++generation;controller=new AbortController();const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(60000)]);const active=()=>authorized()&&generation===current&&!signal.aborted;
    let password=pw.value;pw.value='';button.disabled=true;result.replaceChildren();status.textContent='Checking administrator identity and current source…';
    try{
      const privateConfig=normalizeConfig(await config.readConfig());
      let token=await firebaseSignIn({email:config.email,password,privateConfig,authorized:active,signal});password='';
      const source=normalizeSource(await config.readSource());
      if(!active())return;
      status.textContent='Reserving the bounded read before contacting Firebase…';
      const target=await reservePreview({read:config.readJournal,append:config.appendPreview,exclusive:fn=>navigator.locks.request('bssc-oneroad-preview',fn),id:'bn-preview-'+crypto.randomUUID(),authorized:active,run:()=>readFirebase({token,privateConfig,authorized:active,signal})});
      token='';if(!active())return;
      const c=compareRecords(source,target);
      status.className=c.passed?'or-notice green':'or-notice red';
      status.textContent=c.passed?'PASS — 149 of 149 records match every migrated field.':'HOLD — records differ from the verified 149-record baseline. Keep the original module active.';
      const counts=el(result,'div','','or-grid');
      for(const [title,count] of [['Current Google Sheet',c.source],['Firebase',c.complete?c.target:'150+'],['Exact matches',c.matched],['Source only',c.sourceOnly],['Firebase only',c.targetOnly]]){const item=el(counts,'div','','or-panel');el(item,'div',title,'or-muted');el(item,'strong',String(count),'or-value');}
      el(result,'p','Blank attendance/planning flags stay “Not set”; they are not converted to No.','or-muted or-description');
      const search=el(result,'input');search.type='search';search.placeholder='Search Firebase records';search.setAttribute('aria-label','Search Firebase Bike Nights records');search.style.marginTop='12px';
      const scroller=el(result,'div');scroller.style.overflowX='auto';scroller.style.maxHeight='480px';scroller.style.overflowY='auto';
      const table=el(scroller,'table');table.style.width='100%';table.style.borderCollapse='collapse';table.setAttribute('aria-label','Read-only Firebase Bike Nights records');
      const head=el(el(table,'thead'),'tr');for(const title of ['Club','Date','Time','Location','Visited?','Plan to attend?','Comparison']){const th=el(head,'th',title);th.style.padding='10px';th.style.textAlign='left';th.scope='col';}
      const tbody=el(table,'tbody');
      function draw(){tbody.replaceChildren();const query=search.value.toLowerCase().trim();for(const {record:r,match} of [...c.rows].sort((a,b)=>a.record.dateLocal.localeCompare(b.record.dateLocal)||a.record.club.localeCompare(b.record.club))){if(query&&![r.club,r.dateLocal,r.location,r.timeText].some(v=>v.toLowerCase().includes(query)))continue;const tr=el(tbody,'tr');for(const v of [r.club,r.dateLocal,r.timeText,r.location,statusText(r.visited),statusText(r.planToAttend),match?'Match':'Different']){const td=el(tr,'td',v);td.style.padding='8px 10px';td.style.borderTop='1px solid #34343b';}}}
      search.oninput=draw;draw();
    }catch(err){if(active()){status.className='or-notice red';status.textContent=err instanceof Error&&err.message.startsWith('HOLD:')?err.message:'Preview could not be verified. Check your Firebase password, permissions, or journal; the existing module remains unchanged.';}}finally{password='';if(authorized()&&generation===current){button.disabled=false;onJournalChanged();}}
  };
  return close;
}
