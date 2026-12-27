/** Firebase-first intake records. Spreadsheet is retained as an append-only
 * inbound compatibility feed; native edits never overwrite source snapshots.
 * New rows are imported with create-only preconditions and verified individually.
 */
const OR_INTAKE_MODE_='ONEROAD_TASK_INTAKE_MODE';
const OR_INTAKE_COL_='taskIntakeHistory';
function orIntakeSource_(){
 const spec=OR_TASK_NATIVE_VIEWS_['BSSC Task Intake'],wb=SpreadsheetApp.openById(spec.book),sh=wb.getSheetByName('BSSC Task Intake'),n=sh.getLastRow();
 orSrAssert_(n>=158&&n<=1000&&sh.getLastColumn()<=26,'Intake feed dimensions changed rows='+n+' cols='+sh.getLastColumn());
 const r=sh.getRange(1,1,n,26),raw=r.getValues(),display=r.getDisplayValues(),formulas=r.getFormulas();
 orSrAssert_(JSON.stringify(raw[0].slice(0,16).map(v=>String(v??'')))===JSON.stringify(OR_TASK_INTAKE_HEADERS_),'Intake headers changed');
 return {raw,display,formulas,zone:wb.getSpreadsheetTimeZone(),book:spec.book,sh};
}
function orIntakeDocs_(p,t){
 const limit=Number(p.getProperty('ONEROAD_TASK_INTAKE_LIMIT')||'250');
 orSrAssert_(Number.isInteger(limit)&&limit>=159&&limit<=1001,'Invalid intake bound');
 orTaskReserve_(p,[limit,0,0,0,limit*65536]);
 return orQuickDocs_(OR_INTAKE_COL_,t,limit);
}
function orIntakeName_(row){return OR_QUICK_PREFIX_+OR_INTAKE_COL_+'/bssc-task-intake-r'+String(row).padStart(6,'0');}
function orIntakeCellList_(a){orSrAssert_(Array.isArray(a)&&a.length===26&&a.every(v=>typeof v==='string'),'Invalid native intake cells');return a;}
function orIntakeIndex_(docs,s){
 const m=new Map();for(const d of docs){
  const v=d.data,r=v.sourceRow;
  orSrAssert_(Number.isInteger(r)&&r>=2&&r<=s.raw.length&&!m.has(r)&&d.name===orIntakeName_(r)&&v.sourceWorkbookId===s.book&&v.sourceSheet==='BSSC Task Intake'&&Array.isArray(v.sourceCells)&&v.sourceCells.length<=26,'Intake mapping mismatch r='+r+' nameMatch='+(d.name===orIntakeName_(r))+' cells='+(v.sourceCells?.length??-1));
  for(let i=0;i<26;i++){const raw=s.raw[r-1][i],actual=v.sourceCells[i]??'';orSrAssert_(orSrEqual_(orSrCell_(raw,s.zone),s.display[r-1][i],actual)||(raw instanceof Date&&actual===raw.toISOString()),'Legacy intake row '+r+' changed; reconcile without overwriting native edits');}
  if(v.nativeIntakeCells)orIntakeCellList_(v.nativeIntakeCells);m.set(r,d);
 }return m;
}
function orIntakeNewData_(s,r,duplicates){
 const cells=s.raw[r-1].map(v=>orSrCell_(v,s.zone)),id=orIntakeName_(r).split('/').at(-1),fields={sourceTaskId:0,task:2,owner:3,status:6,category:11,donor:13};
 const values=Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,String(cells[i]??'').trim()]));
 return {...values,duplicateSourceId:!!values.sourceTaskId&&duplicates.has(values.sourceTaskId),reviewRequired:!values.sourceTaskId||!values.task,migrationState:values.sourceTaskId&&values.task?'nativeIntake':'nativeIntakeUnclassified',schemaVersion:1,snapshotId:id,sourceFingerprint:orPrivateSourceHash_(JSON.stringify([cells,s.formulas[r-1]])),sourceRow:r,sourceSheet:'BSSC Task Intake',sourceWorkbookId:s.book,sourceHeaders:s.raw[0].map(v=>String(v??'')),sourceCells:cells};
}
function orIntakeCommit_(p,t,writes,expected){
 if(!writes.length)return [];
 const n=writes.length;orTaskReserve_(p,[n+1,n,0,n*65536,(n+1)*65536]);
 const res=orQuickFetch_('post',':commit',t,{writes});orSrAssert_(res.getResponseCode()===200,'Intake commit not confirmed; refresh');
 const result=JSON.parse(res.getContentText());orSrAssert_(result.writeResults?.length===n,'Intake commit count mismatch');
 return expected.map((v,i)=>{const r=orQuickFetch_('get','/'+v.name.slice(OR_QUICK_PREFIX_.length),t);orSrAssert_(r.getResponseCode()===200,'Intake readback failed');const d=orQuickDoc_(JSON.parse(r.getContentText()));orSrAssert_(d.updateTime===result.writeResults[i].updateTime&&Object.entries(v.data).every(([k,x])=>orTaskOpCanon_(d.data[k])===orTaskOpCanon_(x)),'Intake readback mismatch');return d;});
}
function orIntakeSync_(p,t,apply){
 const s=orIntakeSource_(),docs=orIntakeDocs_(p,t),map=orIntakeIndex_(docs,s),seen=new Set(docs.map(d=>String(d.data.sourceTaskId||''))),create=[],overlays=[],newRows=[];
 for(let r=2;r<=s.raw.length;r++){
  const d=map.get(r);if(!d){
   if(s.raw[r-1].every(x=>x===''||x===null||x===false))continue;
   orSrAssert_(r>158,'Missing historical intake mapping');
   const data=orIntakeNewData_(s,r,seen);orSrAssert_(Utilities.newBlob(JSON.stringify(data)).getBytes().length<=32768,'Intake row too large');seen.add(data.sourceTaskId);create.push({update:{name:orIntakeName_(r),fields:orQuickFields_(data)},currentDocument:{exists:false}});newRows.push({name:orIntakeName_(r),data});
  }else if(!d.data.nativeIntakeCells)overlays.push(d);
 }
 orSrAssert_(create.length<=50&&overlays.length<=200,'Intake sync batch exceeds safe bounds');
 if(!apply)return {created:create.length,overlays:overlays.length,historical:docs.length,providerWrites:0};
 // Verify the input did not change between planning and committing.
 const again=orIntakeSource_();orSrAssert_(JSON.stringify(again.raw)===JSON.stringify(s.raw)&&JSON.stringify(again.formulas)===JSON.stringify(s.formulas),'Intake feed changed during synchronization');
 const added=orIntakeCommit_(p,t,create,newRows);added.forEach(d=>{map.set(d.data.sourceRow,d);overlays.push(d)});
 const expected=overlays.map(d=>({name:d.name,data:{nativeIntakeCells:s.display[d.data.sourceRow-1].map(String)}}));
 const writes=overlays.map((d,i)=>({update:{name:d.name,fields:orQuickFields_(expected[i].data)},updateMask:{fieldPaths:['nativeIntakeCells']},currentDocument:{updateTime:d.updateTime}}));
 const changed=orIntakeCommit_(p,t,writes,expected);changed.forEach(d=>map.set(d.data.sourceRow,d));
 p.setProperty('ONEROAD_TASK_INTAKE_LASTROW',String(s.raw.length));return {docs:[...map.values()],lastRow:s.raw.length,created:added.length,overlays:changed.length};
}
function orIntakeRows_(docs,lastRow){
 const rows=Array.from({length:lastRow-1},()=>[]);for(const d of docs){const a=orIntakeCellList_(d.data.nativeIntakeCells).slice(0,16);while(a.length&&a.at(-1)==='')a.pop();rows[d.data.sourceRow-2]=a;}return rows;
}
function orIntakePatch_(cells,patch){
 const field={title:2,status:6,due:4,priority:8,category:11,reviewChoice:12,company:13},out=orIntakeCellList_(cells).slice();
 orSrAssert_(patch&&Object.keys(patch).length>0&&Object.keys(patch).every(k=>k in field),'Unsupported intake edit');
 for(const [k,v] of Object.entries(patch)){orSrAssert_(typeof v==='string'&&v.length<=3000,'Invalid intake field');if(k==='title')orSrAssert_(v.trim(),'Enter a task description');if(k==='status')orSrAssert_(['Needs review','Open','Done','Dismissed'].includes(v),'Invalid status');if(k==='priority')orSrAssert_(['High','Medium','Low'].includes(v),'Invalid priority');if(k==='due')orSrAssert_(!v||/^\d{4}-\d{2}-\d{2}$/.test(v),'Invalid due date');out[field[k]]=v;}return out;
}
function orIntakeRun_(apply){orQuickOwner_();const l=LockService.getScriptLock();orSrAssert_(l.tryLock(1000),'Broker busy');try{const p=PropertiesService.getScriptProperties(),t=orTaskOpContext_(p),r=orIntakeSync_(p,t,apply);if(apply){orSrAssert_(r.docs.length>=157&&r.docs.every(d=>d.data.nativeIntakeCells?.length===26),'Intake seed verification failed');p.setProperty('ONEROAD_TASK_INTAKE_SEEDED','verified');console.log('NATIVE_INTAKE_SEED_PASS records='+r.docs.length+' overlays='+r.overlays+' creates='+r.created);}else console.log('NATIVE_INTAKE_PREVIEW_PASS '+JSON.stringify(r));}finally{l.releaseLock();}}
function oneRoadPreviewNativeIntake(){orIntakeRun_(false);}
function oneRoadSeedNativeIntake(){orIntakeRun_(true);}
function orIntakeDispatch_(request,email){
 const write=request.action==='portalTaskIntakeNativeUpdate';orTaskOpAuthorize_(email,write);const l=LockService.getScriptLock();orSrAssert_(l.tryLock(10000),'Task intake busy');try{
 const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty(OR_INTAKE_MODE_)==='firestore-v1','Native intake inactive');const t=orTaskOpContext_(p),r=orIntakeSync_(p,t,true);
 if(!write)return {source:'firestore',rows:orIntakeRows_(r.docs,r.lastRow),revision:orTaskOpRevision_(r.docs)};
 orSrAssert_(request.revision===orTaskOpRevision_(r.docs),'Intake changed; refresh before saving');const found=r.docs.filter(d=>d.data.nativeIntakeCells[0]===request.id);orSrAssert_(typeof request.id==='string'&&request.id&&found.length===1,'Intake identity missing or ambiguous');
 const d=found[0],cells=orIntakePatch_(d.data.nativeIntakeCells,request.patch),expected={name:d.name,data:{nativeIntakeCells:cells}};
 const after=orIntakeCommit_(p,t,[{update:{name:d.name,fields:orQuickFields_(expected.data)},updateMask:{fieldPaths:['nativeIntakeCells']},currentDocument:{updateTime:d.updateTime}}],[expected])[0];
 const docs=r.docs.map(x=>x.name===after.name?after:x);return {source:'firestore',rows:orIntakeRows_(docs,r.lastRow),revision:orTaskOpRevision_(docs),verifiedWrites:1};
 }finally{l.releaseLock();}
}
function oneRoadNativeIntakeCanary(){
 orQuickOwner_();const l=LockService.getScriptLock();orSrAssert_(l.tryLock(1000),'Broker busy');try{const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_TASK_INTAKE_SEEDED')==='verified','Seed required');const t=orTaskOpContext_(p),r=orIntakeSync_(p,t,true),d=r.docs.find(d=>d.data.sourceRow===158);orSrAssert_(d&&d.data.reviewRequired===true,'Metadata row missing');const expected={name:d.name,data:{nativeIntakeCells:d.data.nativeIntakeCells}},after=orIntakeCommit_(p,t,[{update:{name:d.name,fields:orQuickFields_(expected.data)},updateMask:{fieldPaths:['nativeIntakeCells']},currentDocument:{updateTime:d.updateTime}}],[expected])[0];orSrAssert_(orTaskOpCanon_(after.data.nativeIntakeCells)===orTaskOpCanon_(d.data.nativeIntakeCells),'Canary changed intake data');p.setProperty('ONEROAD_TASK_INTAKE_CANARY','verified');console.log('NATIVE_INTAKE_CANARY_PASS noDataChange=true deletes=0');}finally{l.releaseLock();}
}
function oneRoadActivateNativeIntake(){
 orQuickOwner_();const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_TASK_INTAKE_SEEDED')==='verified'&&p.getProperty('ONEROAD_TASK_INTAKE_CANARY')==='verified','Intake acceptance required');p.setProperty(OR_INTAKE_MODE_,'firestore-v1');console.log('NATIVE_INTAKE_ACTIVE');
}
function oneRoadSyncNativeIntakeFeed(){
 const p=PropertiesService.getScriptProperties();if(p.getProperty(OR_INTAKE_MODE_)!=='firestore-v1')return;
 const s=orIntakeSource_();if(String(s.raw.length)===p.getProperty('ONEROAD_TASK_INTAKE_LASTROW'))return;
 oneRoadSeedNativeIntake();
}
