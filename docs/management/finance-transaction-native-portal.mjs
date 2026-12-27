/**
 * OneRoad Finance transaction-only portal bridge for deployed v36 RPCs.
 * No source activation, no generic sheet-write conversion, no raw-ledger access
 * for dashboard/BFT/reconciliation/Tally-only roles. Caller must use the existing
 * exact Finance Transactions-2026 identity gate. All other workflows require
 * their own role-preserving integration before any production cutover.
 */
const SHEET='Transactions-2026';
const ACTIONS={status:'portalFinanceNativeStatus',read:'portalFinanceNativeRead',mutate:'portalFinanceNativeMutate'};
const WIDTH=17;
const REV=/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,9})?Z$/;
const OP=/^[A-Za-z0-9_-]{16,80}$/;
const fail=(value,message)=>{if(!value)throw Error(message);};
const clone=value=>structuredClone(value);
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const revision=value=>typeof value==='string'&&REV.test(value)&&Number.isFinite(Date.parse(value));
const scalar=value=>value==null?'':value;
const cells=row=>Array.from({length:WIDTH},(_,i)=>scalar(row?.[i]));
const displayCell=x=>x==null||['string','boolean','number'].includes(typeof x)&&!(typeof x==='number'&&!Number.isFinite(x));
const validCell=value=>value==null||typeof value==='string'&&value.length<=4000&&!/^\s*=/.test(value)||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value);
const canonical=x=>{
  if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
  if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
  fail(x&&typeof x==='object','Invalid Finance mutation value.');
  return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
};
const column=value=>[...value].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
export function isFinanceTransactionRange(range){
  return typeof range==='string'&&/^(?:'Transactions-2026'|Transactions-2026)!/.test(range);
}
export function sliceFinanceTransactionRows(rows,range,render='FORMATTED_VALUE'){
  fail(Array.isArray(rows)&&isFinanceTransactionRange(range),'Invalid Finance transaction range.');
  fail(['FORMATTED_VALUE','UNFORMATTED_VALUE','FORMULA'].includes(render),'Unsupported Finance render mode.');
  const m=/^(?:'Transactions-2026'|Transactions-2026)!([A-Q])([0-9]*)(?::([A-Q])([0-9]*))?$/.exec(range);
  fail(m,'Unsupported Finance transaction range.');
  const startCol=column(m[1])-1,endCol=column(m[3]||m[1]);
  const startRow=m[2]?Number(m[2]):1,endRow=m[3]?(m[4]?Number(m[4]):rows.length):startRow;
  fail(startCol>=0&&endCol<=WIDTH&&startCol<endCol&&Number.isInteger(startRow)&&startRow>=1&&startRow<=10001&&Number.isInteger(endRow)&&(endRow>=startRow||m[3]&&!m[4])&&endRow<=10001,'Invalid Finance transaction range boundaries.');
  return rows.slice(startRow-1,endRow).map((r,offset)=>{
    const row=cells(r);
    // This marker is UI-only and never submitted or executed. The native ledger
    // computes balances; it does not return private Sheets formula templates.
    if(render==='FORMULA'&&startRow+offset>1){row[10]='=FIREBASE_DERIVED';row[11]='=FIREBASE_DERIVED';}
    return row.slice(startCol,endCol);
  });
}
export function verifyFinanceNativeView(result){
  fail(result?.schema===1&&result.source==='firebase'&&result.sheet===SHEET&&revision(result.ledgerRevision)&&result.rights?.read===true&&typeof result.rights.write==='boolean','Unverified native Finance view.');
  fail(Number.isSafeInteger(result.nextRow)&&result.nextRow>=2&&result.nextRow<=10001&&Array.isArray(result.rows)&&result.rows.length===result.nextRow-1&&Array.isArray(result.records)&&result.records.length<=10000,'Invalid native ledger shape.');
  const header=cells(result.rows[0]);
  fail(header[0]==='Date'&&header[9]==='Amount'&&header[10]==='Running Balance'&&header[11]==='Total Running Balance'&&header[12]==='Type'&&header[14]==='Cleared'&&header[16]==='Note','Native Finance ledger header changed.');
  fail(result.rows.every(r=>Array.isArray(r)&&r.length===WIDTH&&r.every(displayCell)),'Malformed native Finance display row.');
  const byRow=new Map(),byId=new Set();
  for(const r of result.records){
    fail(r&&typeof r.document==='string'&&/^projects\/[^/]+\/databases\/\(default\)\/documents\/financeTransactions\/[^/]+$/.test(r.document)&&revision(r.updateTime)&&Number.isSafeInteger(r.sourceRow)&&r.sourceRow>=2&&r.sourceRow<result.nextRow&&typeof r.archived==='boolean'&&Array.isArray(r.cells)&&r.cells.length===WIDTH&&r.cells.every(displayCell)&&!byRow.has(r.sourceRow)&&!byId.has(r.document),'Invalid native Finance transaction identity.');
    const display=result.rows[r.sourceRow-1];
    fail(r.archived?cells(display).every((v,i)=>[10,11].includes(i)||v===''):cells(r.cells).every((v,i)=>[10,11].includes(i)||String(v)===String(scalar(display[i]))),'Finance row identity differs from projected ledger.');
    byRow.set(r.sourceRow,clone(r));byId.add(r.document);
  }
  // All substantive displayed rows must map to a provider identity.
  for(let i=1;i<result.rows.length;i++)if(cells(result.rows[i]).some((v,c)=>![10,11].includes(c)&&v!==''))fail(byRow.has(i+1),'Native Finance row lacks a provider identity.');
  return {source:'firebase',sheet:SHEET,ledgerRevision:result.ledgerRevision,nextRow:result.nextRow,rights:clone(result.rights),rows:clone(result.rows),records:clone(result.records)};
}
function nativeRecord(view,rowNumber,archived){
  fail(view?.source==='firebase'&&revision(view.ledgerRevision)&&view.rights?.write===true,'Verified writable native Finance view required.');
  const r=view.records.find(x=>x.sourceRow===rowNumber);
  fail(r&&r.archived===archived,'Transaction changed or unavailable; refresh.');
  return {document:r.document,expectedRevision:r.updateTime,sourceRow:r.sourceRow};
}
export function financeEditTargets(view,edits){
  fail(Array.isArray(edits)&&edits.length>=1&&edits.length<=12,'Expected bounded Finance edits.');
  const rows=new Set();
  return edits.map(edit=>{
    fail(edit&&Number.isSafeInteger(edit.rowNumber)&&!rows.has(edit.rowNumber),'Duplicate or invalid Finance row.');
    rows.add(edit.rowNumber);
    const target=nativeRecord(view,edit.rowNumber,false);
    const source=view.records.find(r=>r.sourceRow===edit.rowNumber);
    // Capture original row where the existing editor did its comparison. Never
    // substitute a freshly fetched revision for the user's original edit.
    fail(Array.isArray(edit.original)&&cells(edit.original).every((v,i)=>[10,11].includes(i)||String(v).trim()===String(scalar(source.cells[i])).trim()),'Transaction changed; refresh before saving.');
    fail(Array.isArray(edit.changes)&&edit.changes.length>=1&&edit.changes.length<=15,'Invalid Finance changes.');
    const columns=new Set();
    const changes=edit.changes.map(c=>{
      fail(Number.isInteger(c?.column)&&c.column>=0&&c.column<WIDTH&&![10,11].includes(c.column)&&!columns.has(c.column)&&validCell(c.value),'Calculated, duplicate or invalid Finance edit.');
      columns.add(c.column);return {column:c.column,value:scalar(c.value)};
    });
    return {document:target.document,expectedRevision:target.expectedRevision,changes};
  });
}
export function financeArchiveTargets(view,rows,restore=false){
  fail(Array.isArray(rows)&&rows.length>=1&&rows.length<=12&&new Set(rows).size===rows.length&&rows.every(Number.isSafeInteger),'Invalid Finance archive selection.');
  return rows.map(n=>{const {document,expectedRevision}=nativeRecord(view,n,restore);return {document,expectedRevision};});
}
export function financeAppendRows(rows){
  fail(Array.isArray(rows)&&rows.length>=1&&rows.length<=12,'Expected bounded Finance transaction group.');
  return rows.map(r=>{
    fail(Array.isArray(r)&&r.length===WIDTH&&r.every(validCell)&&scalar(r[10])===''&&scalar(r[11])==='','New transaction must supply 17 cells with blank calculated balances.');
    return cells(r);
  });
}
export function createFinanceTransactionBridge({getSession,request,legacyRead,uuid,source=()=>{}}){
  fail(typeof getSession==='function'&&typeof request==='function'&&typeof legacyRead==='function'&&typeof uuid==='function','Finance bridge dependencies required.');
  let session=null,nativeSeen=false,statusPending=null,viewPending=null,issuedViews=new WeakSet();const uncertain=new Map();
  let recovery=null, sending=false;
  function current(){
    const token=getSession();fail(token,'Sign in to Finance.');
    if(token!==session){if(uncertain.size)throw Error('Previous Finance save remains unconfirmed; reconcile before using another session.');session=token;nativeSeen=false;statusPending=null;viewPending=null;issuedViews=new WeakSet();}
    return token;
  }
  function checked(token){fail(getSession()===token&&session===token,'Finance sign-in changed; refresh.');}
  async function authority(){
    const token=current();
    if(!statusPending){const task=(async()=>{
      const a=await request(ACTIONS.status,{sheet:SHEET});checked(token);
      fail(a?.sparkOnly===true&&['sheets','firebase'].includes(a.source)&&a.rights?.read===true&&typeof a.rights.write==='boolean','Finance source or permissions unavailable.');
      if(nativeSeen&&a.source!=='firebase')throw Error('Finance authority changed; reopen your session.');
      if(a.source==='firebase')nativeSeen=true;
      source(a.source);return clone(a);
    })();statusPending=task;task.finally(()=>{if(statusPending===task)statusPending=null;}).catch(()=>{});}
    return clone(await statusPending);
  }
  async function nativeView(token,a){
    checked(token);
    fail(a.source==='firebase','Native Finance authority not activated.');
    if(!viewPending){const task=(async()=>{
      const r=verifyFinanceNativeView(await request(ACTIONS.read,{sheet:SHEET}));checked(token);
      fail(r.rights.read&&r.rights.write===a.rights.write,'Finance rights changed; refresh.');
      return r;
    })();viewPending=task;task.finally(()=>{if(viewPending===task)viewPending=null;}).catch(()=>{});}
    const raw=clone(await viewPending);checked(token);freeze(raw);issuedViews.add(raw);return raw;
  }
  async function view(){const token=current(),a=await authority();return nativeView(token,a);}
  async function capture(){
    const token=current(),a=await authority();checked(token);
    return a.source==='firebase'?{source:a.source,rights:a.rights,snapshot:await nativeView(token,a)}:{source:a.source,rights:a.rights,snapshot:null};
  }
  async function readRange(range,render='FORMATTED_VALUE'){
    fail(isFinanceTransactionRange(range),'Wrong Finance transaction scope.');
    const token=current(),a=await authority();checked(token);
    if(a.source==='sheets'){const rows=await legacyRead(range,render);checked(token);return rows;}
    const snapshot=await nativeView(token,a);checked(token);return sliceFinanceTransactionRows(snapshot.rows,range,render);
  }
  async function legacyWriteAllowed(){
    const token=current(),a=await authority();checked(token);
    fail(a.source==='sheets'&&a.rights.write===true&&!nativeSeen,'Direct Finance Sheets writes are disabled or unauthorized.');
    return true;
  }
  async function mutate(snapshot,kind,value){
    const previousRecovery=recovery;
    const token=current(),a=await authority();checked(token);
    fail(a.source==='firebase'&&a.rights.write===true,'Native Finance write access is unavailable.');
    fail(snapshot&&issuedViews.has(snapshot)&&snapshot.rights.write===true&&revision(snapshot.ledgerRevision),'Use the verified Finance view captured for this action.');
    // Data is targeted by provider identity and captured revision, never a row
    // number translated against a newly refreshed snapshot.
    const body=kind==='append'?{rows:financeAppendRows(value)}:kind==='edit'?{targets:financeEditTargets(snapshot,value)}:
      ['archive','restore'].includes(kind)?{targets:financeArchiveTargets(snapshot,value,kind==='restore')}:null;
    fail(body,'Unknown Finance mutation.');
    fail(previousRecovery===recovery,"Finance save state changed. Refresh before continuing.");
    const semantic=canonical({kind,body});
    let pending=uncertain.get(semantic);
    if(!pending){
      fail(uncertain.size===0,'A previous Finance save is unconfirmed. Retry the original action before submitting another.');
      const operationId=uuid();fail(typeof operationId==='string'&&OP.test(operationId),'Invalid Finance operation reference.');
      pending={sheet:SHEET,mutation:kind,operationId,expectedLedgerRevision:snapshot.ledgerRevision,...body};
      recovery={snapshot,kind,value:clone(value)};
      uncertain.set(semantic,pending);
    }
    fail(!sending,"A Finance save is already in progress.");
    snapshot=recovery.snapshot;
    sending=true;
    let response;
    try{response=await request(ACTIONS.mutate,clone(pending));checked(token);}
    catch(error){throw Error('Finance save not confirmed. Retry the same action without changing it; the operation reference is retained. '+(error?.message||''));}
    finally{sending=false;}
    const expected=body.rows?.length??body.targets.length;
    fail(response?.source==='firebase'&&response.verified===true&&response.operationId===pending.operationId&&Array.isArray(response.rowOrdinals)&&response.rowOrdinals.length===expected&&new Set(response.rowOrdinals).size===expected&&response.rowOrdinals.every(n=>Number.isSafeInteger(n)&&n>=2)&&Array.isArray(response.documents)&&response.documents.length===expected&&typeof response.duplicate==='boolean','Finance save receipt not verified; retry the same action.');
    if(kind!=='append')fail(response.documents.every((d,i)=>d===body.targets[i].document)&&response.rowOrdinals.every((n,i)=>snapshot.records.find(r=>r.document===body.targets[i].document)?.sourceRow===n),'Finance receipt target mismatch; reconcile before retrying.');
    else fail(response.documents.every((d,i)=>typeof d==='string'&&d.endsWith('/financeTransactions/native-'+pending.operationId+'-'+i))&&response.rowOrdinals.every((n,i)=>n===snapshot.nextRow+i),'Finance append receipt mismatch; reconcile before retrying.');
    fail(Number.isSafeInteger(response.nextRow)&&response.nextRow>=snapshot.nextRow&&response.nextRow<=10001,'Finance receipt row sequence invalid.');
    if(!response.duplicate)fail(revision(response.ledgerRevision),'Finance save revision missing; retry the same action.');
    uncertain.delete(semantic);recovery=null;return clone(response);
  }
  async function retryUnconfirmed(){
    current();
    fail(recovery&&!sending,"No pending Finance save available for retry.");
    return mutate(recovery.snapshot,recovery.kind,clone(recovery.value));
  }
  return {authority,view,capture,readRange,legacyWriteAllowed,mutate,retryUnconfirmed,hasUnconfirmed:()=>{current();return uncertain.size>0;}};
}

