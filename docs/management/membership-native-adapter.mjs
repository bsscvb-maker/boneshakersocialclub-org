// Membership OneRoad staged contract. No live activation or credential handling.
const MAX_ROWS=2500, MAX_COLS=100;
const COL=/^[A-Z]{1,3}$/;
const sheets=Object.freeze(['2005','2012','2013','2014','2015','2016','2019','2021','2022','2023','2024','2025','2026','2027','2025 - Non Renewal','2026 - Non Renewal','Dues Payments','2027 Back Patch Transition','Renewal Decisions','Charter','Honorary','Lifer','Officer List','Past Presidents']);
const known=new Set(sheets);
const editable=new Set(['2026','2027','Charter','Honorary','Lifer','Officer List','Past Presidents']);
const blank=v=>v===null||v===undefined||v==='';
const safeCell=v=>v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v));
function column(s){if(!COL.test(s))throw Error('Invalid Membership column');let n=0;for(const c of s)n=n*26+c.charCodeAt(0)-64;return n-1;}
export function parseMembershipNativeRange(input){
 const rowRange=/^'([^']+)'!(\d+):(\d+)$/.exec(String(input));
 if(rowRange&&known.has(rowRange[1])){
  const first=Number(rowRange[2]),last=Number(rowRange[3]);
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last<first||last>MAX_ROWS)throw Error('Membership range outside verified bounds');
  return {sheet:rowRange[1],start:0,end:MAX_COLS-1,first,last};
 }
 const m=/^'([^']+)'!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(String(input));
 if(!m||!known.has(m[1]))return null;
 const start=column(m[2]),end=column(m[4]||m[2]),first=Number(m[3]||1),last=m[4]?Number(m[5]||MAX_ROWS):first;
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last<first||last>MAX_ROWS||start<0||end<start||end>=MAX_COLS)throw Error('Membership range outside verified bounds');
 return {sheet:m[1],start,end,first,last};
}
export function verifyMembershipNativeView(view,sheet){
 if(!known.has(sheet)||view?.source!=='firestore'||view.sheet!==sheet||typeof view.revision!=='string'||!view.revision)throw Error('Membership source not verified');
 const {header,records}=view;
 if(!Array.isArray(header)||!header.length||header.length>MAX_COLS||!header.every(safeCell)||!Array.isArray(records)||records.length>=MAX_ROWS)throw Error('Membership native layout incomplete');
 const rows=new Set(),keys=new Set();
 for(const r of records){
  if(!r||typeof r.key!=='string'||!r.key||keys.has(r.key)||!Number.isSafeInteger(r.row)||r.row<2||r.row>MAX_ROWS||rows.has(r.row)||!Array.isArray(r.cells)||r.cells.length!==header.length||!r.cells.every(safeCell)||typeof r.revision!=='string'||!r.revision)throw Error('Invalid or duplicate Membership row');
  if(r.formulas!=null&&(!Array.isArray(r.formulas)||r.formulas.length!==header.length||!r.formulas.every(v=>typeof v==='string')))throw Error('Invalid Membership formula metadata');
  rows.add(r.row);keys.add(r.key);
 }
 if(view.lastRow!==undefined&&(!Number.isSafeInteger(view.lastRow)||view.lastRow<1||view.lastRow>MAX_ROWS||[...rows].some(n=>n>view.lastRow)))throw Error('Invalid Membership row boundary');
 for(const name of ['writableColumns','overrideColumns'])if(view[name]!==undefined&&(!Array.isArray(view[name])||new Set(view[name]).size!==view[name].length||view[name].some(n=>!Number.isSafeInteger(n)||n<0||n>=header.length)))throw Error('Invalid Membership writable layout');
 if((view.overrideColumns||[]).some(n=>!(view.writableColumns||[]).includes(n)))throw Error('Membership override outside writable layout');
 return view;
}
export function membershipNativeRead(view,range,render='FORMATTED_VALUE'){
 const p=parseMembershipNativeRange(range);if(!p)throw Error('Unsupported Membership range');verifyMembershipNativeView(view,p.sheet);
 if(!['FORMATTED_VALUE','UNFORMATTED_VALUE','FORMULA'].includes(render))throw Error('Membership render mode unsupported');
 const byRow=new Map(view.records.map(r=>[r.row,r])),last=Math.min(p.last,view.lastRow??Math.max(1,...byRow.keys())),out=[];
 for(let row=p.first;row<=last;row++){
  const record=byRow.get(row),values=row===1?view.header:record?.cells||[],formulas=record?.formulas||[];
  const selected=[];
  for(let i=p.start;i<=p.end;i++){const raw=render==='FORMULA'&&formulas[i]?formulas[i]:values[i];selected.push(blank(raw)?'':render==='FORMATTED_VALUE'?String(raw):raw);}
  while(selected.length&&selected[selected.length-1]==='')selected.pop();out.push(selected);
 }
 while(out.length&&!out[out.length-1].length)out.pop();return out;
}
export function membershipNativeUpdates(view,updates){
 const sheet=view?.sheet;verifyMembershipNativeView(view,sheet);
 if(!editable.has(sheet)||!Array.isArray(updates)||!updates.length||updates.length>100)throw Error('Membership section is read-only or updates invalid');
 const byRow=new Map(view.records.map(r=>[r.row,r])),changed=new Map(),allowed=new Set(view.writableColumns||[]),seen=new Set();
 for(const u of updates){
  const p=parseMembershipNativeRange(u.range);if(!p||p.sheet!==sheet||p.first<2||p.first!==p.last||p.start!==p.end||!allowed.has(p.start)||!safeCell(u.value))throw Error('Membership update outside approved columns');
  const cell=p.first+':'+p.start;if(seen.has(cell))throw Error('Duplicate Membership update');seen.add(cell);
  const old=byRow.get(p.first);if(!old||old.formulas?.[p.start])throw Error('Membership row missing or formula protected');
  const m=changed.get(old.key)||{key:old.key,row:old.row,expectedRevision:old.revision,cells:old.cells.slice()};m.cells[p.start]=u.value??'';changed.set(old.key,m);
 }
 return {sheet,expectedRevision:view.revision,mutations:[...changed.values()]};
}

// A roster edit is a literal value, with only the approved manual-override marker.
// No Sheets header or appendDimension writes are necessary for a native 39-column roster.
export const membershipManualOverride=value=>'=IF(TRUE,"'+String(value).replace(/"/g,'""')+'","BSSC roster manual override")';
export function membershipNativeRosterEdits(view,edits,originalRows){
 verifyMembershipNativeView(view,'2027');
 if(view.header.length!==39||!Array.isArray(edits)||!edits.length||edits.length>100||!Array.isArray(originalRows))throw Error('Invalid native 2027 roster edit');
 const byRow=new Map(view.records.map(r=>[r.row,r])),allowed=new Set(view.writableColumns||[]),override=new Set(view.overrideColumns||[]),changed=new Map(),seen=new Set();
 const current=membershipNativeRead(view,"'2027'!1:2500",'FORMULA');
 for(const {row,column,value} of edits){
  const old=byRow.get(row),cell=row+':'+column;
  if(!old||!Number.isSafeInteger(column)||!allowed.has(column)||typeof value!=='string'||value.length>10000||seen.has(cell))throw Error('Invalid or duplicate native roster edit');
  if(JSON.stringify(current[row-1])!==JSON.stringify(originalRows[row-1]))throw Error('Roster changed, reopen it before editing');
  if(value.startsWith('='))throw Error('Roster value must be literal');
  const priorFormula=old.formulas?.[column];
  if(priorFormula&&!override.has(column)&&priorFormula!=='=IF(TRUE,"","BSSC roster gray")')throw Error('Roster formula is protected');
  seen.add(cell);
  const change=changed.get(old.key)||{key:old.key,row,expectedRevision:old.revision,cells:old.cells.slice(),editColumns:[],manualOverrides:[]};
  change.cells[column]=value;change.editColumns.push(column);
  if(override.has(column))change.manualOverrides.push(column);
  changed.set(old.key,change);
 }
 return {sheet:'2027',expectedRevision:view.revision,mutations:[...changed.values()]};
}

export function createMembershipNativeBridge({request,legacyRead,legacyWrite,getSession}){
 let owner=null,generation=0;const views=new Map(),inflight=new Map(),nativeAuthority=new Set(),sheetEpoch=new Map(),mutating=new Set();
 const epoch=sheet=>sheetEpoch.get(sheet)||0;
 function reset(){generation++;views.clear();inflight.clear();nativeAuthority.clear();sheetEpoch.clear();mutating.clear();owner=null;}
 function session(){const current=getSession();if(!current){reset();throw Error('Sign in to Membership');}if(owner!==current){reset();owner=current;}return {current,generation};}
 function checkSession(ctx){if(getSession()!==ctx.current||generation!==ctx.generation)throw Error('Membership sign-in changed; refresh');}
 async function call(action,data,ctx){checkSession(ctx);const r=await request(action,data);checkSession(ctx);return r;}
 async function status(sheet,ctx){
  const r=await call('portalMembershipNativeStatus',{sheet},ctx);checkSession(ctx);
  if(r?.sparkOnly!==true||!['sheets','firestore'].includes(r.source))throw Error('Membership source could not be verified');
  if(r.source==='sheets'){
   if(nativeAuthority.has(sheet))throw Error('Membership authority changed unexpectedly; refresh and verify before continuing');
   views.delete(sheet);
  }else nativeAuthority.add(sheet);
  return r.source;
 }
 function checkRead(sheet,ctx,version){checkSession(ctx);if(epoch(sheet)!==version||mutating.has(sheet))throw Error('Membership changed during read; refresh');}
 async function readView(sheet,ctx){
  if(mutating.has(sheet))throw Error('Membership save in progress; refresh after confirmation');
  const key=sheet,existing=inflight.get(key),version=epoch(sheet);
  if(existing)return existing;
  const pending=(async()=>{
   const authority=await status(sheet,ctx);checkRead(sheet,ctx,version);
   if(authority==='sheets')return null;
   const view=verifyMembershipNativeView(await call('portalMembershipNativeRead',{sheet,render:'FORMATTED_VALUE'},ctx),sheet);
   checkRead(sheet,ctx,version);views.set(sheet,view);return view;
  })();
  inflight.set(key,pending);
  try{return await pending;}finally{if(inflight.get(key)===pending)inflight.delete(key);}
 }
 async function mutate(sheet,plan,ctx,editedColumns){
  checkSession(ctx);
  if(mutating.has(sheet))throw Error('Membership save in progress; refresh after confirmation');
  mutating.add(sheet);sheetEpoch.set(sheet,epoch(sheet)+1);views.delete(sheet);inflight.delete(sheet);
  try{
   const result=await call('portalMembershipNativeMutate',plan,ctx);checkSession(ctx);
   if(!Number.isSafeInteger(result?.verifiedWrites)||result.verifiedWrites!==plan.mutations.length)throw Error('Membership write not verified; refresh before retry');
   const verified=verifyMembershipNativeView(result,sheet),returned=new Map(verified.records.map(r=>[r.key,r]));
   for(const m of plan.mutations){
    const row=returned.get(m.key),columns=editedColumns.get(m.row);
    if(!row||row.row!==m.row||!columns?.length||columns.some(i=>String(row.cells[i]??'')!==String(m.cells[i]??'')))throw Error('Membership write readback mismatch; refresh before retry');
   }
   views.set(sheet,verified);
   return {source:'firestore',verifiedWrites:result.verifiedWrites};
  }finally{
   // Never leave a possibly stale view available after an uncertain write.
   // A different signed-in session owns its own cache and pending work.
   if(generation===ctx.generation)mutating.delete(sheet);
  }
 }
 return {
  async read(range,render='FORMATTED_VALUE'){
   const p=parseMembershipNativeRange(range);if(!p)return legacyRead(range,render);
   const ctx=session(),version=epoch(p.sheet),view=await readView(p.sheet,ctx);checkRead(p.sheet,ctx,version);
   if(!view){const result=await legacyRead(range,render);checkRead(p.sheet,ctx,version);if(nativeAuthority.has(p.sheet))throw Error('Membership authority changed during read; refresh');return result;}
   return membershipNativeRead(view,range,render);
  },
  async update(updates){
   if(!Array.isArray(updates)||!updates.length)throw Error('Missing Membership updates');
   const parsed=updates.map(u=>parseMembershipNativeRange(u.range));
   if(parsed.every(p=>!p))return legacyWrite(updates);
   if(parsed.some(p=>!p||p.sheet!==parsed[0]?.sheet))throw Error('Mixed Membership update scope');
   const sheet=parsed[0].sheet,ctx=session();
   const authority=await status(sheet,ctx);checkSession(ctx);if(authority==='sheets')return legacyWrite(updates);
   const view=views.get(sheet);if(!view)throw Error('Refresh Membership before saving');
   const plan=membershipNativeUpdates(view,updates),columns=new Map();
   for(const p of parsed){if(!columns.has(p.first))columns.set(p.first,[]);columns.get(p.first).push(p.start);}
   return mutate(sheet,plan,ctx,columns);
  },
  async saveRoster(edits,originalRows,legacySave){
   const ctx=session(),authority=await status('2027',ctx);checkSession(ctx);if(authority==='sheets')return legacySave(edits,originalRows);
   const view=views.get('2027');if(!view)throw Error('Refresh Membership before saving');
   const plan=membershipNativeRosterEdits(view,edits,originalRows);
   return mutate('2027',plan,ctx,new Map(plan.mutations.map(m=>[m.row,m.editColumns])));
  },
  clear(){reset();}
 };
}
