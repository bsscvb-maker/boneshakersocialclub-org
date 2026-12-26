/**
 * Source-proof-bound target registry and offline synchronization queue.
 * No provider transport, credentials, live route, write or quota exception.
 * Unknown collection names/immutable target IDs are never invented.
 */
const OR_SYNC_SCOPE_V1 = Object.freeze([
 ['sponsors',129,[
  ['Sponsor Contributions','sponsorContributions',26,18],
  ['Sponsors - Current','sponsorRegisters',14,26],
  ['Sponsors - Prospective','sponsorRegisters',2,26],
  ['Requests','sponsorRequests',3,15],
  ['Sponsorships New Reviewed','sponsorReviewHistory',84,17]
 ]],
 ['tracker',274,[['Tasks',null,121,26],['BSSC Task Intake',null,153,26]]],
 ['storage',90,[['Storage Inventory',null,90,11]]],
 ['marketplace',113,[['Orders',null,36,20],['Merchandise Activity',null,76,7],['Vendor Payments',null,1,11]]],
 ['membership',1381,[['2027',null,null,39],['2026',null,null,37],['2025',null,null,26],['Dues Payments',null,null,15]]],
 ['finance',1073,[['Transactions-2026',null,930,17],['Transactions-2025',null,143,16]]]
]);
function orSyncAssert_(ok){if(!ok)throw Error('Synchronization stays on hold: incomplete or inconsistent proof');}
function orSyncHash_(s){return typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);}
function orSyncInt_(n){return Number.isSafeInteger(n)&&n>=0;}
function orSyncProofPlan_(proof,now){
 orSyncAssert_(proof&&proof.schema===1&&proof.project==='bssc-members-portal'&&proof.cap===0.9&&proof.productionEnabled===false&&proof.transferVerified===false);
 const checked=Date.parse(proof.checkedAt);
 orSyncAssert_(Number.isFinite(now)&&Number.isFinite(checked)&&checked<=now&&now-checked<=3600000&&Array.isArray(proof.report)&&proof.report.length===17);
 const modules=[],queue=[],seen=new Set();
 for(const [module,previousCount,views] of OR_SYNC_SCOPE_V1){
  const targets=[];
  for(const [tab,collection,copied,columns] of views){
   const matches=proof.report.filter(p=>p&&p.module===module&&p.tab===tab);
   orSyncAssert_(matches.length===1);const p=matches[0];seen.add(p);
   orSyncAssert_(orSyncHash_(p.sourceDigest)&&orSyncHash_(p.backupDigest)&&orSyncInt_(p.sourceRows)&&orSyncInt_(p.backupRows)&&p.sourceRows>0&&p.backupRows>0);
   orSyncAssert_([p.added,p.removed,p.entered,p.effective].every(Array.isArray)&&p.removed.length===0&&p.entered.length===0);
   const intake=module==='tracker'&&tab==='BSSC Task Intake',waiver=module==='membership'&&tab==='2026';
   orSyncAssert_(p.added.length===(intake?3:0)&&p.effective.length===(waiver?44:0)&&p.sourceRows===p.backupRows+p.added.length);
   if(!intake&&!waiver)orSyncAssert_(p.sourceDigest===p.backupDigest);
   if(intake||waiver)orSyncAssert_(p.sourceDigest!==p.backupDigest);
   for(const [i,row] of p.added.entries()){
    orSyncAssert_(row===p.backupRows+i+1);
    queue.push({module,tab,kind:'append-intake',row,column:null,sourceDigest:p.sourceDigest,targetDocument:null,operation:null,hold:'immutable target ID and absence proof required'});
   }
   const coords=new Set();
   for(const c of p.effective){
    orSyncAssert_(Array.isArray(c)&&c.length===2&&orSyncInt_(c[0])&&c[0]>=2&&c[0]<=p.sourceRows&&c[1]===16&&!coords.has(c[0]));
    coords.add(c[0]);
    queue.push({module,tab,kind:'recalculated-waiver',row:c[0],column:16,sourceDigest:p.sourceDigest,targetDocument:null,operation:null,hold:'exact target ID, stored representation and revision required'});
   }
   targets.push({tab,collection,copied,columns,sourceRows:p.sourceRows,sourceDigest:p.sourceDigest,targetIdentityVerified:false,targetDocumentMapVerified:false});
  }
  modules.push({module,previouslyCopied:previousCount,collectionScopeKnown:targets.every(t=>t.collection!==null),targetBindingComplete:false,targets});
 }
 orSyncAssert_(seen.size===proof.report.length&&queue.length===47&&modules.reduce((n,m)=>n+m.previouslyCopied,0)===3060);
 return {schema:1,project:proof.project,sourceCheckedAt:proof.checkedAt,cap:0.9,transferVerified:false,productionEnabled:false,modules,queue};
}
/** Prepare a conditional operation only from an independently reconciled
 * private target manifest, never from row number, email, or record title.
 * No application/executor is included. Provider reservation and fresh source
 * proof must be rechecked later; this does not authorize any request.
 */
function orSyncConditionalIntent_(entry,binding){
 orSyncAssert_(entry&&binding&&binding.project==='bssc-members-portal'&&binding.module===entry.module&&binding.tab===entry.tab&&binding.sourceDigest===entry.sourceDigest&&orSyncHash_(entry.sourceDigest));
 orSyncAssert_(binding.row===entry.row&&binding.column===entry.column&&binding.independentIdentityVerified===true&&binding.schemaVerified===true&&binding.permissionVerified===true);
 orSyncAssert_(typeof binding.immutableId==='string'&&binding.immutableId.trim()===binding.immutableId&&binding.immutableId.length>0&&binding.immutableId.length<=1500);
 const prefix='projects/bssc-members-portal/databases/(default)/documents/';
 orSyncAssert_(typeof binding.collection==='string'&&/^[A-Za-z0-9_-]+$/.test(binding.collection)&&typeof binding.document==='string'&&binding.document.startsWith(prefix+binding.collection+'/'));
 const id=binding.document.slice((prefix+binding.collection+'/').length);
 orSyncAssert_(/^[A-Za-z0-9_.-]{1,1500}$/.test(id)&&!['.','..'].includes(id)&&binding.immutableId!==String(entry.row));
 const scope=OR_SYNC_SCOPE_V1.find(x=>x[0]===entry.module);
 orSyncAssert_(scope&&scope[2].some(x=>x[0]===entry.tab&&(!x[1]||x[1]===binding.collection))&&binding.collectionScopeVerified===true);
 if(entry.kind==='append-intake'){
  orSyncAssert_(entry.module==='tracker'&&entry.tab==='BSSC Task Intake'&&entry.column===null&&binding.targetAbsentVerified===true&&binding.updateTime===null);
  return {kind:'conditional-create',document:binding.document,precondition:{exists:false},productionAuthorized:false};
 }
 orSyncAssert_(entry.kind==='recalculated-waiver'&&entry.module==='membership'&&entry.tab==='2026'&&entry.column===16&&binding.targetAbsentVerified===false&&binding.formulaPreservationVerified===true&&typeof binding.field==='string'&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(binding.field)&&!['__proto__','constructor','prototype'].includes(binding.field));
 orSyncAssert_(typeof binding.updateTime==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(binding.updateTime)&&Number.isFinite(Date.parse(binding.updateTime)));
 return {kind:'conditional-update',document:binding.document,fieldMask:[binding.field],precondition:{updateTime:binding.updateTime},productionAuthorized:false};
}
