/** Read orchestration contract for the role-limited Home/Dashboard reports.
 * Provider adapter must reserve actual Spark reads and use the existing broker
 * lock. An imported control snapshot alone is NOT evidence of live authority.
 */
function orFinanceReportHistoricalRowsV38_(scope,documents){
 const a=orFinanceReportAssertV38_;
 a(scope?.verified===true&&typeof scope.workbookId==='string'&&typeof scope.dataPrefix==='string'&&Array.isArray(scope.manifest)&&scope.manifest.length>0&&scope.manifest.length<=2000&&Array.isArray(documents)&&documents.length===scope.manifest.length,'Verified historical Finance manifest required');
 const map=new Map(),ord=new Set(),seen=new Set();
 for(const m of scope.manifest){a(typeof m.document==='string'&&m.document.startsWith(scope.dataPrefix)&&/^[^/]+$/.test(m.document.slice(scope.dataPrefix.length))&&Number.isSafeInteger(m.row)&&m.row>=2&&m.row<=10000&&!map.has(m.document)&&!ord.has(m.row),'Historical Finance anchor invalid');map.set(m.document,m.row);ord.add(m.row);}
 const max=Math.max(...ord),rows=Array.from({length:max},()=>Array(16).fill(''));let header=null;
 for(const d of documents){const r=map.get(d.document),f=d.fields;
  a(r&&!seen.has(d.document)&&f?.sourceWorkbookId===scope.workbookId&&f.sourceSheet==='Transactions-2025'&&f.sourceRow===r&&Array.isArray(f.sourceHeaders)&&f.sourceHeaders.length>=16&&Array.isArray(f.sourceCells)&&f.sourceCells.length<=19&&f.nativeFinanceOrigin===undefined&&f.nativeFinanceCells===undefined&&f.nativeFinanceArchived===undefined,'Historical Finance source differs from manifest');
  const h=f.sourceHeaders.slice(0,16),norm=v=>String(v||'').trim().toLowerCase();
  a(norm(h[2])==='year'&&norm(h[9])==='amount'&&norm(h[10])==='type'&&norm(h[13])==='community impact','Historical Finance report column layout changed');
  if(!header)header=h;else a(h.every((v,i)=>v===header[i]),'Historical Finance headers differ');
  a(f.sourceCells.every(v=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)),'Historical Finance source cell invalid');
  rows[r-1]=Array.from({length:16},(_,i)=>f.sourceCells[i]??'');seen.add(d.document);
 }
 rows[0]=header;return rows;
}
function orFinanceReportImmutableControlsV38_(scope,documents,digest,stable){
 const a=orFinanceReportAssertV38_;
 a(scope?.verifiedImport===true&&typeof scope.workbookId==='string'&&typeof scope.documentsRoot==='string'&&Array.isArray(scope.manifest)&&scope.manifest.length>0&&scope.manifest.length<=40&&Array.isArray(documents)&&documents.length===scope.manifest.length&&typeof digest==='function'&&typeof stable==='function','Verified control import manifest required');
 const map=new Map(),ord=new Set();for(const m of scope.manifest){
  a(Number.isSafeInteger(m.row)&&m.row>=1&&m.row<=40&&typeof m.sourceHash==='string'&&/^[a-f0-9]{64}$/.test(m.sourceHash),'Invalid scoped control manifest');
  const name=scope.documentsRoot+'financeSupportRows/support-control-r'+String(m.row).padStart(4,'0');
  a(m.document===name&&!map.has(name)&&!ord.has(m.row),'Control manifest document identity mismatch');map.set(name,m);ord.add(m.row);
 }
 const values=Array.from({length:40},()=>Array(8).fill('')),formulas=values.map(r=>r.slice()),seen=new Set();
 for(const d of documents){
  const m=map.get(d.document),f=d.fields;
  a(m&&!seen.has(d.document)&&f?.schema===1&&f.sourceWorkbookId===scope.workbookId&&f.sourceSheet==='Control-2026'&&f.sourceRow===m.row&&f.sourceWidth===8&&f.sourceHash===m.sourceHash,'Control provider anchor differs from approved manifest');
  const keys=['schema','sourceWorkbookId','sourceSheet','sourceRow','sourceWidth','sourceCells','sourceDisplayCells','sourceFormulas'];
  a(Object.keys(f).length===keys.length+1&&keys.every(k=>Object.prototype.hasOwnProperty.call(f,k)),'Unexpected control fields; require live overlay verification separately');
  a(Array.isArray(f.sourceCells)&&f.sourceCells.length===8&&f.sourceCells.every(v=>v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))&&Array.isArray(f.sourceDisplayCells)&&f.sourceDisplayCells.length===8&&f.sourceDisplayCells.every(v=>typeof v==='string')&&Array.isArray(f.sourceFormulas)&&f.sourceFormulas.length===8&&f.sourceFormulas.every(v=>typeof v==='string'),'Malformed imported control row');
  const immutable=Object.fromEntries(keys.map(k=>[k,f[k]]));
  a(digest(stable(immutable))===m.sourceHash,'Immutable control row digest changed');values[m.row-1]=f.sourceCells.slice();formulas[m.row-1]=f.sourceFormulas.slice();seen.add(d.document);
 }
 a(seen.size===map.size,'Missing control snapshot row');return {values,formulas,importVerified:true,liveControlsVerified:false};
}
// Never describe an unknown/transitional authority as Sheets. The frontend
// must fail closed during a coordinated fence and must not bypass it with a
// cached status or an alternate workbook read.
function orFinanceReportAuthorityV38_(mode,fence,transactionAuthority,receipt,sparkOnly){
 const active=sparkOnly===true&&mode==='firestore-native-verified-v36'&&fence==='closed'&&transactionAuthority==='firebase-native-verified'&&receipt?.schema===1&&receipt.liveControlsVerified===true&&receipt.legacyWritersFenced===true&&receipt.reportParityVerified===true&&receipt.sparkOnly===true;
 const legacy=sparkOnly===true&&mode==='sheets'&&fence==='open';
 return {source:active?'firebase':legacy?'sheets':'hold',sparkOnly:sparkOnly===true};
}
function orFinanceAggregateReportDispatchV38_(request,session,io){
 const a=orFinanceReportAssertV38_,scope=request?.scope,action=request?.action;
 a(['portalFinanceAggregateStatus','portalFinanceAggregateRead'].includes(action)&&['home','dashboard'].includes(scope),'Unknown Finance report route');
 // This must precede any provider call: dashboard-only roles cannot invoke the
 // raw transaction RPC, and unauthorized users do not spend provider quota.
 a(session?.workbookTokenVerified===true&&orFinanceAggregateReadAllowedV38_(session.identity,session.direct,session.verifiedEmail,scope),'Finance report access denied');
 const status=()=>{const s=io.status();a(s?.sparkOnly===true&&['sheets','hold','firebase'].includes(s.source),'Finance report authority unavailable');return s;};
 const first=status();
 if(action==='portalFinanceAggregateStatus')return {schema:1,scope,source:first.source,sparkOnly:true};
 a(first.source==='firebase','Finance report native authority not available');
 return io.withLock(()=>{
  a(status().source==='firebase','Finance report source changed; refresh');
  const snapshot=io.readAggregateSource(scope);
  a(snapshot?.verified===true&&snapshot.liveControlsVerified===true&&snapshot.quotaReserved===true&&typeof snapshot.ledgerRevision==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(snapshot.ledgerRevision),'Verified current control/ledger and Spark quota receipt required');
  const clock=io.easternClock();return orFinanceAggregateReportV38_(session,scope,snapshot,clock);
 });
}
