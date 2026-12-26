// Candidate browser adapter for the existing authenticated broker.
// The server determines source authority; no client flag grants production access.
const TABS=['dashboard','scorecard','raw'];
const idOk=x=>typeof x==='string'&&/^bn_[0-9a-f]{32}$/.test(x);
const revisionOk=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const fail=m=>{throw Error(m)};
const HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
export function createBikeNightCutoverClient({request,uuid=()=>crypto.randomUUID()}){
 if(typeof request!=='function')fail('Bike Nights service unavailable.');
 let selected=null,rights=null,rawRows=null;
 function clear(){selected=null;rights=null;rawRows=null}
 async function status(){
  const r=await request('portalBikeCutoverStatus');
  if(!r?.ok||!['sheets','firestore','hold'].includes(r.source)||!TABS.every(t=>typeof r.rights?.[t]?.read==='boolean'&&typeof r.rights[t].write==='boolean')||!TABS.some(t=>r.rights[t].read))fail('Cannot verify Bike Nights source authority.');
  if(r.source==='hold'){clear();fail('Bike Nights temporarily on hold; no spreadsheet fallback.');}
  if(selected!==r.source)rawRows=null;
  selected=r.source;rights=r.rights;return r;
 }
 async function load(){
  const s=await status();
  if(s.source==='sheets')return {source:s.source,rights};
  rawRows=null;
  const tabs=TABS.filter(t=>rights[t].read),list=await request('portalBikeCutoverList',{tabs});
  if(!list?.ok||list.source!=='firestore'||!list.views||Object.keys(list.views).length!==tabs.length||!tabs.every(t=>Object.hasOwn(list.views,t)&&Array.isArray(list.views[t].values)&&list.views[t].values.every(row=>Array.isArray(row)&&row.every(v=>typeof v==='string'||typeof v==='number'||typeof v==='boolean'))))fail('Bike Nights list unavailable; no spreadsheet fallback.');
  for(const tab of tabs){
   const v=list.views[tab];if(tab!=='raw'&&Object.keys(v).length!==1)fail('Unexpected summary metadata.');
   if(tab==='raw'){
    if(!Array.isArray(v.records)||v.records.length!==149||v.values.length!==150||JSON.stringify(v.values[0])!==JSON.stringify(HEADER)||!v.records.every(d=>idOk(d?.id)&&revisionOk(d.revision))||new Set(v.records.map(d=>d.id)).size!==149)fail('Bike Nights raw record mapping unavailable.');
    rawRows=v.records.map(d=>({id:d.id,revision:d.revision}));
   }
  }
  return {source:'firestore',rights,views:list.views};
 }
 async function save({rowNumber,column,value}){
  const opened=selected;
  if(!opened)fail('Open current Bike Nights data before editing.');
  const s=await status();
  if(opened!==s.source)fail('Bike Nights source changed. Refresh and reopen.');
  if(!rights.raw.read||!rights.raw.write)fail('Bike Nights write restricted.');
  if(s.source==='sheets')return {source:'sheets'}; // explicit authority, never error fallback
  const row=Number.isSafeInteger(rowNumber)&&rowNumber>=2?rawRows?.[rowNumber-2]:null;
  if(!row||![1,2,3,6,7,8].includes(column))fail('Invalid or stale Bike Nights row.');
  if([7,8].includes(column)){
   if(value==='TRUE')value=true;else if(value==='FALSE')value=false;else if(value===''||value==null)value=null;
   if(value!==null&&typeof value!=='boolean')fail('Invalid Bike Nights attendance flag.');
  }
  const result=await request('portalBikeCutoverSave',{id:row.id,expectedRevision:row.revision,column,value,requestId:uuid()});
  if(!result?.ok||result.source!=='firestore'||result.record?.id!==row.id||!revisionOk(result.record.revision)||result.record.revision===row.revision)fail('Bike Nights save outcome uncertain. Refresh rather than retry.');
  // New revision belongs to the same stable ID, no row-number write in Firebase.
  row.revision=result.record.revision;return {source:'firestore',record:result.record};
 }
 return {load,save,clear};
}
