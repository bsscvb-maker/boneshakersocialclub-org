/** Firebase-native saved-task operations. Preserves source snapshot, uses revision preconditions, archives instead of deleting. */
const OR_TASK_OP_FIELDS_=Object.freeze(['id','text','tier','status','createdAt','updatedAt','snoozeUntil','completedAt','notes','previousTier']);
const OR_TASK_OP_MODE_='ONEROAD_TASKTRACKER_NATIVE_MODE';
function orTaskOpCanon_(v){return v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(orTaskOpCanon_).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+orTaskOpCanon_(v[k])).join(',')+'}';}
function orTaskOpNormalize_(x,id){
 orSrAssert_(x&&typeof x==='object'&&!Array.isArray(x)&&typeof x.text==='string'&&x.text.trim()&&x.text.length<=3000,'Invalid task title');
 const out={};for(const k of OR_TASK_OP_FIELDS_){let v=k==='id'?String(id??x.id??''):x[k]??'';if(k==='notes')v=String(v);orSrAssert_(['string','number'].includes(typeof v)&&!(typeof v==='number'&&!Number.isFinite(v)),'Invalid task field '+k);out[k]=v;}
 orSrAssert_(out.id.length>0&&out.id.length<=200&&out.notes.length<=50000,'Invalid task ID or notes');
 return out;
}
function orTaskOpMapFields_(task,archived){return {nativeTask:{mapValue:{fields:orQuickFields_(task)}},nativeArchived:{booleanValue:archived}};}
function orTaskOpRevision_(docs){return orPrivateSourceHash_(orTaskOpCanon_(docs.map(d=>[d.name,d.updateTime]).sort((a,b)=>a[0].localeCompare(b[0]))));}
function orTaskOpRows_(docs){
 const names=new Set();return docs.filter(d=>{orSrAssert_(d?.name?.startsWith(OR_QUICK_PREFIX_+'taskTrackerHistory/')&&!names.has(d.name)&&typeof d.updateTime==='string'&&d.data.nativeTask&&typeof d.data.nativeArchived==='boolean','Native task state missing');names.add(d.name);return !d.data.nativeArchived;}).sort((a,b)=>(a.data.sourceRow??100000)-(b.data.sourceRow??100000)||a.name.localeCompare(b.name)).map(d=>({...orTaskOpNormalize_(d.data.nativeTask,d.data.nativeTask.id),id:d.name.split('/').at(-1)}));
}
function orTaskOpPlan_(docs,next,revision){
 orSrAssert_(typeof revision==='string'&&revision===orTaskOpRevision_(docs),'Tasks changed in another session; refresh');
 orSrAssert_(Array.isArray(next)&&next.length<=1000,'Invalid task list');
 const visible=orTaskOpRows_(docs),byId=new Map(docs.map(d=>[d.name.split('/').at(-1),d])),seen=new Set(),writes=[],expected=[];
 for(const item of next){
  orSrAssert_(item&&typeof item.id==='string'&&!seen.has(item.id),'Duplicate or invalid task identity');seen.add(item.id);
  const prior=byId.get(item.id);if(prior){
   orSrAssert_(!prior.data.nativeArchived,'Archived task cannot be overwritten');
   const task=orTaskOpNormalize_(item,prior.data.nativeTask.id);
   if(orTaskOpCanon_(task)!==orTaskOpCanon_(prior.data.nativeTask)) {writes.push({update:{name:prior.name,fields:orTaskOpMapFields_(task,false)},updateMask:{fieldPaths:['nativeTask','nativeArchived']},currentDocument:{updateTime:prior.updateTime}});expected.push({name:prior.name,task,archived:false});}
  }else{
   orSrAssert_(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(item.id),'Unknown task identity');
   const key='native-task-'+item.id;orSrAssert_(!byId.has(key),'Task already exists; refresh');
   const task=orTaskOpNormalize_(item,item.id),name=OR_QUICK_PREFIX_+'taskTrackerHistory/'+key;
   writes.push({update:{name,fields:{...orTaskOpMapFields_(task,false),...orQuickFields_({schemaVersion:1,migrationState:'nativeTask',snapshotId:key})}},currentDocument:{exists:false}});expected.push({name,task,archived:false});
  }
 }
 for(const item of visible){if(seen.has(item.id))continue;const prior=byId.get(item.id),task=orTaskOpNormalize_(prior.data.nativeTask,prior.data.nativeTask.id);writes.push({update:{name:prior.name,fields:orTaskOpMapFields_(task,true)},updateMask:{fieldPaths:['nativeTask','nativeArchived']},currentDocument:{updateTime:prior.updateTime}});expected.push({name:prior.name,task,archived:true});}
 orSrAssert_(writes.length<=1,'Save one task at a time; bulk replacement refused');
 return {writes,expected};
}
function orTaskOpContext_(p){
 const pre='ONEROAD_TASKTRACKER_',c={key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')};
 orSrAssert_(p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Spark-only plan required');return orQuickToken_(c);
}
function orTaskOpDocs_(p,t){
 const limit=Number(p.getProperty('ONEROAD_TASK_OP_LIMIT')||'200');orSrAssert_(Number.isInteger(limit)&&limit>=123&&limit<=1001,'Invalid native task bound');
 orTaskReserve_(p,[limit,0,0,0,limit*65536]);return orQuickDocs_('taskTrackerHistory',t,limit);
}
function orTaskOpCommit_(p,t,plan){
 if(!plan.writes.length)return [];const n=plan.writes.length;orTaskReserve_(p,[n+1,n,0,n*65536,(n+1)*65536]);
 const res=orQuickFetch_('post',':commit',t,{writes:plan.writes});orSrAssert_(res.getResponseCode()===200,'Task commit not confirmed; refresh before retry');const result=JSON.parse(res.getContentText());orSrAssert_(result.writeResults?.length===n,'Task commit count mismatch');
 return plan.expected.map((x,i)=>{const r=orQuickFetch_('get','/'+x.name.slice(OR_QUICK_PREFIX_.length),t);orSrAssert_(r.getResponseCode()===200,'Native task readback unavailable');const d=orQuickDoc_(JSON.parse(r.getContentText()));orSrAssert_(d.updateTime===result.writeResults[i].updateTime&&orTaskOpCanon_(d.data.nativeTask)===orTaskOpCanon_(x.task)&&d.data.nativeArchived===x.archived,'Native task readback mismatch');return d;});
}
function orTaskOpSeed_(apply){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');try{
 const p=PropertiesService.getScriptProperties();orSrAssert_(!p.getProperty(OR_TASK_OP_MODE_),'Native tasks already enabled');
 const spec=OR_TASK_NATIVE_VIEWS_.Tasks,wb=SpreadsheetApp.openById(spec.book),sh=wb.getSheetByName('Tasks'),range=sh.getRange(1,1,sh.getLastRow(),Math.max(9,sh.getLastColumn())),source={raw:range.getValues(),display:range.getDisplayValues(),zone:wb.getSpreadsheetTimeZone()},t=orTaskOpContext_(p);
 orTaskReserve_(p,[123,0,0,0,123*65536]);const docs=orQuickDocs_('taskTrackerHistory',t,122),manifest=orTaskNativeBuild_(docs,'Tasks',source),projected=orTaskNativeProject_(docs,manifest);
 const keyed=new Map(docs.map(d=>[d.data.sourceRow,d])),rows=manifest.entries.filter(e=>source.raw[e.row-1][0]);
 orSrAssert_(rows.length===121&&projected.length===rows.length,'Unexpected saved task count');
 const plan={writes:[],expected:[]};for(let i=0;i<rows.length;i++){const d=keyed.get(rows[i].row),task=orTaskOpNormalize_(projected[i],projected[i].id);if(d.data.nativeTask){orSrAssert_(orTaskOpCanon_(d.data.nativeTask)===orTaskOpCanon_(task)&&d.data.nativeArchived===false,'Existing native overlay differs');continue;}plan.writes.push({update:{name:d.name,fields:orTaskOpMapFields_(task,false)},updateMask:{fieldPaths:['nativeTask','nativeArchived']},currentDocument:{updateTime:d.updateTime}});plan.expected.push({name:d.name,task,archived:false});}
 if(!apply){console.log('TASK_NATIVE_SEED_PREVIEW_PASS historical=121 writesPlanned='+plan.writes.length+' providerWrites=0');return;}
 orSrAssert_(JSON.stringify(range.getValues())===JSON.stringify(source.raw),'Saved tasks changed before seed');
 const written=orTaskOpCommit_(p,t,plan);const after=new Map(docs.map(d=>[d.name,d]));written.forEach(d=>after.set(d.name,d));const verified=orTaskOpRows_([...after.values()]);orSrAssert_(verified.length===121,'Seed count mismatch');
 p.setProperty('ONEROAD_TASK_OP_SEED','verified-121');console.log('TASK_NATIVE_SEED_PASS historical=121 overlays='+written.length+' readback=true sourceUnchanged=true');
 }finally{lock.releaseLock();}
}
function oneRoadPreviewNativeTaskSeed(){orTaskOpSeed_(false);}
function oneRoadSeedNativeTasks(){orTaskOpSeed_(true);}
function orTaskOpAuthorize_(email,write){
 const who=portalControlRequest_({action:'portalAccess'},email);orSrAssert_(who.email===email,'Task identity changed');const permission=who.permissions?.tracker;
 orSrAssert_(who.isAdmin||(!write&&Object.keys(who.permissions||{}).length===0)||permission==='write'||(!write&&permission==='read'),'Task Tracker permission denied');
}
function orTaskNativeOpsDispatch_(request,email){
 const write=request.action==='portalTaskNativeSave';orTaskOpAuthorize_(email,write);
 const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(10000),'Tracker busy; retry');try{
 const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty(OR_TASK_OP_MODE_)==='firestore-v1','Native Task Tracker is not activated');
 const t=orTaskOpContext_(p),docs=orTaskOpDocs_(p,t);
 if(!write)return {source:'firestore',tasks:orTaskOpRows_(docs),revision:orTaskOpRevision_(docs)};
 const plan=orTaskOpPlan_(docs,request.tasks,request.revision),updated=orTaskOpCommit_(p,t,plan),merged=new Map(docs.map(d=>[d.name,d]));updated.forEach(d=>merged.set(d.name,d));const after=[...merged.values()];
 return {source:'firestore',tasks:orTaskOpRows_(after),revision:orTaskOpRevision_(after),verifiedWrites:updated.length};
 }finally{lock.releaseLock();}
}
function oneRoadTaskNativeCanary(){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');try{
 const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_TASK_OP_SEED')==='verified-121'&&!p.getProperty(OR_TASK_OP_MODE_),'Seed or staging state not ready');
 const t=orTaskOpContext_(p),docs=orTaskOpDocs_(p,t),rows=orTaskOpRows_(docs),id=Utilities.getUuid(),test={id,text:'[ONEROAD TEST] Native Task Tracker verification',tier:'tier2',status:'ready',notes:'Controlled migration test; archived after verification',createdAt:new Date().toISOString()};
 let plan=orTaskOpPlan_(docs,[...rows,test],orTaskOpRevision_(docs)),made=orTaskOpCommit_(p,t,plan),all=docs.concat(made);const key='native-task-'+id;
 plan=orTaskOpPlan_(all,orTaskOpRows_(all).map(x=>x.id===key?{...x,status:'done'}:x),orTaskOpRevision_(all));let changed=orTaskOpCommit_(p,t,plan);all=all.map(d=>d.name===changed[0].name?changed[0]:d);
 plan=orTaskOpPlan_(all,orTaskOpRows_(all).filter(x=>x.id!==key),orTaskOpRevision_(all));const archived=orTaskOpCommit_(p,t,plan);orSrAssert_(archived[0].data.nativeArchived===true&&archived[0].data.nativeTask.status==='done','Archive proof failed');
 p.setProperty('ONEROAD_TASK_OP_CANARY','verified-create-update-archive');console.log('TASK_NATIVE_CANARY_PASS creates=1 updates=1 archives=1 deletes=0 historical=121');
 }finally{lock.releaseLock();}
}
function oneRoadActivateNativeSavedTasks(){orQuickOwner_();const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_TASK_OP_SEED')==='verified-121'&&p.getProperty('ONEROAD_TASK_OP_CANARY')==='verified-create-update-archive','Native seed and canary required');p.setProperty(OR_TASK_OP_MODE_,'firestore-v1');console.log('TASK_NATIVE_SAVED_TASKS_ACTIVE');}
