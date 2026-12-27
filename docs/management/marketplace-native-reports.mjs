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
export function marketReportOrders(rows){
 if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r)||r.length!==20||!text(r[1]).trim()))throw Error('Invalid native order report rows');
 return rows.filter(r=>!/^(Deleted)$/i.test(text(r[19]).trim()));
}
export function nativeSalesLines(rows){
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
export function nativeFulfillmentReport(rows){
 const headers=['Source Row','Order ID','Customer','Items Ordered','Payment','Order Status','Ready?','Handed Out?','Date Ready','Handed Out Date','Notes','Update'];
 const active=marketReportOrders(rows);
 return [['BSSC Fulfillment Tracker'],['Current fulfillment list — update a customer’s payment, readiness, or handout status on the Orders tab.'],[],headers,
 ...active.map((r,i)=>[String(i+2),text(r[1]),text(r[4]),text(r[8]),text(r[12]),text(r[19])||(yes(r[13])?'Ordered from Manufacturer':'Ready to Order'),yes(r[14])?'READY':'',yes(r[15])?'YES':'',text(r[16]),text(r[17]),text(r[18]),'Open Order'])];
}
export function nativeSalesReport(rows,financialRows){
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
export function marketplaceUnitCost(item,pricingRows,referenceRows,{manufacturer=false}={}){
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
export function nativeFinancialRows(orderRows,pricingRows,referenceRows,actualFees){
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
export function nativeManufacturerRows(orderRows,pricingRows,referenceRows){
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
export function nativeDashboardMetrics(orderRows,financialRows,manufacturerRows,minimum){
 const orders=marketReportOrders(orderRows);
 if(financialRows.length!==orders.length||orders.some((r,i)=>text(r[1])!==text(financialRows[i]?.[0])))throw Error('Native dashboard financial rows missing');
 const paid=financialRows.filter(r=>r[2]==='Paid — Local Pickup'),pending=financialRows.filter(r=>/^Pending/.test(r[2]));
 const sum=(rs,col)=>rs.reduce((v,r)=>v+cents(r[col]),0),current=sum(manufacturerRows,5),min=cents(minimum),due=sum(pending,3);
 return {orders:String(orders.length),collected:money(sum(paid,3)),profit:money(sum(paid,10)),cashDue:money(due),cashWho:pending.length?pending.map(r=>r[1]+'  —  '+r[3]).join('\n'):'ALL PAID',vendorCost:money(current),vendorMinimum:money(min),ordersReady:String(orders.filter(r=>yes(r[14])).length),submission:current>=min?'READY TO SUBMIT':'NEED '+money(min-current)+' MORE',merchandiseCollected:money(sum(paid,4)),paidVendorCost:money(sum(paid,9)),pieces:String(nativeSalesLines(orders).reduce((n,r)=>n+Number(r[3]),0))};
}
