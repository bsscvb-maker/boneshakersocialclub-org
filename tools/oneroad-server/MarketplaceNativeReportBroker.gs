/** Server-side native report engine. Sourced from the verified frontend report
 * calculations; keep both in parity. Static pricing and vendor minimum remain
 * existing private workbook configuration, not order-report authority. */
function orMarketReportEngine_(){
// Derived Marketplace reports from authoritative order cells.
// No network, checkout activation, writes, or side effects.
const text=value=>String(value??'');
const yes=v=>/^(true|yes|1)$/i.test(text(v));
const month=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
function cents(v){const s=text(v).replace(/[$,]/g,'').trim();if(!s)return 0;if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))throw Error('Invalid Marketplace monetary cell');const n=Math.round(Number(s)*100);if(!Number.isSafeInteger(n))throw Error('Marketplace monetary cell out of range');return n;}
function date(v){
 const s=text(v),m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?)?$/i.exec(s);
 if(m){const mo=Number(m[1]),d=Number(m[2]);if(mo<1||mo>12||d<1||d>31)throw Error('Invalid Marketplace order date');const h=Number(m[4]||0),period=m[6]?.toUpperCase()||(h>=12?'PM':'AM');if(m[4]&&(h>23||Number(m[5])>59||(m[6]&&(h<1||h>12))))throw Error('Invalid Marketplace time');return month[mo-1]+' '+d+', '+m[3]+(m[4]?' '+(h%12||12)+':'+m[5]+' '+period:'');}
 if(/^\d{4}-\d{2}-\d{2}T/.test(s)){const t=new Date(s);if(Number.isNaN(t.getTime()))throw Error('Invalid Marketplace order date');return new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(t).replace(/, (?=\d+:)/,' ');}
 if(/^[A-Z][a-z]{2} \d{1,2}, \d{4}(?: \d{1,2}:\d{2} [AP]M)?$/.test(s))return s;
 if(!s)return '';throw Error('Unrecognized Marketplace order date');
}
function marketReportOrders(rows){
 if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r)||r.length!==20||!text(r[1]).trim()))throw Error('Invalid native order report rows');
 return rows.filter(r=>!/^(Deleted)$/i.test(text(r[19]).trim()));
}
function nativeSalesLines(rows){
 const output=[];
 for(const r of marketReportOrders(rows)){
  for(const part of text(r[8]).split('|')){
   const s=part.trim();if(!s)continue;
   const m=/^(.*?)\s+x(\d+)$/i.exec(s);if(!m||!m[1].trim()||!Number.isSafeInteger(Number(m[2]))||Number(m[2])<1)throw Error('Unrecognized Marketplace item quantity; review order');
   output.push([date(r[0]),text(r[1]),m[1].trim(),String(Number(m[2])),text(r[12]),String(output.length+1)]);
  }
 }
 return output;
}
function nativeFulfillmentReport(rows){
 const headers=['Source Row','Order ID','Customer','Items Ordered','Payment','Order Status','Ready?','Handed Out?','Date Ready','Handed Out Date','Notes','Update'];
 const active=marketReportOrders(rows);
 return [['BSSC Fulfillment Tracker'],['Current fulfillment list — update a customer’s payment, readiness, or handout status on the Orders tab.'],[],headers,
 ...active.map((r,i)=>[String(i+2),text(r[1]),text(r[4]),text(r[8]),text(r[12]),text(r[19])||(yes(r[13])?'Ordered from Manufacturer':'Ready to Order'),yes(r[14])?'READY':'',yes(r[15])?'YES':'',text(r[16]),text(r[17]),text(r[18]),'Open Order'])];
}
function nativeSalesReport(rows,financialRows){
 const active=marketReportOrders(rows),lines=nativeSalesLines(active);
 if(!Array.isArray(financialRows)||financialRows.length!==active.length||financialRows.some(r=>!Array.isArray(r)||r.length<10))throw Error('Native financial cost report required');
 // Require order-ID alignment (including historical duplicates) before using costs.
 for(let i=0;i<active.length;i++)if(text(active[i][1])!==text(financialRows[i][0]))throw Error('Native financial report order mismatch');
 const qty=lines.reduce((n,l)=>n+Number(l[3]),0);
 return [['BSSC MARKETPLACE — SALES HISTORY'],['Line-by-line record of each marketplace item sold. Quantity shows how many pieces.'],
 ['ITEM LINES SOLD',String(lines.length),'TOTAL PIECES',String(qty),'TOTAL ITEM SALES',money(active.reduce((v,r)=>v+cents(r[9]),0))],
 ['PAID / CASH-PENDING ORDER LINES',String(lines.length),'ACTIVE ORDERS',String(active.length),'VENDOR COST — ALL ORDERS',money(financialRows.reduce((v,r)=>v+cents(r[9]),0))],[],
 ['Order Date','Order ID','Item Ordered','Qty','Payment Status','Running Item Lines'],...lines];
}

// Compute the existing spreadsheet cost rules exactly. The Manufacturer
// Summary normalizes Coozie/Koozie; Order Financials historically does not.
// Keep that distinction until the club explicitly approves a pricing change.
function marketplaceUnitCost(item,pricingRows,referenceRows,{manufacturer=false}={}){
 let name=text(item).trim();const normalized=s=>manufacturer?text(s).replace(/Coozie/g,'Koozie'):text(s);
 const exact=pricingRows.slice(10).find(r=>normalized(r[8])===normalized(name));
 if(exact)return cents(exact[9]);
 const size=name.match(/\(([^,)]+)[^)]*\)$/)?.[1]?.trim()||'One Size';
 let row=0;
 const levels=(a,b,c)=>size==='2XL'?b:/3XL|4XL|5XL/.test(size)?c:a;
 if(/^Men's Short Sleeve/.test(name))row=levels(9,10,11);
 else if(/^Men's Long Sleeve/.test(name))row=levels(12,13,14);
 else if(/Pullover Hoodie/.test(name))row=levels(15,16,17);
 else if(/^Women's V-Neck T-Shirt/.test(name))row=size==='2XL'?22:size==='3XL'?23:size==='4XL'?24:21;
 else if(/^Women's V-Neck Long Sleeve/.test(name))row=levels(25,26,27);
 else if(/^Men's Tank/.test(name))row=size==='2XL'?29:size==='3XL'?30:size==='4XL'?31:28;
 else if(/^Women's Racerback Tank/.test(name))row=size==='2XL'?33:32;
 else if(/Zip-Up Hoodie/.test(name)){if(!manufacturer)return 0;row=levels(18,19,20);}
 else if(/^Flexfit Hat/.test(name))row=34;
 else if(/^Beanie/.test(name))row=35;
 else if(/^Standard Koozie/.test(normalized(name)))row=36;
 else if(/^Tall\/Thin Can Koozie/.test(normalized(name)))row=37;
 if(row){if(!text(referenceRows[row-1]?.[2]).trim())throw Error('Marketplace cost reference missing');return cents(referenceRows[row-1][2]);}
 // Preserve the known zero-cost historical items, not an arbitrary new item.
 if(/lapel pin|celebrating 20 years patch|bikes for tykes challenge coin|bssc ring|bssc logo sticker|^(?:Standard|Tall\/Thin Can) Coozie/i.test(name))return 0;
 throw Error('Marketplace unit cost not mapped: '+name);
}
function nativeFinancialRows(orderRows,pricingRows,referenceRows,actualFees){
 const active=marketReportOrders(orderRows);
 if(!(actualFees instanceof Map))throw Error('Verified actual fee map required');
 const seen=new Set();
 return active.map(r=>{
  const id=text(r[1]);if(seen.has(id))throw Error('Duplicate order ID requires exact fee document mapping');seen.add(id);
  if(!actualFees.has(id))throw Error('Actual payment fee missing for order');
  const evidence=actualFees.get(id),fee=cents(typeof evidence==='object'?evidence.actualFee:evidence),total=cents(r[11]),subtotal=cents(r[9]),tax=cents(r[10]);
  const credit=typeof evidence==='object'&&evidence.creditFeeOverride!=null?cents(evidence.creditFeeOverride):total-subtotal-tax;
  const applied=typeof evidence==='object'&&evidence.netUsesCreditFee===true?credit:fee;
  const paid=text(r[12])==='Paid — Local Pickup';
  const vendor=nativeSalesLines([r]).reduce((sum,l)=>sum+Number(l[3])*marketplaceUnitCost(l[2],pricingRows,referenceRows),0);
  const net=total-tax-applied,profit=net-vendor,reconciliation=total-tax-applied-vendor-profit;
  return [id,text(r[4]),text(r[12]),money(total),money(subtotal),money(tax),money(credit),money(fee),paid?money(net):'',money(vendor),paid?money(profit):'',paid?money(reconciliation):'',paid?(Math.abs(reconciliation)<1?'OK':'CHECK'):'UNPAID'];
 });
}
function nativeManufacturerRows(orderRows,pricingRows,referenceRows){
 const active=marketReportOrders(orderRows);
 const pending=active.filter(r=>!yes(r[13]));
 const inHouse=/lapel pin|celebrating 20 years patch|bikes for tykes challenge coin|bssc ring|bssc logo sticker/i;
 return nativeSalesLines(pending).filter(r=>!inHouse.test(r[2])).map(r=>{
  const name=r[2],parts=name.match(/^(.*?)\s*\(([^)]*)\)$/);const inside=parts?.[2]||'One Size';
  const [size,...color]=inside.split(',').map(s=>s.trim());
  const qty=Number(r[3]),cost=marketplaceUnitCost(name,pricingRows,referenceRows,{manufacturer:true});
  return [parts?.[1]||name,size,color.join(', '),String(qty),money(cost),money(qty*cost)];
 });
}
function nativeDashboardMetrics(orderRows,financialRows,manufacturerRows,minimum){
 const orders=marketReportOrders(orderRows);
 if(financialRows.length!==orders.length||orders.some((r,i)=>text(r[1])!==text(financialRows[i]?.[0])))throw Error('Native dashboard financial rows missing');
 const paid=financialRows.filter(r=>r[2]==='Paid — Local Pickup'),pending=financialRows.filter(r=>/^Pending/.test(r[2]));
 const sum=(rs,col)=>rs.reduce((v,r)=>v+cents(r[col]),0),current=sum(manufacturerRows,5),min=cents(minimum),due=sum(pending,3);
 return {orders:String(orders.length),collected:money(sum(paid,3)),profit:money(sum(paid,10)),cashDue:money(due),cashWho:pending.length?pending.map(r=>r[1]+'  —  '+r[3]).join('\n'):'ALL PAID',vendorCost:money(current),vendorMinimum:money(min),ordersReady:String(orders.filter(r=>yes(r[14])).length),submission:current>=min?'READY TO SUBMIT':'NEED '+money(min-current)+' MORE',merchandiseCollected:money(sum(paid,4)),paidVendorCost:money(sum(paid,9)),pieces:String(nativeSalesLines(orders).reduce((n,r)=>n+Number(r[3]),0))};
}

return {nativeFinancialRows,nativeManufacturerRows,nativeSalesReport,nativeFulfillmentReport,nativeDashboardMetrics};
}
function orMarketNativeReportBundle_(docs,view,pricing,reference,minimum,dashboardTemplate){
 const engine=orMarketReportEngine_(),order=view.sections.orders,fees=new Map(),byName=new Map(docs.map(d=>[d.name,d]));
 for(let i=0;i<order.rows.length;i++){
  const row=order.rows[i],key=order.keys[i];
  if(/^Deleted$/i.test(row[19]))continue;
  const doc=byName.get(OR_QUICK_PREFIX_+OR_MARKET_NATIVE_SPECS_.orders.collection+'/'+key),f=doc?.data.nativeMarketFee;
  orSrAssert_(doc&&Array.isArray(f)&&f.length===3&&Number.isSafeInteger(f[0])&&f[0]>=0&&Number.isSafeInteger(f[1])&&f[1]>=-1&&typeof f[2]==='boolean','Exact Marketplace fee evidence required');
  orSrAssert_(!fees.has(row[1]),'Duplicate Marketplace order fee identity');
  fees.set(row[1],{actualFee:(f[0]/100).toFixed(2),creditFeeOverride:f[1]===-1?null:(f[1]/100).toFixed(2),netUsesCreditFee:f[2]});
 }
 const f=engine.nativeFinancialRows(order.rows,pricing,reference,fees),m=engine.nativeManufacturerRows(order.rows,pricing,reference),s=engine.nativeSalesReport(order.rows,f),ful=engine.nativeFulfillmentReport(order.rows),d=engine.nativeDashboardMetrics(order.rows,f,m,minimum);
 const financialHeader=['Order ID','Customer','Payment Status','Total Sale','Item Sales','Sales Tax Held','Credit Card Fee','Actual PayPal Fee','Club Net Before Vendor Cost','Vendor Cost','Net Profit / Loss','Reconciliation','Cost Check'];
 const title=Array(13).fill('');title[0]='BSSC Marketplace Order Financials';title[8]='TOTAL COLLECTED';title[11]='NET PROFIT';
 const total=Array(13).fill('');total[0]='Every order reconciles: total sale less sales tax, payment fee, and vendor cost equals net profit/loss.';total[8]=d.collected;total[11]=d.profit;
 const dashboard=dashboardTemplate.map(r=>r.slice());
 const cells=[[6,1,d.orders],[6,6,d.collected],[6,11,d.profit],[6,16,d.cashDue],[6,21,d.cashWho],[12,1,d.vendorCost],[12,6,d.vendorMinimum],[12,11,d.ordersReady],[12,16,d.submission],[18,1,d.merchandiseCollected],[18,6,d.paidVendorCost],[18,11,d.pieces],[18,16,d.cashDue]];
 for(const [r,c,v] of cells){orSrAssert_(Array.isArray(dashboard[r]),'Marketplace dashboard template missing');dashboard[r][c]=v;}
 const manufacturer=[['BSSC VENDOR ORDER CENTER'],['This list includes only orders not yet marked “Sent to Manufacturer” on the Orders tab.'],['Vendor Minimum',d.vendorMinimum,'Current Vendor Cost',d.vendorCost,'Order Status',d.submission==='READY TO SUBMIT'?'READY TO SUBMIT':'ON HOLD — AMOUNT NEEDED '+d.submission.replace(/^NEED | MORE$/g,'')],[],['ITEM TYPE','SIZE','COLOR','QTY','PRICE EACH','LINE TOTAL'],...m];
 return {'Dashboard':dashboard,'Fulfillment Tracker':ful,'Manufacturer Summary':manufacturer,'Order Financials':[title,total,[],[],financialHeader,...f],'Sales History':s};
}
function orMarketNativeReportData_(docs,view){
 const source=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='marketplace'),wb=SpreadsheetApp.openById(source[1]);
 const pricing=wb.getSheetByName('Pricing & Fees').getRange('A1:J100').getDisplayValues();
 const reference=wb.getSheetByName('Merchandise Pricing Reference').getRange('A1:G100').getDisplayValues();
 const minimum=wb.getSheetByName('Manufacturer Summary').getRange('B3').getDisplayValue();
 const dashboardSheet=wb.getSheetByName('Dashboard'),dashboard=dashboardSheet.getRange('A1:V22').getDisplayValues();
 const formulas=dashboardSheet.getRange('A1:V22').getFormulas(),expected=['6:1','6:6','6:11','6:16','6:21','12:1','12:6','12:11','12:16','18:1','18:6','18:11','18:16'];
 const found=[];formulas.forEach((row,i)=>row.forEach((v,j)=>{if(v)found.push(i+':'+j);}));
 orSrAssert_(orTaskOpCanon_(found)===orTaskOpCanon_(expected),'Marketplace dashboard formulas changed; review native calculations');
 return orMarketNativeReportBundle_(docs,view,pricing,reference,minimum,dashboard);
}
function oneRoadPreviewMarketplaceNativeReports(){
 orQuickOwner_();const p=PropertiesService.getScriptProperties(),lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
  orSrAssert_(p.getProperty('ONEROAD_MARKET_NATIVE_FEE_SEEDED')==='verified-36'&&!p.getProperty(OR_MARKET_NATIVE_MODE_),'Marketplace native report preview requires staged fee seed');
  const docs=orMarketNativeDocs_(p,orMarketNativeContext_(p)),view=orMarketNativeView_(docs),report=orMarketNativeReportData_(docs,view);
  const source=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='marketplace'),wb=SpreadsheetApp.openById(source[1]);
  const specs=[['Fulfillment Tracker',5,12,36],['Sales History',7,6,75],['Order Financials',6,13,36],['Manufacturer Summary',6,6,2]];
  let cells=0;
  for(const [sheet,start,width,count] of specs){
   const actual=wb.getSheetByName(sheet).getRange(start,1,count,width).getDisplayValues(),native=report[sheet].slice(start-1);
   orSrAssert_(native.length===count&&orTaskOpCanon_(native)===orTaskOpCanon_(actual),'Live native report mismatch: '+sheet);cells+=count*width;
  }
  const a=wb.getSheetByName('Dashboard').getRange('A1:V22').getDisplayValues(),b=report.Dashboard;
  for(const [r,c] of [[6,1],[6,6],[6,11],[6,16],[6,21],[12,1],[12,6],[12,11],[12,16],[18,1],[18,6],[18,11],[18,16]])orSrAssert_(a[r][c]===b[r][c],'Marketplace dashboard metric differs');
  console.log('MARKETPLACE_NATIVE_REPORT_PREVIEW_PASS orders=36 salesLines=75 derivedCells='+cells+' dashboardMetrics=13 providerWrites=0');
 }finally{lock.releaseLock();}
}
function orMarketNativeOperationalView_(p,docs,report){
 const view=orMarketNativeView_(docs),id=p.getProperty('ONEROAD_MARKET_NATIVE_CANARY_ID'),a=view.sections.activity;
 if(id){
  const keep=a.rows.map((r,i)=>r[1]==='[ONEROAD TEST] Native verification'&&r[2]==='ONEROAD-TEST-'+id&&r[5]==='Controlled owner migration test'? -1:i).filter(i=>i>=0);
  a.rows=keep.map(i=>a.rows[i]);a.keys=keep.map(i=>a.keys[i]);a.sourceRows=keep.map(i=>a.sourceRows[i]);
 }
 view.reports=report||orMarketNativeReportData_(docs,view);return view;
}
function orMarketNativeProjectedDocs_(docs,plans){
 const map=new Map(docs.map(d=>[d.name,d]));
 for(const p of plans){const old=map.get(p.name);map.set(p.name,{name:p.name,updateTime:old?.updateTime||'staged-preview',data:{...old?.data,...p.fields}});}
 return [...map.values()];
}
