'use strict';
// Offline review only. No network, credentials, provider SDK, or execution path.
// Each entry must use an independently reconciled immutable ID, NOT a row index.
const {isDeepStrictEqual}=require('node:util');
const MODULES=Object.freeze({
  sponsorships:['public-inquiry','request-payment-edit','invoice-document','confirmation-email','donor-review','bft-donation-reference'],
  taskTracker:['duplicate-id-resolution','create-edit-status','snooze-completion','intake','concurrent-edit'],
  storageInventory:['duplicate-id-resolution','quantity-edit','photo-reference','stock-edit','section-routing'],
  marketplace:['order-edit','checkout','payment','fulfillment','vendor-reference','ledger-no-duplicate'],
  membership:['historical-dues','renewal-roster','activation','permissions','member-history'],
  finance:['transaction-edit','balance','reconciliation','control','bft-feed','duplicate-ledger']
});
for(const value of Object.values(MODULES))Object.freeze(value);
const COMMON=Object.freeze(['exact-reconciliation','scoped-role-tests','legacy-writer-inventory','source-protection','revision-conflict','exact-rollback','production-quota']);
function jsonData(value,seen=new Set()){
 if(value===null||typeof value==='boolean'||typeof value==='string')return true;
 if(typeof value==='number')return Number.isFinite(value);
 if(!value||typeof value!=='object'||seen.has(value))return false;
 seen.add(value);
 const plain=Array.isArray(value)||Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null;
 const descriptors=Object.getOwnPropertyDescriptors(value);
 const valid=plain&&Object.getOwnPropertySymbols(value).length===0&&Object.values(descriptors).every(d=>'value'in d)&&
 (Array.isArray(value)?Object.keys(value).length===value.length&&Array.from({length:value.length},(_,i)=>Object.hasOwn(value,i)&&jsonData(value[i],seen)).every(Boolean):Object.keys(value).length===Object.getOwnPropertyNames(value).length&&Object.keys(value).every(k=>jsonData(value[k],seen)));
 seen.delete(value);
 return valid;
}
function indexSnapshot(rows){
 if(!Array.isArray(rows))throw Error('Snapshot must be an array of explicit immutable IDs and fields');
 const indexed=new Map();let duplicates=0,invalid=0;
 for(const row of rows){
   if(!row||!jsonData(row)||Object.keys(row).length!==2||typeof row.id!=='string'||!row.id.trim()||row.id!==row.id.trim()||!row.fields||Array.isArray(row.fields)||typeof row.fields!=='object'){invalid++;continue}
   if(indexed.has(row.id)){duplicates++;continue}
   indexed.set(row.id,row.fields);
 }
 return {indexed,duplicates,invalid};
}
function reconcile(source,target){
 const a=indexSnapshot(source),b=indexSnapshot(target);
 let missing=0,extra=0,changed=0;
 for(const [id,fields] of a.indexed){if(!b.indexed.has(id))missing++;else if(!isDeepStrictEqual(fields,b.indexed.get(id)))changed++}
 for(const id of b.indexed.keys())if(!a.indexed.has(id))extra++;
 const duplicates=a.duplicates+b.duplicates,invalid=a.invalid+b.invalid;
 // Only counts are returned: no identifying IDs, field names or record values.
 return Object.freeze({sourceCount:source.length,targetCount:target.length,missing,extra,changed,duplicates,invalid,exact:!(missing||extra||changed||duplicates||invalid)});
}
function review(module,evidence={}){
 if(!Object.hasOwn(MODULES,module))throw Error('Unknown module');
 const required=[...COMMON,...MODULES[module]];
 const missing=required.filter(check=>!Object.hasOwn(evidence,check)||evidence[check]!==true);
 // This is a checklist, NOT a release or authority decision. Even all true
 // cannot activate anything; the real server quota and role gates still apply.
 return Object.freeze({module,required:Object.freeze(required),missing:Object.freeze(missing),checklistComplete:missing.length===0,productionAuthorized:false});
}
module.exports={MODULES,COMMON,reconcile,review};
