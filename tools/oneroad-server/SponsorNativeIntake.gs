/** Firebase-first Sponsorship Requests. Called only by the existing owner-run
 * Sponsor Apps Script library, never a public HTTP endpoint. Firestore is the
 * first durable record. The old sheet is a compatibility projection for
 * existing invoice/payment operators; no records are deleted. */
const OR_SP_NATIVE_PENDING_='ONEROAD_SPONSOR_NATIVE_PENDING_V1';
function orSpNativeOwner_(){
 orSrAssert_(String(Session.getEffectiveUser().getEmail()).toLowerCase()===PORTAL_WEB_ADMIN,'Sponsor intake requires existing owner execution');
}
function orSpNativeInput_(row,zone){
 orSrAssert_(Array.isArray(row)&&row.length===15,'Invalid intake row');
 const x=row.map(v=>orSrCell_(v,zone));
 orSrAssert_(x.every(v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))&&typeof x[0]==='number'&&typeof x[1]==='string'&&x[1].trim()&&typeof x[2]==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x[2]),'Invalid sponsor identity or timestamp');
 orSrAssert_(['Pending','Inquiry','Documentation Only','TEST','TEST-INVOICE'].includes(x[10])&&x[13]===''&&x[14]===false,'Initial payment state invalid');
 orSrAssert_([1,2,3,4,5,6,7,8,9].every(i=>typeof x[i]==='string')&&x[9].length<=100&&x[2].length<=254&&x[1].length<=300&&Utilities.newBlob(JSON.stringify(x)).getBytes().length<=12000,'Intake exceeds verified schema');
 orSrAssert_(x[10]==='Pending'||x[10]==='TEST-INVOICE'?!!x[9]&&typeof x[11]==='number'&&typeof x[12]==='number'&&x[12]>=x[11]:x[9]===''&&x[11]===''&&x[12]==='','Invoice state invalid');
 return x;
}
function orSpNativePlan_(raw,display,docs,row,book,zone){
 const cells=orSpNativeInput_(row,zone),r=raw.length+1;
 orSrAssert_(r<=1000&&raw.length===display.length&&raw[0].length>=15,'Sponsor row limit or header changed');
 const padded=row.concat(Array(Math.max(0,raw[0].length-15)).fill(''));
 const plan=orSrPlan_(raw.concat([padded]),display.concat([padded.map(String)]),docs,book,zone);
 const name=OR_QUICK_PREFIX_+'sponsorRequests/requests-r'+String(r).padStart(6,'0');
 const create=plan.writes.find(w=>w.update.name===name&&w.currentDocument.exists===false);
 orSrAssert_(!!create&&plan.writes.length<=20,'Native create plan invalid');
 return {r,name,cells,plan,create};
}
function orSpNativeDigest_(cells){return orPrivateSourceHash_(JSON.stringify(cells));}
function orSpNativeAssertDoc_(d,r,cells){
 const id='requests-r'+String(r).padStart(6,'0');
 orSrAssert_(d&&d.name===OR_QUICK_PREFIX_+'sponsorRequests/'+id&&d.data.sourceRow===r&&d.data.sourceWorkbookId===OR_SPON_BOOK_&&d.data.sourceSheet==='Requests'&&JSON.stringify(d.data.sourceHeaders)===JSON.stringify(OR_SR_HEADERS_)&&Array.isArray(d.data.sourceCells)&&d.data.sourceCells.length===15&&orSpNativeDigest_(d.data.sourceCells)===orSpNativeDigest_(cells),'Native intake readback mismatch');
}
function orSpNativeProjectionRow_(cells,zone){
 return cells.map((v,i)=>{
  if([0,11,12,13].includes(i)&&typeof v==='number'){
   return Utilities.parseDate(new Date(Date.UTC(1899,11,30)+Math.round(v*86400000)).toISOString().slice(0,-1),zone,"yyyy-MM-dd'T'HH:mm:ss.SSS");
  }
  // Sheets must store submitted text, never evaluate externally supplied formulas.
  if(typeof v==='string'&&v!==''&&/^[=']/.test(v))return "'"+v;
  return v;
 });
}
function orSpNativeSheetMatches_(sh,r,cells,zone){
 if(sh.getLastRow()<r)return false;
 const rg=sh.getRange(r,1,1,15),raw=rg.getValues()[0],shown=rg.getDisplayValues()[0];
 return rg.getFormulas()[0].every(x=>!x)&&cells.every((v,i)=>orSrEqual_(orSrCell_(raw[i],zone),shown[i],v));
}
function orSpNativeProject_(sh,r,cells,zone){
 if(sh.getLastRow()===r-1){
  sh.getRange(r,2,1,9).setNumberFormat('@');
  sh.getRange(r,1,1,15).setValues([orSpNativeProjectionRow_(cells,zone)]);
  SpreadsheetApp.flush();
 }
 orSrAssert_(orSpNativeSheetMatches_(sh,r,cells,zone),'Firebase committed; compatibility projection requires reconciliation');
}
function orSpNativeReadDoc_(token,r){
 const res=orQuickFetch_('get','/sponsorRequests/requests-r'+String(r).padStart(6,'0'),token);
 if(res.getResponseCode()===404)return null;
 orSrAssert_(res.getResponseCode()===200,'Sponsor document read failed');
 return orQuickDoc_(JSON.parse(res.getContentText()));
}
function orSpNativeRecover_(p,sh,zone,token){
 const saved=p.getProperty(OR_SP_NATIVE_PENDING_);
 if(!saved)return {recovered:false};
 const pending=JSON.parse(saved),r=pending.r;
 orSrAssert_(Number.isSafeInteger(r)&&r>=2&&r<=1000&&typeof pending.digest==='string','Invalid pending sponsor projection');
 orSrReserve_(p,[2,0,0,0,131072]);
 const doc=orSpNativeReadDoc_(token,r);
 if(!doc){
  orSrAssert_(sh.getLastRow()===r-1,'Uncertain sponsor state; existing sheet preserved');
  p.deleteProperty(OR_SP_NATIVE_PENDING_);return {recovered:false};
 }
 orSrAssert_(orSpNativeDigest_(doc.data.sourceCells)===pending.digest,'Pending sponsor document changed');
 orSpNativeAssertDoc_(doc,r,doc.data.sourceCells);
 orSpNativeProject_(sh,r,doc.data.sourceCells,zone);
 p.deleteProperty(OR_SP_NATIVE_PENDING_);
 return {recovered:true,r};
}
function orSpNativeContext_(p){
 const c=orQuickConfig_('SPONSORSHIPS');
 orSrAssert_(p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'&&p.getProperty('ONEROAD_SPONSOR_REQUEST_BRIDGE')==='intake-payment-v1'&&p.getProperty('ONEROAD_SPONSOR_REQUEST_READ_MODE')==='firestore-v1','Verified native sponsor configuration missing');
 const wb=SpreadsheetApp.openById(OR_SPON_BOOK_),sh=wb.getSheetByName('Requests');
 orSrAssert_(sh&&sh.getLastRow()>=1&&sh.getLastRow()<1000&&sh.getLastColumn()<=26,'Sponsor sheet mapping changed');
 return {sh,zone:wb.getSpreadsheetTimeZone(),token:orQuickToken_(c)};
}
/** Owner-only library probe. No Firestore writes or email. */
function oneRoadSponsorNativeIntakeProbe(){
 orSpNativeOwner_();
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(10000),'Sponsor broker busy');
 try{
 const p=PropertiesService.getScriptProperties(),{sh,zone,token}=orSpNativeContext_(p),n=sh.getLastRow(),w=Math.max(15,sh.getLastColumn()),range=sh.getRange(1,1,n,w),raw=range.getValues(),display=range.getDisplayValues();
 orSrAssert_(!p.getProperty(OR_SP_NATIVE_PENDING_),'Pending sponsor projection requires recovery');
 orSrReserve_(p,[n+2,0,0,0,(n+2)*32768]);
 const docs=orQuickDocs_('sponsorRequests',token,n+1),plan=orSrPlan_(raw,display,docs,OR_SPON_BOOK_,zone);
 orSrAssert_(plan.writes.length===0&&plan.existing===docs.length,'Existing sponsorship request parity changed');
 return {source:'firestore',verifiedRows:docs.length,providerWrites:0,sparkOnly:true,libraryReady:true};
 }finally{lock.releaseLock();}
}
/** Existing Sponsor server invokes this before invoice/email generation. */
function oneRoadSponsorNativeIntake(row){
 orSpNativeOwner_();
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(15000),'Sponsor broker busy');
 try{
 const p=PropertiesService.getScriptProperties(),{sh,zone,token}=orSpNativeContext_(p);
 orSpNativeInput_(row,zone);
 orSpNativeRecover_(p,sh,zone,token);
 const n=sh.getLastRow(),w=Math.max(15,sh.getLastColumn()),range=sh.getRange(1,1,n,w),raw=range.getValues(),display=range.getDisplayValues();
 orSrReserve_(p,[n+2,0,0,0,(n+2)*32768]);
 const docs=orQuickDocs_('sponsorRequests',token,n+1),item=orSpNativePlan_(raw,display,docs,row,OR_SPON_BOOK_,zone);
 orSrReserve_(p,[item.plan.writes.length+2,item.plan.writes.length,0,item.plan.writes.length*65536,(item.plan.writes.length+2)*65536]);
 orSrAssert_(sh.getLastRow()===n&&JSON.stringify(range.getValues())===JSON.stringify(raw),'Sponsorship source changed; request not saved');
 p.setProperty(OR_SP_NATIVE_PENDING_,JSON.stringify({r:item.r,digest:orSpNativeDigest_(item.cells)}));
 const result=orQuickFetch_('post',':commit',token,{writes:item.plan.writes});
 orSrAssert_(result.getResponseCode()===200,'Native sponsorship write not confirmed; reconciliation required');
 const committed=JSON.parse(result.getContentText());orSrAssert_(committed.writeResults?.length===item.plan.writes.length,'Native commit result mismatch');
 const doc=orSpNativeReadDoc_(token,item.r);
 orSpNativeAssertDoc_(doc,item.r,item.cells);
 orSpNativeProject_(sh,item.r,item.cells,zone);
 p.deleteProperty(OR_SP_NATIVE_PENDING_);
 return {source:'firestore',row:item.r,verified:true};
 }finally{lock.releaseLock();}
}
/** Explicit owner recovery for an interrupted write, without new record creation. */
function oneRoadSponsorNativeRecoverProjection(){
 orSpNativeOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(10000),'Sponsor broker busy');
 try{const p=PropertiesService.getScriptProperties(),{sh,zone,token}=orSpNativeContext_(p);return orSpNativeRecover_(p,sh,zone,token);}finally{lock.releaseLock();}
}
