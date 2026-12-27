/** Native vendor submission: scoped changes to existing Orders fields N/S.
 * Email send remains in the existing vendor service. This helper never sends
 * mail or changes payment, customer, inventory, or archived order information.
 */
function orMarketVendorPending_(view){
 const hasVendorItem=row=>String(row[8]||'').split(/\s*\|\s*/).some(item=>item.trim()&&!/lapel pin|celebrating 20 years patch|bikes for tykes challenge coin|bssc ring|bssc logo sticker/i.test(item));
 return view.sections.orders.rows.map((row,i)=>({row,key:view.sections.orders.keys[i]})).filter(x=>! /^(true|yes|1)$/i.test(String(x.row[13]||''))&&!/cancelled|deleted/i.test(String(x.row[19]||''))&&hasVendorItem(x.row)).map(x=>({key:x.key,orderId:x.row[1]}));
}
function orMarketVendorPlan_(docs,request){
 const view=orMarketNativeView_(docs);
 orSrAssert_(request&&Array.isArray(request.orders)&&request.orders.length>0&&request.orders.length<=30,'Invalid vendor submission orders');
 orSrAssert_(typeof request.orderNumber==='string'&&/^[-A-Za-z0-9 ]{1,80}$/.test(request.orderNumber),'Invalid vendor order number');
 orSrAssert_(typeof request.dateLabel==='string'&&/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(request.dateLabel),'Invalid vendor submission date');
 const note='Vendor order '+request.orderNumber+' submitted '+request.dateLabel+'.';
 const expected=new Set(),changes=[],pending=new Map(orMarketVendorPending_(view).map(x=>[x.key,x.orderId]));
 for(const record of request.orders){
  orSrAssert_(record&&typeof record.key==='string'&&typeof record.orderId==='string'&&!expected.has(record.key),'Invalid vendor document identity');expected.add(record.key);
  const index=view.sections.orders.keys.indexOf(record.key),row=view.sections.orders.rows[index];
  orSrAssert_(index>=0&&row[1]===record.orderId,'Vendor order not found; review existing send record');
  const sent=/^(true|yes|1)$/i.test(String(row[13]||'')),existing=String(row[18]||'');
  if(sent&&existing.split('\n').includes(note))continue;
  orSrAssert_(!sent&&pending.get(record.key)===record.orderId,'Vendor order no longer pending; review existing send record');
  const next=row.slice();next[13]='TRUE';next[18]=existing?existing+'\n'+note:note;
  changes.push({kind:'orders',op:'update',key:record.key,row:next});
 }
 if(changes.length===0)return [];
 // Apply to the latest exact document keys with optimistic preconditions.
 return orMarketNativePlan_(docs,{revision:view.revision,mutations:changes});
}
function oneRoadPreviewMarketplaceNativeVendor(){
 orQuickOwner_();const p=PropertiesService.getScriptProperties(),lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');try{
  orSrAssert_(!p.getProperty(OR_MARKET_NATIVE_MODE_),'Preview requires staged Marketplace');
  const docs=orMarketNativeDocs_(p,orMarketNativeContext_(p)),view=orMarketNativeView_(docs),pending=orMarketVendorPending_(view);
  const src=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='marketplace'),sheet=SpreadsheetApp.openById(src[1]).getSheetByName('Orders');
  const rows=sheet.getRange(2,1,36,20).getDisplayValues();
  const expected=orMarketVendorPending_({sections:{orders:{rows,keys:rows.map((row,i)=>String(i+2))}}}).map(x=>x.orderId).sort();
  orSrAssert_(orTaskOpCanon_(pending.map(x=>x.orderId).sort())===orTaskOpCanon_(expected),'Vendor pending source mismatch');
  const plans=pending.length?orMarketVendorPlan_(docs,{orders:pending,orderNumber:'ONEROAD-PREVIEW-ONLY',dateLabel:'Dec 26, 2026'}):[];
  orSrAssert_(plans.length===pending.length&&plans.every(x=>x.kind==='orders'&&!x.write.delete),'Vendor update plan mismatch');
  console.log('MARKETPLACE_NATIVE_VENDOR_PREVIEW_PASS pending='+pending.length+' planned='+plans.length+' providerWrites=0 emailsSent=0');
 }finally{lock.releaseLock();}
}
