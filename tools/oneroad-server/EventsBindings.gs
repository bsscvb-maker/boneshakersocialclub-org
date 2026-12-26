/** Apps Script production-binding candidate. No doGet/doPost entry point,
 * no installed trigger, no live configuration values or credential. It must
 * be called only AFTER the existing broker verifies the Google access token.
 * The brokerIdentity callback must resolve fresh server-derived portal permissions.
 * Deploy as a new, reviewed broker version, not a new anonymous data endpoint.
 */
const OR_EVT_CP_HEADER=['Request ID','Stage','UTC','Section','Document ID','Actor','Previous','After','Revision'];
const OR_EVT_BINDING_KEYS=['scopeRulesVerified','childNamesVerified','legacyWritesFrozen','dependenciesVerified','reconciled','roleTestsVerified','durableServerOnly'];
function orEvtBindings_(brokerIdentity){
 const props=PropertiesService.getScriptProperties(),cfg=key=>props.getProperty('ONEROAD_EVENTS_'+key);
 let token=null,journal=null,source=null,reservation=null,commitStarted=false;
 const ss=()=>{if(!journal){const id=props.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')||'';orEvtRequire_(/^[-A-Za-z0-9_]{20,120}$/.test(id),'Private journal not configured.');journal=SpreadsheetApp.openById(id);orEvtRequire_(journal.getName().startsWith('BSSC OneRoad'),'Private journal identity mismatch.');}return journal};
 const book=()=>{if(!source){const id=cfg('SOURCE_BOOK')||'';orEvtRequire_(/^[-A-Za-z0-9_]{20,120}$/.test(id),'Source workbook not configured.');source=DriveApp.getFileById(id);}return source};
 const raw=(url,access,method,payload,missingOk=false)=>{
   const opts={method:method||'get',headers:{Authorization:'Bearer '+access},followRedirects:false,muteHttpExceptions:true};
   if(payload!==undefined){opts.contentType='application/json';opts.payload=JSON.stringify(payload);}
   const res=UrlFetchApp.fetch(url,opts),code=res.getResponseCode();
   if(missingOk&&code===404)return null;
   orEvtRequire_(code>=200&&code<300,'HOLD: provider request failed; do not retry automatically.');
   try{return JSON.parse(res.getContentText());}catch(e){orEvtFail_('HOLD: invalid provider receipt.');}
 };
 // Only dedicated Firebase Authentication ID token with exact pinned UID;
 // never Google Cloud IAM/admin token for Firestore requests.
 const firebase=()=>{
   if(token)return token;
   const key=cfg('API_KEY'),email=cfg('SERVICE_EMAIL'),password=cfg('SERVICE_PASSWORD'),uid=cfg('SERVICE_UID');
   orEvtRequire_(key&&email&&password&&uid,'Scoped service credential not configured.');
   const res=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),{method:'post',contentType:'application/json',payload:JSON.stringify({email,password,returnSecureToken:true}),followRedirects:false,muteHttpExceptions:true});
   orEvtRequire_(res.getResponseCode()===200,'Scoped service authentication failed.');
   let auth;try{auth=JSON.parse(res.getContentText());}catch(e){orEvtFail_('Invalid service authentication receipt.');}
   orEvtRequire_(auth.localId===uid&&auth.email===email&&typeof auth.idToken==='string'&&auth.idToken.length>100,'Scoped service identity mismatch.');
   token=auth.idToken;return token;
 };
 const firestore='https://firestore.googleapis.com/v1/'+OR_EVENTS_ROOT;
 function state(){
   const mode=cfg('MODE')||'sheets';
   if(mode!=='firestore')return {mode};
   let flags;try{flags=JSON.parse(cfg('VERIFIED_GATES')||'{}')}catch(e){return {mode:'hold'};}
   if(!OR_EVT_BINDING_KEYS.every(k=>flags[k]===true))return {mode:'hold'};
   // Independently confirm billing disabled each execution; missing permission
   // or unavailable provider info is a hold, never an inferred Spark state.
   const billing=raw('https://cloudbilling.googleapis.com/v1/projects/bssc-members-portal/billingInfo',ScriptApp.getOAuthToken());
   return {mode,...Object.fromEntries(OR_EVT_BINDING_KEYS.map(k=>[k,true])),billingDisabled:billing.billingEnabled===false};
 }
 function readLedger(){
   const tab=ss().getSheetByName('Ledger'),last=tab?.getLastRow();
   orEvtRequire_(tab&&last>=5&&last<10005,'Private reservation journal unavailable.');
   return {tab,last,rows:oneRoadRead_(ss(),'Ledger',last-4,ONEROAD_READONLY.ledger,5,2)};
 }
 function reserve(bound){
   const list=ONEROAD_READONLY.metrics.map(k=>bound[k]),at=Date.now(),day=oneRoadDay_(at);
   const {tab,last,rows}=readLedger();
   const evalQuota=(ledger,now,planned)=>oneRoadEvaluate_(oneRoadRead_(ss(),'Firebase Usage Relay',2,ONEROAD_READONLY.relay),oneRoadRead_(ss(),'Verified Usage Snapshots',3,ONEROAD_READONLY.manual),ledger,now,planned,oneRoadReadByteException_(ss()));
   const pre=evalQuota(rows,at,list);
   orEvtRequire_(pre.quotaExecutionReady,'HOLD: all five fresh quota metrics or exact active byte-only exception, plus reservation headroom required.');
   const row=['events-server-'+Utilities.getUuid(),new Date(at).toISOString(),'migration',...list,'reserved'];
   // Append at actual B5:J ledger coordinates. Do not touch other tabs/cells.
   tab.getRange(last+1,2,1,3).setNumberFormat('@');
   tab.getRange(last+1,2,1,row.length).setValues([row]);SpreadsheetApp.flush();
   const verified=readLedger(),found=verified.rows.filter(r=>r[0]===row[0]);
   orEvtRequire_(found.length===1&&JSON.stringify(found[0])===JSON.stringify(row),'HOLD: reservation not verified.');
   const next=Date.now(),post=evalQuota(verified.rows,next,[0,0,0,0,0]);
   orEvtRequire_(oneRoadDay_(next)===day&&post.quotaExecutionReady,'HOLD: quota evidence changed after reservation.');
   reservation={day,until:post.exceptionExpiresAt===null?null:Date.parse(post.exceptionExpiresAt)};
   commitStarted=false;
 }
 function assertReservedTime(){
   const now=Date.now();
   orEvtRequire_(reservation&&oneRoadDay_(now)===reservation.day&&(reservation.until===null||now<reservation.until),'HOLD: reservation window expired; no new provider operation.');
 }
 function cpRows(){
   const tab=ss().getSheetByName('Events Checkpoints'),last=tab?.getLastRow();
   orEvtRequire_(tab&&last>=1&&last<10000,'Private checkpoint journal unavailable.');
   const rows=oneRoadRead_(ss(),'Events Checkpoints',last,OR_EVT_CP_HEADER);
   const byId=new Map();
   for(const row of rows.slice(1)){
     const [id,stage,at,kind,doc,actor,previous,after,rev]=row;
     orEvtRequire_(orEvtUuid_(id)&&orEvtInstant_(at)&&orEvtOwn_(OR_EVENTS,kind)&&orEvtId_(doc)&&typeof actor==='string'&&actor,'HOLD: corrupt checkpoint.');
     const prior=byId.get(id);
     if(stage==='prepared'){
       orEvtRequire_(!prior&&rev===''&&typeof previous==='string'&&typeof after==='string','HOLD: duplicate or invalid prepared checkpoint.');
       let p,a;try{p=JSON.parse(previous);a=JSON.parse(after)}catch(e){orEvtFail_('HOLD: unreadable checkpoint.');}
       orEvtRecord_(kind,a);if(p){orEvtRecord_(kind,p.record);orEvtRequire_(orEvtInstant_(p.revision)&&p.id===doc,'HOLD: invalid prior checkpoint.');}
       orEvtRequire_(a[orEvtSpec_(kind).fields[0]]===doc,'HOLD: wrong checkpoint identity.');
       byId.set(id,{stage,kind,doc,actor,previous,after});
     }else if(stage==='verified'){
       orEvtRequire_(prior&&prior.stage==='prepared'&&prior.kind===kind&&prior.doc===doc&&prior.actor===actor&&orEvtInstant_(rev)&&previous===''&&after==='','HOLD: invalid checkpoint completion.');
       prior.stage=stage;prior.revision=rev;
     }else orEvtFail_('HOLD: invalid checkpoint stage.');
   }
   return {tab,last,byId};
 }
 function appendCheckpoint(row){
   const {tab,last}=cpRows();
   tab.getRange(last+1,1,1,row.length).setNumberFormat('@').setValues([row]);SpreadsheetApp.flush();
   // Exact row readback in addition to transition validation.
   const verified=cpRows();orEvtRequire_(verified.last===last+1&&JSON.stringify(tab.getRange(last+1,1,1,row.length).getValues()[0])===JSON.stringify(row),'HOLD: checkpoint readback failed.');
 }
 const secretaryEmail=cfg('SECRETARY_EMAIL')||'';
 orEvtRequire_(secretaryEmail.includes('@'),'Secretary identity not configured.');
 return {
   identity:brokerIdentity,secretaryEmail,state,now:()=>Date.now(),
   bookAccess:email=>{
     // Direct roles are resolved from the existing Drive workbook each time;
     // do not use a caller-provided role or cache. A shared group/domain grant
     // not resolved by getAccess is denied until reconciled.
     const file=book(),level=String(file.getAccess(email));
     if(file.getOwner()?.getEmail()===email||level==='OWNER')return 'owner';
     if(level==='EDIT')return 'write';
     if(level==='VIEW'||level==='COMMENT')return 'read';
     return 'none';
   },
   exclusive:fn=>{const lock=LockService.getScriptLock();orEvtRequire_(lock.tryLock(1000),'HOLD: Events service busy.');try{return fn()}finally{lock.releaseLock()}},
   assertNoPending:()=>orEvtRequire_([...cpRows().byId.values()].every(v=>v.stage==='verified'),'HOLD: unresolved Events checkpoint.'),
   checkpointExists:id=>cpRows().byId.has(id),
   reserve,
   query:(kind,cursor,limit)=>{
     assertReservedTime();
     const q={from:[{collectionId:orEvtSpec_(kind).collection}],orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit};
     if(cursor)q.startAt={values:[{referenceValue:orEvtName_(kind,cursor)}],before:false};
     const result=raw(firestore+':runQuery',firebase(),'post',{structuredQuery:q});
     orEvtRequire_(Array.isArray(result)&&result.every(r=>r&&!r.error&&!r.skippedResults&&(r.document||r.readTime)),'HOLD: incomplete Firestore query.');
     return result.filter(r=>r.document).map(r=>r.document);
   },
   get:(kind,id)=>{
     // Post-commit verification may finish a previously reserved request
     // even if expiry occurs in flight; it cannot begin another mutation.
     if(!commitStarted)assertReservedTime();
     return raw('https://firestore.googleapis.com/v1/'+orEvtName_(kind,id),firebase(),'get',undefined,true);
   },
   commit:write=>{assertReservedTime();commitStarted=true;return raw(firestore+':commit',firebase(),'post',{writes:[write]});},
   prepare:cp=>appendCheckpoint([cp.requestId,'prepared',new Date().toISOString(),cp.kind,cp.id,cp.actor,JSON.stringify(cp.previous),JSON.stringify(cp.after),'']),
   complete:(id,rev)=>{const cp=cpRows().byId.get(id);orEvtRequire_(cp?.stage==='prepared','HOLD: prepared checkpoint missing.');appendCheckpoint([id,'verified',new Date().toISOString(),cp.kind,cp.doc,cp.actor,'','',rev]);}
 };
}
