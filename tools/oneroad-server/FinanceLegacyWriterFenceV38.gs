/** Private, provider-independent Finance cutover writer-fence contract.
 * A permit is a supplemental coordination mechanism, NOT proof that an old
 * Apps Script, cached client, or direct spreadsheet editor was fenced.
 * Production adapter must use the existing broker lock and verified private
 * property persistence; never place a permit or a transaction payload in Firestore.
 */
const OR_FINANCE_FENCE_TARGETS_V38_=Object.freeze(['transactions','control','bank-feed','bank-review','bank-status','tally']);
const OR_FINANCE_FENCE_SCOPE_V38_=Object.freeze({
 transactions2026:['transactions'],reconciliation:['transactions','bank-review'],control:['control','bank-status','bank-review','bank-feed'],
 tally:['tally','transactions'],dashboard:['transactions'],bankSync:['bank-feed','bank-review','bank-status','control','transactions'],
 tallyService:['tally','transactions']
});
function orFinanceFenceAssertV38_(ok,msg){if(!ok)throw Error(msg);}
function orFinanceFenceNowV38_(n){return Number.isSafeInteger(n)&&n>0;}
function orFinanceFenceIdV38_(x){return typeof x==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(x);}
function orFinanceFenceStateV38_(s){
 const a=orFinanceFenceAssertV38_;
 a(s?.schema===1&&['open','freezing','native','rollback-hold'].includes(s.phase)&&Number.isSafeInteger(s.generation)&&s.generation>=1&&Array.isArray(s.leases)&&s.leases.length<=64,'Verified Finance writer-fence state required');
 const ids=new Set();for(const l of s.leases){
  a(orFinanceFenceIdV38_(l.id)&&!ids.has(l.id)&&l.generation===s.generation&&typeof l.actor==='string'&&l.actor.length>0&&l.actor.length<=160&&['portal','bank','tally'].includes(l.writer)&&typeof l.scope==='string'&&OR_FINANCE_FENCE_SCOPE_V38_[l.scope]&&['issued','confirmed','not-dispatched','uncertain'].includes(l.state)&&orFinanceFenceNowV38_(l.issuedAt)&&orFinanceFenceNowV38_(l.deadlineAt)&&l.deadlineAt>l.issuedAt&&Array.isArray(l.targets)&&l.targets.length>0&&l.targets.length<=6&&new Set(l.targets).size===l.targets.length&&l.targets.every(x=>OR_FINANCE_FENCE_TARGETS_V38_.includes(x)),'Malformed Finance writer lease');ids.add(l.id);
 }
 return s;
}
function orFinanceFenceRoleV38_(session,scope,targets){
 const allowed=OR_FINANCE_FENCE_SCOPE_V38_[scope],all=Array.isArray(targets)&&targets.length>0&&targets.length<=6&&new Set(targets).size===targets.length&&targets.every(t=>allowed?.includes(t));
 if(!all||!session)return false;
 // Server-to-server identity must be verified by the existing signed Bank
 // or Tally service authentication, not by a caller-supplied role string.
 if(session.writer==='bank'||session.writer==='tally')return session.signedWriterVerified===true&&typeof session.actor==='string'&&((session.writer==='bank'&&scope==='bankSync')||(session.writer==='tally'&&scope==='tallyService'));
 if(session.writer!=='portal'||session.workbookTokenVerified!==true||!['owner','write'].includes(session.direct)||!session.identity||session.identity.email!==session.actor||typeof session.actor!=='string'||!session.actor.includes('@')||!['transactions2026','reconciliation','control','tally','dashboard'].includes(scope))return false;
 if(session.identity.isAdmin===true)return true;
 const p=session.identity.permissions||{},key='finance/'+scope;
 // Match existing module/child write permissions. Automatic Dashboard repair
 // can use the legacy writer only when the exact transaction grant is present.
 if(p.finance!=='write'||(Object.prototype.hasOwnProperty.call(p,key)?p[key]:p.finance)!=='write')return false;
 if(scope==='dashboard')return p['finance/transactions2026']==='write';
 return true;
}
function orFinanceFenceStatusV38_(state,mode,sparkOnly,accepted){
 const s=orFinanceFenceStateV38_(state);
 const open=sparkOnly===true&&mode==='sheets'&&s.phase==='open';
 const active=sparkOnly===true&&mode==='firestore-native-verified-v36'&&s.phase==='native'&&accepted?.schema===1&&accepted.generation===s.generation&&accepted.verified===true&&accepted.sparkOnly===true;
 return {schema:1,source:open?'sheets':active?'firebase':'hold',sparkOnly:sparkOnly===true,legacyWritesAllowed:open,generation:s.generation};
}
function orFinanceFenceCompactV38_(state,now){
 const s=orFinanceFenceStateV38_(state);
 orFinanceFenceAssertV38_(s.phase==='open'&&orFinanceFenceNowV38_(now),'Lease compaction only while legacy gate is open');
 return {...s,leases:s.leases.filter(l=>['issued','uncertain'].includes(l.state)||!Number.isSafeInteger(l.resolvedAt)||now-l.resolvedAt<=900000)};
}
function orFinanceFencePermitV38_(state,mode,sparkOnly,session,request,now){
 const a=orFinanceFenceAssertV38_,s=orFinanceFenceStateV38_(state),targets=request?.targets;
 a(orFinanceFenceNowV38_(now)&&orFinanceFenceIdV38_(request?.permitId),'Stable writer permit reference required');
 a(orFinanceFenceRoleV38_(session,request.scope,targets),'Finance legacy writer permission denied');
 a(orFinanceFenceStatusV38_(s,mode,sparkOnly).legacyWritesAllowed,'Legacy Finance writes fenced; source not open');
 const sorted=targets.slice().sort(),old=s.leases.find(l=>l.id===request.permitId);
 if(old){a(old.actor===session.actor&&old.writer===session.writer&&old.scope===request.scope&&JSON.stringify(old.targets)===JSON.stringify(sorted),'Writer permit identity differs');a(old.state==='issued'&&now<=old.deadlineAt,'Writer permit already resolved or expired; reconcile');return {state:s,permit:old,duplicate:true};}
 // Resolved leases are retained for this generation until bounded cleanup;
 // an expired issued/uncertain lease must never disappear automatically.
 a(!s.leases.some(l=>l.actor===session.actor&&l.writer===session.writer&&['issued','uncertain'].includes(l.state)),'Previous Finance writer outcome unconfirmed; reconcile before another write');
 a(s.leases.length<64,'Writer lease journal full; reconcile before another write');
 const permit={id:request.permitId,generation:s.generation,actor:session.actor,writer:session.writer,scope:request.scope,targets:sorted,issuedAt:now,deadlineAt:now+60000,state:'issued'};
 return {state:{...s,leases:[...s.leases,permit]},permit,duplicate:false};
}
function orFinanceFenceResolveV38_(state,session,request,now){
 const a=orFinanceFenceAssertV38_,s=orFinanceFenceStateV38_(state);
 a(orFinanceFenceNowV38_(now)&&orFinanceFenceIdV38_(request?.permitId)&&['confirmed','not-dispatched','uncertain'].includes(request?.outcome),'Invalid writer completion');
 const l=s.leases.find(x=>x.id===request.permitId);
 a(l&&l.actor===session?.actor&&l.writer===session?.writer&&l.scope===request.scope&&request.generation===s.generation&&orFinanceFenceRoleV38_(session,request.scope,l.targets),'Writer permit not owned by this authenticated identity');
 if(l.state===request.outcome)return {state:s,duplicate:true};
 // An uncertain write cannot be downgraded to not-dispatched/confirmed by
 // an ordinary browser acknowledgment. It needs independently verified source reconciliation.
 a(l.state==='issued','Writer outcome already resolved; reconcile');
 return {state:{...s,leases:s.leases.map(x=>x.id===l.id?{...x,state:request.outcome,resolvedAt:now}:x)},duplicate:false};
}
function orFinanceFenceFreezeV38_(state,ownerVerified,now){
 const a=orFinanceFenceAssertV38_,s=orFinanceFenceStateV38_(state);
 a(ownerVerified===true&&s.phase==='open'&&orFinanceFenceNowV38_(now),'Only an authorized owner can close the legacy writer gate');
 return {...s,phase:'freezing',closedAt:now};
}
function orFinanceFenceReconcileLeaseV38_(state,ownerVerified,proof){
 const a=orFinanceFenceAssertV38_,s=orFinanceFenceStateV38_(state);
 a(ownerVerified===true&&s.phase==='freezing'&&proof?.verified===true&&proof.generation===s.generation&&orFinanceFenceIdV38_(proof.permitId)&&typeof proof.sourceDigest==='string'&&/^[a-f0-9]{64}$/.test(proof.sourceDigest),'Independent source reconciliation required');
 const l=s.leases.find(x=>x.id===proof.permitId);
 a(l&&['issued','uncertain'].includes(l.state),'No unresolved writer lease to reconcile');
 return {...s,leases:s.leases.map(x=>x.id===l.id?{...x,state:'confirmed',reconciled:true,reconciliationDigest:proof.sourceDigest}:x)};
}
function orFinanceFenceActivateV38_(state,ownerVerified,proof,now){
 const a=orFinanceFenceAssertV38_,s=orFinanceFenceStateV38_(state);
 a(ownerVerified===true&&s.phase==='freezing'&&orFinanceFenceNowV38_(now)&&!s.leases.some(l=>['issued','uncertain'].includes(l.state)),'Finance writer drain incomplete');
 // Even an empty permit journal is insufficient: these are separately observed
 // source/legacy writer facts, not claims inferred from the absence of leases.
 const checks=['portalGuardLive','legacyPortalVersionsFenced','bankWriterRouted','tallyWriterRouted','sourceProtectionVerified','oldWriterDrainVerified','sourceParityVerified','controlsVerified','reportsVerified','reconciliationVerified','nativePortalVerified','quotaReady','sparkOnly'];
 a(proof?.schema===1&&proof.generation===s.generation&&proof.verified===true&&checks.every(k=>proof[k]===true)&&/^[a-f0-9]{64}$/.test(proof.sourceDigest||'')&&Number.isSafeInteger(proof.checkedAt)&&proof.checkedAt>=s.closedAt&&proof.checkedAt<=now&&now-proof.checkedAt<=900000,'Sealed live cutover evidence required');
 return {state:{...s,phase:'native',activatedAt:now},accepted:{schema:1,generation:s.generation,verified:true,sparkOnly:true,sourceDigest:proof.sourceDigest,checkedAt:proof.checkedAt}};
}
function orFinanceFenceRollbackHoldV38_(state,ownerVerified){
 const s=orFinanceFenceStateV38_(state);orFinanceFenceAssertV38_(ownerVerified===true&&s.phase==='native','Authorized rollback hold required');
 return {...s,phase:'rollback-hold'}; // no automatic reopening of Sheets
}
// Authenticated broker route: use the existing global Finance lock, private
// durable writer journal, and exact readback. No provider operation is performed
// by a permit or completion. A completion is an acknowledgement, not source parity.
function orFinanceLegacyWriterDispatchV38_(request,session,io){
 const a=orFinanceFenceAssertV38_,action=request?.action;
 a(['portalFinanceLegacyWriterPermit','portalFinanceLegacyWriterResolve'].includes(action)&&typeof request.scope==='string','Unknown Finance writer route');
 a(session?.writer==='portal'&&session.workbookTokenVerified===true&&typeof session.actor==='string','Authenticated portal writer required');
 return io.withLock(()=>{
  const before=orFinanceFenceStateV38_(io.readState()),now=io.now();
  let result;
  if(action==='portalFinanceLegacyWriterPermit'){
   const compact=orFinanceFenceCompactV38_(before,now);
   result=orFinanceFencePermitV38_(compact,io.mode(),io.sparkOnly(),session,request,now);
  }else result=orFinanceFenceResolveV38_(before,session,request,now);
  const saved=io.persistAndReadback(result.state);
  a(io.stable(saved)===io.stable(result.state),'Finance writer journal write/readback not verified');
  if(action==='portalFinanceLegacyWriterPermit')return {schema:1,source:'sheets',legacyWritesAllowed:true,permitId:result.permit.id,generation:result.permit.generation,targets:result.permit.targets.slice(),deadlineAt:result.permit.deadlineAt};
  return {schema:1,permitId:request.permitId,outcome:request.outcome,verified:true};
 });
}
