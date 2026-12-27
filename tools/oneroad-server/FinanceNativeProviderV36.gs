/** Private broker transport for FinanceNativeLiveContract. Staged only.
 * Do not route or activate while any existing Finance writer/dependent control remains live.
 * Existing verified Finance service identity, exact transaction collection, Spark budget ledger.
 */
function orFinanceNativeBrokerDispatchV36_(request,email){
 const p=PropertiesService.getScriptProperties(),spec=OR_PRIVATE_SOURCE_V1.find(x=>x[0]==='finance'),book=spec[1];
 const identity=portalControlRequest_({action:'portalAccess'},email),direct=orEvtStageFileAccess_(DriveApp.getFileById(book),email);
 const rights=orFinanceNativeRightsV36_(identity,direct,email);
 orFinancePlanAssert_(rights.read&&typeof request.token==='string','Finance transaction access denied');
 const probe=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(book)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true});
 orFinancePlanAssert_(probe.getResponseCode()===200&&JSON.parse(probe.getContentText()).spreadsheetId===book,'Previous Finance workbook access denied');
 const session={verifiedEmail:email,identity,direct,workbookTokenVerified:true};
 return orFinanceNativeLiveDispatchV36_(request,session,orFinanceNativeTransportV36_(p,book));
}
function orFinanceNativeTransportV36_(p,book){
 const pre='ONEROAD_FINANCE_',root=OR_QUICK_PREFIX_,cfg=ONEROAD_READONLY;
 const config={documentsRoot:root,ledgerDocument:root+'financeNativeLedgerState/transactions-2026',receiptCollection:root+'financeNativeOperationReceipts/',transactionCollection:root+'financeTransactions/'};
 const authority=()=>orFinanceCutoverAuthorityV38_(p).transactionAuthority;
 const sparkOnly=()=>p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226';
 let journal,token,snapshot,ledgerRead;
 function ss(){return journal||(journal=SpreadsheetApp.openById(p.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')));}
 function reserve(label,bound){
   const j=ss(),ledger=j.getSheetByName('Ledger'),now=Date.now();
   const proof=oneRoadEvaluate_(oneRoadRead_(j,'Firebase Usage Relay',2,cfg.relay),oneRoadRead_(j,'Verified Usage Snapshots',3,cfg.manual),oneRoadRead_(j,'Ledger',ledger.getLastRow()-4,cfg.ledger,5,2),now,bound,oneRoadReadByteException_(j));
   orFinancePlanAssert_(authority()==='firebase-native-verified'&&proof.quotaExecutionReady&&proof.hold.length===0&&proof.missing.every(x=>x==='egress'),'Finance Spark quota held; no provider operation performed');
   const row=['finance-native-'+label+'-'+Utilities.getUuid(),new Date(now).toISOString(),'migration',...bound,'reserved'],r=ledger.getRange(ledger.getLastRow()+1,2,1,row.length);
   r.setValues([row]);SpreadsheetApp.flush();
   orFinancePlanAssert_(JSON.stringify(r.getValues()[0])===JSON.stringify(row)&&oneRoadDay_(Date.now())===proof.quotaDay,'Finance quota reservation not verified');
 }
 function auth(){return token||(token=orQuickToken_({key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')}));}
 function fetch(method,path,payload,cap){
   const res=orQuickFetch_(method,path,auth(),payload),body=res.getContentText();
   orFinancePlanAssert_(Utilities.newBlob(body).getBytes().length<=cap,'Finance response outside reserved size; refresh');
   return {code:res.getResponseCode(),body};
 }
 function get(path,missing=false){
   const r=fetch('get',path,undefined,65536);
   if(r.code===404&&missing)return null;
   orFinancePlanAssert_(r.code===200,'Finance provider read unavailable HTTP '+r.code);
   return orQuickDoc_(JSON.parse(r.body));
 }
 function ledger(){
   const d=get('/financeNativeLedgerState/transactions-2026');
   orFinancePlanAssert_(d.name===config.ledgerDocument&&orFinancePlanRevision_(d.updateTime)&&Number.isSafeInteger(d.data.nextRow)&&d.data.nextRow>=946&&d.data.nextRow<=10001,'Invalid native Finance ledger state');
   return d;
 }
 function query(field,value,expected,byteCap){
   const q=orQuickQuery_('financeTransactions',expected+1);
   q.structuredQuery.where={fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{stringValue:value}}};
   q.structuredQuery.select={fields:['sourceWorkbookId','sourceSheet','sourceRow','sourceHeaders','sourceCells','nativeFinanceCells','nativeFinanceOrdinal','nativeFinanceArchived','nativeFinanceLastOperation','nativeFinanceOrigin','nativeFinanceOriginalCells','nativeFinanceSheet'].map(fieldPath=>({fieldPath}))};
   const r=fetch('post',':runQuery',q,byteCap);orFinancePlanAssert_(r.code===200,'Native Finance query unavailable HTTP '+r.code);
   const arr=JSON.parse(r.body);orFinancePlanAssert_(Array.isArray(arr)&&!arr.some(x=>x.error),'Invalid native Finance query');
   const result=arr.filter(x=>x.document).map(x=>orQuickDoc_(x.document));
   orFinancePlanAssert_(result.length===expected,'Finance snapshot count differs from ledger; reconcile');
   return result.map(d=>({document:d.name,updateTime:d.updateTime,fields:d.data}));
 }
 function loadCached(cache,key){
   try{const ci=JSON.parse(cache.get(key)||'null');if(!ci?.keys?.length||ci.keys.length>80||!ci.keys.every(k=>k.startsWith(key+'-')))return null;
   const pieces=cache.getAll(ci.keys);if(!ci.keys.every(k=>typeof pieces[k]==='string'))return null;
   const raw=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(ci.keys.map(k=>pieces[k]).join('')),'application/gzip','finance-live.gz')).getDataAsString();
   return orPrivateSourceHash_(raw)===ci.digest?JSON.parse(raw):null;}catch(e){return null;}
 }
 function saveCache(cache,key,docs){
   try{const raw=JSON.stringify(docs),packed=Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(raw,'application/json')).getBytes());if(packed.length>3000000)return;
   const keys=[],chunks={};for(let i=0;i<packed.length;i+=45000){const k=key+'-'+keys.length;keys.push(k);chunks[k]=packed.slice(i,i+45000);}
   cache.putAll(chunks,300);cache.put(key,JSON.stringify({keys,digest:orPrivateSourceHash_(raw)}),300);}catch(e){}
 }
 function readSnapshot(){
   const index=JSON.parse(p.getProperty(pre+'METADATA_V1_INDEX')||'null'),bundle=orFinanceNativeContractLoadV34_(p),preview=JSON.parse(p.getProperty(pre+'NATIVE_READ_PREVIEW_V35')||'null');
   orFinancePlanAssert_(index?.count===1073&&index.project===cfg.project&&index.unresolvedSourceAnchors===0&&index.duplicateAnchors===0&&bundle.importEndRow===945&&preview?.verified===true&&preview.mismatch===0,'Verified Finance source and preview required');
   const map=ss().getSheetByName(index.sheet).getDataRange().getValues().slice(1).filter(r=>r[3]==='Transactions-2026');
   orFinancePlanAssert_(map.length===930&&map.every(r=>r[0]==='financeTransactions'&&r[5]===book&&r[6]==='verified-source-anchor')&&new Set(map.map(r=>r[1])).size===930,'Finance private source manifest changed');
   reserve('ledger',[1,0,0,0,65536]);ledgerRead=ledger();
   const nativeCount=ledgerRead.data.nextRow-946;
   const cache=CacheService.getScriptCache(),key='orFinNativeV36-'+orPrivateSourceHash_(index.digest+ledgerRead.updateTime).slice(0,32);
   let docs=loadCached(cache,key);
   if(!Array.isArray(docs)||docs.length!==930+nativeCount){
     // Bound each query and its response size; estimate conservatively and never
     // use stale preview cache for a live write. Two disjoint queries, plus ledger reread.
     const importBytes=5242880,nativeBytes=Math.max(65536,nativeCount*6144+65536);
     reserve('snapshot',[934+nativeCount,0,0,0,importBytes+nativeBytes+65536]);
     docs=query('sourceSheet','Transactions-2026',930,importBytes).concat(query('nativeFinanceSheet','Transactions-2026',nativeCount,nativeBytes));
     const final=ledger();orFinancePlanAssert_(final.updateTime===ledgerRead.updateTime,'Ledger changed during snapshot; refresh');
     saveCache(cache,key,docs);
   }
   const manifest=map.map(r=>({document:String(r[1]),row:Number(r[4])}));
   const anchor=docs.find(d=>d.fields.sourceSheet==='Transactions-2026');
   orFinancePlanAssert_(Array.isArray(anchor?.fields.sourceHeaders)&&anchor.fields.sourceHeaders.length>=17,'Missing trusted Finance header');
   const context={authorized:true,nativeAuthority:true,source:'firebase',sheet:'Transactions-2026',ledgerRevision:ledgerRead.updateTime,dataPrefix:config.transactionCollection,workbookId:book,headers:anchor.fields.sourceHeaders.slice(0,17),nextRow:ledgerRead.data.nextRow,importEndRow:bundle.importEndRow,importManifest:manifest,importWidth:19,importHelperColumnsVerified:true,modernContract:bundle.modern,legacyContract:bundle,legacyBalanceRows:bundle.legacy.map(x=>x.row)};
   return snapshot={context,documents:docs,calculators:orFinanceNativeCalculatorsV34_(bundle)};
 }
 function reportBinding(){
   const b=JSON.parse(p.getProperty(pre+'REPORT_BINDING_V38')||'null'),accept=JSON.parse(p.getProperty(pre+'REPORT_ACCEPTED_V38')||'null'),authority=orFinanceCutoverAuthorityV38_(p);
   orFinancePlanAssert_(authority.reports==='firebase'&&b?.verified===true&&b.book===book&&b.root===root&&b.generation===authority.generation&&accept?.generation===b.generation&&accept.controlDigest===b.controlDigest&&accept.controlRowsDigest===b.controlRowsDigest,'Verified private report provider binding not accepted');
   orFinanceReportControlRefsV39_(b,orPrivateSourceHash_,orFinanceStableRequestV36_);return b;
 }
 function readHistoricalForReport(){
   const index=JSON.parse(p.getProperty(pre+'METADATA_V1_INDEX')||'null');
   orFinancePlanAssert_(index?.count===1073&&index.project===cfg.project&&index.unresolvedSourceAnchors===0&&index.duplicateAnchors===0,'Verified historical Finance manifest required');
   const map=ss().getSheetByName(index.sheet).getDataRange().getValues().slice(1).filter(r=>r[3]==='Transactions-2025');
   orFinancePlanAssert_(map.length===143&&map.every(r=>r[0]==='financeTransactions'&&r[5]===book&&r[6]==='verified-source-anchor')&&new Set(map.map(r=>r[1])).size===143,'Historical Finance private source anchors changed');
   const manifest=map.map(r=>({document:String(r[1]),row:Number(r[4])}));
   const scope={verified:true,workbookId:book,dataPrefix:config.transactionCollection,manifest};
   // Historical imports are immutable. Cache is only an optimization: the
   // full scoped manifest and per-document anchor validation still run.
   const cache=CacheService.getScriptCache(),key='orFinReportHistory-'+orPrivateSourceHash_(index.digest+orFinanceStableRequestV36_(manifest)).slice(0,32),cached=loadCached(cache,key);
   let documents=cached;if(!Array.isArray(documents)||documents.length!==143){reserve('report-history',[144,0,0,0,2097152]);documents=query('sourceSheet','Transactions-2025',143,2097152);saveCache(cache,key,documents);}
   return {reserved:true,scope,documents};
 }
 function readControlBaselineForReport(ordinals,binding){
   orFinancePlanAssert_(orFinanceStableRequestV36_(ordinals)===orFinanceStableRequestV36_(OR_FINANCE_REPORT_CONTROL_ORDINALS_V38_),'Control scope differs from approved 34 rows');
   const receipt=JSON.parse(p.getProperty(pre+'SUPPORT_IMPORT_V37')||'null');
   orFinancePlanAssert_(receipt?.verified===true&&receipt.sparkOnly===true&&receipt.records===613&&receipt.matched===613&&receipt.target==='financeSupportRows'&&receipt.counts?.['Control-2026']===34,'Verified 613-record import receipt required');
   const cache=CacheService.getScriptCache(),key='orFinReportControl-'+binding.controlDigest.slice(0,32),cached=loadCached(cache,key);
   let documents=cached;if(!Array.isArray(documents)||documents.length!==34){reserve('report-control-original',[34,0,0,0,34*65536]);documents=ordinals.map(row=>{const d=get('/financeSupportRows/support-control-r'+String(row).padStart(4,'0'));return {document:d.name,fields:d.data};});saveCache(cache,key,documents);}
   return {reserved:true,documents};
 }
 function readLiveControlForReport(binding){
   const paths=orFinanceReportControlRefsV39_(binding,orPrivateSourceHash_,orFinanceStableRequestV36_);
   reserve('report-control-live',[5,0,0,0,5*65536]);
   return {reserved:true,snapshot:orFinanceReportNormalizeControlDocsV39_(paths.map(path=>get(path)),binding,orPrivateSourceHash_,orFinanceStableRequestV36_)};
 }
 function readAggregateSource(){
   const binding=reportBinding();
   return orFinanceReportProviderReadV38_(binding,{status:()=>orFinanceCutoverAuthorityV38_(p),digest:orPrivateSourceHash_,stable:orFinanceStableRequestV36_,readCurrentLedger:()=>({reserved:true,snapshot:readSnapshot()}),readHistorical:readHistoricalForReport,readOriginalControls:ord=>readControlBaselineForReport(ord,binding),readLiveControls:readLiveControlForReport,verifyRevisions:(ledgerRevision,controlRevision,b)=>{
    reserve('report-ledger-revision',[1,0,0,0,65536]);const currentLedger=ledger(),currentControl=readLiveControlForReport(b).snapshot;
    return {reserved:true,verified:currentLedger.updateTime===ledgerRevision&&currentControl.revision===controlRevision,ledgerRevision:currentLedger.updateTime,controlRevision:currentControl.revision};
   }});
 }
 function readControlRevision(){
   const b=reportBinding();reserve('control-ledger-revision',[1,0,0,0,65536]);
   const l=ledger(),c=readLiveControlForReport(b).snapshot;
   orFinancePlanAssert_(orFinanceCutoverAuthorityV38_(p).generation===b.generation,'Finance Control source changed');
   return {reserved:true,ledgerRevision:l.updateTime,controlRevision:c.revision};
 }
 function readReceipt(id){
   orFinancePlanAssert_(/^[A-Za-z0-9_-]{16,80}$/.test(id),'Invalid Finance receipt reference');
   reserve('receipt',[1,0,0,0,65536]);
   const d=get('/financeNativeOperationReceipts/'+id,true);
   return d?d.data:null;
 }
 function commit(body,plan){
   orFinancePlanAssert_(snapshot&&ledgerRead&&snapshot.context.ledgerRevision===plan.expectedLedgerRevision&&body.writes.length===plan.intents.length+2,'Verified transaction snapshot required');
   const n=plan.intents.length;
   // Reserve verification reads before the write. Retries must use same operation ID.
   reserve('commit',[n+2,n+2,0,0,(n+3)*65536]);
   const r=fetch('post',':commit',body,65536);
   if(r.code!==200)return {confirmed:false};
   const result=JSON.parse(r.body),w=result.writeResults;
   if(!Array.isArray(w)||w.length!==n+2||!w.every(x=>orFinancePlanRevision_(x.updateTime)))return {confirmed:false};
   return {confirmed:true,ledgerRevision:w[n].updateTime,writeRevisions:w.map(x=>x.updateTime)};
 }
 function verifyCommit(plan,response){
   const d=ledger(),receipt=get('/financeNativeOperationReceipts/'+plan.operationId);
   orFinancePlanAssert_(d.updateTime===response.ledgerRevision&&d.data.nextRow===plan.nextRow&&d.data.lastOperation===plan.operationId&&receipt.updateTime===response.writeRevisions[plan.intents.length+1],'Finance ledger/receipt readback differs');
   for(let i=0;i<plan.intents.length;i++){
     const x=plan.intents[i],r=get('/financeTransactions/'+x.document.slice(config.transactionCollection.length)),f=r.data;
     orFinancePlanAssert_(r.name===x.document&&r.updateTime===response.writeRevisions[i]&&f.nativeFinanceOrdinal===x.sourceRow&&f.nativeFinanceArchived===x.archived&&f.nativeFinanceLastOperation===plan.operationId&&orFinanceStableRequestV36_(f.nativeFinanceCells)===orFinanceStableRequestV36_(x.sourceCells),'Finance transaction readback differs');
     if(x.kind==='update'){
       const before=snapshot.documents.find(d=>d.document===x.document)?.fields;
       const unchanged=['sourceWorkbookId','sourceSheet','sourceRow','sourceHeaders','sourceCells','nativeFinanceOrigin','nativeFinanceSheet','nativeFinanceOriginalCells'];
       orFinancePlanAssert_(before&&unchanged.every(k=>before[k]===undefined?f[k]===undefined:orFinanceStableRequestV36_(before[k])===orFinanceStableRequestV36_(f[k])),'Immutable original Finance data changed');
     }else orFinancePlanAssert_(f.nativeFinanceOrigin==='firebase'&&f.nativeFinanceSheet==='Transactions-2026'&&orFinanceStableRequestV36_(f.nativeFinanceOriginalCells)===orFinanceStableRequestV36_(x.sourceCells),'Native original transaction readback differs');
   }
   return {verified:true,ledgerRevision:d.updateTime,receipt:receipt.data};
 }
 return {config,authority,sparkOnly,withLock:fn=>{const lock=LockService.getScriptLock();orFinancePlanAssert_(lock.tryLock(1000),'Finance busy; refresh before saving');try{return fn();}finally{lock.releaseLock();}},digest:orPrivateSourceHash_,readSnapshot,readAggregateSource,readControlRevision,reportReady:()=>{try{reportBinding();return true;}catch(error){return false;}},readReceipt,commit,verifyCommit};
}
