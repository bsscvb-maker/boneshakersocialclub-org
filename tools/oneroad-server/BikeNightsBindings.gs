/** Uninstalled binding candidate. Must share the existing verified portal
 * broker and Apps Script lock with Events, not a separate anonymous endpoint.
 * All credentials and private configuration are server-held. */
const OR_BIKE_ORDER_HEADER=['Ordinal','Document ID'];
const OR_BIKE_CP_HEADER=['Request ID','Stage','UTC','Document ID','Actor','Previous','After','Revision'];
function orBikeBindings_(brokerIdentity){
 const props=PropertiesService.getScriptProperties(),cfg=k=>props.getProperty('ONEROAD_BIKE_'+k);
 let journal=null,source=null,token=null,reservation=null,committedId=null;
 const ss=()=>{
  if(!journal){const id=props.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')||'';orBikeRequire_(/^[-A-Za-z0-9_]{20,120}$/.test(id),'Private journal not configured.');journal=SpreadsheetApp.openById(id);orBikeRequire_(journal.getName().startsWith('BSSC OneRoad'),'Private journal identity mismatch.');}
  return journal;
 };
 const book=()=>{if(!source){const id=cfg('SOURCE_BOOK')||'';orBikeRequire_(/^[-A-Za-z0-9_]{20,120}$/.test(id),'Bike source workbook not configured.');source=DriveApp.getFileById(id);}return source};
 function raw(url,access,method,payload,missingOk=false){
  const opt={method:method||'get',headers:{Authorization:'Bearer '+access},followRedirects:false,muteHttpExceptions:true};
  if(payload!==undefined){opt.contentType='application/json';opt.payload=JSON.stringify(payload);}
  const response=UrlFetchApp.fetch(url,opt),code=response.getResponseCode();
  if(missingOk&&code===404)return null;
   if(code===429)throw Error('Firebase free-plan limit or rate limit reached. Try later; no automatic retry.');
  orBikeRequire_(code>=200&&code<300,'HOLD: provider request failed; do not retry.');
  try{return JSON.parse(response.getContentText());}catch(e){throw Error('HOLD: invalid provider receipt.');}
 }
 function firebase(){
  if(token)return token;
  const key=cfg('API_KEY'),email=cfg('SERVICE_EMAIL'),password=cfg('SERVICE_PASSWORD'),uid=cfg('SERVICE_UID');
  orBikeRequire_(key&&email&&password&&uid,'Bike scoped service credential not configured.');
  const response=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),{method:'post',contentType:'application/json',payload:JSON.stringify({email,password,returnSecureToken:true}),followRedirects:false,muteHttpExceptions:true});
  orBikeRequire_(response.getResponseCode()===200,'Bike scoped service authentication failed.');
  let auth;try{auth=JSON.parse(response.getContentText());}catch(e){throw Error('Invalid scoped identity response.');}
  orBikeRequire_(auth.localId===uid&&auth.email===email&&typeof auth.idToken==='string'&&auth.idToken.length>100,'Bike scoped service identity mismatch.');
  token=auth.idToken;return token;
 }
 const firestore='https://firestore.googleapis.com/v1/projects/bssc-members-portal/databases/(default)/documents';
 function state(){
  const mode=cfg('MODE')||'sheets';
  if(mode!=='firestore')return {mode};
  let flags;try{flags=JSON.parse(cfg('VERIFIED_GATES')||'{}')}catch(e){return {mode:'hold'};}
  if(!OR_BIKE_GATES.every(k=>flags[k]===true))return {mode:'hold'};
  // Spark plan independently confirmed in the Firebase console by the owner.
  // No live Cloud Billing/Monitoring API permission or artificial daily cap
  // is required. This private policy marker is not an observation of usage.
  return {mode,...Object.fromEntries(OR_BIKE_GATES.map(k=>[k,true])),sparkPlanConfirmed:props.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'};
 }
 function reserve(bound){
  // Bound a single internal request, not overall daily/monthly quota. Spark
  // enforces its own limits; provider errors stop visibly, without retries.
  const list=['reads','writes','deletes','storage','egress'].map(k=>bound[k]);
  orBikeRequire_(list.every(n=>Number.isSafeInteger(n)&&n>=0)&&list[0]<=52&&list[1]<=1&&list[2]===0&&list[3]<=65536&&list[4]<=1048576,'Invalid bounded provider operation.');
  reservation={reads:list[0],writes:list[1]};
  committedId=null;
 }
 function consume(reads,writes=0){
  orBikeRequire_(reservation&&reservation.reads>=reads&&reservation.writes>=writes,'HOLD: bounded operation exhausted.');
  reservation.reads-=reads;reservation.writes-=writes;
 }
 function sourceOrder(){
  const tab=ss().getSheetByName('Bike Nights Source Order');
  orBikeRequire_(tab&&tab.getLastRow()>=OR_BIKE_BASELINE+1&&tab.getLastRow()<=OR_BIKE_CORE.BIKE_REGISTRY_CAP+1,'HOLD: verified Bike Nights order unavailable.');
  const rows=oneRoadRead_(ss(),'Bike Nights Source Order',tab.getLastRow(),OR_BIKE_ORDER_HEADER);
  const ids=rows.slice(1).map((r,i)=>{orBikeRequire_(r[0]===i+1&&orBikeId_(r[1]),'HOLD: invalid source order.');return r[1]});
  orBikeRequire_(new Set(ids).size===ids.length,'HOLD: duplicate source order.');return ids;
 }
 function cpRows(){
  const tab=ss().getSheetByName('Bike Nights Checkpoints'),last=tab?.getLastRow();
  orBikeRequire_(tab&&last>=1&&last<10000,'Private Bike Nights checkpoints unavailable.');
  const rows=oneRoadRead_(ss(),'Bike Nights Checkpoints',last,OR_BIKE_CP_HEADER),byId=new Map();
  for(const row of rows.slice(1)){
   const [id,stage,at,doc,actor,previous,after,rev]=row,prior=byId.get(id);
   orBikeRequire_(orBikeUuid_(id)&&orBikeRevision_(at)&&orBikeId_(doc)&&typeof actor==='string'&&actor,'HOLD: corrupt Bike Nights checkpoint.');
   if(stage==='prepared'){
    orBikeRequire_(!prior&&rev===''&&typeof previous==='string'&&typeof after==='string','HOLD: invalid prepared checkpoint.');
    let p,a;try{const rawPrevious=JSON.parse(previous);p=rawPrevious===null?null:OR_BIKE_CORE.validateBikeDoc(rawPrevious);a=OR_BIKE_CORE.validateBikeRecord(JSON.parse(after))}catch(e){throw Error('HOLD: invalid Bike Nights checkpoint data.');}
    orBikeRequire_((p?p.id===doc:doc==='bn_'+id.replace(/-/g,'').toLowerCase())&&a.schemaVersion===1,'HOLD: checkpoint identity mismatch.');
    byId.set(id,{stage,doc,actor});
   }else if(stage==='verified'){
    orBikeRequire_(prior&&prior.stage==='prepared'&&prior.doc===doc&&prior.actor===actor&&previous===''&&after===''&&orBikeRevision_(rev),'HOLD: invalid checkpoint completion.');
    prior.stage='verified';prior.revision=rev;
   }else throw Error('HOLD: invalid checkpoint stage.');
  }
  return {tab,last,byId};
 }
 function appendCp(row){
  const {tab,last}=cpRows();
  tab.getRange(last+1,1,1,row.length).setNumberFormat('@').setValues([row]);SpreadsheetApp.flush();
  const verified=cpRows();orBikeRequire_(verified.last===last+1&&JSON.stringify(tab.getRange(last+1,1,1,row.length).getValues()[0])===JSON.stringify(row),'HOLD: checkpoint readback failed.');
 }
 return {
  identity:brokerIdentity,state,sourceOrder,
  appendSourceOrder:(expected,id)=>{
   const actual=sourceOrder(),tab=ss().getSheetByName('Bike Nights Source Order');
   orBikeRequire_(JSON.stringify(actual)===JSON.stringify(expected)&&!actual.includes(id)&&actual.length<OR_BIKE_CORE.BIKE_REGISTRY_CAP&&orBikeId_(id),'HOLD: source order changed before append.');
   if(typeof tab.getMaxRows==='function'&&tab.getMaxRows()<actual.length+2)tab.insertRowsAfter(tab.getMaxRows(),actual.length+2-tab.getMaxRows());
   tab.getRange(actual.length+2,1,1,2).setValues([[actual.length+1,id]]);SpreadsheetApp.flush();
   orBikeRequire_(JSON.stringify(sourceOrder())===JSON.stringify([...actual,id]),'HOLD: source order append readback differed.');
  },today:()=>Utilities.formatDate(new Date(),'America/Los_Angeles','yyyy-MM-dd'),
  bookAccess:email=>{const f=book(),level=String(f.getAccess(email));if(f.getOwner()?.getEmail()===email||level==='OWNER')return 'owner';if(level==='EDIT')return 'write';if(level==='VIEW'||level==='COMMENT')return 'read';return 'none'},
  exclusive:fn=>{const lock=LockService.getScriptLock();orBikeRequire_(lock.tryLock(1000),'HOLD: Bike Nights service busy.');try{return fn()}finally{lock.releaseLock()}},
  assertNoPending:()=>orBikeRequire_([...cpRows().byId.values()].every(v=>v.stage==='verified'),'HOLD: unresolved Bike Nights checkpoint.'),
  checkpointExists:id=>cpRows().byId.has(id),
  reserve,
  query:(cursor,limit)=>{
   consume(limit+1);
   const q={from:[{collectionId:'bikeNights'}],orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit};
   if(cursor)q.startAt={values:[{referenceValue:OR_BIKE_ROOT+cursor}],before:false};
   const result=raw(firestore+':runQuery',firebase(),'post',{structuredQuery:q});
   orBikeRequire_(Array.isArray(result)&&result.every(x=>x&&!x.error&&!x.skippedResults&&(x.document||x.readTime)),'HOLD: incomplete Bike Nights query.');
   return result.filter(x=>x.document).map(x=>x.document);
  },
  get:id=>{
   consume(1);if(committedId!==null)orBikeRequire_(id===committedId,'HOLD: only committed document readback allowed.');
   return raw('https://firestore.googleapis.com/v1/'+OR_BIKE_ROOT+id,firebase(),'get',undefined,true);
  },
  commit:write=>{
   consume(0,1);orBikeRequire_(committedId===null&&typeof write?.update?.name==='string'&&write.update.name.startsWith(OR_BIKE_ROOT),'HOLD: invalid commit identity.');
   const id=write.update.name.slice(OR_BIKE_ROOT.length);orBikeRequire_(orBikeId_(id),'HOLD: invalid commit target.');committedId=id;
   return raw(firestore+':commit',firebase(),'post',{writes:[write]});
  },
  prepare:cp=>appendCp([cp.requestId,'prepared',new Date().toISOString(),cp.id,cp.actor,JSON.stringify(cp.previous),JSON.stringify(cp.after),'']),
  complete:(id,rev)=>{const cp=cpRows().byId.get(id);orBikeRequire_(cp?.stage==='prepared','HOLD: prepared Bike Nights checkpoint missing.');appendCp([id,'verified',new Date().toISOString(),cp.doc,cp.actor,'','',rev]);}
 };
}
