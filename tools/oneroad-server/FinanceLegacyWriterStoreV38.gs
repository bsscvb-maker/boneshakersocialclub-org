/** Existing private Apps Script broker storage/identity binding. No Firestore
 * calls, no new collection or scope. Deployment requires owner-controlled
 * initialization in existing Sheets authority, then coordination with external
 * writers and source protection before activation.
 */
const OR_FINANCE_WRITER_STATE_KEY_V38_='ONEROAD_FINANCE_PRIVATE_WRITER_FENCE_V38';
function orFinanceLegacyWriterReadStateV38_(p){
 const raw=p.getProperty(OR_FINANCE_WRITER_STATE_KEY_V38_);
 orFinanceFenceAssertV38_(typeof raw==='string'&&raw.length>0&&raw.length<=8000,'Private Finance writer fence not initialized');
 const text=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(raw),'application/gzip','writer-fence.gz')).getDataAsString();
 orFinanceFenceAssertV38_(text.length<=131072,'Private Finance writer journal too large');
 return orFinanceFenceStateV38_(JSON.parse(text));
}
function orFinanceLegacyWriterPersistV38_(p,state){
 orFinanceFenceStateV38_(state);
 const raw=orFinanceStableRequestV36_(state);
 const packed=Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(raw,'application/json')).getBytes());
 // Single bounded atomic script-property replacement under the broker lock.
 // Never split/overwrite a multi-part state or ignore an over-limit lease journal.
 orFinanceFenceAssertV38_(Utilities.newBlob(packed).getBytes().length<=8000,'Writer journal too large; reconcile and compact resolved leases');
 p.setProperty(OR_FINANCE_WRITER_STATE_KEY_V38_,packed);
 orFinanceFenceAssertV38_(p.getProperty(OR_FINANCE_WRITER_STATE_KEY_V38_)===packed,'Private Finance writer state not saved');
 const read=orFinanceLegacyWriterReadStateV38_(p);
 orFinanceFenceAssertV38_(orFinanceStableRequestV36_(read)===raw,'Private Finance writer state readback mismatch');
 return read;
}
function orFinanceLegacyWriterTransportV38_(p){
 return {withLock:fn=>{const lock=LockService.getScriptLock();orFinanceFenceAssertV38_(lock.tryLock(1000),'Finance writer fence busy; refresh');try{return fn();}finally{lock.releaseLock();}},
  readState:()=>orFinanceLegacyWriterReadStateV38_(p),persistAndReadback:state=>orFinanceLegacyWriterPersistV38_(p,state),
  mode:()=>p.getProperty('ONEROAD_FINANCE_MODE'),sparkOnly:()=>p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226',now:()=>Date.now(),stable:orFinanceStableRequestV36_};
}
function orFinanceLegacyWriterBrokerV38_(request,email){
 const p=PropertiesService.getScriptProperties(),spec=OR_PRIVATE_SOURCE_V1.find(x=>x[0]==='finance');
 orFinanceFenceAssertV38_(spec&&typeof request.token==='string'&&typeof email==='string','Finance writer authentication required');
 const book=spec[1],identity=portalControlRequest_({action:'portalAccess'},email),direct=orEvtStageFileAccess_(DriveApp.getFileById(book),email);
 // The original workbook ACL and user token still apply; the permit grants no
 // additional Google Sheets rights. Exact role/target checks follow in dispatch.
 orFinanceFenceAssertV38_(identity?.email===email&&['owner','write'].includes(direct),'Existing Finance workbook write permission required');
 const probe=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(book)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true});
 orFinanceFenceAssertV38_(probe.getResponseCode()===200&&JSON.parse(probe.getContentText()).spreadsheetId===book,'Existing Finance workbook token not verified');
 return orFinanceLegacyWriterDispatchV38_(request,{writer:'portal',actor:email,identity,direct,workbookTokenVerified:true},orFinanceLegacyWriterTransportV38_(p));
}
function oneRoadInitializeFinanceLegacyWriterFenceV38(){
 orQuickOwner_();
 const p=PropertiesService.getScriptProperties(),io=orFinanceLegacyWriterTransportV38_(p);
 return io.withLock(()=>{
  orFinanceFenceAssertV38_(io.sparkOnly()&&io.mode()==='sheets','Existing Spark Sheets authority required for writer-fence initialization');
  if(p.getProperty(OR_FINANCE_WRITER_STATE_KEY_V38_)){
   const existing=io.readState();orFinanceFenceAssertV38_(existing.phase==='open','Existing writer fence is not open; do not reset');
   return {schema:1,alreadyInitialized:true,generation:existing.generation,source:'sheets',sparkOnly:true};
  }
  const s=io.persistAndReadback({schema:1,phase:'open',generation:1,leases:[]});
  return {schema:1,alreadyInitialized:false,generation:s.generation,source:'sheets',sparkOnly:true};
 });
}
