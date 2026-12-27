// Pure frontend routing helpers for the staged Marketplace native broker.
// No network requests, legacy fallback, or activation in this module.
const kinds=Object.freeze({'Orders':'orders','Merchandise Activity':'activity','Vendor Payments':'vendorPayments'});
const widths=Object.freeze({orders:20,activity:7,vendorPayments:11});
function verifyView(view){
 if(view?.source!=='firestore'||typeof view.revision!=='string'||!view.revision)throw Error('Marketplace native source not verified');
 for(const [kind,width] of Object.entries(widths)){
  const s=view.sections?.[kind];
  if(!s||!Array.isArray(s.headers)||s.headers.length!==width||!Array.isArray(s.rows)||!Array.isArray(s.keys)||s.keys.length!==s.rows.length||new Set(s.keys).size!==s.keys.length||!s.rows.every(r=>Array.isArray(r)&&r.length===width))throw Error('Marketplace native section incomplete');
 }
 return view;
}
function col(letters){let n=0;for(const c of letters)n=n*26+c.charCodeAt(0)-64;return n-1;}
export function parseMarketRange(range){
 const a=/^'?(Orders|Merchandise Activity|Vendor Payments)'?!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(String(range));
 if(!a)return null;
 const kind=kinds[a[1]],start=col(a[2]),end=col(a[4]||a[2]),row=Number(a[3]||1),last=a[4]?Number(a[5]||1001):row;
 if(start<0||end<start||end>=widths[kind]||row<1||last<row||last>1001)throw Error('Marketplace range invalid');
 return {kind,start,end,row,last};
}
export function nativeMarketRead(view,range){
 verifyView(view);const p=parseMarketRange(range);if(!p)throw Error('Not a native Marketplace range');
 const s=view.sections[p.kind],grid=[s.headers,...s.rows];return grid.slice(p.row-1,p.last).map(r=>r.slice(p.start,p.end+1));
}
export function nativeMarketUpdates(view,updates){
 verifyView(view);if(!Array.isArray(updates)||!updates.length)throw Error('Missing Marketplace updates');
 const changes=new Map();
 for(const update of updates){
  const p=parseMarketRange(update.range);
  if(!p||p.kind==='activity'||p.row<2||p.row!==p.last||p.start!==p.end)throw Error('Unapproved Marketplace update range');
  const s=view.sections[p.kind],rowIndex=p.row-2,key=s.keys[rowIndex];
  if(!key)throw Error('Marketplace record missing; refresh before saving');
  const id=p.kind+'/'+key,change=changes.get(id)||{kind:p.kind,op:'update',key,row:s.rows[rowIndex].slice()};
  change.row[p.start]=String(update.value??'');changes.set(id,change);
 }
 return {revision:view.revision,mutations:[...changes.values()]};
}
export function nativeMarketAppend(view,sheet,rows,uuid){
 verifyView(view);const kind=kinds[sheet];if(!kind||!Array.isArray(rows)||!rows.length)throw Error('Invalid Marketplace append');
 return {revision:view.revision,mutations:rows.map(row=>{
  if(!Array.isArray(row)||row.length>widths[kind])throw Error('Marketplace append width mismatch');
  return {kind,op:'create',id:uuid(),row:Array.from({length:widths[kind]},(_,i)=>String(row[i]??''))};
 })};
}
export function nativeMarketArchiveOrder(view,rowNumber){
 verifyView(view);const key=view.sections.orders.keys[rowNumber-2];if(!key)throw Error('Order missing; refresh before archiving');
 return {revision:view.revision,mutations:[{kind:'orders',op:'archive',key}]};
}
