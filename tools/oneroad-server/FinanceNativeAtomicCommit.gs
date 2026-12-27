/** Staged Firestore atomic commit builder for Finance only. No network or credentials.
 * Original imported sourceCells remain immutable on edits; native overlay carries changes.
 * Production binding must perform authorized read, exact plan validation, preflight and readback.
 */
function orFinanceAtomicAssert_(ok,message){if(!ok)throw new Error(message);}
function orFinanceAtomicValue_(x){
  if(x===null)return {nullValue:null};
  if(typeof x==='string')return {stringValue:x};
  if(typeof x==='boolean')return {booleanValue:x};
  if(typeof x==='number'&&Number.isFinite(x)){if(Number.isSafeInteger(x))return {integerValue:String(x)};return {doubleValue:x};}
  if(Array.isArray(x))return {arrayValue:{values:x.map(orFinanceAtomicValue_)}};
  throw new Error('Unsupported native Finance field type');
}
function orFinanceAtomicFields_(obj){return Object.fromEntries(Object.keys(obj).map(k=>[k,orFinanceAtomicValue_(obj[k])]));}
function orFinanceBuildAtomicCommit_(plan, config, evidence){
  orFinanceAtomicAssert_(plan&&plan.module==='finance'&&plan.source==='firebase'&&plan.atomicRequired===true&&plan.receiptCreateOnly===true&&plan.noSheetWrites===true&&Array.isArray(plan.intents)&&plan.intents.length>=1&&plan.intents.length<=12,'Verified Finance plan required');
  orFinanceAtomicAssert_(config&&typeof config.documentsRoot==='string'&&/^projects\/[^/]+\/databases\/\(default\)\/documents\/$/.test(config.documentsRoot),'Unverified provider root');
  const root=config.documentsRoot, prefix=root+'financeTransactions/', ledger=root+'financeNativeLedgerState/transactions-2026',receipt=root+'financeNativeOperationReceipts/'+plan.operationId;
  orFinanceAtomicAssert_(/^[A-Za-z0-9_-]{16,80}$/.test(plan.operationId)&&typeof plan.actor==='string'&&plan.actor.includes('@'),'Invalid operation identity');
  orFinanceAtomicAssert_(config.ledgerDocument===ledger&&config.receiptCollection===root+'financeNativeOperationReceipts/'&&config.transactionCollection===prefix,'Unapproved Finance document scope');
  orFinanceAtomicAssert_(evidence&&evidence.authorized===true&&evidence.nativeAuthority===true&&evidence.balanceProjectionVerified===true&&typeof evidence.requestDigest==='string'&&/^[a-f0-9]{64}$/.test(evidence.requestDigest),'Verified private authorization, request digest and balances required');
  orFinanceAtomicAssert_(typeof plan.expectedLedgerRevision==='string'&&plan.expectedLedgerRevision===evidence.ledgerRevision&&orFinancePlanRevision_(plan.expectedLedgerRevision),'Stale Finance ledger state');
  orFinanceAtomicAssert_(Number.isSafeInteger(plan.nextRow)&&plan.nextRow>=2,'Invalid native row sequence');
  const seen=new Set(), rowIds=new Set(); const writes=plan.intents.map((i,index)=>{
    orFinanceAtomicAssert_(i&&typeof i.document==='string'&&i.document.startsWith(prefix)&&/^[^/]+$/.test(i.document.slice(prefix.length))&&!seen.has(i.document)&&i.sourceSheet==='Transactions-2026'&&Number.isSafeInteger(i.sourceRow)&&i.sourceRow>=2&&i.sourceRow<plan.nextRow&&!rowIds.has(i.sourceRow)&&typeof i.archived==='boolean','Invalid Finance mutation target');seen.add(i.document);rowIds.add(i.sourceRow);
    const cells=orFinancePlanCells_(i.sourceCells,i.kind==='create');
    const overlay={nativeFinanceCells:cells,nativeFinanceArchived:i.archived,nativeFinanceOrdinal:i.sourceRow,nativeFinanceLastOperation:plan.operationId};
    if(i.kind==='create'){
      orFinanceAtomicAssert_(plan.action==='append'&&i.document===prefix+'native-'+plan.operationId+'-'+index&&i.precondition?.exists===false&&!i.archived,'Invalid native append intent');
      // Native rows have no legacy source workbook or fabricated source anchor.
      return {update:{name:i.document,fields:orFinanceAtomicFields_({...overlay,nativeFinanceSheet:'Transactions-2026',nativeFinanceOrigin:'firebase',nativeFinanceOriginalCells:cells})},currentDocument:{exists:false}};
    }
    orFinanceAtomicAssert_(i.kind==='update'&&plan.action!=='append'&&orFinancePlanRevision_(i.precondition?.updateTime),'Invalid conditional update intent');
    return {update:{name:i.document,fields:orFinanceAtomicFields_(overlay)},updateMask:{fieldPaths:Object.keys(overlay)},currentDocument:{updateTime:i.precondition.updateTime}};
  });
  const ledgerFields={nextRow:plan.nextRow,lastOperation:plan.operationId};
  writes.push({update:{name:ledger,fields:orFinanceAtomicFields_(ledgerFields)},updateMask:{fieldPaths:Object.keys(ledgerFields)},currentDocument:{updateTime:plan.expectedLedgerRevision}});
  writes.push({update:{name:receipt,fields:orFinanceAtomicFields_({schema:1,operationId:plan.operationId,requestDigest:evidence.requestDigest,actor:plan.actor,action:plan.action,documents:plan.intents.map(i=>i.document),rowOrdinals:plan.intents.map(i=>i.sourceRow),nextRow:plan.nextRow,source:'firebase'})},currentDocument:{exists:false}});
  return {writes};
}
/** Replaying an operation must use same authenticated actor and exact digest.
 * A receipt is authoritative only after separate verified provider readback.
 */
function orFinanceCheckReceipt_(receipt, expected){
  orFinanceAtomicAssert_(receipt&&expected&&receipt.schema===1&&receipt.source==='firebase'&&receipt.operationId===expected.operationId&&receipt.actor===expected.actor&&receipt.requestDigest===expected.requestDigest&&receipt.action===expected.action&&Array.isArray(receipt.documents)&&receipt.documents.length>=1&&receipt.documents.length<=12&&Array.isArray(receipt.rowOrdinals)&&receipt.rowOrdinals.length===receipt.documents.length,'Existing receipt does not match requested transaction; reconcile before retrying');
  return {source:'firebase',duplicate:true,operationId:receipt.operationId,documents:receipt.documents.slice(),rowOrdinals:receipt.rowOrdinals.slice(),nextRow:receipt.nextRow};
}

