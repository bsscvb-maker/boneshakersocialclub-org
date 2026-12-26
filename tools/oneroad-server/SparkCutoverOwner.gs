/** Owner-editor only; never expose through doPost. Console Spark plan verified
 * independently. Retain exact private checkpoints, source order, and ACLs.
 * No quota metrics or billing API calls, no secrets or record data in logs. */
function orSparkOwner_(){
 const p=PropertiesService.getScriptProperties(),owner=p.getProperty('ONEROAD_OWNER_EMAIL');
 if(!owner||owner!==PORTAL_WEB_ADMIN||Session.getActiveUser().getEmail()!==owner||Session.getEffectiveUser().getEmail()!==owner)throw Error('Owner-only cutover.');
 return {p,owner,identity:email=>portalControlRequest_({action:'portalAccess'},email)};
}
function orSparkAssert_(ok,msg){if(!ok)throw Error(msg);}
function orSparkEventsExport_(b){
 const out={};
 for(const k of Object.keys(OR_EVENTS)){
  const docs=[];let cursor=null;
  for(;;){
   b.reserve({reads:26,writes:0,deletes:0,storage:0,egress:524288});
   const page=b.query(k,cursor,25);orSparkAssert_(page.length<=25,'Incomplete Events page.');
   for(const raw of page){const d=orEvtDecode_(k,raw);orSparkAssert_(!cursor||d.id>cursor,'Events order mismatch.');docs.push(d);cursor=d.id;}
   orSparkAssert_(docs.length<=1999,'Events capacity exceeded.');
   if(page.length<25)break;
  }
  out[k]=docs;
 }
 return out;
}
function orSparkBikeExport_(b){
 const docs=[];let cursor=null;
 for(;;){
  b.reserve({reads:51,writes:0,deletes:0,storage:0,egress:1048576});
  const page=b.query(cursor,50);orSparkAssert_(page.length<=50,'Incomplete Bike Nights page.');
  for(const raw of page){const d=orBikeDecode_(raw);orSparkAssert_(!cursor||d.id>cursor,'Bike Nights order mismatch.');docs.push(d);cursor=d.id;}
  orSparkAssert_(docs.length<=2190,'Bike Nights capacity exceeded.');
  if(page.length<50)break;
 }
 return docs;
}
function orSparkEventSource_(p){
 const book=SpreadsheetApp.openById(p.getProperty('ONEROAD_EVENTS_SOURCE_BOOK')),out={};
 for(const [k,spec] of Object.entries(OR_EVENTS)){
  const sh=book.getSheetByName(spec.sheet);orSparkAssert_(sh&&sh.getLastRow()>=1&&sh.getLastRow()<=2000,'Events source tab changed.');
  const rows=sh.getRange(1,1,sh.getLastRow(),spec.fields.length).getValues();
  orSparkAssert_(JSON.stringify(rows[0])===JSON.stringify(spec.headers),'Events source header changed.');
  out[k]=rows.slice(1).filter(r=>r.some(x=>x!=='')).map(r=>{
   orSparkAssert_(r.every(x=>typeof x==='string'),'Unrecognized Events value type.');
   return orEvtRecord_(k,Object.fromEntries([...spec.fields.map((f,i)=>[f,r[i]]),['schemaVersion',1]]));
  });
 }
 return out;
}
function orSparkBikeSource_(p){
 const book=SpreadsheetApp.openById(p.getProperty('ONEROAD_BIKE_SOURCE_BOOK')),name='Raw Data - Bike Nights',sh=book.getSheetByName(name);
 orSparkAssert_(book.getSpreadsheetTimeZone()==='America/Los_Angeles'&&sh&&sh.getLastRow()>=150&&sh.getLastRow()<=220,'Bike workbook shape changed.');
 const rows=sh.getRange(1,1,sh.getLastRow(),8).getValues();
 orSparkAssert_(JSON.stringify(rows[0])===JSON.stringify(['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?']),'Bike source header changed.');
 const data=rows.slice(1).filter(r=>[0,1,2,5,6,7].some(i=>r[i]!=='')),records=data.map(r=>{
  const day=r[1] instanceof Date?Utilities.formatDate(r[1],book.getSpreadsheetTimeZone(),'yyyy-MM-dd'):Number.isSafeInteger(r[1])?new Date((r[1]-25569)*86400000).toISOString().slice(0,10):null;
  orSparkAssert_(day&&typeof r[2]==='string','Bike date/time type changed.');
  return OR_BIKE_CORE.validateBikeRecord({club:r[0],dateLocal:day,dateSerial:Math.round(Date.parse(day+'T00:00:00Z')/86400000)+25569,timeText:r[2],location:r[5],visited:r[6]===''?null:r[6],planToAttend:r[7]===''?null:r[7],schemaVersion:1});
 });
 return {book,records};
}
function orSparkEventsEqual_(source,target){
 for(const k of Object.keys(OR_EVENTS)){
  const sort=a=>a.slice().sort((x,y)=>x[OR_EVENTS[k].fields[0]].localeCompare(y[OR_EVENTS[k].fields[0]]));
  orSparkAssert_(JSON.stringify(sort(source[k]))===JSON.stringify(sort(target[k].map(d=>d.record))),'Events source and Firestore differ: '+k);
 }
 const parent=new Set(target.events.map(d=>d.id));orSparkAssert_([...target.assignments,...target.checklist].every(d=>parent.has(d.record.eventId)),'Orphan Events record.');
}
function orSparkBikeViewParity_(book,records){
 const today=Utilities.formatDate(new Date(),book.getSpreadsheetTimeZone(),'yyyy-MM-dd'),v=OR_BIKE_CORE.deriveBikeNightViews(records,{today,formatted:true});
 const pad=(rows,w)=>rows.map(r=>Array.from({length:w},(_,i)=>r[i]??''));
 for(const [key,tab,w] of [['dashboard','Dashboard',8],['scorecard','Club Scorecard',8],['raw','Raw Data - Bike Nights',8]]){
  const sh=book.getSheetByName(tab);orSparkAssert_(sh,'Missing Bike view.');
  const actual=sh.getRange(1,1,v[key].length,w).getDisplayValues();
  orSparkAssert_(JSON.stringify(actual)===JSON.stringify(pad(v[key],w)),'Bike display parity differs: '+key);
 }
 return today;
}
function oneRoadSparkReconcile(){
 const {p,owner,identity}=orSparkOwner_();
 orSparkAssert_((p.getProperty('ONEROAD_EVENTS_MODE')||'sheets')==='sheets'&&(p.getProperty('ONEROAD_BIKE_MODE')||'sheets')==='sheets','Expected Sheets authority before staging.');
 // The owner directed use of free Spark only; project console independently
 // showed Spark $0/mo immediately before this operation.
 p.setProperty('ONEROAD_PLAN_POLICY','spark-only-20261226');
 const lock=LockService.getScriptLock();orSparkAssert_(lock.tryLock(1000),'Cutover busy.');
 try{
  const e=orEvtBindings_(identity),b=orBikeBindings_(identity);
  e.assertNoPending();b.assertNoPending();
  const es=orSparkEventSource_(p),et=orSparkEventsExport_(e);orSparkEventsEqual_(es,et);
  const bs=orSparkBikeSource_(p),bt=orSparkBikeExport_(b),order=OR_BIKE_CORE.buildBikeSourceOrder(bs.records,bt);
  const today=orSparkBikeViewParity_(bs.book,bs.records);
  const j=SpreadsheetApp.openById(p.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')),sh=j.getSheetByName('Bike Nights Source Order');
  orSparkAssert_(j.getName().startsWith('BSSC OneRoad')&&sh&&JSON.stringify(sh.getRange(1,1,1,2).getValues()[0])===JSON.stringify(OR_BIKE_ORDER_HEADER),'Order registry identity mismatch.');
  if(sh.getLastRow()===1){const rows=order.map((id,i)=>[i+1,id]);if(sh.getMaxRows()<rows.length+1)sh.insertRowsAfter(sh.getMaxRows(),rows.length+1-sh.getMaxRows());sh.getRange(2,1,rows.length,2).setValues(rows);SpreadsheetApp.flush();}
  orSparkAssert_(JSON.stringify(b.sourceOrder())===JSON.stringify(order),'Order registry exact readback failed.');
  p.setProperty('ONEROAD_SOURCES_RECONCILED','20261226');
  console.log('ONEROAD_SPARK_RECONCILE_PASS '+JSON.stringify({events:Object.fromEntries(Object.entries(et).map(([k,v])=>[k,v.length])),bike:order.length,formulaParity:true,stableOrder:true,today,source:'sheets',sparkPolicy:true}));
 }finally{lock.releaseLock();}
}
// Real provider edit/rollback on one existing record per module, only while
// Sheets is still authoritative, with no persisted source authority changes.
// Every actual write has the same authorized coordinator or private checkpoint.
function oneRoadSparkOperationalCanary(){
 const {p,owner,identity}=orSparkOwner_();
 orSparkAssert_(p.getProperty('ONEROAD_SOURCES_RECONCILED')==='20261226'&&p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'&&p.getProperty('ONEROAD_EVENTS_MODE')==='sheets'&&p.getProperty('ONEROAD_BIKE_MODE')==='sheets','Reconciliation and Sheets authority required.');
 const e=orEvtBindings_(identity),b=orBikeBindings_(identity);
 // This owner-only local dependency permits real scoped provider acceptance;
 // it does not write production gates or modes and is not a web-app route.
 const state=(keys)=>()=>({mode:'firestore',sparkPlanConfirmed:true,...Object.fromEntries(keys.map(k=>[k,true]))});
 const eco=orEvtCoordinator_({...e,state:state(OR_EVT_BINDING_KEYS)}),bco=orBikeCoordinator_({...b,state:state(OR_BIKE_GATES)});
 const er=eco.handle({action:'portalEventsList',kind:'events'},owner);
 orSparkAssert_(er.records.length===1,'Unexpected Events baseline.');
 const curr=er.records[0],base=orEvtRecord_('events',Object.fromEntries([...OR_EVENTS.events.fields.map((f,i)=>[f,curr.values[i]]),['schemaVersion',1]]));
 // Only an existing event notes cell is changed temporarily; precise restore
 // includes original Updated At. No synthetic business records are retained.
 const values=curr.values.slice(1,-1),notesIndex=OR_EVENTS.events.fields.indexOf('notes')-1;
 values[notesIndex]=base.notes+' [OneRoad temporary verification]';
 const changed=eco.handle({action:'portalEventsSave',kind:'events',id:curr.id,expectedRevision:curr.revision,requestId:Utilities.getUuid(),values},owner).record;
 e.exclusive(()=>{
  e.assertNoPending();e.reserve({reads:3,writes:1,deletes:0,storage:65536,egress:1048576});
  const before=orEvtDecode_('events',e.get('events',curr.id),curr.id);
  orSparkAssert_(before.revision===changed.revision,'Event changed during canary; HOLD.');
  const requestId=Utilities.getUuid();
  e.prepare({requestId,kind:'events',id:curr.id,actor:owner,previous:before,after:base});
  const receipt=e.commit({update:{name:orEvtName_('events',curr.id),fields:orEvtFields_(base)},currentDocument:{updateTime:before.revision}});
  const saved=orEvtDecode_('events',e.get('events',curr.id),curr.id);
  orSparkAssert_(receipt.writeResults?.[0]?.updateTime===saved.revision&&orEvtEqual_(saved.record,base),'Events rollback readback differs; HOLD.');
  e.complete(requestId,saved.revision);
 });
 const br=bco.handle({action:'portalBikeCutoverList',tabs:['raw'],year:'2026'},owner);
 orSparkAssert_(br.views.raw.records.length===149,'Unexpected Bike Nights baseline.');
 const id=br.views.raw.records[0].id,rev=br.views.raw.records[0].revision;
 let original;
 b.exclusive(()=>{b.reserve({reads:1,writes:0,deletes:0,storage:0,egress:1048576});original=orBikeDecode_(b.get(id),id);});
 orSparkAssert_(original.revision===rev,'Bike record changed before canary.');
 const old=original.record.planToAttend,next=old===true?false:true;
 const first=bco.handle({action:'portalBikeCutoverSave',id,expectedRevision:rev,column:8,value:next,requestId:Utilities.getUuid()},owner).record;
 const restored=bco.handle({action:'portalBikeCutoverSave',id,expectedRevision:first.revision,column:8,value:old,requestId:Utilities.getUuid()},owner).record;
 orSparkAssert_(JSON.stringify(restored.record)===JSON.stringify(original.record),'Bike rollback differs; HOLD.');
 const empty=bco.handle({action:'portalBikeCutoverList',tabs:['raw'],year:'2027'},owner);
 orSparkAssert_(empty.views.raw.records.length===0,'Unexpected new-year records; review.');
 p.setProperty('ONEROAD_CANARIES_VERIFIED','20261226');
 console.log('ONEROAD_SPARK_CANARY_PASS eventsEditRestore=true bikeEditRestore=true nextYearEmpty=true exactReceipts=true mode=sheets');
}
