/** Native Finance aggregate read/provider orchestration. Uses only the existing
 * verified transaction projection, exact imported historical anchors and 34
 * original control documents. Manual balances must come from the authenticated
 * live Finance control provider; immutable snapshots are never current balances.
 */
const OR_FINANCE_REPORT_CONTROL_ORDINALS_V38_=Object.freeze([1,4,5,6,7,8,9,10,11,12,13,15,16,17,19,20,21,22,23,25,26,27,28,30,31,32,33,34,35,36,37,38,39,40]);
const OR_FINANCE_REPORT_LIVE_CELLS_V38_=Object.freeze({E6:[6,5],E7:[7,5],E8:[8,5],E34:[34,5],H34:[34,8],E35:[35,5],H35:[35,8]});
function orFinanceReportImportedControlManifestV38_(root,book,docs,digest,stable,expectedDigest){
 const a=orFinanceReportAssertV38_;
 a(typeof root==='string'&&/^projects\/[^/]+\/databases\/\(default\)\/documents\/$/.test(root)&&typeof book==='string'&&book.length>0&&typeof expectedDigest==='string'&&/^[a-f0-9]{64}$/.test(expectedDigest),'Independent private control-manifest acceptance required');
 a(Array.isArray(docs)&&docs.length===OR_FINANCE_REPORT_CONTROL_ORDINALS_V38_.length,'Exact immutable Control records required');
 const byId=new Map(docs.map(d=>[d.document,d]));a(byId.size===docs.length,'Duplicate control records');
 const manifest=OR_FINANCE_REPORT_CONTROL_ORDINALS_V38_.map(row=>{
  const id='support-control-r'+String(row).padStart(4,'0'),document=root+'financeSupportRows/'+id,d=byId.get(document);
  a(d&&d.fields?.sourceRow===row&&typeof d.fields.sourceHash==='string'&&/^[a-f0-9]{64}$/.test(d.fields.sourceHash),'Approved Control record missing');
  return {document,row,sourceHash:d.fields.sourceHash};
 });
 a(digest(stable(manifest.map(m=>[m.document.slice((root+'financeSupportRows/').length),m.sourceHash])))===expectedDigest,'Control baseline manifest differs from independently accepted digest');
 return {verifiedImport:true,workbookId:book,documentsRoot:root,manifest};
}
function orFinanceReportApplyCurrentControlsV38_(base,live,binding){
 const a=orFinanceReportAssertV38_;
 a(base?.importVerified===true&&base.liveControlsVerified===false&&Array.isArray(base.values)&&Array.isArray(base.formulas),'Verified immutable Control baseline required');
 // An authoritative get of the new approved private control document(s), not
 // a client claim or spreadsheet, supplies this normalized envelope.
 a(live?.schema===1&&live.verified===true&&live.source==='firebase'&&live.readbackVerified===true&&live.generation===binding.generation&&live.baselineDigest===binding.controlDigest&&orFinancePlanRevision_(live.revision)&&live.cellsCents&&Object.keys(live.cellsCents).length===Object.keys(OR_FINANCE_REPORT_LIVE_CELLS_V38_).length,'Verified live private control readback required');
 const values=base.values.map(r=>r.slice()),formulas=base.formulas.map(r=>r.slice());
 for(const [key,[r,c]] of Object.entries(OR_FINANCE_REPORT_LIVE_CELLS_V38_)){
  a(Object.prototype.hasOwnProperty.call(live.cellsCents,key)&&Number.isSafeInteger(live.cellsCents[key])&&formulas[r-1]?.[c-1]===''&&Array.isArray(values[r-1]),'Invalid or formula-owned live Control amount: '+key);
  values[r-1][c-1]=live.cellsCents[key]/100;
 }
 return {values,formulas,importVerified:true,liveControlsVerified:true,revision:live.revision};
}
function orFinanceReportProviderReadV38_(binding,io){
 const a=orFinanceReportAssertV38_;
 a(binding?.schema===1&&binding.verified===true&&binding.sparkOnly===true&&Number.isSafeInteger(binding.generation)&&binding.generation>0&&typeof binding.book==='string'&&typeof binding.root==='string'&&typeof binding.controlDigest==='string'&&/^[a-f0-9]{64}$/.test(binding.controlDigest),'Private verified Finance report binding required');
 a(typeof io.status==='function'&&io.status()?.source==='firebase'&&io.status()?.generation===binding.generation,'Finance report authority changed; refresh');
 const settings=orFinanceAggregateSettingsV38_(binding.settings);
 const ledger=io.readCurrentLedger();a(ledger?.reserved===true&&ledger.snapshot&&ledger.snapshot.context?.workbookId===binding.book,'Verified current ledger and reservation required');
 const p=orFinanceProjectLedger_(ledger.snapshot.context,ledger.snapshot.documents,ledger.snapshot.calculators);
 a(p.source==='firebase'&&orFinancePlanRevision_(p.ledgerRevision),'Current native Finance ledger invalid');
 const historical=io.readHistorical();a(historical?.reserved===true&&historical.scope?.workbookId===binding.book&&historical.scope?.dataPrefix===binding.root+'financeTransactions/'&&historical.scope.manifest?.length===143,'Verified 143 historical anchors and quota reservation required');
 const rows25=orFinanceReportHistoricalRowsV38_(historical.scope,historical.documents);
 const baseline=io.readOriginalControls(OR_FINANCE_REPORT_CONTROL_ORDINALS_V38_.slice());a(baseline?.reserved===true,'Control snapshot read not reserved');
 const scope=orFinanceReportImportedControlManifestV38_(binding.root,binding.book,baseline.documents,io.digest,io.stable,binding.controlDigest);
 const original=orFinanceReportImmutableControlsV38_(scope,baseline.documents,io.digest,io.stable);
 const live=io.readLiveControls(binding);a(live?.reserved===true,'Live Control read not reserved');
 const current=orFinanceReportApplyCurrentControlsV38_(original,live.snapshot,binding);
 // Reread the two authoritative revisions under the shared broker lock. No
 // mixing revisions, no stale cached balance values, no legacy source reads.
 const end=io.verifyRevisions(p.ledgerRevision,current.revision,binding);
 a(end?.reserved===true&&end.verified===true&&end.ledgerRevision===p.ledgerRevision&&end.controlRevision===current.revision&&io.status()?.source==='firebase'&&io.status()?.generation===binding.generation,'Finance report sources changed during read; refresh');
 return {source:'firebase',verified:true,sparkOnly:true,quotaReserved:true,liveControlsVerified:true,ledgerRevision:p.ledgerRevision,rows26:p.rows,rows25,controlValues:current.values,controlFormulas:current.formulas,settings};
}
function orFinanceAggregateReportBrokerV38_(request,email){
 const a=orFinanceReportAssertV38_,p=PropertiesService.getScriptProperties(),spec=OR_PRIVATE_SOURCE_V1.find(x=>x[0]==='finance'),book=spec?.[1],scope=request?.scope;
 a(typeof book==='string'&&typeof request?.token==='string'&&['home','dashboard'].includes(scope)&&['portalFinanceAggregateStatus','portalFinanceAggregateRead'].includes(request.action),'Invalid Finance report request');
 const identity=portalControlRequest_({action:'portalAccess'},email),direct=orEvtStageFileAccess_(DriveApp.getFileById(book),email);
 a(orFinanceAggregateReadAllowedV38_(identity,direct,email,scope),'Finance report access denied');
 const probe=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(book)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true});
 a(probe.getResponseCode()===200&&JSON.parse(probe.getContentText()).spreadsheetId===book,'Previous Finance workbook access denied');
 const session={identity,direct,verifiedEmail:email,workbookTokenVerified:true},transport=orFinanceNativeTransportV36_(p,book);
 const io={status:()=>{const x=orFinanceCutoverAuthorityV38_(p);return {source:x.reports==='firebase'&&!transport.reportReady()?'hold':x.reports,sparkOnly:x.sparkOnly};},withLock:transport.withLock,readAggregateSource:()=>transport.readAggregateSource(),easternClock:()=>{const now=new Date();return {year:Number(Utilities.formatDate(now,'America/New_York','yyyy')),month:Number(Utilities.formatDate(now,'America/New_York','M'))};}};
 return orFinanceAggregateReportDispatchV38_(request,session,io);
}
// Bind to the exact approved current-control document, supplied in a private
// owner-verified report binding AFTER the actual rule and writer are installed.
// No public RPC accepts a path or a field map. A different live schema must be
// explicitly reconciled; do not point this at an immutable support snapshot.
function orFinanceReportControlRefV38_(binding){
 const a=orFinanceReportAssertV38_,ref=binding?.controlRef,root=binding?.root;
 a(binding?.providerRuleVerified===true&&typeof ref==='string'&&typeof root==='string'&&ref.startsWith(root)&&/^financeNative[A-Za-z0-9]*(?:Control|Balance|Support)[A-Za-z0-9]*\/[A-Za-z0-9_-]{1,100}$/.test(ref.slice(root.length))&&Array.isArray(binding.approvedControlReadDocuments)&&binding.approvedControlReadDocuments.length===1&&binding.approvedControlReadDocuments[0]===ref,'Exact approved private live control read document required');
 return '/'+ref.slice(root.length);
}
function orFinanceReportNormalizeControlDocV38_(doc,binding){
 const a=orFinanceReportAssertV38_;orFinanceReportControlRefV38_(binding);
 a(doc?.name===binding.controlRef&&orFinancePlanRevision_(doc.updateTime)&&doc.data&&doc.data.schema===1&&doc.data.generation===binding.generation&&doc.data.baselineDigest===binding.controlDigest,'Live Control document identity, schema or source generation differs');
 const map=binding.controlFieldMap;
 a(map&&Object.keys(map).length===7&&Object.keys(OR_FINANCE_REPORT_LIVE_CELLS_V38_).every(k=>Object.prototype.hasOwnProperty.call(map,k)&&typeof map[k]==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(map[k]))&&new Set(Object.values(map)).size===7,'Verified exact live Control field binding required');
 const cellsCents={};for(const [key,field] of Object.entries(map)){a(Object.prototype.hasOwnProperty.call(doc.data,field)&&Number.isSafeInteger(doc.data[field]),'Live Control amount must be exact integer cents');cellsCents[key]=doc.data[field];}
 return {schema:1,verified:true,source:'firebase',readbackVerified:true,generation:binding.generation,baselineDigest:binding.controlDigest,revision:doc.updateTime,cellsCents};
}
