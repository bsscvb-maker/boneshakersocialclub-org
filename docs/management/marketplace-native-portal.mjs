// Staged integration with the existing management portal's workbook helpers.
// Importing this module has no side effect. Install only after intake/report
// parity and authorization have been verified in the production broker.
import {makeMarketplaceNativeBridge,parseMarketRange,marketNativeReadable} from './marketplace-native-adapter.mjs?v=20261230-confirmed-display1';
const primarySheets=new Set(['Orders','Merchandise Activity','Vendor Payments']);
function col(n){let out='';for(;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;}
export function createMarketplacePortalRouting({book,legacy,request,getSession,uuid,source,stockReturns,onAudit,getWriteTab}){
 let session,bridge;
 function connection(){
  const current=getSession();
  if(!current)throw Error('Sign in to Marketplace');
  if(current!==session||!bridge){
   session=current;
   bridge=makeMarketplaceNativeBridge({
    request:async(action,data)=>{
     if(getSession()!==current)throw Error('Sign-in changed; refresh Marketplace');
     const result=await request(action,action==='portalMarketplaceNativeMutate'&&getWriteTab?{...data,tab:getWriteTab()}:data);
     if(getSession()!==current)throw Error('Sign-in changed; refresh Marketplace');
     return result;
    },
    readLegacy:legacy.read,batchLegacy:legacy.batch,uuid,source,
    writeLegacy:(kind,...args)=>{
     if(kind==='updates')return typeof args[1]==='function'?args[1]():legacy.updates(book,args[0]);
     if(kind==='append')return typeof args[2]==='function'?args[2]():legacy.appendRows(book,args[0],args[1]);
     if(kind==='archive')return legacy.archive(...args.slice(2));
     throw Error('Unknown Marketplace operation');
    }
   });
  }
  return bridge;
 }
 const nativeResult=async(promise,action,scope)=>{
  const r=await promise;if(r?.source==='firestore')onAudit?.(action,scope,r.verifiedWrites);return r;
 };
 return {
  read:(range,id,...options)=>id===book&&marketNativeReadable(range)?connection().read(range,id,...options):legacy.read(range,id,...options),
  batch:(ranges,id)=>id===book&&ranges.some(marketNativeReadable)?connection().batch(ranges,id):legacy.batch(ranges,id),
  batchAfterVerified:(ranges,id)=>id===book&&ranges.some(marketNativeReadable)?connection().batchAfterVerified(ranges,id):legacy.batch(ranges,id),
  updates:(id,updates)=>id===book&&updates.some(x=>marketNativeReadable(x.range))?nativeResult(connection().updates(updates),'Updated Marketplace records','Marketplace'):legacy.updates(id,updates),
  cell:(id,sheet,row,index,value)=>{
   if(id!==book||!primarySheets.has(sheet))return legacy.cell(id,sheet,row,index,value);
   if(!Number.isSafeInteger(index)||index<0||!Number.isSafeInteger(row)||row<2)throw Error('Invalid Marketplace cell');
   return nativeResult(connection().updates([{range:"'"+sheet+"'!"+col(index+1)+row,value}],()=>legacy.cell(id,sheet,row,index,value)),'Updated Marketplace record',sheet);
  },
  appendRow:(id,sheet,values)=>id===book&&primarySheets.has(sheet)?nativeResult(connection().append(sheet,[values],()=>legacy.appendRow(id,sheet,values)),'Added Marketplace record',sheet):legacy.appendRow(id,sheet,values),
  appendRows:(id,sheet,values)=>!values.length||id!==book||!primarySheets.has(sheet)?legacy.appendRows(id,sheet,values):nativeResult(connection().append(sheet,values),'Added Marketplace records',sheet),
  archive:async(index,id,reason,actor)=>{
   if(!Number.isSafeInteger(index)||index<1)throw Error('Order not found; refresh Marketplace');
   const b=connection();
   if(await b.status()==='sheets')return legacy.archive(index,id,reason,actor);
   const returns=stockReturns(index,id,reason,actor);
   if(!Array.isArray(returns))throw Error('Stock return not verified');
   return nativeResult(b.archive(index+1,returns,index,id,reason,actor),'Archived Marketplace order','Orders');
  },
  clear:()=>{bridge?.clear();bridge=null;session=null;}
 };
}
