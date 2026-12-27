/** Owner-only single unmapped intake row reconciliation. No source writes, no deletes. */
function orTaskReconcile158_(apply){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
 const p=PropertiesService.getScriptProperties(),pre='ONEROAD_TASKTRACKER_',c={key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')};
 orSrAssert_(p.getProperty(pre+'MODE')==='sheets'&&p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Expected staging and Spark plan');
 const tab='BSSC Task Intake',spec=OR_TASK_NATIVE_VIEWS_[tab],wb=SpreadsheetApp.openById(spec.book),sh=wb.getSheetByName(tab),n=sh.getLastRow(),w=Math.max(26,sh.getLastColumn()),r=158;
 orSrAssert_(n===r&&w===26,'Source dimensions changed; re-evaluate');
 const range=sh.getRange(1,1,n,w),raw=range.getValues(),display=range.getDisplayValues(),formulas=range.getFormulas(),zone=wb.getSpreadsheetTimeZone();
 orSrAssert_(JSON.stringify(raw[0].slice(0,16).map(v=>String(v??'')))===JSON.stringify(OR_TASK_INTAKE_HEADERS_),'Intake header changed');
 const cells=raw[r-1].map(v=>orSrCell_(v,zone)),populated=cells.map((v,i)=>v!==''&&v!==null&&v!==false?i+1:0).filter(Boolean);
 orSrAssert_(JSON.stringify(populated)===JSON.stringify([16,17,18,20,21,22,23,24])&&cells.every(v=>['string','number','boolean'].includes(typeof v)),'Unexpected metadata row shape');
 const digest=orPrivateSourceHash_(JSON.stringify([cells,formulas[r-1]])),id='bssc-task-intake-r000158',name=OR_QUICK_PREFIX_+'taskIntakeHistory/'+id,fieldMap={sourceTaskId:0,task:2,owner:3,status:6,category:11,donor:13};
 const data={...Object.fromEntries(Object.entries(fieldMap).map(([k,i])=>[k,String(cells[i]??'').trim()])),duplicateSourceId:false,reviewRequired:true,migrationState:'nativeIntakeUnclassified',schemaVersion:1,snapshotId:id,sourceFingerprint:digest,sourceRow:r,sourceSheet:tab,sourceWorkbookId:spec.book,sourceHeaders:raw[0].map(v=>String(v??'')),sourceCells:cells};
 orSrAssert_(Utilities.newBlob(JSON.stringify(data)).getBytes().length<=32768,'Row too large');
 orTaskReserve_(p,[162,apply?1:0,0,apply?65536:0,162*65536]);const t=orQuickToken_(c),docs=orQuickDocs_('taskIntakeHistory',t,158);
 const already=docs.find(d=>d.name===name);
 const prior=docs.filter(d=>d.name!==name);
 orSrAssert_(prior.length===156,'Unexpected prior intake count');
 if(already){orTaskNativeBuild_(docs,tab,{raw,display,zone});orSrAssert_(JSON.stringify(already.data.sourceCells)===JSON.stringify(cells)&&already.data.sourceFingerprint===digest&&already.data.reviewRequired===true,'Existing document differs');console.log('TASK_INTAKE_158_ALREADY_VERIFIED');return;}
 orTaskNativeBuild_(prior,tab,{raw:raw.slice(0,157),display:display.slice(0,157),zone});
 orSrAssert_(orQuickFetch_('get','/taskIntakeHistory/'+id,t).getResponseCode()===404,'Destination not proven absent');
 if(!apply){console.log('TASK_INTAKE_158_PREVIEW_PASS existing=156 reviewRequired=true providerWrites=0');return;}
 const backup=JSON.stringify({row:r,cells,formulas:formulas[r-1],digest});orSrAssert_(Utilities.newBlob(backup).getBytes().length<=9000,'Backup too large');p.setProperty('ONEROAD_TASK_INTAKE_158_BACKUP',backup);orSrAssert_(p.getProperty('ONEROAD_TASK_INTAKE_158_BACKUP')===backup,'Backup not verified');
 orSrAssert_(JSON.stringify(sh.getRange(r,1,1,w).getValues()[0].map(v=>orSrCell_(v,zone)))===JSON.stringify(cells)&&JSON.stringify(sh.getRange(r,1,1,w).getFormulas()[0])===JSON.stringify(formulas[r-1]),'Source changed before commit');
 const res=orQuickFetch_('post',':commit',t,{writes:[{update:{name,fields:orQuickFields_(data)},currentDocument:{exists:false}}]});
 orSrAssert_(res.getResponseCode()===200,'Intake create not verified HTTP '+res.getResponseCode());
 const after=orQuickFetch_('get','/taskIntakeHistory/'+id,t);orSrAssert_(after.getResponseCode()===200,'Readback unavailable');const doc=orQuickDoc_(JSON.parse(after.getContentText()));
 orSrAssert_(Object.keys(data).every(k=>JSON.stringify(orQuickEncode_(data[k]))===JSON.stringify(orQuickEncode_(doc.data[k]))),'Intake readback mismatch');
 console.log('TASK_INTAKE_158_SYNC_PASS realCreates=1 readbacks=1 existing=156 sourceUnchanged=true');
 }finally{lock.releaseLock();}
}
function oneRoadPreviewTaskIntake158(){orTaskReconcile158_(false);}
function oneRoadSyncTaskIntake158(){orTaskReconcile158_(true);}
