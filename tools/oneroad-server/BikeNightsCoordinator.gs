/** Candidate only. Invoke after existing verified portal identity.
 * All dependencies are trusted server functions, never caller config.
 * No source switch, quota bypass, Firestore SDK, or production entrypoint. */
const OR_BIKE_ROOT='projects/bssc-members-portal/databases/(default)/documents/bikeNights/';
const OR_BIKE_TABS=['dashboard','scorecard','raw'];
const OR_BIKE_PAGE=50,OR_BIKE_BASELINE=149;
const OR_BIKE_GATES=['scopeRulesVerified','legacyWritesFrozen','dependenciesVerified','reconciled','roleTestsVerified','durableServerOnly','stableOrderVerified','formulaParityVerified','rolloverWorkflowVerified'];
const orBikeRequire_=(ok,m)=>{if(!ok)throw Error(m)};
const orBikeId_=s=>typeof s==='string'&&/^bn_[0-9a-f]{32}$/.test(s);
const orBikeUuid_=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const orBikeRevision_=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(s)&&Number.isFinite(Date.parse(s));
function orBikeConfigured_(s){return s&&s.mode==='firestore'&&s.sparkPlanConfirmed===true&&OR_BIKE_GATES.every(k=>s[k]===true)}
function orBikeDecode_(raw,expectedId=null){
 orBikeRequire_(raw&&typeof raw.name==='string'&&raw.name.startsWith(OR_BIKE_ROOT)&&orBikeRevision_(raw.updateTime)&&raw.fields&&Object.keys(raw.fields).length===8,'Invalid Bike Nights provider response.');
 const id=raw.name.slice(OR_BIKE_ROOT.length);orBikeRequire_(orBikeId_(id)&&(!expectedId||expectedId===id),'Wrong Bike Nights document ID.');
 const keys=['club','dateLocal','dateSerial','timeText','location','visited','planToAttend','schemaVersion'],record={};
 for(const k of keys){
  const v=raw.fields[k];orBikeRequire_(v&&Object.keys(v).length===1,'Invalid Bike Nights field.');
  if(k==='dateSerial'||k==='schemaVersion'){
   orBikeRequire_(typeof v.integerValue==='string'&&/^-?(0|[1-9]\d*)$/.test(v.integerValue)&&Number.isSafeInteger(Number(v.integerValue)),'Invalid integer field.');record[k]=Number(v.integerValue);
  }else if(k==='visited'||k==='planToAttend'){
   orBikeRequire_(v.nullValue===null||typeof v.booleanValue==='boolean','Invalid flag field.');record[k]=v.nullValue===null?null:v.booleanValue;
  }else{
   orBikeRequire_(typeof v.stringValue==='string','Invalid string field.');record[k]=v.stringValue;
  }
 }
 return {id,revision:raw.updateTime,record};
}
function orBikeCoordinator_(d){
 function getRights(email){
  const i=d.identity(email);orBikeRequire_(i?.email===email,'Verified identity mismatch.');
  return OR_BIKE_CORE.bikeRights(i,d.bookAccess(email));
 }
 function handle(request,verifiedEmail){
  const action=request?.action;
  orBikeRequire_(['portalBikeCutoverStatus','portalBikeCutoverList','portalBikeCutoverSave','portalBikeCutoverCreate'].includes(action)&&typeof verifiedEmail==='string'&&verifiedEmail,'Verified Bike Nights identity required.');
  const rights=getRights(verifiedEmail);
  orBikeRequire_(Object.values(rights).some(r=>r.read),'Bike Nights access denied.');
  const initial=d.state();
  orBikeRequire_(initial&&['sheets','firestore','hold'].includes(initial.mode),'Bike Nights source unavailable.');
  if(action==='portalBikeCutoverStatus')return {ok:true,source:initial.mode==='firestore'&&!orBikeConfigured_(initial)?'hold':initial.mode,rights};
  orBikeRequire_(orBikeConfigured_(initial),'HOLD: Bike Nights Firestore route is not ready.');
  let tabs=null;
  if(action==='portalBikeCutoverList'){
   tabs=request.tabs;orBikeRequire_(Array.isArray(tabs)&&tabs.length>=1&&tabs.length<=3&&new Set(tabs).size===tabs.length&&tabs.every(t=>OR_BIKE_TABS.includes(t)&&rights[t].read),'Bike Nights section access denied.');
  }else orBikeRequire_(rights.raw.read&&rights.raw.write,'Bike Nights write restricted.');
  return d.exclusive(()=>{
   orBikeRequire_(orBikeConfigured_(d.state()),'HOLD: Bike Nights source authority changed.');
   const fresh=getRights(verifiedEmail);
   orBikeRequire_(tabs?tabs.every(t=>fresh[t].read):fresh.raw.read&&fresh.raw.write,'Bike Nights permissions changed.');
   d.assertNoPending();
   const order=d.sourceOrder();
   orBikeRequire_(Array.isArray(order)&&order.length>=OR_BIKE_BASELINE&&order.length<=OR_BIKE_CORE.BIKE_REGISTRY_CAP&&new Set(order).size===order.length&&order.every(orBikeId_),'HOLD: invalid private source order.');
   function queryAll(){
    const documents=[];let cursor=null;
    for(;;){
     d.reserve({reads:OR_BIKE_PAGE+1,writes:0,deletes:0,storage:0,egress:1024*1024});
     const page=d.query(cursor,OR_BIKE_PAGE);
     orBikeRequire_(Array.isArray(page)&&page.length<=OR_BIKE_PAGE,'Incomplete Bike Nights page.');
     let previous=cursor;
     for(const raw of page){const doc=orBikeDecode_(raw);orBikeRequire_(!previous||doc.id>previous,'Duplicate or unsorted Bike Nights cursor.');documents.push(doc);previous=doc.id;}
     orBikeRequire_(documents.length<=order.length,'HOLD: source order diverged.');
     if(page.length<OR_BIKE_PAGE)break;
     cursor=previous;
    }
    // Exact global registry reconciliation, including all historical years.
    return OR_BIKE_CORE.orderBikeDocuments(documents,order);
   }
   if(tabs){
    const all=queryAll(),selection=OR_BIKE_CORE.bikeYearSelection({documents:all,order,today:d.today(),year:request.year??null}),ordered=selection.documents;
    const views=OR_BIKE_CORE.deriveBikeNightViews(ordered.map(x=>x.record),{today:selection.asOf,formatted:true});
    return {ok:true,source:'firestore',year:selection.year,availableYears:selection.availableYears,views:Object.fromEntries(tabs.map(t=>[t,t==='raw'?{values:views.raw,records:ordered.map(x=>({id:x.id,revision:x.revision}))}:{values:views[t]}]))};
   }
   if(action==='portalBikeCutoverCreate'){
    const {requestId,record,year}=request;
    orBikeRequire_(orBikeUuid_(requestId)&&typeof year==='string','Invalid Bike Nights create request.');
    orBikeRequire_(!d.checkpointExists(requestId),'Duplicate request; refresh instead of retrying.');
    const all=queryAll();
    const plan=OR_BIKE_CORE.planBikeCreate({requestId,record,rights:fresh,documents:all,order,today:d.today(),year});
    d.reserve(plan.reservation);
    d.prepare({requestId,id:plan.id,actor:verifiedEmail,previous:null,after:plan.after});
    const receipt=d.commit(plan.write),saved=OR_BIKE_CORE.verifyBikeCreate(plan,receipt,orBikeDecode_(d.get(plan.id),plan.id));
    // A lost receipt or interrupted registry append intentionally leaves a
    // prepared checkpoint and blocks all further operations for reconciliation.
    d.appendSourceOrder(order,plan.id);
    d.complete(requestId,saved.revision);
    return {ok:true,source:'firestore',record:saved,year};
   }
   const {id,expectedRevision,column,value,requestId}=request;
   orBikeRequire_(orBikeId_(id)&&order.includes(id)&&orBikeRevision_(expectedRevision)&&orBikeUuid_(requestId)&&[1,2,3,6,7,8].includes(column),'Invalid Bike Nights save request.');
   orBikeRequire_(!d.checkpointExists(requestId),'Duplicate request; refresh instead of retrying.');
   d.reserve({reads:3,writes:1,deletes:0,storage:65536,egress:1048576});
   const raw=d.get(id);orBikeRequire_(raw,'Bike Nights document unavailable.');
   const current=orBikeDecode_(raw,id);
   const plan=OR_BIKE_CORE.planBikeRawEdit({current,id,expectedRevision,column,value,rights:fresh});
   if(plan.after.dateLocal.slice(0,4)!==plan.previous.record.dateLocal.slice(0,4)){
    const all=queryAll(),newYear=plan.after.dateLocal.slice(0,4),selected=OR_BIKE_CORE.bikeYearSelection({documents:all,order,today:d.today(),year:newYear});
    orBikeRequire_(selected.documents.length<OR_BIKE_CORE.BIKE_YEAR_CAP,'Annual Bike Nights capacity reached.');
    // Re-reserve the mutation after the read-only reconciliation reservation.
    d.reserve({reads:2,writes:1,deletes:0,storage:65536,egress:1048576});
   }
   d.prepare({requestId,id,actor:verifiedEmail,previous:plan.previous,after:plan.after});
   const receipt=d.commit(plan.write);
   const saved=OR_BIKE_CORE.verifyBikeRawEdit(plan,receipt,orBikeDecode_(d.get(id),id));
   d.complete(requestId,saved.revision);
   return {ok:true,source:'firestore',record:saved};
  });
 }
 return {handle};
}
