// Candidate browser adapter for the existing authenticated broker.
// The server determines source authority; no client flag grants production access.
const TABS=['dashboard','scorecard','raw'];
const idOk=x=>typeof x==='string'&&/^bn_[0-9a-f]{32}$/.test(x);
const revisionOk=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const fail=m=>{throw Error(m)};
const HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
export function createBikeNightCutoverClient({request,uuid=()=>crypto.randomUUID()}){
 if(typeof request!=='function')fail('Bike Nights service unavailable.');
 let selected=null,rights=null,rawRows=null,selectedYear=null;
 function clear(){selected=null;rights=null;rawRows=null;selectedYear=null;}
 async function status(){
  const r=await request('portalBikeCutoverStatus');
  if(!r?.ok||!['sheets','firestore','hold'].includes(r.source)||!TABS.every(t=>typeof r.rights?.[t]?.read==='boolean'&&typeof r.rights[t].write==='boolean')||!TABS.some(t=>r.rights[t].read))fail('Cannot verify Bike Nights source authority.');
  if(r.source==='hold'){clear();fail('Bike Nights temporarily on hold; no spreadsheet fallback.');}
  if(selected!==r.source){rawRows=null;selectedYear=null;}
  selected=r.source;rights=r.rights;return r;
 }
 async function load(year=null){
  const s=await status();
  if(s.source==='sheets')return {source:s.source,rights};
  rawRows=null;
  const tabs=TABS.filter(t=>rights[t].read),list=await request('portalBikeCutoverList',{tabs,...(year===null?{}:{year})});
  if(!list?.ok||list.source!=='firestore'||!list.views||Object.keys(list.views).length!==tabs.length||!tabs.every(t=>Object.hasOwn(list.views,t)&&Array.isArray(list.views[t].values)&&list.views[t].values.every(row=>Array.isArray(row)&&row.every(v=>typeof v==='string'||typeof v==='number'||typeof v==='boolean'))))fail('Bike Nights list unavailable; no spreadsheet fallback.');
  if(typeof list.year!=='string'||!/^20[0-9]{2}$/.test(list.year)||year!==null&&list.year!==year||!Array.isArray(list.availableYears)||!list.availableYears.includes(list.year)||new Set(list.availableYears).size!==list.availableYears.length||!list.availableYears.every(y=>typeof y==='string'&&/^20[0-9]{2}$/.test(y)))fail('Invalid Bike Nights year mapping.');
  for(const tab of tabs){
   const v=list.views[tab];if(tab!=='raw'&&Object.keys(v).length!==1)fail('Unexpected summary metadata.');
   if(tab==='raw'){
    if(!Array.isArray(v.records)||v.records.length>219||v.values.length!==v.records.length+1||JSON.stringify(v.values[0])!==JSON.stringify(HEADER)||!v.records.every(d=>idOk(d?.id)&&revisionOk(d.revision))||new Set(v.records.map(d=>d.id)).size!==v.records.length)fail('Bike Nights raw record mapping unavailable.');
    rawRows=v.records.map(d=>({id:d.id,revision:d.revision}));
   }
  }
  selectedYear=list.year;return {source:'firestore',rights,year:list.year,availableYears:list.availableYears,views:list.views};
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
 async function create({club,dateLocal,timeText='',location,visited=null,planToAttend=null}){
  const opened=selected,year=selectedYear;
  if(opened!=='firestore'||typeof year!=='string'||rawRows===null)fail('Open current Firebase Bike Nights data before adding.');
  const s=await status();
  if(s.source!==opened||selectedYear!==year)fail('Bike Nights source changed. Refresh and reopen.');
  if(!rights.raw.read||!rights.raw.write)fail('Bike Nights write restricted.');
  if(typeof dateLocal!=='string'||!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(dateLocal)||dateLocal.slice(0,4)!==year||!Number.isFinite(Date.parse(dateLocal+'T00:00:00Z'))||new Date(dateLocal+'T00:00:00Z').toISOString().slice(0,10)!==dateLocal)fail('Select a valid date in the displayed year.');
  if(typeof club!=='string'||!club.trim()||club.length>1000||typeof location!=='string'||!location.trim()||location.length>1000||typeof timeText!=='string'||timeText.length>1000||![true,false,null].includes(visited)||![true,false,null].includes(planToAttend))fail('Enter valid club, time, location and attendance flags.');
  const record={club,dateLocal,dateSerial:Math.round(Date.parse(dateLocal+'T00:00:00Z')/86400000)+25569,timeText,location,visited,planToAttend,schemaVersion:1};
  const requestId=uuid(),id='bn_'+requestId.replace(/-/g,'').toLowerCase();
  const result=await request('portalBikeCutoverCreate',{record,requestId,year});
  if(!result?.ok||result.source!=='firestore'||result.year!==year||result.record?.id!==id||!revisionOk(result.record.revision)||!result.record.record||Object.keys(result.record.record).length!==Object.keys(record).length||Object.keys(record).some(k=>result.record.record[k]!==record[k]))fail('Create outcome uncertain. Refresh rather than retry.');
  // Never assign a row number until the fresh stable registry/list readback.
  rawRows=null;
  return {source:'firestore',record:result.record,year};
 }
 return {load,save,create,clear};
}
