/** Native inventory operations. Original snapshots/photos remain immutable after repair.
 * Native overlays contain the same 11 display columns; removed items are archived.
 * The broker uses the existing storage role and dedicated pinned service identity.
 */
const OR_STORAGE_NATIVE_MODE_='ONEROAD_STORAGE_NATIVE_MODE';
const OR_STORAGE_NATIVE_HEADERS_=Object.freeze(['Item ID','Item','Category','Quantity','Color','Location','Status','Notes','Last Checked','Updated At','Photo']);
const OR_STORAGE_SECTIONS_ID_='native-storage-sections';
function orStorageNativeCells_(row){
 orSrAssert_(Array.isArray(row)&&row.length===11&&row.every(v=>typeof v==='string'),'Inventory row must contain 11 text cells');
 orSrAssert_(row[0].trim()&&row[0].length<=200&&row[1].trim()&&row[1].length<=3000&&row.slice(2,10).every(v=>v.length<=10000),'Invalid inventory item');
 orSrAssert_(row[10]===''||(row[10].length<=45000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(row[10])),'Invalid or excessive inventory photo');
 return row.slice();
}
function orStorageNativeSections_(v){orSrAssert_(Array.isArray(v)&&v.length<=200&&v.every(s=>typeof s==='string'&&s.trim()&&s.length<=120)&&new Set(v.map(s=>s.toLowerCase())).size===v.length,'Invalid inventory sections');return v.slice();}
function orStorageNativeContext_(p){
 const pre='ONEROAD_STORAGEINVENTORY_',c={key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')};
 orSrAssert_(p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Spark required');return orQuickToken_(c);
}
function orStorageNativeDocs_(p,t,seed){
 const limit=seed?92:200,fields=seed?['sourceRow','sourceWorkbookId','sourceSheet','sourceCells','nativeStorageCells','nativeArchived','nativeSections']:['sourceRow','nativeStorageCells','nativeArchived','nativeSections'];
 const maxBytes=limit*(seed?131072:65536);orTaskReserve_(p,[limit,0,0,0,maxBytes]);
 const query=orQuickQuery_('storageInventoryHistory',limit);query.structuredQuery.select={fields:fields.map(fieldPath=>({fieldPath}))};
 const res=orQuickFetch_('post',':runQuery',t,query);orSrAssert_(res.getResponseCode()===200,'Native inventory query failed');
 const body=res.getContentText();orSrAssert_(Utilities.newBlob(body).getBytes().length<=maxBytes,'Inventory projection exceeded bound');
 const result=JSON.parse(body);orSrAssert_(Array.isArray(result)&&!result.some(x=>x.error),'Invalid inventory response');
 const docs=result.filter(x=>x.document).map(x=>orQuickDoc_(x.document));orSrAssert_(docs.length<limit&&new Set(docs.map(d=>d.name)).size===docs.length&&docs.every(d=>d.name.startsWith(OR_QUICK_PREFIX_+'storageInventoryHistory/')),'Inventory query incomplete');return docs;
}
function orStorageNativeView_(docs){
 const section=docs.find(d=>d.name.endsWith('/'+OR_STORAGE_SECTIONS_ID_)),items=docs.filter(d=>d!==section);
 orSrAssert_(section&&Array.isArray(section.data.nativeSections),'Inventory sections missing');
 const visible=items.filter(d=>{orStorageNativeCells_(d.data.nativeStorageCells);orSrAssert_(typeof d.data.nativeArchived==='boolean','Inventory state missing');return !d.data.nativeArchived;}).sort((a,b)=>(a.data.sourceRow??100000)-(b.data.sourceRow??100000)||a.name.localeCompare(b.name));
 return {source:'firestore',headers:OR_STORAGE_NATIVE_HEADERS_.slice(),rows:visible.map(d=>d.data.nativeStorageCells.slice()),keys:visible.map(d=>d.name.split('/').at(-1)),sections:orStorageNativeSections_(section.data.nativeSections),revision:orTaskOpRevision_(docs)};
}
function orStorageNativePlan_(docs,request){
 const view=orStorageNativeView_(docs);orSrAssert_(request.revision===view.revision,'Inventory changed; refresh before saving');
 const base=OR_QUICK_PREFIX_+'storageInventoryHistory/',byKey=new Map(docs.map(d=>[d.name.split('/').at(-1),d]));
 let fields,name,mask,condition,d;
 if(request.action==='portalStorageNativeAddSection'){
  d=byKey.get(OR_STORAGE_SECTIONS_ID_);const v=String(request.section??'').trim();orSrAssert_(v&&v.length<=120,'Invalid section');
  if(view.sections.some(x=>x.toLowerCase()===v.toLowerCase()))return null;
  name=d.name;fields={nativeSections:orStorageNativeSections_([...view.sections,v])};mask=['nativeSections'];condition={updateTime:d.updateTime};
 }else if(request.action==='portalStorageNativeSave'){
  const row=orStorageNativeCells_(request.row);
  if(request.key){d=byKey.get(request.key);orSrAssert_(d&&d.data.nativeArchived===false&&d.data.nativeStorageCells[0]===row[0],'Inventory row identity changed');name=d.name;fields={nativeStorageCells:row,nativeArchived:false};mask=['nativeStorageCells','nativeArchived'];condition={updateTime:d.updateTime};if(orTaskOpCanon_(row)===orTaskOpCanon_(d.data.nativeStorageCells))return null;}
  else{orSrAssert_(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row[0])&&!byKey.has('native-storage-'+row[0]),'New inventory ID invalid or already saved');name=base+'native-storage-'+row[0];fields={nativeStorageCells:row,nativeArchived:false,schemaVersion:1,migrationState:'nativeStorage',snapshotId:name.split('/').at(-1)};condition={exists:false};}
 }else if(request.action==='portalStorageNativeArchive'){
  d=byKey.get(request.key);orSrAssert_(d&&d.data.nativeArchived===false,'Inventory item no longer available');name=d.name;fields={nativeStorageCells:d.data.nativeStorageCells,nativeArchived:true};mask=['nativeStorageCells','nativeArchived'];condition={updateTime:d.updateTime};
 }else throw Error('Unsupported inventory action');
 const write={update:{name,fields:orQuickFields_(fields)},currentDocument:condition};if(mask)write.updateMask={fieldPaths:mask};return {write,name,fields};
}
function orStorageNativeCommit_(p,t,plans){
 if(!plans.length)return [];const n=plans.length;orTaskReserve_(p,[n+1,n,0,n*65536,(n+1)*131072]);
 const res=orQuickFetch_('post',':commit',t,{writes:plans.map(x=>x.write)});orSrAssert_(res.getResponseCode()===200,'Inventory write not verified; refresh before retry');
 const body=JSON.parse(res.getContentText());orSrAssert_(body.writeResults?.length===n,'Inventory commit count mismatch');
 return plans.map((x,i)=>{const r=orQuickFetch_('get','/'+x.name.slice(OR_QUICK_PREFIX_.length),t);orSrAssert_(r.getResponseCode()===200,'Inventory readback failed');const d=orQuickDoc_(JSON.parse(r.getContentText()));orSrAssert_(d.updateTime===body.writeResults[i].updateTime&&Object.entries(x.fields).every(([k,v])=>orTaskOpCanon_(v)===orTaskOpCanon_(d.data[k])),'Inventory readback mismatch');return d;});
}
function orStorageNativeSeed_(apply){
 orQuickOwner_();const l=LockService.getScriptLock();orSrAssert_(l.tryLock(1000),'Broker busy');try{
 const p=PropertiesService.getScriptProperties();orSrAssert_(!p.getProperty(OR_STORAGE_NATIVE_MODE_),'Inventory already active');
 const proof=JSON.parse(p.getProperty('ONEROAD_STORAGEINVENTORY_PHOTO_REPAIR_EVIDENCE_V1')||'null');orSrAssert_(proof?.count===90&&proof.unchangedOtherFields===true,'Verified photo restoration required');
 const plan=orStorageRepairPlan_(),sp=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='storage'),wb=SpreadsheetApp.openById(sp[1]),sh=wb.getSheetByName('Storage Inventory'),g=orPrivateSourceGrid_(wb,'Storage Inventory',11,1130),display=sh.getRange(1,1,g.values.length,11).getDisplayValues(),zone=wb.getSpreadsheetTimeZone();
 orSrAssert_(orTaskOpCanon_(g.values[0])===orTaskOpCanon_(OR_STORAGE_NATIVE_HEADERS_),'Inventory header changed');
 const t=orStorageNativeContext_(p),docs=orStorageNativeDocs_(p,t,true),map=new Map(docs.map(d=>[d.name,d])),plans=[],covered=new Set();
 for(const x of plan){const d=map.get(x.document);orSrAssert_(d&&d.data.sourceRow===x.sourceRow&&d.data.sourceWorkbookId===sp[1]&&d.data.sourceSheet==='Storage Inventory'&&d.data.sourceCells?.length===11,'Inventory anchor mismatch');covered.add(x.sourceRow);
  const raw=g.values[x.sourceRow-1],shown=display[x.sourceRow-1];for(let i=0;i<11;i++){const v=d.data.sourceCells[i],a=raw[i];orSrAssert_(orSrEqual_(a,shown[i],v)||(a instanceof Date&&String(v)===a.toISOString())||(a instanceof Date&&typeof v==='number'&&Math.abs(orSrCell_(a,zone)-v)<1e-7),'Inventory parity mismatch row '+x.sourceRow+' col '+(i+1));}
  const row=orStorageNativeCells_(shown.map(String));if(d.data.nativeStorageCells){orSrAssert_(orTaskOpCanon_(row)===orTaskOpCanon_(d.data.nativeStorageCells)&&d.data.nativeArchived===false,'Existing native inventory differs');continue;}
  const fields={nativeStorageCells:row,nativeArchived:false};plans.push({name:d.name,fields,write:{update:{name:d.name,fields:orQuickFields_(fields)},updateMask:{fieldPaths:['nativeStorageCells','nativeArchived']},currentDocument:{updateTime:d.updateTime}}});
 }
 // Only empty/non-item formula placeholder rows remain in the archived sheet.
 for(let r=2;r<=g.values.length;r++)if(!covered.has(r))orSrAssert_(g.values[r-1].slice(0,8).every(v=>v===''||v===null||v===false),'Unmapped inventory item row '+r);
 const sections=wb.getSheetByName('Storage Sections'),values=sections?sections.getRange(1,1,Math.max(1,sections.getLastRow()),1).getDisplayValues().map(r=>r[0].trim()).filter(Boolean):[];
 const sec=orStorageNativeSections_([...new Map(['Office Supplies',...values].map(s=>[s.toLowerCase(),s])).values()]),name=OR_QUICK_PREFIX_+'storageInventoryHistory/'+OR_STORAGE_SECTIONS_ID_,d=map.get(name);
 if(d)orSrAssert_(orTaskOpCanon_(d.data.nativeSections)===orTaskOpCanon_(sec),'Native section list differs');
 else{const fields={nativeSections:sec,schemaVersion:1,migrationState:'nativeStorageSections',snapshotId:OR_STORAGE_SECTIONS_ID_};plans.push({name,fields,write:{update:{name,fields:orQuickFields_(fields)},currentDocument:{exists:false}}});}
 orSrAssert_(docs.length===90+(d?1:0)&&covered.size===90,'Inventory count changed');
 if(!apply){console.log('STORAGE_NATIVE_SEED_PREVIEW_PASS historical=90 planned='+plans.length+' providerWrites=0');return;}
 const after=orStorageNativeCommit_(p,t,plans);after.forEach(d=>map.set(d.name,d));const view=orStorageNativeView_([...map.values()]);orSrAssert_(view.rows.length===90,'Native inventory row count mismatch');p.setProperty('ONEROAD_STORAGE_NATIVE_SEEDED','verified-90');console.log('STORAGE_NATIVE_SEED_PASS historical=90 verifiedWrites='+after.length+' photosPreserved=true');
 }finally{l.releaseLock();}
}
function oneRoadPreviewNativeStorage(){orStorageNativeSeed_(false);}
function oneRoadSeedNativeStorage(){orStorageNativeSeed_(true);}
function orStorageNativeAuthorize_(email,write){const who=portalControlRequest_({action:'portalAccess'},email),permission=who.permissions?.storage;orSrAssert_(who.email===email&&(who.isAdmin||(!write&&Object.keys(who.permissions||{}).length===0)||permission==='write'||(!write&&permission==='read')),'Storage access denied');}
function orStorageNativeDispatch_(request,email){
 const write=!['portalStorageNativeRead','portalStorageNativeStatus'].includes(request.action);orStorageNativeAuthorize_(email,write);if(request.action==='portalStorageNativeStatus')return {source:PropertiesService.getScriptProperties().getProperty(OR_STORAGE_NATIVE_MODE_)==='firestore-v1'?'firestore':'sheets',sparkOnly:true};const l=LockService.getScriptLock();orSrAssert_(l.tryLock(10000),'Inventory busy');try{const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty(OR_STORAGE_NATIVE_MODE_)==='firestore-v1','Native inventory inactive');const t=orStorageNativeContext_(p),docs=orStorageNativeDocs_(p,t,false);if(!write)return orStorageNativeView_(docs);const plan=orStorageNativePlan_(docs,request);if(!plan)return {...orStorageNativeView_(docs),verifiedWrites:0};const result=orStorageNativeCommit_(p,t,[plan]),map=new Map(docs.map(d=>[d.name,d]));result.forEach(d=>map.set(d.name,d));return {...orStorageNativeView_([...map.values()]),verifiedWrites:1};}finally{l.releaseLock();}
}
function oneRoadNativeStorageCanary(){
 orQuickOwner_();const l=LockService.getScriptLock();orSrAssert_(l.tryLock(1000),'Broker busy');try{const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_STORAGE_NATIVE_SEEDED')==='verified-90'&&!p.getProperty(OR_STORAGE_NATIVE_MODE_),'Seed required');const t=orStorageNativeContext_(p),docs=orStorageNativeDocs_(p,t,false),view=orStorageNativeView_(docs),id=Utilities.getUuid(),row=[id,'[ONEROAD TEST] Inventory verification','Office Supplies','1','','Test location','Listed','Controlled migration test','','',''];let plan=orStorageNativePlan_(docs,{action:'portalStorageNativeSave',revision:view.revision,row}),created=orStorageNativeCommit_(p,t,[plan])[0],key=created.name.split('/').at(-1),all=docs.concat(created);
 row[3]='2';plan=orStorageNativePlan_(all,{action:'portalStorageNativeSave',revision:orTaskOpRevision_(all),key,row});const changed=orStorageNativeCommit_(p,t,[plan])[0];all=all.map(d=>d.name===changed.name?changed:d);plan=orStorageNativePlan_(all,{action:'portalStorageNativeArchive',revision:orTaskOpRevision_(all),key});const archived=orStorageNativeCommit_(p,t,[plan])[0];orSrAssert_(archived.data.nativeArchived&&archived.data.nativeStorageCells[3]==='2','Inventory archive proof failed');p.setProperty('ONEROAD_STORAGE_NATIVE_CANARY','verified');console.log('STORAGE_NATIVE_CANARY_PASS create=1 update=1 archive=1 deletes=0');}finally{l.releaseLock();}
}
function oneRoadActivateNativeStorage(){orQuickOwner_();const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_STORAGE_NATIVE_SEEDED')==='verified-90'&&p.getProperty('ONEROAD_STORAGE_NATIVE_CANARY')==='verified','Inventory verification required');p.setProperty(OR_STORAGE_NATIVE_MODE_,'firestore-v1');console.log('STORAGE_NATIVE_ACTIVE');}
