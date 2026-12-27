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
