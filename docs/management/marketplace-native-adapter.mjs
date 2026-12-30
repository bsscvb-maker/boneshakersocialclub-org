// Pure frontend routing helpers for the staged Marketplace native broker.
// No network requests, legacy fallback, or activation in this module.
const kinds=Object.freeze({'Orders':'orders','Merchandise Activity':'activity','Vendor Payments':'vendorPayments'});
const widths=Object.freeze({orders:20,activity:7,vendorPayments:11});
const reportWidths=Object.freeze({'Dashboard':22,'Fulfillment Tracker':12,'Manufacturer Summary':6,'Order Financials':13,'Sales History':6});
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
export function parseMarketReportRange(range){
 const a=/^'?(Dashboard|Fulfillment Tracker|Manufacturer Summary|Order Financials|Sales History)'?!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(String(range));
 if(!a)return null;
 const sheet=a[1],start=col(a[2]),end=col(a[4]||a[2]),row=Number(a[3]||1),last=a[4]?Number(a[5]||1001):row;
 if(start<0||end<start||end>=reportWidths[sheet]||row<1||last<row||last>1001)throw Error('Marketplace derived range invalid');
 return {sheet,start,end,row,last};
}
export const marketNativeReadable=range=>parseMarketRange(range)||parseMarketReportRange(range);
export function nativeMarketReportRead(view,range){
 verifyView(view);const p=parseMarketReportRange(range),grid=p&&view.reports?.[p.sheet];
 if(!Array.isArray(grid)||!grid.every(r=>Array.isArray(r)&&r.every(v=>typeof v==='string')))throw Error('Native Marketplace report incomplete');
 return grid.slice(p.row-1,p.last).map(r=>r.slice(p.start,p.end+1));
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
export function nativeMarketArchiveOrder(view,rowNumber,expectedOrderId){
 verifyView(view);const key=view.sections.orders.keys[rowNumber-2];if(!key||(expectedOrderId!=null&&view.sections.orders.rows[rowNumber-2]?.[1]!==expectedOrderId))throw Error('Order missing or changed; refresh before archiving');
 return {revision:view.revision,mutations:[{kind:'orders',op:'archive',key}]};
}

// The existing workbook can still supply derived/reference views while its
// replacement is being tested. Native mode never silently falls back for a
// primary read or write. Existing screens keep working in Sheets mode.
export function makeMarketplaceNativeBridge({request,readLegacy,batchLegacy,writeLegacy,uuid,source}){
 let lastView=null,mode=null,confirmedDisplay=null;
 async function status(){
  const r=await request('portalMarketplaceNativeStatus');
  if(r?.sparkOnly!==true||!['sheets','firestore'].includes(r.source))throw Error('Marketplace source could not be verified');
  if(mode!==r.source){lastView=null;confirmedDisplay=null;}mode=r.source;return mode;
 }
 async function fresh(){
  const followsVerifiedSave=!!confirmedDisplay;confirmedDisplay=null;
  const v=verifyView(await request('portalMarketplaceNativeRead'));
  lastView=v;if(followsVerifiedSave)confirmedDisplay=v;
  source?.('firestore');return v;
 }
 async function read(range,...options){
  if(!marketNativeReadable(range))return readLegacy(range,...options);
  if(await status()==='sheets'){source?.('sheets');return readLegacy(range,...options);}
  const v=await fresh();return parseMarketReportRange(range)?nativeMarketReportRead(v,range):nativeMarketRead(v,range);
 }
 function projectBatch(ranges,v){
  return ranges.map(r=>parseMarketRange(r)?nativeMarketRead(v,r):parseMarketReportRange(r)?nativeMarketReportRead(v,r):null);
 }
 async function mergeLegacy(ranges,projected,options){
  const legacy=ranges.filter(r=>!marketNativeReadable(r)),remaining=legacy.length?await batchLegacy(legacy,...options):[];
  if(remaining.length!==legacy.length)throw Error('Marketplace derived views incomplete');
  let i=0;return projected.map((v,j)=>marketNativeReadable(ranges[j])?v:remaining[i++]);
 }
 async function batch(ranges,...options){
  if(!Array.isArray(ranges)||!ranges.some(marketNativeReadable))return batchLegacy(ranges,...options);
  if(await status()==='sheets'){source?.('sheets');return batchLegacy(ranges,...options);}
  const v=await fresh();return mergeLegacy(ranges,projectBatch(ranges,v),options);
 }
 // Display-only: the broker already returned a verified post-write view.
 // Consume it once for the final redraw. All pre-action reads and explicit
 // refreshes continue through batch() above, and writes retain revision checks.
 async function batchAfterVerified(ranges,...options){
  if(!Array.isArray(ranges)||!ranges.some(marketNativeReadable)||!confirmedDisplay)return batch(ranges,...options);
  const candidate=confirmedDisplay;confirmedDisplay=null;
  if(await status()==='sheets'){source?.('sheets');return batchLegacy(ranges,...options);}
  let projected;
  try{
   if(candidate!==lastView)throw Error('Marketplace view changed');
   projected=projectBatch(ranges,candidate);
  }catch{
   // Older broker versions may omit derived reports from the mutation reply.
   // In that case, use exactly one verified fresh native read instead.
   projected=projectBatch(ranges,await fresh());
  }
  source?.('firestore');return mergeLegacy(ranges,projected,options);
 }
 async function mutate(build){
  if(!lastView)throw Error('Refresh Marketplace before saving');
  confirmedDisplay=null;
  const plan=build(lastView),result=await request('portalMarketplaceNativeMutate',plan);
  if(!Number.isSafeInteger(result?.verifiedWrites)||result.verifiedWrites<0||result.verifiedWrites>plan.mutations.length)throw Error('Marketplace write could not be verified; refresh before retry');
  lastView=verifyView(result);confirmedDisplay=lastView;source?.('firestore');
  return {source:'firestore',verifiedWrites:result.verifiedWrites,revision:lastView.revision};
 }
 async function updates(rows,...args){
  if(rows.some(x=>parseMarketReportRange(x.range))){if(await status()==='firestore')throw Error('Native derived Marketplace reports are read-only');return writeLegacy('updates',rows,...args);}
  if(!rows.some(x=>parseMarketRange(x.range)))return writeLegacy('updates',rows,...args);
  if(await status()==='sheets')return writeLegacy('updates',rows,...args);
  if(rows.some(x=>!parseMarketRange(x.range)))throw Error('Mixed primary and derived Marketplace updates are not supported');
  return mutate(v=>nativeMarketUpdates(v,rows));
 }
 async function append(sheet,rows,...args){
  if(!kinds[sheet])return writeLegacy('append',sheet,rows,...args);
  if(await status()==='sheets')return writeLegacy('append',sheet,rows,...args);
  // Appending does not depend on a stale row index; obtain a new revision
  // only if no primary read has occurred in this session.
  if(!lastView)await fresh();
  return mutate(v=>nativeMarketAppend(v,sheet,rows,uuid));
 }
 async function archive(rowNumber,activityRows=[],...args){
  if(await status()==='sheets')return writeLegacy('archive',rowNumber,activityRows,...args);
  return mutate(v=>{const a=nativeMarketArchiveOrder(v,rowNumber,args[1]);if(activityRows.length)a.mutations.push(...nativeMarketAppend(v,'Merchandise Activity',activityRows,uuid).mutations);return a;});
 }
 return {read,batch,batchAfterVerified,updates,append,archive,status,clear(){lastView=null;mode=null;confirmedDisplay=null;}};
}
