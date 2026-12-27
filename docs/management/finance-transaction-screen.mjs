/**
 * Explicit Transactions-2026 screen integration. This is not a global Sheets
 * adapter: dashboard/report, reconciliation, bank and Tally each retain their
 * separate permission contracts and need their own live cutover evidence.
 */
import {createFinanceTransactionBridge,sliceFinanceTransactionRows,financeAppendRows,financeEditTargets,financeArchiveTargets} from './finance-transaction-native-portal.mjs';
const RANGE="'Transactions-2026'!A1:Q";
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const clone=x=>structuredClone(x);
export function createFinanceTransactionScreen(dependencies){
 const bridge=createFinanceTransactionBridge(dependencies);
 let pending=null, saving=false;
 const captures=new WeakMap();
 async function load(){
  const session=dependencies.getSession(),authority=await bridge.capture();
  const capture=result=>{assert(dependencies.getSession()===session,"Finance sign-in changed; reload.");captures.set(result,session);return Object.freeze(result);};
  if(authority.source==='sheets'){
   const [rows,formulas]=await Promise.all([dependencies.legacyRead(RANGE,'FORMATTED_VALUE'),dependencies.legacyRead(RANGE,'FORMULA')]);
   return capture({source:'sheets',snapshot:null,rows,formulas,write:authority.rights.write});
  }
  const snapshot=authority.snapshot;
  return capture({source:'firebase',snapshot,rows:sliceFinanceTransactionRows(snapshot.rows,RANGE),formulas:sliceFinanceTransactionRows(snapshot.rows,RANGE,'FORMULA'),write:snapshot.rights.write});
 }
 async function legacyWrite(captured){
  assert(captured&&captures.get(captured)===dependencies.getSession(),'Finance sign-in or captured view changed; reload.');
  assert(captured?.source==='sheets'&&captured.write===true,'The legacy ledger is not writable for this screen.');
  assert(!pending&&!saving,'Reconcile your previous Finance save first.');
  return bridge.legacyWriteAllowed();
 }
 function validate(snapshot,kind,value){
  assert(snapshot?.rights?.write===true,'Native transaction write permission required.');
  if(kind==='append')financeAppendRows(value);
  else if(kind==='edit')financeEditTargets(snapshot,value);
  else if(kind==='archive'||kind==='restore')financeArchiveTargets(snapshot,value,kind==='restore');
  else throw Error('Unknown Finance transaction action.');
 }
 async function deliver(record){
  assert(!saving,'Finance save already in progress.');
  saving=true;
  try {
   const receipt=await bridge.mutate(record.snapshot,record.kind,record.value);
   pending=null;
   return receipt;
  } catch(error){
   // No automatic retry or fallback. Keep the original payload/snapshot only in
   // memory, never in localStorage. The receipt must be independently verified.
   let retained=true;
   try {retained=bridge.hasUnconfirmed();}catch{}
   if(!retained)pending=null;
   throw error;
  } finally {saving=false;}
 }
 async function submit(captured,kind,value){
  assert(captured&&captures.get(captured)===dependencies.getSession(),'Finance sign-in or captured view changed; reload.');
  assert(captured?.source==='firebase'&&captured.write===true&&captured.snapshot,'Native transaction write permission and captured view required.');
  assert(!pending&&!saving,'A Finance save is unconfirmed. Use Retry Previous Save before another transaction.');
  validate(captured.snapshot,kind,value);
  pending={snapshot:captured.snapshot,kind,value:clone(value)};
  return deliver(pending);
 }
 async function retryPending(){
  assert(pending,'There is no unresolved Finance save in this session.');
  return deliver(pending);
 }
 return {load,submit,retryPending,legacyWrite,hasPending:()=>Boolean(pending),pendingKind:()=>pending?.kind??null,isSaving:()=>saving,
   // Only read a new native snapshot for an explicit Undo after verified archive;
   // never replace the original captured revision during an ordinary edit.
   async captureRestore(receipt){
    assert(receipt?.verified===true&&receipt.source==='firebase'&&Array.isArray(receipt.documents)&&Array.isArray(receipt.rowOrdinals),'A verified archive receipt is required.');
    const captured=await load();
    assert(captured.source==='firebase'&&captured.write,'Native restore unavailable.');
    for(let i=0;i<receipt.documents.length;i++){
     const current=captured.snapshot.records.find(r=>r.document===receipt.documents[i]);
     assert(current?.archived&&current.sourceRow===receipt.rowOrdinals[i],'An archived transaction changed; reconcile before restoring.');
    }
    return captured;
   }
 };
}
