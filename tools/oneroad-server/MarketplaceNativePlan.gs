/** Staged Marketplace native document planner. Not an activation or a service
 * permission grant. Original migrated snapshots are never modified.
 * A caller must verify its authenticated Marketplace role and freshness,
 * reserve actual Spark quota and commit the whole batch with preconditions.
 */
const OR_MARKET_NATIVE_SPECS_=Object.freeze({
  orders:Object.freeze({collection:'marketplaceOrders',sheet:'Orders',headers:Object.freeze(['Order Received','Order ID','PayPal Order ID','PayPal Transaction ID','Customer Name','Customer Email','Customer Phone','Local Pickup Address','Items Ordered','Subtotal','Tax','Order Total','Payment Status','Sent to Manufacturer?','Ready to Hand Out?','Handed Out?','Date Ready','Handed Out Date','Fulfillment Notes','Order Status'])}),
  activity:Object.freeze({collection:'marketplaceActivity',sheet:'Merchandise Activity',headers:Object.freeze(['Timestamp','Action','Order ID','Item','Quantity','Recorded By','Notes'])}),
  vendorPayments:Object.freeze({collection:'marketplaceVendorPayments',sheet:'Vendor Payments',headers:Object.freeze(['Order number','Payment date','Vendor / recipient','Amount','Method','Paid from','Recipient email','Bank status','Transaction number','Notes','Evidence'])})
});
function orMarketNativeCells_(kind,row) {
  const spec=OR_MARKET_NATIVE_SPECS_[kind];
  orSrAssert_(!!spec&&Array.isArray(row)&&row.length===spec.headers.length&&row.every(v=>typeof v==='string'&&v.length<=10000),'Invalid Marketplace record cells');
  if(kind==='orders')orSrAssert_(row[1].trim()&&row[1].length<=200,'Order ID required');
  if(kind==='activity')orSrAssert_(row[0].trim()&&row[1].trim()&&row[5].trim(),'Activity timestamp, action and recorded-by required');
  if(kind==='vendorPayments')orSrAssert_(row[0].trim()&&row[1].trim()&&row[2].trim(),'Vendor order, date and recipient required');
  return row.slice();
}
function orMarketNativeKind_(name) {
  const kinds=Object.keys(OR_MARKET_NATIVE_SPECS_).filter(k=>name.startsWith(OR_QUICK_PREFIX_+OR_MARKET_NATIVE_SPECS_[k].collection+'/'));
  orSrAssert_(kinds.length===1,'Unexpected Marketplace document collection');return kinds[0];
}
function orMarketNativeView_(docs) {
  orSrAssert_(Array.isArray(docs)&&new Set(docs.map(d=>d.name)).size===docs.length,'Duplicate Marketplace documents');
  const sections={};
  for(const [kind,spec] of Object.entries(OR_MARKET_NATIVE_SPECS_)){
    const active=docs.filter(d=>orMarketNativeKind_(d.name)===kind).map(d=>{
      orSrAssert_(typeof d.data.nativeMarketArchived==='boolean','Native Marketplace record not seeded');
      return {name:d.name,sourceRow:d.data.sourceRow||0,archived:d.data.nativeMarketArchived,row:orMarketNativeCells_(kind,d.data.nativeMarketCells)};
    }).filter(d=>!d.archived).sort((a,b)=>(a.sourceRow||Number.MAX_SAFE_INTEGER)-(b.sourceRow||Number.MAX_SAFE_INTEGER)||a.name.localeCompare(b.name));
    sections[kind]={headers:spec.headers.slice(),rows:active.map(d=>d.row),keys:active.map(d=>d.name.split('/').at(-1)),sourceRows:active.map(d=>d.sourceRow)};
  }
  return {source:'firestore',sections,revision:orTaskOpRevision_(docs)};
}
function orMarketNativePlan_(docs,request) {
  const current=orMarketNativeView_(docs);
  orSrAssert_(request&&request.revision===current.revision,'Marketplace changed; refresh before saving');
  orSrAssert_(Array.isArray(request.mutations)&&request.mutations.length>0&&request.mutations.length<=30,'Invalid Marketplace batch');
  const byName=new Map(docs.map(d=>[d.name,d])),seen=new Set(),newOrderIds=new Set(),plans=[];
  for(const entry of request.mutations){
    const spec=OR_MARKET_NATIVE_SPECS_[entry.kind];
    orSrAssert_(!!spec&&['create','update','archive'].includes(entry.op),'Unsupported Marketplace mutation');
    const base=OR_QUICK_PREFIX_+spec.collection+'/';
    let name,fields,mask,condition,d;
    if(entry.op==='create'){
      orSrAssert_(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(entry.id),'Stable mutation UUID required');
      name=base+'native-market-'+entry.id;
      orSrAssert_(!byName.has(name),'Marketplace mutation already exists; refresh before retry');
      const row=orMarketNativeCells_(entry.kind,entry.row);
      if(entry.kind==='orders'){
        orSrAssert_(!newOrderIds.has(row[1])&&!docs.some(v=>orMarketNativeKind_(v.name)==='orders'&&v.data.nativeMarketCells[1]===row[1]),'Order ID already exists');
        newOrderIds.add(row[1]);
      }
      fields={nativeMarketCells:row,nativeMarketArchived:false,schemaVersion:1,migrationState:'nativeMarketplace',snapshotId:name.split('/').at(-1)};
      condition={exists:false};
    }else{
      orSrAssert_(typeof entry.key==='string'&&entry.key.length>0&&!entry.key.includes('/'),'Invalid Marketplace document key');
      name=base+entry.key;d=byName.get(name);
      orSrAssert_(d&&d.data.nativeMarketArchived===false,'Marketplace record no longer active');
      condition={updateTime:d.updateTime};
      // Activity is an append-only audit trail. Vendor payments cannot be removed.
      orSrAssert_(entry.kind!=='activity','Merchandise activity is append-only');
      if(entry.op==='archive'){
        orSrAssert_(entry.kind==='orders','Only orders can be archived');
        fields={nativeMarketCells:d.data.nativeMarketCells.slice(),nativeMarketArchived:true};
      }else{
        const row=orMarketNativeCells_(entry.kind,entry.row);
        if(entry.kind==='orders')orSrAssert_(row[1]===d.data.nativeMarketCells[1],'Order ID cannot change');
        if(entry.kind==='vendorPayments')orSrAssert_(row[0]===d.data.nativeMarketCells[0]&&row[8]===d.data.nativeMarketCells[8],'Vendor payment identity cannot change');
        fields={nativeMarketCells:row,nativeMarketArchived:false};
        if(orTaskOpCanon_(row)===orTaskOpCanon_(d.data.nativeMarketCells))continue;
      }
      mask=['nativeMarketCells','nativeMarketArchived'];
    }
    orSrAssert_(!seen.has(name),'Duplicate document mutation in batch');seen.add(name);
    const write={update:{name,fields:orQuickFields_(fields)},currentDocument:condition};if(mask)write.updateMask={fieldPaths:mask};
    plans.push({name,kind:entry.kind,fields,write});
  }
  return plans;
}
