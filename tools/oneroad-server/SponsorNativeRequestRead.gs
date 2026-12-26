/** Native read projection for sponsorship Requests. Existing public form/payment
 * bridge remains the writer until its independent workflow cutover is accepted.
 * The authenticated broker must verify the caller's original Sheets permission.
 */
const OR_SPONSOR_NATIVE_READ_LIMIT_=51;
function orSponsorRequestCell_(v,i){
 if(v===undefined||v===null||v==='')return '';
 if([0,11,12,13].includes(i)&&typeof v==='number'){
   orSrAssert_(Number.isFinite(v)&&v>=0&&v<150000,'Invalid request date');
   const iso=new Date(Date.UTC(1899,11,30)+Math.round(v*86400000)).toISOString();
   return i===0?iso.slice(0,19):iso.slice(0,10);
 }
 if(i===14){
   orSrAssert_([true,false,'TRUE','FALSE'].includes(v),'Invalid paid checkbox');
   return v===true||v==='TRUE';
 }
 orSrAssert_(typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v),'Invalid request cell');
 return v;
}
function orSponsorNativeRequestsProject_(docs,book){
 orSrAssert_(Array.isArray(docs)&&docs.length<OR_SPONSOR_NATIVE_READ_LIMIT_,'Request view limit reached; expand only after testing');
 const seen=new Set(),rows=[OR_SR_HEADERS_.slice()];
 for(const item of docs){
   const d=item.data,r=d.sourceRow;
   orSrAssert_(Number.isSafeInteger(r)&&r>=2&&r<=1000&&!seen.has(r)&&item.name===OR_QUICK_PREFIX_+'sponsorRequests/requests-r'+String(r).padStart(6,'0')&&d.sourceWorkbookId===book&&d.sourceSheet==='Requests'&&JSON.stringify(d.sourceHeaders)===JSON.stringify(OR_SR_HEADERS_)&&Array.isArray(d.sourceCells)&&d.sourceCells.length<=15,'Invalid native request mapping');
   seen.add(r);
   while(rows.length<r)rows.push([]);
   rows[r-1]=Array.from({length:15},(_,i)=>orSponsorRequestCell_(d.sourceCells[i],i));
 }
 return rows;
}
function orSponsorNativeRequestsLoad_(p){
 const c=orQuickConfig_('SPONSORSHIPS');
 orSrAssert_(c.mode==='sheets'&&p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'&&p.getProperty('ONEROAD_SPONSOR_REQUEST_BRIDGE')==='intake-payment-v1','Expected verified sponsor bridge/Spark policy');
 orSrReserve_(p,[OR_SPONSOR_NATIVE_READ_LIMIT_+1,0,0,0,OR_SPONSOR_NATIVE_READ_LIMIT_*32768]);
 const docs=orQuickDocs_('sponsorRequests',orQuickToken_(c),OR_SPONSOR_NATIVE_READ_LIMIT_);
 return {docs,rows:orSponsorNativeRequestsProject_(docs,OR_SPON_BOOK_)};
}
function oneRoadSponsorNativeRequestsReadAcceptance(){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
 const p=PropertiesService.getScriptProperties(),wb=SpreadsheetApp.openById(OR_SPON_BOOK_),sh=wb.getSheetByName('Requests'),n=sh.getLastRow(),w=Math.max(15,sh.getLastColumn());
 orSrAssert_(n<=1000&&w<=26,'Request source bounds changed');
 const range=sh.getRange(1,1,n,w),raw=range.getValues(),display=range.getDisplayValues(),result=orSponsorNativeRequestsLoad_(p),plan=orSrPlan_(raw,display,result.docs,OR_SPON_BOOK_,wb.getSpreadsheetTimeZone());
 orSrAssert_(plan.writes.length===0&&plan.existing===result.docs.length&&JSON.stringify(raw)===JSON.stringify(range.getValues()),'Native view not synchronized');
 console.log(JSON.stringify({source:'firestore',verifiedRows:result.docs.length,sourceParity:true,nativeReadAcceptance:true,providerWrites:0,legacyInvoiceWriterPreserved:true}));
 }finally{lock.releaseLock();}
}

// Caller has already passed minutesIdentity_ in doPost. Re-check that the
// exact same caller token can read the original workbook; no access expansion.
function orSponsorNativeRequestsDispatch_(request,verifiedEmail){
 orSrAssert_(request&&request.action==='portalSponsorRequestsRead'&&typeof verifiedEmail==='string'&&verifiedEmail&&typeof request.token==='string'&&Object.keys(request).sort().join(',')==='action,token','Invalid sponsorship request');
 const p=PropertiesService.getScriptProperties();
 if(p.getProperty('ONEROAD_SPONSOR_REQUEST_READ_MODE')!=='firestore-v1')return {source:'sheets'};
 const permission=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(OR_SPON_BOOK_)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true,followRedirects:false});
 orSrAssert_(permission.getResponseCode()===200&&JSON.parse(permission.getContentText()).spreadsheetId===OR_SPON_BOOK_,'Original sponsorship source permission denied');
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Sponsor view busy');
 try{orSrAssert_(p.getProperty('ONEROAD_SPONSOR_REQUEST_READ_MODE')==='firestore-v1','Sponsor read mode changed');return {source:'firestore',rows:orSponsorNativeRequestsLoad_(p).rows};}finally{lock.releaseLock();}
}
function oneRoadActivateSponsorNativeRequestsRead(){
 orQuickOwner_();oneRoadSponsorNativeRequestsReadAcceptance();
 const p=PropertiesService.getScriptProperties(),key='ONEROAD_SPONSOR_REQUEST_READ_MODE';orSrAssert_(!p.getProperty(key)||p.getProperty(key)==='firestore-v1','Unexpected source mode');p.setProperty(key,'firestore-v1');orSrAssert_(p.getProperty(key)==='firestore-v1','Activation not persisted');console.log('SPONSOR_REQUEST_READ_FIRESTORE_ACTIVE; public invoice/payment writer remains unchanged');
}
