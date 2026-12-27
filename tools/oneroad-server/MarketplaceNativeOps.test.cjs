const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
  const prefix='projects/test/databases/(default)/documents/',props=new Map([['ONEROAD_PLAN_POLICY','spark-only-20261226']]),writes=[],logs=[],queries=[];
  const ctx={OR_QUICK_PREFIX_:prefix,orSrAssert_:(ok,msg)=>{if(!ok)throw Error(msg)},orTaskOpCanon_:JSON.stringify,orTaskOpRevision_:()=> 'rev',orQuickFields_:v=>v,orQuickOwner_:()=>{},orQuickToken_:()=>({}),PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},console:{log:v=>logs.push(v)},orPrivateSourceHash_:s=>s,orMatchRow_:(g,r)=>JSON.stringify(g.values[r-1]),portalControlRequest_:()=>({email:'owner@example.invalid',isAdmin:true})};
  vm.createContext(ctx);for(const f of ['MarketplaceNativePlan.gs','MarketplaceNativeOps.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx);
  const specs=vm.runInContext('OR_MARKET_NATIVE_SPECS_',ctx),grids={},docs={},mapped=[];
  for(const [kind,s] of Object.entries(specs)){
    const n={orders:36,activity:76,vendorPayments:1}[kind],rows=[Array.from(s.headers)];
    docs[kind]=[];
    for(let i=0;i<n;i++){
      const row=Array(s.headers.length).fill('');row[0]='2026-12-26';row[1]='id-'+i;
      if(kind==='activity')row[5]='Test actor';
      if(kind==='vendorPayments')row[2]='Test vendor';
      rows.push(row);
      const name=prefix+s.collection+'/historical-'+i,updateTime='2026-12-26T00:00:00Z';
      docs[kind].push({name,updateTime,data:{sourceRow:i+2,sourceSheet:s.sheet,sourceWorkbookId:'verified-source',sourceCells:row.slice()}});
      mapped.push({collection:s.collection,document:name,tab:s.sheet,row:i+2,updateTime,sourceRowDigest:JSON.stringify(row)});
    }
    grids[s.sheet]={values:rows};
  }
  ctx.OR_PRIVATE_SOURCE_V1=[['marketplace','verified-source','backup',Object.values(specs).map(s=>[s.sheet,s.headers.length,1000])]];
  ctx.SpreadsheetApp={openById:()=>({getSheetByName:sheet=>({getRange:()=>({getDisplayValues:()=>grids[sheet].values})})})};
  ctx.orPrivateSourceGrid_=(_wb,sheet)=>grids[sheet];
  const parts=[];for(let i=0;i<mapped.length;i+=12){const key='part'+i,v=mapped.slice(i,i+12),raw=JSON.stringify(v);props.set(key,raw);parts.push({key,digest:raw,count:v.length});}
  props.set('ONEROAD_MARKETPLACE_MAP_V1_INDEX',JSON.stringify({schema:1,project:'bssc-members-portal',count:113,additionalRows:0,parts}));
  ctx.orMarketNativeQuery_=(_p,_t,kind,limit)=>{queries.push([kind,limit]);return docs[kind];};
  ctx.orMarketNativeCommit_=(_p,_t,plans)=>plans.map(x=>{writes.push(x);let d=docs[x.kind].find(v=>v.name===x.name);return {...d,data:{...d.data,...x.fields}};});
  return {ctx,props,writes,logs,queries,grids,docs};
}
test('provider preview verifies all 113 anchors, performs no writes and leaves authority unset',()=>{const f=fixture();f.ctx.oneRoadPreviewNativeMarketplace();assert.match(f.logs[0],/historical=113 planned=113 providerWrites=0/);assert.equal(f.writes.length,0);assert.equal(f.props.has('ONEROAD_MARKET_NATIVE_MODE'),false);assert.deepEqual(f.queries,[['orders',37],['activity',77],['vendorPayments',2]]);});
test('seed uses preconditioned native overlay updates only; does not activate Marketplace',()=>{const f=fixture();f.ctx.oneRoadSeedNativeMarketplace();assert.equal(f.writes.length,113);assert.equal(f.props.get('ONEROAD_MARKET_NATIVE_SEEDED'),'verified-113');assert.equal(f.props.has('ONEROAD_MARKET_NATIVE_MODE'),false);assert(f.writes.every(x=>x.write.currentDocument.updateTime&&Object.keys(x.fields).join(',')==='nativeMarketCells,nativeMarketArchived'&&!x.write.delete));});
test('changed source and stale target fail before any provider writes',()=>{let f=fixture();f.grids.Orders.values[1][3]='changed';assert.throws(()=>f.ctx.oneRoadSeedNativeMarketplace(),/source changed/);assert.equal(f.writes.length,0);f=fixture();f.docs.orders[0].updateTime='changed';assert.throws(()=>f.ctx.oneRoadSeedNativeMarketplace(),/target changed/);assert.equal(f.writes.length,0);});
test('unapproved roles and inactive native mutations fail closed',()=>{let f=fixture();f.ctx.portalControlRequest_=()=>({email:'member@test',permissions:{marketplace:'read'}});assert.throws(()=>f.ctx.orMarketNativeDispatch_({action:'portalMarketplaceNativeMutate'},'member@test'),/access denied/);f=fixture();assert.throws(()=>f.ctx.orMarketNativeDispatch_({action:'portalMarketplaceNativeMutate'},'owner@example.invalid'),/inactive/);});
