/** Finance transaction mutation planner. Staging only; no provider calls or workbook writes.
 * Caller must provide authenticated Finance authorization, exact live Firestore revisions,
 * a verified private ledger header/authority, and an atomic provider commit adapter.
 * Data/credentials/reconciliation anchors never belong in this file.
 */
const OR_FINANCE_TX_WIDTH_ = 17;
const OR_FINANCE_BALANCE_COLUMNS_ = Object.freeze([10,11]);
function orFinancePlanAssert_(condition, message) { if (!condition) throw new Error(message); }
function orFinancePlanRevision_(v) { return typeof v==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v) && Number.isFinite(Date.parse(v)); }
function orFinancePlanCell_(v) {
  orFinancePlanAssert_(v===null || typeof v==='string' || typeof v==='boolean' || (typeof v==='number' && Number.isFinite(v)), 'Invalid transaction cell');
  orFinancePlanAssert_(typeof v!=='string' || (v.length<=4000 && !/^\s*=/.test(v)), 'Formula or oversized value not allowed');
  return v===null?'':v;
}
function orFinancePlanCells_(cells, newRow) {
  orFinancePlanAssert_(Array.isArray(cells) && cells.length===OR_FINANCE_TX_WIDTH_, 'Expected exactly 17 transaction columns');
  const copy=cells.map(orFinancePlanCell_);
  if(newRow) for(const col of OR_FINANCE_BALANCE_COLUMNS_) orFinancePlanAssert_(copy[col]==='', 'Calculated balance may not be submitted');
  return copy;
}
function orFinancePlanAmount_(value) {
  const s=String(value).trim();
  orFinancePlanAssert_(/^-?\d+(?:\.\d{1,2})?$/.test(s), 'Enter a valid exact-cent transaction amount');
  const neg=s.startsWith('-'), parts=s.replace(/^-/,'').split('.');
  const cents=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
  orFinancePlanAssert_(Number.isSafeInteger(cents) && cents>0, 'Nonzero exact-cent transaction amount required');
  return neg?-cents:cents;
}
function orFinancePlanValidateTransaction_(cells, headers) {
  const at = label => headers.findIndex(h=>String(h).trim().toLowerCase()===label);
  const date=at('date'), amount=at('amount'), type=at('type');
  orFinancePlanAssert_(date===0&&amount===9&&type===12, 'Unexpected verified transaction header layout');
  const d=String(cells[date]).trim(), iso=d.match(/^(\d{4})-(\d{2})-(\d{2})$/), us=d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  orFinancePlanAssert_(!!(iso||us), 'New transaction date must be ISO or US formatted');
  const y=Number(iso?iso[1]:us[3]), m=Number(iso?iso[2]:us[1]), day=Number(iso?iso[3]:us[2]);
  const parsed=new Date(Date.UTC(y,m-1,day));
  orFinancePlanAssert_(y>=1900&&y<=2200&&parsed.getUTCFullYear()===y&&parsed.getUTCMonth()===m-1&&parsed.getUTCDate()===day,'Invalid calendar date');
  const cents=orFinancePlanAmount_(cells[amount]), t=String(cells[type]).trim().toLowerCase();
  if(t==='income'||t==='transfer in')orFinancePlanAssert_(cents>0,'Income and transfers in must be positive');
  if(t==='expense'||t==='transfer out')orFinancePlanAssert_(cents<0,'Expenses and transfers out must be negative');
  orFinancePlanAssert_(t.length>0,'Transaction type is required');
  for(const label of ['description','fund','payee/payer','payment method','cleared']){const i=at(label);orFinancePlanAssert_(i>=0&&String(cells[i]).trim()!=='','Missing required Finance field: '+label);}
  return cents;
}
/** Returns a pure set of intents. The broker must atomically commit ALL intents,
 * ledger revision, and an operation receipt with create-only precondition.
 * It must derive running balances on read using the verified private contracts.
 */
function orFinanceNativeMutationPlan_(context, request) {
  orFinancePlanAssert_(context&&context.authorized===true&&typeof context.actor==='string'&&context.actor.includes('@'),'Finance authorization required');
  orFinancePlanAssert_(context.source==='firebase'&&context.verified===true&&context.sheet==='Transactions-2026','Live Finance authority not established');
  orFinancePlanAssert_(orFinancePlanRevision_(context.ledgerRevision)&&request&&request.expectedLedgerRevision===context.ledgerRevision,'Ledger changed; refresh before saving');
  orFinancePlanAssert_(typeof request.operationId==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(request.operationId),'Stable operation reference required');
  orFinancePlanAssert_(typeof context.dataPrefix==='string'&&/^projects\/[^/]+\/databases\/\(default\)\/documents\/financeTransactions\/$/.test(context.dataPrefix),'Wrong Finance provider scope');
  orFinancePlanAssert_(Array.isArray(context.headers)&&context.headers.length===17&&Array.isArray(context.records)&&context.records.length<=10000,'Verified ledger shape required');
  orFinancePlanAssert_(Number.isSafeInteger(context.nextRow)&&context.nextRow>=2&&context.nextRow<=10001,'Verified next row required');
  const action=request.action;orFinancePlanAssert_(['append','edit','archive','restore'].includes(action),'Unsupported Finance action');
  const byId=new Map(), byRow=new Set();
  context.records.forEach(r=>{orFinancePlanAssert_(r&&typeof r.document==='string'&&r.document.startsWith(context.dataPrefix)&&/^[^/]+$/.test(r.document.slice(context.dataPrefix.length))&&orFinancePlanRevision_(r.updateTime)&&Number.isSafeInteger(r.sourceRow)&&r.sourceRow>=2&&r.sourceRow<context.nextRow&&!byId.has(r.document)&&!byRow.has(r.sourceRow)&&r.sourceSheet===context.sheet,'Invalid or duplicate native ledger record');byId.set(r.document,r);byRow.add(r.sourceRow);});
  const intents=[];let nextRow=context.nextRow;
  if(action==='append'){
    orFinancePlanAssert_(Array.isArray(request.rows)&&request.rows.length>=1&&request.rows.length<=12,'Expected bounded transaction batch');
    request.rows.forEach((row,i)=>{const cells=orFinancePlanCells_(row,true);orFinancePlanValidateTransaction_(cells,context.headers);const document=context.dataPrefix+'native-'+request.operationId+'-'+i;orFinancePlanAssert_(!byId.has(document)&&nextRow<=10000,'Operation already exists or ledger full; reconcile before retry');intents.push({kind:'create',document,precondition:{exists:false},sourceRow:nextRow++,sourceSheet:context.sheet,sourceCells:cells,archived:false});});
  }else{
    orFinancePlanAssert_(Array.isArray(request.targets)&&request.targets.length>=1&&request.targets.length<=12,'Expected bounded transaction targets');
    const used=new Set();
    request.targets.forEach(target=>{
      const current=byId.get(target.document);orFinancePlanAssert_(current&&!used.has(current.document)&&target.expectedRevision===current.updateTime,'Transaction changed or unavailable; refresh before saving');used.add(current.document);
      const cells=orFinancePlanCells_(current.sourceCells,false);
      const archived=current.archived===true;
      if(action==='edit'){
        orFinancePlanAssert_(!archived&&Array.isArray(target.changes)&&target.changes.length>=1&&target.changes.length<=15,'Invalid transaction edit');
        const cols=new Set();target.changes.forEach(change=>{orFinancePlanAssert_(change&&Number.isInteger(change.column)&&change.column>=0&&change.column<17&&!OR_FINANCE_BALANCE_COLUMNS_.includes(change.column)&&!cols.has(change.column),'Calculated/duplicate/invalid edit column');cols.add(change.column);cells[change.column]=orFinancePlanCell_(change.value);});
        // Existing historical display dates can be serial or locale text; only changed dates
        // and amounts are validated by the broker against the verified ledger contract.
        if(cols.has(0))orFinancePlanValidateTransaction_(cells,context.headers);
        if(cols.has(9)||cols.has(12)){const cents=orFinancePlanAmount_(cells[9]),type=String(cells[12]).toLowerCase();orFinancePlanAssert_(!(['income','transfer in'].includes(type)&&cents<0)&&!(['expense','transfer out'].includes(type)&&cents>0),'Transaction amount sign does not match type');}
      }else orFinancePlanAssert_(action==='archive'?!archived:archived,'Transaction archive state changed; refresh');
      intents.push({kind:'update',document:current.document,precondition:{updateTime:current.updateTime},sourceRow:current.sourceRow,sourceSheet:context.sheet,sourceCells:cells,archived:action==='archive'?true:action==='restore'?false:archived});
    });
  }
  return {schema:1,module:'finance',source:'firebase',operationId:request.operationId,action,actor:context.actor,expectedLedgerRevision:context.ledgerRevision,nextRow,intents,atomicRequired:true,receiptCreateOnly:true,recomputeBalances:true,noSheetWrites:true};
}
