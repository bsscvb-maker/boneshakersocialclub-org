/**
 * Staged, server-only Firestore read adapter. No network or mutation methods.
 * Manifest and provider documents must come from an owner-controlled backend;
 * never accept either from a browser. This is not an active production route.
 */
const OR_SNAPSHOT_MODULES = Object.freeze(['sponsors','tracker','storage','marketplace','membership','finance']);
const OR_SNAPSHOT_PREFIX = 'projects/bssc-members-portal/databases/(default)/documents/';
const OR_SNAPSHOT_LIMIT = 500;
function orSnapshotError_(){throw new Error('Verified snapshot unavailable; retain the existing source.');}
function orSnapshotAssert_(ok){if(!ok)orSnapshotError_();}
function orSnapshotOwn_(o,k){return o!==null&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,k);}
function orSnapshotKey_(k){return typeof k==='string'&&/^[A-Za-z0-9_ .-]{1,100}$/.test(k)&&!['__proto__','prototype','constructor'].includes(k);}
function orSnapshotScalar_(v){return typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);}
function orSnapshotCount_(v,max){return Number.isSafeInteger(v)&&v>=0&&v<=max;}
function orSnapshotName_(name,collections){
 if(typeof name!=='string'||!name.startsWith(OR_SNAPSHOT_PREFIX))return false;
 const parts=name.slice(OR_SNAPSHOT_PREFIX.length).split('/');
 return parts.length===2&&collections.includes(parts[0])&&/^[A-Za-z0-9_.-]{1,1500}$/.test(parts[1])&&!['.','..'].includes(parts[1]);
}
function orSnapshotVersion_(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(v)&&Number.isFinite(Date.parse(v));}
/**
 * Build exact bounded document list for a single existing legacy view.
 * A private, independently reconciled manifest pins row order, explicit blank
 * rows, field mappings, document versions and the existing response shape.
 * No collection scans, caller-provided paths or inference from missing cells.
 */
function orSnapshotPlan_(manifest,viewKey){
 orSnapshotAssert_(manifest&&OR_SNAPSHOT_MODULES.includes(manifest.module)&&manifest.project==='bssc-members-portal'&&manifest.schema===1);
 orSnapshotAssert_(Array.isArray(manifest.collections)&&manifest.collections.length>0&&manifest.collections.every(orSnapshotKey_)&&new Set(manifest.collections).size===manifest.collections.length);
 orSnapshotAssert_(Array.isArray(manifest.views)&&manifest.views.length>0&&manifest.views.every(v=>v&&orSnapshotKey_(v.key)));
 orSnapshotAssert_(new Set(manifest.views.map(v=>v.key)).size===manifest.views.length);
 const view=manifest.views.find(v=>v.key===viewKey);
 orSnapshotAssert_(view&&['sheet','records'].includes(view.format)&&Array.isArray(view.columns)&&view.columns.length>0&&view.columns.length<=256&&view.columns.every(orSnapshotKey_)&&new Set(view.columns).size===view.columns.length);
 orSnapshotAssert_(orSnapshotCount_(view.rowCount,10000)&&Array.isArray(view.rows)&&view.rows.length===view.rowCount);
 const versions=new Map();
 for(const row of view.rows){
  orSnapshotAssert_(row&&typeof row==='object');
  if(orSnapshotOwn_(row,'literal')){
   orSnapshotAssert_(view.format==='sheet'&&!orSnapshotOwn_(row,'document')&&Array.isArray(row.literal)&&row.literal.length===view.columns.length&&row.literal.every(orSnapshotScalar_));
   continue;
  }
  orSnapshotAssert_(orSnapshotName_(row.document,manifest.collections)&&orSnapshotVersion_(row.updateTime)&&Array.isArray(row.fields)&&row.fields.length===view.columns.length);
  orSnapshotAssert_(row.fields.every(f=>f===null||orSnapshotKey_(f)));
  orSnapshotAssert_(view.format==='sheet'||row.fields.every(f=>f!==null));
  orSnapshotAssert_(!versions.has(row.document)||versions.get(row.document)===row.updateTime);
  versions.set(row.document,row.updateTime);
 }
 orSnapshotAssert_(versions.size<=OR_SNAPSHOT_LIMIT);
 return {module:manifest.module,view,documents:Array.from(versions.keys()),versions};
}
/** Strict scalar Firestore REST decoder: no silent coercion, unsafe integers,
 * implicit nulls, timestamps or formula computation. Map dates/formulas from
 * explicitly stored legacy representation fields only. */
function orSnapshotDecode_(value){
 orSnapshotAssert_(value&&typeof value==='object'&&Object.keys(value).length===1);
 if(orSnapshotOwn_(value,'stringValue')&&typeof value.stringValue==='string')return value.stringValue;
 if(orSnapshotOwn_(value,'booleanValue')&&typeof value.booleanValue==='boolean')return value.booleanValue;
 if(orSnapshotOwn_(value,'integerValue')&&typeof value.integerValue==='string'&&/^-?(0|[1-9]\d*)$/.test(value.integerValue)){
  const n=Number(value.integerValue);orSnapshotAssert_(Number.isSafeInteger(n));return n;
 }
 if(orSnapshotOwn_(value,'doubleValue')&&typeof value.doubleValue==='number'&&Number.isFinite(value.doubleValue))return value.doubleValue;
 orSnapshotError_();
}
/** Project an exact batchGet response (order independent) to legacy view.
 * Found/missing envelopes are checked; unexpected, duplicate, or changed
 * documents stop the entire response. No partial result or source fallback. */
function orSnapshotProject_(manifest,viewKey,envelopes){
 const plan=orSnapshotPlan_(manifest,viewKey),found=new Map();
 orSnapshotAssert_(Array.isArray(envelopes)&&envelopes.length===plan.documents.length);
 for(const item of envelopes){
  const d=item&&item.found;
  orSnapshotAssert_(d&&!orSnapshotOwn_(item,'missing')&&plan.versions.has(d.name)&&!found.has(d.name)&&d.updateTime===plan.versions.get(d.name)&&d.fields&&typeof d.fields==='object'&&!Array.isArray(d.fields));
  found.set(d.name,d.fields);
 }
 const values=plan.view.rows.map(row=>{
  if(orSnapshotOwn_(row,'literal'))return row.literal.slice();
  const fields=found.get(row.document);
  return row.fields.map(f=>{
   if(f===null)return '';
   orSnapshotAssert_(orSnapshotOwn_(fields,f));
   return orSnapshotDecode_(fields[f]);
  });
 });
 if(plan.view.format==='sheet')return {values};
 return {records:values.map(row=>Object.fromEntries(plan.view.columns.map((key,i)=>[key,row[i]])))};
}
/** Mandatory prerequisite predicate for a future server-owned reader.
 * Explicitly rejects every quota exception even if executionReady is true.
 * This cannot authorize a production route or perform a live read. */
function orSnapshotEvidenceReady_(quota){
 return !!(quota&&quota.project==='bssc-members-portal'&&quota.quotaEvidenceReady===true&&quota.quotaExecutionReady===true&&
 Array.isArray(quota.missing)&&quota.missing.length===0&&Array.isArray(quota.hold)&&quota.hold.length===0&&
 Array.isArray(quota.waivedMissing)&&quota.waivedMissing.length===0&&quota.exceptionExpiresAt===null);
}
