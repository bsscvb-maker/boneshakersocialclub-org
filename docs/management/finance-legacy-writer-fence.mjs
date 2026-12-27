/** Client coordination for the existing Finance workbook's protected legacy
 * write paths. This gate is supplemental to the independent source protection,
 * disabled legacy writers and final source parity proof required at cutover.
 */
const TARGETS=Object.freeze({
 'Transactions-2026':'transactions','Control-2026':'control','Chase Bank Feed':'bank-feed',
 'GitHub Chase Review':'bank-review','Bank Sync Status':'bank-status','Tally 2026':'tally'
});
const OTHER=new Set(['Operating Budget','Bikes for Tykes (BFT)','Line-Item Budget','Operating Budget – Baseline','Transaction List','Club Expenses','Events & Fundraising','Charities','Event Budgets','Portal Activity Log','Budget-2027 Draft','Shipments']);
const DENY=new Set(['Transactions-2025','Dashboard-2026']);
const ID=/^[A-Za-z0-9_-]{16,80}$/;
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
function sheetName(range){
 if(typeof range!=='string'||range.length>250)return null;
 const m=/^(?:'((?:[^']|'')+)'|([^'!]+))!\$?[A-Z]{1,3}(?:\$?\d+)?(?::\$?[A-Z]{1,3}(?:\$?\d+)?)?$/i.exec(range.trim());
 return m?(m[1]?m[1].replace(/''/g,"'"):m[2].trim()):null;
}
function classifySheets(names){
 if(!names.length||names.some(n=>!n||DENY.has(n)||!Object.hasOwn(TARGETS,n)&&!OTHER.has(n)))return {kind:'deny',targets:[]};
 const targets=[...new Set(names.map(n=>TARGETS[n]).filter(Boolean))].sort();
 return targets.length?{kind:'protected',targets}:{kind:'unrelated',targets:[]};
}
function parsedBody(options){
 if(options?.body===undefined)return null;
 try{return typeof options.body==='string'?JSON.parse(options.body):null;}catch{return null;}
}
export function classifyFinanceLegacyWrite(input,options,workbookId,protectedSheetIds={}){
 const method=String(options?.method||input?.method||'GET').toUpperCase();
 if(['GET','HEAD','OPTIONS'].includes(method))return {kind:'read',targets:[]};
 let u;try{u=new URL(typeof input==='string'?input:input?.url||input);}catch{return {kind:'unrelated',targets:[]};}
 const apiPrefix=u.origin==='https://sheets.googleapis.com'?'/v4/spreadsheets/':u.origin==='https://www.googleapis.com'?'/sheets/v4/spreadsheets/':null;
 if(!apiPrefix)return {kind:'unrelated',targets:[]};
 const root=apiPrefix+encodeURIComponent(workbookId);
 if(!(u.pathname===root||u.pathname.startsWith(root+'/')||u.pathname.startsWith(root+':')))return {kind:'unrelated',targets:[]};
 const p=u.pathname.slice(root.length),body=parsedBody(options);
 if(p==='/values:batchUpdate'||p==='/values:batchClear'){
  const ranges=p.endsWith('batchUpdate')?body?.data?.map?.(x=>x?.range):body?.ranges;
  return Array.isArray(ranges)&&ranges.length>0&&ranges.length<=2000?classifySheets(ranges.map(sheetName)):{kind:'deny',targets:[]};
 }
 if(p.startsWith('/values/')){
  let range;try{range=decodeURIComponent(p.slice('/values/'.length)).replace(/:(append|clear)$/,'');}catch{return {kind:'deny',targets:[]};}
  if(body?.range&&body.range!==range)return {kind:'deny',targets:[]};
  return classifySheets([sheetName(range)]);
 }
 if(p===':batchUpdate'){
  if(!Array.isArray(body?.requests)||!body.requests.length||body.requests.length>100)return {kind:'deny',targets:[]};
  const names=[];
  for(const req of body.requests){
   const keys=Object.keys(req||{});
   if(keys.length!==1)return {kind:'deny',targets:[]};
   // Existing shared audit log bootstrap is unrelated to the native ledger.
   if(req.addSheet?.properties?.title==='Portal Activity Log'){names.push('Portal Activity Log');continue;}
   // Existing transaction append formats newly created date cells. No general
   // structural/delete/rename operation is allowed against migrated tabs.
   if(req.repeatCell&&req.repeatCell.fields==='userEnteredFormat.numberFormat'){
    const id=req.repeatCell.range?.sheetId,name=protectedSheetIds[id];
    if(!name)return {kind:'deny',targets:[]};names.push(name);continue;
   }
   return {kind:'deny',targets:[]};
  }
  return classifySheets(names);
 }
 return {kind:'deny',targets:[]};
}
export function createFinanceLegacyWriterFence({workbookId,protectedSheetIds,getSession,getScope,request,uuid}){
 fail(typeof workbookId==='string'&&workbookId&&typeof getSession==='function'&&typeof getScope==='function'&&typeof request==='function'&&typeof uuid==='function','Finance writer fence dependencies required');
 return async function guardedFetch(input,options,send){
  const classified=classifyFinanceLegacyWrite(input,options,workbookId,protectedSheetIds);
  if(classified.kind==='read'||classified.kind==='unrelated')return send(input,options);
  fail(classified.kind==='protected','Unclassified or immutable Finance workbook write blocked; use the supported operation.');
  const session=getSession(),scope=getScope(),permitId=uuid();
  fail(session&&typeof scope==='string'&&scope&&ID.test(permitId),'Authenticated Finance writer and stable permit required.');
  const permit=await request('portalFinanceLegacyWriterPermit',{scope,targets:classified.targets,permitId});
  fail(permit?.schema===1&&permit.source==='sheets'&&permit.legacyWritesAllowed===true&&permit.permitId===permitId&&Number.isSafeInteger(permit.generation)&&Array.isArray(permit.targets)&&JSON.stringify(permit.targets)===JSON.stringify(classified.targets)&&Number.isFinite(permit.deadlineAt),'Legacy Finance writer permit not verified.');
  const resolve=async outcome=>{const r=await request('portalFinanceLegacyWriterResolve',{scope,permitId,generation:permit.generation,outcome});fail(r?.schema===1&&r.permitId===permitId&&r.outcome===outcome&&r.verified===true,'Finance writer completion not verified.');};
  // No protected request starts when the original authenticated session or the
  // short permit has already changed. Once dispatched, an ambiguous outcome
  // is never downgraded to a safe non-dispatched result.
  if(getSession()!==session||Date.now()>permit.deadlineAt){
   if(getSession()===session)await resolve('not-dispatched');
   throw Error('Finance writer permit expired or sign-in changed; no legacy request started.');
  }
  let response;
  try{response=await send(input,options);}catch(error){
   if(getSession()===session){try{await resolve('uncertain');}catch{}}
   throw Error('Finance legacy write outcome unconfirmed. Do not retry; reconcile the original request.');
  }
  if(getSession()!==session)throw Error('Finance write may have completed under a changed sign-in. Reconcile the original request.');
  if(!response?.ok){try{await resolve('uncertain');}catch{}throw Error('Finance legacy write was not confirmed. Reconcile before retrying.');}
  try{await resolve('confirmed');}catch{throw Error('Finance legacy write returned success, but its permit receipt is unconfirmed. Do not retry.');}
  return response;
 };
}
