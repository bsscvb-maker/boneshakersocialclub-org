/** OneRoad remaining modules: exact source selectors and guarded staged reads.
 * This file is not registered in the public/production broker. Only verified
 * server code may supply bindings, manifests, permissions or a service token.
 * Never expose functions ending in _ through Apps Script doPost.
 */
const OR_REMAINING_VIEWS = Object.freeze({
 sponsors:{
  contributions:["sponsors","'Sponsor Contributions'!A1:R2000","FORMATTED_VALUE"],
  current:["sponsors","'Sponsors - Current'!A1:Z200","FORMATTED_VALUE"],
  prospective:["sponsors","'Sponsors - Prospective'!A1:Z200","FORMATTED_VALUE"],
  requests:["sponsors","'Requests'!A1:Z1000","FORMATTED_VALUE"],
  reviewed:["sponsors","'Sponsorships New Reviewed'!A1:Q1000","FORMATTED_VALUE"]
 },
 tracker:{tasks:["tracker","getAll","RECORDS"]},
 storage:{inventory:["membership","'Storage Inventory'!A1:K10000","FORMATTED_VALUE"]},
 marketplace:{
  orders:["marketplace","'Orders'!A1:T1000","FORMATTED_VALUE"],
  activity:["marketplace","'Merchandise Activity'!A1:G1000","FORMATTED_VALUE"]
 },
 membership:{
  dues:["membership","'Dues Payments'!A1:O1000","FORMATTED_VALUE"],
  charter:["membership","'Charter'!A1:Z1000","FORMATTED_VALUE"],
  lifer:["membership","'Lifer'!A1:AB1000","FORMATTED_VALUE"],
  presidents:["membership","'Past Presidents'!A1:I1000","FORMATTED_VALUE"],
  roster2027:["membership","'2027'!1:856","FORMATTED_VALUE"],
  roster2026:["membership","'2026'!A1:AH855","FORMATTED_VALUE"],
  roster2025:["membership","'2025'!A1:Z1000","FORMATTED_VALUE"]
 },
 finance:{
  transactions2026:["finance","'Transactions-2026'!A1:Q","FORMATTED_VALUE"],
  transactions2026Formula:["finance","'Transactions-2026'!A1:Q","FORMULA"],
  transactions2025:["finance","'Transactions-2025'!A1:P1000","FORMATTED_VALUE"]
 }
});
// These candidates correspond to existing client reads, not proof that the
// particular view or collection has been copied or independently accepted.
function orRemainingView_(module,view){
 orSnapshotAssert_(orSnapshotOwn_(OR_REMAINING_VIEWS,module)&&orSnapshotOwn_(OR_REMAINING_VIEWS[module],view));
 const [book,range,render]=OR_REMAINING_VIEWS[module][view];
 return {module,view,book,range,render};
}
/** The client supplies only logical view keys, never a path or a range. */
function orRemainingRequest_(request){
 orSnapshotAssert_(request&&typeof request==='object'&&!Array.isArray(request)&&Object.keys(request).sort().join(',')==='action,module,view'&&request.action==='oneRoadRemainingRead');
 return orRemainingView_(request.module,request.view);
}
/** An exact privately reconciled manifest must bind to this actual view and
 * representation. A copy of records is not enough: row order, blanks,
 * rendered/formula representation, and rollback need separate evidence. */
function orRemainingManifest_(route,manifest){
 orSnapshotAssert_(manifest&&manifest.module===route.module&&manifest.source&&manifest.source.book===route.book&&manifest.source.range===route.range&&manifest.source.render===route.render);
 const plan=orSnapshotPlan_(manifest,route.view);
 orSnapshotAssert_(plan.view.format===(route.render==='RECORDS'?'records':'sheet'));
 if(plan.view.format==='sheet'){
  orSnapshotAssert_(Array.isArray(plan.view.rowWidths)&&plan.view.rowWidths.length===plan.view.rowCount&&plan.view.rowWidths.every(w=>orSnapshotCount_(w,plan.view.columns.length)));
 }else orSnapshotAssert_(plan.view.columns.includes('id')&&plan.view.columns.includes('text'));
 return plan;
}
function orRemainingResponse_(route,manifest,docs){
 const plan=orRemainingManifest_(route,manifest),projected=orSnapshotProject_(manifest,route.view,docs);
 if(route.render==='RECORDS'){
  const ids=new Set();
  for(const row of projected.records){
   orSnapshotAssert_(typeof row.text==='string'&&((typeof row.id==='string'&&row.id.trim())||Number.isSafeInteger(row.id))&&!ids.has(String(row.id)));
   ids.add(String(row.id));
  }
  return projected.records; // Tracker getAll consumes a bare array.
 }
 return projected.values.map((row,i)=>{
  const width=plan.view.rowWidths[i];
  orSnapshotAssert_(row.slice(width).every(v=>v===''));
  return row.slice(0,width);
 }); // management getSheetValues consumes row-major arrays.
}
/** Dedicated service transport: fixed project, explicit names, no retries,
 * no redirects, no collection scan, no ambient IAM credential. Only callable
 * after a verified reservation in the trusted broker's exclusive lock.
 * The returned array is subsequently checked against exact manifest revisions.
 */
function orRemainingBatchGet_(names,serviceIdToken){
 orSnapshotAssert_(Array.isArray(names)&&names.length>0&&names.length<=100&&new Set(names).size===names.length&&names.every(n=>typeof n==='string'&&n.startsWith(OR_SNAPSHOT_PREFIX)));
 orSnapshotAssert_(typeof serviceIdToken==='string'&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(serviceIdToken));
 const response=UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/bssc-members-portal/databases/(default)/documents:batchGet',{
  method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+serviceIdToken},payload:JSON.stringify({documents:names}),followRedirects:false,muteHttpExceptions:true
 });
 orSnapshotAssert_(response.getResponseCode()===200);
 const result=JSON.parse(response.getContentText());
 orSnapshotAssert_(Array.isArray(result)&&result.length===names.length);
 return result;
}
/** Private broker boundary. The binding owns lock, permission refresh,
 * billing/Spark verification, quota evidence, durable reservation, scoped
 * identity pinning and reconciliation. No browser data may supply bindings.
 * All production reads remain disabled until these trusted bindings exist.
 * A missing metric, stale proof, exception, unknown mode or malformed receipt
 * prevents every provider call. No automatic fallback to a legacy source.
 */
function orRemainingFreshQuota_(q){
 const checked=Date.parse(q&&q.checkedAt);
 return orSnapshotEvidenceReady_(q)&&Number.isFinite(checked)&&checked<=Date.now()&&Date.now()-checked<=60000;
}
function orRemainingRead_(request,verifiedEmail,b){
 const route=orRemainingRequest_(request);
 orSnapshotAssert_(typeof verifiedEmail==='string'&&verifiedEmail.trim()&&b&&typeof b.exclusive==='function');
 return b.exclusive(()=>{
  orSnapshotAssert_(b.mode(route.module)==='firestore'&&b.permission(verifiedEmail,route)===true&&b.sparkVerified()===true&&orRemainingFreshQuota_(b.evidence()));
  const manifest=b.manifest(route),plan=orRemainingManifest_(route,manifest);
  orSnapshotAssert_(b.reconciled(route,manifest)===true);
  const results=[];
  // 4 MiB/document is a deliberately conservative reservation bound, NOT
  // measured transfer. Never use a reservation as a provider observation.
  for(let i=0;i<plan.documents.length;i+=100){
   const names=plan.documents.slice(i,i+100),bounds=[names.length+1,0,0,0,names.length*4194304];
   const receipt=b.reserve(route,bounds);
   orSnapshotAssert_(receipt&&receipt.persisted===true&&receipt.project==='bssc-members-portal'&&receipt.cap===0.9&&Array.isArray(receipt.bounds)&&JSON.stringify(receipt.bounds)===JSON.stringify(bounds)&&orRemainingFreshQuota_(receipt.quota));
   const token=b.scopedToken(route); // must be independently pinned to module UID
   const docs=b.batchGet(names,token);
   orSnapshotAssert_(Array.isArray(docs)&&docs.length===names.length);
   results.push(...docs);
  }
  return orRemainingResponse_(route,manifest,results);
 });
}
