/** Private Marketplace native provider adapter. Seed/canary/activation remain
 * separate owner-only operations; no public endpoint or authority change.
 * Requires MarketplaceNativePlan.gs and the existing OneRoad private broker.
 */
const OR_MARKET_NATIVE_MODE_='ONEROAD_MARKET_NATIVE_MODE';
function orMarketNativeContext_(p){
  const pre='ONEROAD_MARKETPLACE_';
  orSrAssert_(p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226','Spark required');
  return orQuickToken_({key:p.getProperty(pre+'API_KEY'),email:p.getProperty(pre+'SERVICE_EMAIL'),password:p.getProperty(pre+'SERVICE_PASSWORD'),uid:p.getProperty(pre+'SERVICE_UID')});
}
function orMarketNativeQuery_(p,t,kind,limit,seed){
  const spec=OR_MARKET_NATIVE_SPECS_[kind];orSrAssert_(spec&&Number.isSafeInteger(limit)&&limit>0&&limit<=1001,'Invalid Marketplace scope');
  const fields=seed?['sourceRow','sourceSheet','sourceWorkbookId','sourceCells','sourceHeaders','nativeMarketCells','nativeMarketArchived','nativeMarketFee']:['sourceRow','nativeMarketCells','nativeMarketArchived','nativeMarketFee'];
  const maxBytes=limit*262144;orTaskReserve_(p,[limit,0,0,0,maxBytes]);
  const q=orQuickQuery_(spec.collection,limit);q.structuredQuery.select={fields:fields.map(fieldPath=>({fieldPath}))};
  const r=orQuickFetch_('post',':runQuery',t,q);
  orSrAssert_(r.getResponseCode()===200,'Marketplace provider read failed');
  const body=r.getContentText();orSrAssert_(Utilities.newBlob(body).getBytes().length<=maxBytes,'Marketplace response too large');
  const result=JSON.parse(body);orSrAssert_(Array.isArray(result)&&!result.some(x=>x.error),'Invalid Marketplace response');
  const docs=result.filter(x=>x.document).map(x=>orQuickDoc_(x.document));
  orSrAssert_(docs.length<limit&&new Set(docs.map(d=>d.name)).size===docs.length&&docs.every(d=>orMarketNativeKind_(d.name)===kind),'Marketplace query incomplete');
  return docs;
}
function orMarketNativeDocs_(p,t){
  return Object.keys(OR_MARKET_NATIVE_SPECS_).flatMap(k=>orMarketNativeQuery_(p,t,k,1001,false));
}
function orMarketNativeCommit_(p,t,plans){
  if(!plans.length)return[];
  const n=plans.length;orSrAssert_(n<=500&&new Set(plans.map(x=>x.name)).size===n,'Invalid Marketplace commit count');
  orTaskReserve_(p,[n+1,n,0,n*262144,(n+1)*262144]);
  const r=orQuickFetch_('post',':commit',t,{writes:plans.map(x=>x.write)});
  orSrAssert_(r.getResponseCode()===200,'Marketplace write not verified; refresh before retry');
  const result=JSON.parse(r.getContentText());orSrAssert_(result.writeResults?.length===n,'Marketplace commit count mismatch');
  return plans.map((x,i)=>{
    const r=orQuickFetch_('get','/'+x.name.slice(OR_QUICK_PREFIX_.length),t);
    orSrAssert_(r.getResponseCode()===200,'Marketplace readback failed');const d=orQuickDoc_(JSON.parse(r.getContentText()));
    orSrAssert_(d.updateTime===result.writeResults[i].updateTime&&Object.entries(x.fields).every(([k,v])=>orTaskOpCanon_(v)===orTaskOpCanon_(d.data[k])),'Marketplace write readback mismatch');
    return d;
  });
}
function orMarketNativeMap_(p){
  const h=JSON.parse(p.getProperty('ONEROAD_MARKETPLACE_MAP_V1_INDEX')||'null');
  orSrAssert_(h?.schema===1&&h.project==='bssc-members-portal'&&h.count===113&&h.additionalRows===0&&Array.isArray(h.parts),'Verified Marketplace mapping required');
  const mapped=h.parts.flatMap(part=>{
    const raw=p.getProperty(part.key);orSrAssert_(raw&&orPrivateSourceHash_(raw)===part.digest,'Marketplace map digest mismatch');
    const v=JSON.parse(raw);orSrAssert_(Array.isArray(v)&&v.length===part.count,'Marketplace map count mismatch');return v;
  });
  orSrAssert_(mapped.length===113&&new Set(mapped.map(x=>x.document)).size===113,'Marketplace map incomplete');return mapped;
}
function orMarketNativeSeed_(apply){
  orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
  try{
    const p=PropertiesService.getScriptProperties();orSrAssert_(!p.getProperty(OR_MARKET_NATIVE_MODE_),'Marketplace already active');
    const mapped=orMarketNativeMap_(p),t=orMarketNativeContext_(p),plans=[],all=[];
    const source=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='marketplace'),wb=SpreadsheetApp.openById(source[1]);
    for(const [kind,spec] of Object.entries(OR_MARKET_NATIVE_SPECS_)){
      const expected=mapped.filter(x=>x.collection===spec.collection),layout=source[3].find(v=>v[0]===spec.sheet);
      const g=orPrivateSourceGrid_(wb,spec.sheet,layout[1],layout[2]),shown=wb.getSheetByName(spec.sheet).getRange(1,1,g.values.length,g.width).getDisplayValues();
      orSrAssert_(orTaskOpCanon_(shown[0].slice(0,spec.headers.length))===orTaskOpCanon_(spec.headers),'Marketplace source headers changed');
      const docs=orMarketNativeQuery_(p,t,kind,expected.length+1,true),byName=new Map(docs.map(d=>[d.name,d])),seen=new Set();
      orSrAssert_(docs.length===expected.length,'Marketplace copy count changed');
      for(const x of expected){
        const d=byName.get(x.document);orSrAssert_(d&&d.data.sourceRow===x.row&&d.data.sourceSheet===spec.sheet&&d.data.sourceWorkbookId===source[1]&&x.tab===spec.sheet&&!seen.has(x.row),'Marketplace source anchor mismatch');seen.add(x.row);
        orSrAssert_(orMatchRow_(g,x.row,orPrivateSourceHash_)===x.sourceRowDigest,'Marketplace source changed since verified mapping');
        const row=orMarketNativeCells_(kind,shown[x.row-1].slice(0,spec.headers.length));
        if(d.data.nativeMarketCells){orSrAssert_(orTaskOpCanon_(d.data.nativeMarketCells)===orTaskOpCanon_(row)&&d.data.nativeMarketArchived===false,'Native Marketplace seed mismatch');continue;}
        orSrAssert_(d.updateTime===x.updateTime,'Marketplace target changed since verified mapping');
        const fields={nativeMarketCells:row,nativeMarketArchived:false};
        plans.push({name:d.name,kind,fields,write:{update:{name:d.name,fields:orQuickFields_(fields)},updateMask:{fieldPaths:Object.keys(fields)},currentDocument:{updateTime:d.updateTime}}});
      }
      for(let row=2;row<=g.values.length;row++){if(!seen.has(row))orSrAssert_(g.values[row-1].every(v=>v===''||v===null||v===false),'New unmapped Marketplace source row');}
      all.push(...docs);
    }
    if(!apply){console.log('MARKETPLACE_NATIVE_SEED_PREVIEW_PASS historical='+all.length+' planned='+plans.length+' providerWrites=0');return;}
    const after=orMarketNativeCommit_(p,t,plans),replaced=new Map(after.map(d=>[d.name,d])),view=orMarketNativeView_(all.map(d=>replaced.get(d.name)||d));
    orSrAssert_(view.sections.orders.rows.length===36&&view.sections.activity.rows.length===76&&view.sections.vendorPayments.rows.length===1,'Marketplace native seed count mismatch');
    p.setProperty('ONEROAD_MARKET_NATIVE_SEEDED','verified-113');console.log('MARKETPLACE_NATIVE_SEED_PASS historical=113 verifiedWrites='+after.length);
  }finally{lock.releaseLock();}
}
function oneRoadPreviewNativeMarketplace(){orMarketNativeSeed_(false);}
function oneRoadSeedNativeMarketplace(){orMarketNativeSeed_(true);}
function orMarketNativeAuthorize_(email,write){
  const who=portalControlRequest_({action:'portalAccess'},email),permission=who.permissions?.marketplace;
  orSrAssert_(who.email===email&&(who.isAdmin||(!write&&Object.keys(who.permissions||{}).length===0)||permission==='write'||(!write&&permission==='read')),'Marketplace access denied');
}
function orMarketNativeDispatch_(request,email){
  orSrAssert_(['portalMarketplaceNativeStatus','portalMarketplaceNativeRead','portalMarketplaceNativeMutate'].includes(request.action),'Unknown Marketplace action');
  const write=request.action==='portalMarketplaceNativeMutate';orMarketNativeAuthorize_(email,write);
  const p=PropertiesService.getScriptProperties();
  if(request.action==='portalMarketplaceNativeStatus')return {source:p.getProperty(OR_MARKET_NATIVE_MODE_)==='firestore-v1'?'firestore':'sheets',sparkOnly:true};
  const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(10000),'Marketplace busy');
  try{
    orSrAssert_(p.getProperty(OR_MARKET_NATIVE_MODE_)==='firestore-v1','Native Marketplace inactive');
    const t=orMarketNativeContext_(p),docs=orMarketNativeDocs_(p,t);
    if(!write)return orMarketNativeView_(docs);
    const plans=orMarketNativePlan_(docs,request),result=orMarketNativeCommit_(p,t,plans),map=new Map(docs.map(d=>[d.name,d]));result.forEach(d=>map.set(d.name,d));
    return {...orMarketNativeView_([...map.values()]),verifiedWrites:result.length};
  }finally{lock.releaseLock();}
}
// No activation routine until the existing external order-intake, vendor
// automation, derived report and portal write routes have verified parity.
