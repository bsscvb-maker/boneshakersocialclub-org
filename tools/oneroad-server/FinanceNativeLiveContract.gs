/** Finance transaction-only production binding contract.
 * Role keys verified against live portal configuration 2026-12-27.
 * No provider calls here: the authenticated broker must inject the actual transport,
 * quota reservation, live authority state and locked read/commit/readback operations.
 * Source switch and auxiliary Finance workflows deliberately remain separate.
 */
function orFinanceNativeRightsV36_(identity,direct,verifiedEmail){
  if(!identity||identity.email!==verifiedEmail||typeof verifiedEmail!=='string'||!verifiedEmail.includes('@'))return {read:false,write:false};
  const canRead=['owner','write','read'].includes(direct),canWrite=['owner','write'].includes(direct);
  if(identity.isAdmin===true)return {read:canRead,write:canWrite};
  const p=identity.permissions||{},parent=p.finance,child=p['finance/transactions2026'];
  return {read:canRead&&['read','write'].includes(parent)&&['read','write'].includes(child),
    write:canWrite&&parent==='write'&&child==='write'};
}
function orFinanceStableRequestV36_(value){
  if(value===null||typeof value==='string'||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(orFinanceStableRequestV36_).join(',')+']';
  orFinancePlanAssert_(value&&typeof value==='object','Invalid request value');
  return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+orFinanceStableRequestV36_(value[k])).join(',')+'}';
}
function orFinanceNativeRequestV36_(request){
  const action=request?.mutation;
  orFinancePlanAssert_(request?.sheet==='Transactions-2026'&&['append','edit','archive','restore'].includes(action),'Unsupported Finance mutation');
  orFinancePlanAssert_(/^[A-Za-z0-9_-]{16,80}$/.test(request.operationId||'')&&orFinancePlanRevision_(request.expectedLedgerRevision),'Invalid Finance operation or revision');
  const out={action,operationId:request.operationId,expectedLedgerRevision:request.expectedLedgerRevision};
  if(action==='append'){
    orFinancePlanAssert_(Array.isArray(request.rows)&&request.rows.length>=1&&request.rows.length<=12,'Expected bounded transaction batch');
    out.rows=request.rows.map(r=>orFinancePlanCells_(r,true));
  }else{
    orFinancePlanAssert_(Array.isArray(request.targets)&&request.targets.length>=1&&request.targets.length<=12,'Expected bounded transaction targets');
    out.targets=request.targets.map(t=>{
      orFinancePlanAssert_(t&&typeof t.document==='string'&&orFinancePlanRevision_(t.expectedRevision),'Invalid native target revision');
      const rec={document:t.document,expectedRevision:t.expectedRevision};
      if(action==='edit'){
        orFinancePlanAssert_(Array.isArray(t.changes)&&t.changes.length>=1&&t.changes.length<=15,'Expected bounded transaction edit');
        rec.changes=t.changes.map(c=>{orFinancePlanAssert_(c&&Number.isInteger(c.column),'Invalid Finance edit column');return {column:c.column,value:orFinancePlanCell_(c.value)};});
      }
      return rec;
    });
  }
  return out;
}
function orFinanceNativeViewV36_(projection,rights){
  // Raw helper values, private balances contracts, provider identity and service tokens
  // never cross the broker boundary. Current transaction data is returned solely
  // to identities granted the existing Transactions-2026 permission.
  return {schema:1,source:projection.source,sheet:projection.sheet,ledgerRevision:projection.ledgerRevision,nextRow:projection.nextRow,rights,
    rows:projection.rows,records:projection.records.map(r=>({document:r.document,updateTime:r.updateTime,sourceRow:r.sourceRow,archived:r.archived,cells:r.sourceCells}))};
}
function orFinanceNativeSimulateV36_(snapshot,plan){
  const docs=JSON.parse(JSON.stringify(snapshot.documents)), byId=new Map(docs.map(d=>[d.document,d]));
  for(const i of plan.intents){
    const overlay={nativeFinanceCells:i.sourceCells.slice(),nativeFinanceArchived:i.archived,nativeFinanceOrdinal:i.sourceRow,nativeFinanceLastOperation:plan.operationId};
    if(i.kind==='create'){orFinancePlanAssert_(!byId.has(i.document),'Simulated append conflicts with existing record');docs.push({document:i.document,updateTime:plan.expectedLedgerRevision,fields:{...overlay,nativeFinanceOrigin:'firebase',nativeFinanceSheet:'Transactions-2026',nativeFinanceOriginalCells:i.sourceCells.slice()}});}
    else{const d=byId.get(i.document);orFinancePlanAssert_(d&&d.updateTime===i.precondition.updateTime,'Simulated transaction revision changed');Object.assign(d.fields,overlay);}
  }
  return orFinanceProjectLedger_({...snapshot.context,nextRow:plan.nextRow},docs,snapshot.calculators);
}
function orFinanceNativeLiveDispatchV36_(request,session,io){
  const action=request?.action;
  orFinancePlanAssert_(request?.sheet==='Transactions-2026'&&['portalFinanceNativeStatus','portalFinanceNativeRead','portalFinanceNativeMutate'].includes(action),'Unsupported Finance route');
  // Authentication and workbook token are checked by the actual broker first.
  const rights=orFinanceNativeRightsV36_(session?.identity,session?.direct,session?.verifiedEmail);
  orFinancePlanAssert_(session?.workbookTokenVerified===true&&rights.read,'Finance transaction access denied');
  const mode=io.authority(),sparkOnly=io.sparkOnly()===true,active=sparkOnly&&mode==='firebase-native-verified';
  if(action==='portalFinanceNativeStatus')return {source:active?'firebase':sparkOnly&&mode==='sheets'?'sheets':'hold',sparkOnly,rights};
  orFinancePlanAssert_(active,'Native Finance authority not enabled');
  orFinancePlanAssert_(action!=='portalFinanceNativeMutate'||rights.write,'Finance transactions are read-only for this identity');
  // The transport must acquire the same broker lock used for all Finance writers.
  // It must check authority again inside the lock and fail closed on quota/readback.
  return io.withLock(()=>{
    orFinancePlanAssert_(io.sparkOnly()===true&&io.authority()==='firebase-native-verified','Finance authority changed; refresh');
    if(action==='portalFinanceNativeRead'){
      const s=io.readSnapshot();
      return orFinanceNativeViewV36_(orFinanceProjectLedger_(s.context,s.documents,s.calculators),rights);
    }
    const req=orFinanceNativeRequestV36_(request),actor=session.verifiedEmail,digest=io.digest(orFinanceStableRequestV36_(req));
    orFinancePlanAssert_(/^[a-f0-9]{64}$/.test(digest),'Invalid operation digest');
    const expected={operationId:req.operationId,actor,requestDigest:digest,action:req.action};
    const existing=io.readReceipt(req.operationId);
    if(existing)return {...orFinanceCheckReceipt_(existing,expected),verified:true};
    const s=io.readSnapshot(),projection=orFinanceProjectLedger_(s.context,s.documents,s.calculators);
    const context={...s.context,authorized:true,verified:true,actor,sheet:'Transactions-2026',records:projection.records};
    const plan=orFinanceNativeMutationPlan_(context,req);
    // Before a provider write, simulate all row changes and recompute both balance
    // contracts. Invalid historical/derived values fail without altering ledger.
    orFinanceNativeSimulateV36_(s,plan);
    const commit=orFinanceBuildAtomicCommit_(plan,io.config,{authorized:true,nativeAuthority:true,balanceProjectionVerified:true,requestDigest:digest,ledgerRevision:projection.ledgerRevision});
    const response=io.commit(commit,plan);
    // An uncertain commit is never silently retried. A fresh call with the same
    // operation ID obtains its create-only receipt before planning any new write.
    orFinancePlanAssert_(response?.confirmed===true,'Finance save not confirmed; retry with same operation ID');
    const readback=io.verifyCommit(plan,response);
    orFinancePlanAssert_(readback?.verified===true&&readback.ledgerRevision===response.ledgerRevision,'Finance save readback not confirmed; retry with same operation ID');
    const receipt=orFinanceCheckReceipt_(readback.receipt,expected);
    orFinancePlanAssert_(receipt.nextRow===plan.nextRow&&receipt.documents.length===plan.intents.length&&receipt.documents.every((d,i)=>d===plan.intents[i].document&&receipt.rowOrdinals[i]===plan.intents[i].sourceRow),'Finance save receipt differs from plan; reconcile');
    return {...receipt,duplicate:false,verified:true,ledgerRevision:readback.ledgerRevision};
  });
}
