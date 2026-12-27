/** Native saved-task and intake read projection. Owner acceptance is required before activation.
 * Stable document names distinguish historical duplicate business IDs.
 * Never includes the separate private Email Previews tab.
 */
const OR_TASK_NATIVE_VIEWS_=Object.freeze({
  'Tasks':{book:'1I2fSCMY1oSQ3pdH2brVhXxO1D47VcI8mKvf2chZ-9Ug',collection:'taskTrackerHistory',width:9,expected:121,max:1000},
  'BSSC Task Intake':{book:'1EC41NDOWTFs9kKSqtL0MrPAz4Pj8ldRcQUijmyrxHNk',collection:'taskIntakeHistory',width:16,expected:157,max:1000}
});
const OR_TASK_NATIVE_FIELDS_=Object.freeze(['id','text','tier','status','createdAt','updatedAt','snoozeUntil','completedAt','notes']);
function orTaskNativeDisplay_(v){return v===null||v===undefined?'':typeof v==='boolean'?(v?'TRUE':'FALSE'):String(v);}
function orTaskNativeDigest_(v){return orPrivateSourceHash_(JSON.stringify(v??''));}
function orTaskNativeBuild_(docs,tab,source){
 const spec=OR_TASK_NATIVE_VIEWS_[tab],seen=new Set(),names=new Set(),entries=[];
 orSrAssert_(spec&&docs.length===spec.expected&&source.raw.length<=spec.max&&source.raw.length===source.display.length,'Task source dimensions changed');
 for(const item of docs){
  const d=item.data,r=d.sourceRow;
  orSrAssert_(item.name.startsWith(OR_QUICK_PREFIX_+spec.collection+'/')&&!names.has(item.name)&&d.sourceWorkbookId===spec.book&&d.sourceSheet===tab&&Number.isSafeInteger(r)&&r>=2&&r<=source.raw.length&&!seen.has(r)&&Array.isArray(d.sourceCells),'Task document anchor mismatch');
  seen.add(r);names.add(item.name);
  const formatting=[];
  for(let i=0;i<Math.max(d.sourceCells.length,source.raw[r-1].length);i++){
   const actual=d.sourceCells[i]??'',raw=source.raw[r-1][i]??'',display=source.display[r-1][i]??'';
   orSrAssert_(orSrEqual_(orSrCell_(raw,source.zone),display,actual)||(raw instanceof Date&&actual===raw.toISOString()),'Task source parity mismatch row '+r+' column '+(i+1));
   if(i<spec.width){
    const expected=tab==='Tasks'?(raw instanceof Date?raw.toISOString():raw):display;
    const standard=tab==='Tasks'?actual:orTaskNativeDisplay_(actual);
    if(expected!==standard)formatting.push([i,orTaskNativeDigest_(actual),expected]);
   }
  }
  entries.push({name:item.name,row:r,formatting});
 }
 for(let i=1;i<source.raw.length;i++)if(!seen.has(i+1))orSrAssert_(source.raw[i].every(v=>v===''||v===null||v===false),'Unmapped task source row '+tab+' row '+(i+1)+' populated columns '+source.raw[i].map((v,j)=>v!==''&&v!==null&&v!==false?j+1:0).filter(Boolean).join(','));
 return {tab,lastRow:source.raw.length,entries:entries.sort((a,b)=>a.row-b.row)};
}
function orTaskNativeProject_(docs,manifest){
 const tab=manifest.tab,spec=OR_TASK_NATIVE_VIEWS_[tab],map=new Map(docs.map(d=>[d.name,d])),seen=new Set(),rows=Array.from({length:manifest.lastRow-1},()=>[]);
 orSrAssert_(spec&&docs.length===manifest.entries.length&&map.size===docs.length,'Task native document count mismatch');
 for(const entry of manifest.entries){
  const d=map.get(entry.name)?.data;
  orSrAssert_(d&&d.sourceSheet===tab&&d.sourceWorkbookId===spec.book&&d.sourceRow===entry.row&&!seen.has(entry.row)&&Array.isArray(d.sourceCells),'Task native mapping changed');
  seen.add(entry.row);
  const cells=Array.from({length:spec.width},(_,i)=>tab==='Tasks'?(d.sourceCells[i]??''):orTaskNativeDisplay_(d.sourceCells[i]));
  for(const [i,digest,rendered] of entry.formatting){orSrAssert_(i>=0&&i<spec.width&&orTaskNativeDigest_(d.sourceCells[i])===digest,'Task formatting changed; reconcile');cells[i]=rendered;}
  if(tab==='Tasks')rows[entry.row-2]=cells[0]?Object.fromEntries(OR_TASK_NATIVE_FIELDS_.map((k,i)=>[k,cells[i]])):null;
  else{while(cells.length&&cells.at(-1)==='')cells.pop();rows[entry.row-2]=cells;}
 }
 if(tab==='Tasks')return rows.filter(r=>r&&!Array.isArray(r));
 while(rows.length&&rows.at(-1).length===0)rows.pop();return rows;
}
function orTaskNativeDocs_(p,tab){
 const spec=OR_TASK_NATIVE_VIEWS_[tab],pre='ONEROAD_TASKTRACKER_',c={key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')};
 orSrAssert_(p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'&&spec,'Unexpected Task Tracker plan');
 orTaskReserve_(p,[spec.expected+2,0,0,0,(spec.expected+2)*65536]);
 return orQuickDocs_(spec.collection,orQuickToken_(c),spec.expected+1);
}
function oneRoadTaskNativeReadAcceptance(){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
  const p=PropertiesService.getScriptProperties(),counts={};
  for(const [tab,spec] of Object.entries(OR_TASK_NATIVE_VIEWS_)){
   const wb=SpreadsheetApp.openById(spec.book),sh=wb.getSheetByName(tab),n=sh.getLastRow(),w=Math.max(spec.width,sh.getLastColumn());
   orSrAssert_(n<=spec.max&&w<=100,'Task source bounds changed');
   const range=sh.getRange(1,1,n,w),source={raw:range.getValues(),display:range.getDisplayValues(),zone:wb.getSpreadsheetTimeZone()};
   const docs=orTaskNativeDocs_(p,tab),m=orTaskNativeBuild_(docs,tab,source),projection=orTaskNativeProject_(docs,m);
   if(tab==='Tasks'){
    const expected=source.raw.slice(1).filter(r=>r[0]).map(r=>Object.fromEntries(OR_TASK_NATIVE_FIELDS_.map((k,i)=>[k,r[i] instanceof Date?r[i].toISOString():r[i]])));
    orSrAssert_(JSON.stringify(projection)===JSON.stringify(expected),'Saved task API parity failed');
   }else{
    const expected=source.display.slice(1).map(row=>{const a=row.slice(0,spec.width);while(a.length&&a.at(-1)==='')a.pop();return a;});while(expected.length&&expected.at(-1).length===0)expected.pop();
    orSrAssert_(JSON.stringify(projection)===JSON.stringify(expected),'Task intake API parity failed');
   }
   counts[tab]=docs.length;
  }
  console.log(JSON.stringify({taskNativeReadAccepted:true,counts,providerWrites:0,sourceAuthority:'sheets',sparkOnly:true,privatePreviewsExcluded:true}));
 }finally{lock.releaseLock();}
}
