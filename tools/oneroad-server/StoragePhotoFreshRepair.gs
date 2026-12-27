/** Reconcile the current inventory photo state against the already verified original+backup.
 * Refresh only document revisions whose first ten cells still match the original.
 * Already-restored photos are retained; conflicting records abort before writing. */
function orStorageFreshRepair_(apply){
 orQuickOwner_();const l=LockService.getScriptLock();orSrAssert_(l.tryLock(1000),'Broker busy');try{
 const p=PropertiesService.getScriptProperties(),pre='ONEROAD_STORAGEINVENTORY_',c={key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')};
 orSrAssert_(p.getProperty(pre+'MODE')==='sheets'&&p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Expected staging and Spark plan');
 const plan=orStorageRepairPlan_(),sp=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='storage'),wb=SpreadsheetApp.openById(sp[1]),g=orPrivateSourceGrid_(wb,'Storage Inventory',11,1130),display=wb.getSheetByName('Storage Inventory').getRange(1,1,g.values.length,11).getDisplayValues(),zone=wb.getSpreadsheetTimeZone();
 orStorageFreshReserve_(p,[91,0,0,0,16*1024*1024]);
 const t=orQuickToken_(c),current=orStorageRawProjection_(t),writes=[],expected=[];let already=0,conflicts=0,changedRevision=0,otherMismatches=0;
 for(const x of plan){
  const d=current.get(x.document),v=d?.fields?.sourceCells?.arrayValue?.values;
  orSrAssert_(d&&v?.length===11&&orQuickVal_(d.fields.sourceRow)===x.sourceRow,'Storage mapping changed');
  if(d.updateTime!==x.updateTime)changedRevision++;
  const mismatch=v.slice(0,10).some((val,i)=>{const a=g.values[x.sourceRow-1][i],b=orQuickVal_(val);return !orSrEqual_(a,display[x.sourceRow-1][i],b)&&!(a instanceof Date&&String(b)===a.toISOString())&&!(a instanceof Date&&typeof b==='number'&&Math.abs(orSrCell_(a,zone)-b)<1e-7);});
  if(mismatch){otherMismatches++;continue;}
  const photo=orQuickVal_(v[10]);if(photo===x.photo){already++;continue;}if(photo!==null){conflicts++;continue;}
  writes.push({update:{name:x.document,fields:{sourceCells:{arrayValue:{values:[...v.slice(0,10),{stringValue:x.photo}]}}}},updateMask:{fieldPaths:['sourceCells']},currentDocument:{updateTime:d.updateTime}});expected.push(x);
 }
 console.log(JSON.stringify({already,missing:writes.length,changedRevision,otherMismatches,conflicts,apply,providerWrites:0}));
 orSrAssert_(conflicts===0&&otherMismatches===0&&already+writes.length===90,'Storage photo state conflicts; no provider writes');
 if(!apply)return;
 if(writes.length){orStorageFreshReserve_(p,[92,writes.length,0,8*1024*1024,16*1024*1024]);const res=orQuickFetch_('post',':commit',t,{writes});orSrAssert_(res.getResponseCode()===200,'Fresh photo restoration HTTP '+res.getResponseCode());orSrAssert_(JSON.parse(res.getContentText()).writeResults?.length===writes.length,'Photo write count mismatch');}
 const after=writes.length?orStorageRawProjection_(t):current;for(const x of plan){const d=after.get(x.document),v=d?.fields?.sourceCells?.arrayValue?.values,old=current.get(x.document).fields.sourceCells.arrayValue.values;orSrAssert_(v?.length===11&&orQuickVal_(v[10])===x.photo&&JSON.stringify(v.slice(0,10))===JSON.stringify(old.slice(0,10)),'Photo readback mismatch');}
 p.setProperty('ONEROAD_STORAGEINVENTORY_PHOTO_REPAIR_EVIDENCE_V1',JSON.stringify({schema:1,checkedAt:new Date().toISOString(),count:90,restored:writes.length,already,unchangedOtherFields:true,productionEnabled:false}));
 console.log('STORAGE_FRESH_PHOTO_PASS restored='+writes.length+' already='+already+' readbacks=90 unchangedOtherCells=true');
 }finally{l.releaseLock();}
}
function oneRoadPreviewFreshStoragePhotos(){orStorageFreshRepair_(false);}
function oneRoadApplyFreshStoragePhotos(){orStorageFreshRepair_(true);}

function orStorageFreshReserve_(p,bound){
 const cfg=ONEROAD_READONLY,ss=SpreadsheetApp.openById(p.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')),ledger=ss.getSheetByName('Ledger'),now=Date.now(),row=['storage-fresh-'+Utilities.getUuid(),new Date(now).toISOString(),'migration',...bound,'reserved'];
 const proof=oneRoadEvaluate_(oneRoadRead_(ss,'Firebase Usage Relay',2,cfg.relay),oneRoadRead_(ss,'Verified Usage Snapshots',3,cfg.manual),oneRoadRead_(ss,'Ledger',ledger.getLastRow()-4,cfg.ledger,5,2),now,bound,oneRoadReadByteException_(ss));
 console.log('STORAGE_QUOTA_PREFLIGHT '+JSON.stringify({ready:proof.quotaExecutionReady,hold:proof.hold,missing:proof.missing,bound}));
 orSrAssert_(proof.quotaExecutionReady&&proof.hold.length===0&&proof.missing.every(x=>x==='egress'),'Inventory quota hold; no provider request');
 const target=ledger.getRange(ledger.getLastRow()+1,2,1,row.length);target.setValues([row]);SpreadsheetApp.flush();orSrAssert_(JSON.stringify(target.getValues()[0])===JSON.stringify(row)&&oneRoadDay_(Date.now())===proof.quotaDay,'Reservation not verified');
}
