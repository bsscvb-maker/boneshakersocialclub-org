/** Firestore-native read projection for the four historical Sponsorships views.
 * Source cells are authoritative; private, digest-bound rendering metadata only
 * reproduces the verified spreadsheet display. Original access is rechecked.
 */
const OR_SPON_HIST_VIEWS_=Object.freeze({
 'Sponsor Contributions':{collection:'sponsorContributions',width:18,maxRow:2000},
 'Sponsors - Current':{collection:'sponsorRegisters',width:26,maxRow:200},
 'Sponsors - Prospective':{collection:'sponsorRegisters',width:26,maxRow:200},
 'Sponsorships New Reviewed':{collection:'sponsorReviewHistory',width:17,maxRow:1000}
});
const OR_SPON_HIST_COUNTS_=Object.freeze({sponsorContributions:26,sponsorRegisters:16,sponsorReviewHistory:84});
function orSponsorHistoryDisplay_(value){return value===undefined||value===null?'':typeof value==='boolean'?(value?'TRUE':'FALSE'):String(value);}
function orSponsorHistoryDigest_(value){return orPrivateSourceHash_(JSON.stringify(value??''));}
function orSponsorHistoryBuild_(docs,source,book){
 const manifest={},seen=new Set();
 for(const [tab,spec] of Object.entries(OR_SPON_HIST_VIEWS_)){
  const s=source[tab];orSrAssert_(s&&s.raw.length===s.display.length&&s.raw.length>0&&s.raw.length<=spec.maxRow,'Invalid historical source dimensions');
  manifest[tab]={headers:s.display[0].slice(0,spec.width),rows:[],lastRow:s.raw.length};
 }
 for(const item of docs){
   const d=item.data,tab=d.sourceSheet,spec=OR_SPON_HIST_VIEWS_[tab],s=source[tab],r=d.sourceRow,key=tab+'|'+r;
   orSrAssert_(spec&&s&&d.sourceWorkbookId===book&&item.name.startsWith(OR_QUICK_PREFIX_+spec.collection+'/')&&!seen.has(key)&&Number.isSafeInteger(r)&&r>=2&&r<=s.raw.length&&Array.isArray(d.sourceHeaders)&&d.sourceHeaders.length===spec.width&&Array.isArray(d.sourceCells)&&d.sourceCells.length<=spec.width,'Invalid historical document anchor');
   seen.add(key);const fmt=[];
   for(let i=0;i<spec.width;i++){
    const v=d.sourceCells[i]??'',raw=s.raw[r-1][i]??'',shown=s.display[r-1][i]??'';
    orSrAssert_(orSrEqual_(orSrCell_(raw,s.zone),shown,v)||(raw instanceof Date&&v===raw.toISOString()),'Historical source parity failure: '+tab+' row '+r+' column '+(i+1));
    if(orSponsorHistoryDisplay_(v)!==shown)fmt.push([i,orSponsorHistoryDigest_(v),shown]);
   }
   for(let i=spec.width;i<s.raw[r-1].length;i++)orSrAssert_(s.raw[r-1][i]===''&&s.display[r-1][i]==='','Unmapped historical source field');
   manifest[tab].rows.push({document:item.name,row:r,format:fmt});
 }
 for(const [tab,spec] of Object.entries(OR_SPON_HIST_VIEWS_)){
   const s=source[tab];for(let r=2;r<=s.raw.length;r++)if(!seen.has(tab+'|'+r))orSrAssert_(s.raw[r-1].every(v=>v===''||v===null)&&s.display[r-1].every(v=>v===''),'Unmapped historical source row: '+tab+' '+r);
 }
 return manifest;
}
function orSponsorHistoryProject_(docs,manifest,tab,book){
 const spec=OR_SPON_HIST_VIEWS_[tab],m=manifest[tab];orSrAssert_(spec&&m&&Array.isArray(m.headers)&&m.headers.length===spec.width&&m.lastRow<=spec.maxRow&&Array.isArray(m.rows),'Missing historical view manifest');
 const docsByName=new Map(docs.map(x=>[x.name,x])),rows=Array.from({length:m.lastRow},()=>[]);rows[0]=m.headers;
 const seen=new Set();
 for(const entry of m.rows){
   const item=docsByName.get(entry.document),d=item?.data;orSrAssert_(d&&d.sourceWorkbookId===book&&d.sourceSheet===tab&&d.sourceRow===entry.row&&!seen.has(entry.row)&&entry.row>=2&&entry.row<=m.lastRow&&Array.isArray(d.sourceCells)&&d.sourceCells.length<=spec.width,'Historical view mapping changed');
   seen.add(entry.row);const cells=Array.from({length:spec.width},(_,i)=>orSponsorHistoryDisplay_(d.sourceCells[i]));
   for(const [i,digest,display] of entry.format){orSrAssert_(Number.isSafeInteger(i)&&i>=0&&i<spec.width&&orSponsorHistoryDigest_(d.sourceCells[i])===digest&&typeof display==='string','Historical formatting changed; reverify');cells[i]=display;}
   while(cells.length&&cells[cells.length-1]==='')cells.pop();rows[entry.row-1]=cells;
 }
 orSrAssert_(docs.filter(x=>x.data?.sourceSheet===tab).length===m.rows.length,'Unexpected historical records');
 return rows;
}
function orSponsorHistoryDocs_(collection){
 const p=PropertiesService.getScriptProperties(),c=orQuickConfig_('SPONSORSHIPS'),max=OR_SPON_HIST_COUNTS_[collection]+1;
 orSrAssert_(Number.isSafeInteger(max)&&c.mode==='sheets'&&p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Expected sponsor history staging/Spark');
 orSrReserve_(p,[max+1,0,0,0,max*32768]);const docs=orQuickDocs_(collection,orQuickToken_(c),max);
 orSrAssert_(docs.length===max-1,'Historical collection count changed: '+collection);return docs;
}
function orSponsorHistoryPersist_(p,manifest){
 const txt=JSON.stringify(manifest),keys=[],prefix='ONEROAD_SPONSOR_HISTORY_FORMAT_V1_'+Utilities.getUuid()+'_';
 for(let i=0;i<txt.length;i+=3000){const key=prefix+i,part=txt.slice(i,i+3000);p.setProperty(key,part);orSrAssert_(p.getProperty(key)===part,'Historical format readback failed');keys.push(key);}
 const value=JSON.stringify({keys,digest:orPrivateSourceHash_(txt)});
 p.setProperty('ONEROAD_SPONSOR_HISTORY_FORMAT_V1_INDEX',value);orSrAssert_(p.getProperty('ONEROAD_SPONSOR_HISTORY_FORMAT_V1_INDEX')===value,'Historical format index readback failed');
}
function orSponsorHistoryManifest_(p){
 const index=JSON.parse(p.getProperty('ONEROAD_SPONSOR_HISTORY_FORMAT_V1_INDEX')||'null');orSrAssert_(index&&Array.isArray(index.keys)&&index.keys.length>0&&index.keys.length<=100,'Missing historical formatting');
 const txt=index.keys.map(k=>p.getProperty(k)).join('');orSrAssert_(orPrivateSourceHash_(txt)===index.digest,'Historical format digest mismatch');return JSON.parse(txt);
}
function oneRoadSponsorHistoryReadAcceptance(){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
   const p=PropertiesService.getScriptProperties(),wb=SpreadsheetApp.openById(OR_SPON_BOOK_),source={},docs=[];
   for(const [tab,spec] of Object.entries(OR_SPON_HIST_VIEWS_)){const sh=wb.getSheetByName(tab),n=sh.getLastRow(),w=Math.max(spec.width,sh.getLastColumn());orSrAssert_(n>=1&&n<=spec.maxRow&&w<=100,'Historical source bounds changed');const range=sh.getRange(1,1,n,w);source[tab]={raw:range.getValues(),display:range.getDisplayValues(),zone:wb.getSpreadsheetTimeZone()};}
   for(const collection of Object.keys(OR_SPON_HIST_COUNTS_))docs.push(...orSponsorHistoryDocs_(collection));
   const m=orSponsorHistoryBuild_(docs,source,OR_SPON_BOOK_),counts={};
   for(const tab of Object.keys(m)){const result=orSponsorHistoryProject_(docs,m,tab,OR_SPON_BOOK_);const width=OR_SPON_HIST_VIEWS_[tab].width;orSrAssert_(result.every((r,i)=>Array.from({length:width},(_,j)=>r[j]??'').every((v,j)=>v===source[tab].display[i][j])),'Historical display projection mismatch');counts[tab]=m[tab].rows.length;}
   orSponsorHistoryPersist_(p,m);console.log(JSON.stringify({historySource:'firestore',verifiedRows:docs.length,views:counts,exactDisplayParity:true,providerWrites:0}));
 }finally{lock.releaseLock();}
}
function orSponsorHistoryReadDispatch_(request,verifiedEmail){
 orSrAssert_(request&&request.action==='portalSponsorHistoryRead'&&typeof verifiedEmail==='string'&&verifiedEmail&&typeof request.token==='string'&&Object.keys(request).sort().join(',')==='action,tab,token'&&Object.hasOwn(OR_SPON_HIST_VIEWS_,request.tab),'Invalid sponsor history request');
 const p=PropertiesService.getScriptProperties();if(p.getProperty('ONEROAD_SPONSOR_HISTORY_READ_MODE')!=='firestore-v1')return {source:'sheets'};
 const permission=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(OR_SPON_BOOK_)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true,followRedirects:false});
 orSrAssert_(permission.getResponseCode()===200&&JSON.parse(permission.getContentText()).spreadsheetId===OR_SPON_BOOK_,'Original sponsorship permission denied');
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Sponsor view busy');
 try{orSrAssert_(p.getProperty('ONEROAD_SPONSOR_HISTORY_READ_MODE')==='firestore-v1','History mode changed');return {source:'firestore',rows:orSponsorHistoryProject_(orSponsorHistoryDocs_(OR_SPON_HIST_VIEWS_[request.tab].collection),orSponsorHistoryManifest_(p),request.tab,OR_SPON_BOOK_)};}finally{lock.releaseLock();}
}
function oneRoadActivateSponsorHistoryRead(){
 orQuickOwner_();oneRoadSponsorHistoryReadAcceptance();const p=PropertiesService.getScriptProperties(),k='ONEROAD_SPONSOR_HISTORY_READ_MODE';p.setProperty(k,'firestore-v1');orSrAssert_(p.getProperty(k)==='firestore-v1','History activation not persisted');console.log('SPONSOR_HISTORICAL_READ_FIRESTORE_ACTIVE');
}

/** Combined five-view portal response; one permission check, one lock. */
function orSponsorReadAllDispatch_(request,verifiedEmail){
 orSrAssert_(request&&request.action==='portalSponsorReadAll'&&typeof verifiedEmail==='string'&&verifiedEmail&&typeof request.token==='string'&&Object.keys(request).sort().join(',')==='action,token','Invalid sponsor read request');
 const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_SPONSOR_REQUEST_READ_MODE')==='firestore-v1'&&p.getProperty('ONEROAD_SPONSOR_HISTORY_READ_MODE')==='firestore-v1','Native sponsor views not activated');
 const permission=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(OR_SPON_BOOK_)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true,followRedirects:false});
 orSrAssert_(permission.getResponseCode()===200&&JSON.parse(permission.getContentText()).spreadsheetId===OR_SPON_BOOK_,'Original sponsorship permission denied');
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(10000),'Sponsor view busy');
 try{const m=orSponsorHistoryManifest_(p),docs=[];for(const col of Object.keys(OR_SPON_HIST_COUNTS_))docs.push(...orSponsorHistoryDocs_(col));const views={};for(const tab of Object.keys(OR_SPON_HIST_VIEWS_))views[tab]=orSponsorHistoryProject_(docs,m,tab,OR_SPON_BOOK_);views.Requests=orSponsorNativeRequestsLoad_(p).rows;return {source:'firestore',views};}finally{lock.releaseLock();}
}
