// Offline, uninstalled contract for Bike Nights source reconciliation and edits.
// No live transport, credentials, source switch or Firebase requests.
import {deriveBikeNightViews} from './bike-night-views.mjs';
const ROOT='projects/bssc-members-portal/databases/(default)/documents/bikeNights/';
const KEYS=['club','dateLocal','dateSerial','timeText','location','visited','planToAttend','schemaVersion'];
const MILLIS=86400000, EPOCH=25569;
// Existing spreadsheet editor supports 219 data rows per annual sheet. The
// global stable registry retains up to ten annual sheets without deleting history.
export const BIKE_YEAR_CAP=219, BIKE_REGISTRY_CAP=2190;
const fail=m=>{throw Error(m)};
const idOk=id=>typeof id==='string'&&/^bn_[0-9a-f]{32}$/.test(id);
const revOk=r=>typeof r==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(r)&&Number.isFinite(Date.parse(r));
const dayOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const flagOk=x=>x===null||typeof x==='boolean';
function validate(r){
 if(!r||Object.keys(r).length!==KEYS.length||KEYS.some(k=>!Object.hasOwn(r,k))||r.schemaVersion!==1||!dayOk(r.dateLocal)||!Number.isSafeInteger(r.dateSerial)||Math.round(Date.parse(r.dateLocal+'T00:00:00Z')/MILLIS)+EPOCH!==r.dateSerial||typeof r.club!=='string'||!r.club.trim()||r.club.length>1000||typeof r.location!=='string'||!r.location.trim()||r.location.length>1000||typeof r.timeText!=='string'||r.timeText.length>1000||!flagOk(r.visited)||!flagOk(r.planToAttend))fail('Invalid Bike Nights record');
 return Object.fromEntries(KEYS.map(k=>[k,r[k]]));
}
const fingerprint=r=>JSON.stringify(validate(r));
const equal=(a,b)=>fingerprint(a)===fingerprint(b);
const docInput=d=>{if(!d||!idOk(d.id)||!revOk(d.revision))fail('Invalid stable ID or revision');return {id:d.id,revision:d.revision,record:validate(d.record)};};
// Establish a private stable order map ONCE, from the actual reconciled
// Firestore IDs plus exact source rows; refuse ambiguous duplicate fingerprints.
// The map must be persisted and verified before source freeze and activation.
export function buildBikeSourceOrder(source,target){
 if(!Array.isArray(source)||!Array.isArray(target)||source.length!==target.length||source.length!==149)fail('Expected exact 149-record Bike Nights baseline');
 const byFingerprint=new Map(),ids=new Set();
 for(const item of target){const d=docInput(item),sig=fingerprint(d.record);if(ids.has(d.id)||byFingerprint.has(sig))fail('Duplicate ID or ambiguous contents');ids.add(d.id);byFingerprint.set(sig,d.id);}
 const order=source.map(r=>{const sig=fingerprint(r),id=byFingerprint.get(sig);if(!id)fail('Source and target differ');byFingerprint.delete(sig);return id;});
 if(byFingerprint.size)fail('Source and target differ');return order;
}
export function orderBikeDocuments(target,order){
 if(!Array.isArray(target)||!Array.isArray(order)||order.length!==target.length||order.length>BIKE_REGISTRY_CAP||new Set(order).size!==order.length||order.some(id=>!idOk(id)))fail('Invalid or incomplete private stable order');
 const docs=target.map(docInput),byId=new Map(docs.map(d=>[d.id,d]));if(byId.size!==docs.length)fail('Duplicate stable ID');
 return order.map(id=>{if(!byId.has(id))fail('Unknown or missing Firestore document');return byId.get(id);});
}
// Roles mirror existing scoped Bike Nights tab grants. For the existing
// direct-Sheets path only, require verified underlying file access as well.
// Never assume a missing/empty permission list is an administrator.
export function bikeRights(identity,direct){
 const deny={dashboard:{read:false,write:false},scorecard:{read:false,write:false},raw:{read:false,write:false}};
 if(!identity||typeof identity.email!=='string'||!identity.email||typeof identity.isAdmin!=='boolean'||!identity.permissions||typeof identity.permissions!=='object'||Array.isArray(identity.permissions))return deny;
 const p=identity.permissions,read=x=>x==='read'||x==='write',directRead=['read','write','owner'].includes(direct),directWrite=['write','owner'].includes(direct),scoped=Object.hasOwn(p,'bikenights');
 const unrestricted=Object.keys(p).length===0;
 const presidentDirect=identity.email==='president@boneshakerssocialclub.com'&&p.bikenights==='write'&&['dashboard','scorecard','raw'].every(tab=>(p['bikenights/'+tab]??p.bikenights)==='write');
 // Restricted broker routes already enforce configured parent+child levels
 // independently of direct workbook sharing. Preserve those grants exactly.
 return Object.fromEntries(['dashboard','scorecard','raw'].map(tab=>{
 const level=p['bikenights/'+tab]??p.bikenights;
 const allowedRead=identity.isAdmin||presidentDirect?directRead:scoped?read(p.bikenights)&&read(level):unrestricted&&directRead;
 const allowedWrite=identity.isAdmin||presidentDirect?directWrite:scoped?p.bikenights==='write'&&level==='write':false;
 return [tab,{read:allowedRead,write:tab==='raw'&&allowedRead&&allowedWrite}];
 }));
}
function dateValue(v){
 if(Number.isSafeInteger(v)){
  const d=new Date((v-EPOCH)*MILLIS);if(!Number.isFinite(+d))fail('Invalid date');
  v=d.toISOString().slice(0,10);
 }
 if(typeof v==='string'&&/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)){
  const [m,d,y]=v.split('/');v=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
 }
 if(!dayOk(v))fail('Invalid date');return {dateLocal:v,dateSerial:Math.round(Date.parse(v+'T00:00:00Z')/MILLIS)+EPOCH};
}
const typed=v=>v===null?{nullValue:null}:Number.isSafeInteger(v)?{integerValue:String(v)}:typeof v==='boolean'?{booleanValue:v}:{stringValue:v};
export function planBikeRawEdit({current,id,expectedRevision,column,value,rights}){
 const d=docInput(current);
 if(!rights?.raw?.write||!rights.raw.read)fail('Bike Nights write restricted');
 if(d.id!==id||d.revision!==expectedRevision)fail('Record changed; refresh and reopen');
 let patch;
 if(column===2)patch=dateValue(value);
 else if([1,3,6].includes(column)){if(typeof value!=='string'||value.length>1000)fail('Invalid text');patch={[{1:'club',3:'timeText',6:'location'}[column]]:value};}
 else if([7,8].includes(column)){if(!flagOk(value))fail('Use true, false or blank explicitly');patch={[column===7?'visited':'planToAttend']:value};}
 else fail('Computed month/day and other columns are read-only');
 const next=validate({...d.record,...patch}),mask=Object.keys(patch).filter(k=>next[k]!==d.record[k]);
 if(!mask.length)fail('No state change');
 return {previous:d,after:next,write:{update:{name:ROOT+id,fields:Object.fromEntries(mask.map(k=>[k,typed(next[k])]))},updateMask:{fieldPaths:mask},currentDocument:{updateTime:d.revision}},reservation:{reads:3,writes:1,deletes:0,storage:65536,egress:1048576}};
}
export function verifyBikeRawEdit(plan,receipt,saved){
 const d=docInput(saved);
 if(!Array.isArray(receipt?.writeResults)||receipt.writeResults.length!==1||receipt.writeResults[0].updateTime!==d.revision||d.id!==plan.previous.id||d.revision===plan.previous.revision||!equal(d.record,plan.after))fail('HOLD: write outcome requires reconciliation');
 return d;
}

export function bikeYearSelection({documents,order,today,year=null}){
 if(!dayOk(today))fail('Invalid Bike Nights clock');
 const ordered=orderBikeDocuments(documents,order),current=today.slice(0,4);
 const available=new Set([current,...ordered.map(d=>d.record.dateLocal.slice(0,4))]);
 const selected=year??current;
 if(typeof selected!=='string'||!/^20[0-9]{2}$/.test(selected)||!available.has(selected)&&selected!==String(Number(current)+1))fail('Unknown Bike Nights year');
 available.add(String(Number(current)+1));
 const docs=ordered.filter(d=>d.record.dateLocal.startsWith(selected+'-'));
 if(docs.length>BIKE_YEAR_CAP)fail('Annual Bike Nights list exceeds portal capacity');
 // Historical scorecards use year-end; next-year planning uses Jan 1.
 const asOf=selected===current?today:selected<current?selected+'-12-31':selected+'-01-01';
 return {year:selected,availableYears:[...available].sort().reverse(),asOf,documents:docs};
}
export function planBikeCreate({requestId,record,rights,documents,order,today,year=null}){
 if(!rights?.raw?.read||!rights.raw.write)fail('Bike Nights create restricted');
 if(typeof requestId!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(requestId))fail('Invalid Bike Nights create request');
 const id='bn_'+requestId.replace(/-/g,'').toLowerCase();
 const selection=bikeYearSelection({documents,order,today,year});
 if(order.length>=BIKE_REGISTRY_CAP||selection.documents.length>=BIKE_YEAR_CAP)fail('Bike Nights capacity reached');
 const after=validate(record);
 if(after.dateLocal.slice(0,4)!==selection.year||order.includes(id)||selection.documents.some(d=>equal(d.record,after)))fail('Duplicate or wrong-year Bike Nights record');
 const fields=Object.fromEntries(KEYS.map(k=>[k,typed(after[k])]));
 return {id,previous:null,after,write:{update:{name:ROOT+id,fields},currentDocument:{exists:false}},reservation:{reads:2,writes:1,deletes:0,storage:65536,egress:1048576},nextOrder:[...order,id]};
}
export function verifyBikeCreate(plan,receipt,saved){
 const d=docInput(saved);
 if(!Array.isArray(receipt?.writeResults)||receipt.writeResults.length!==1||receipt.writeResults[0].updateTime!==d.revision||d.id!==plan.id||!equal(d.record,plan.after))fail('HOLD: create outcome requires reconciliation');
 return d;
}

// Existing scope-specific response: summary-only users cannot recover full
// raw records or hidden metadata from a service response.
export function renderBikeTab({documents,order,tab,rights,today,formatted=true}){
 if(!['dashboard','scorecard','raw'].includes(tab)||!rights?.[tab]?.read)fail('Bike Nights tab access restricted');
 const docs=orderBikeDocuments(documents,order),views=deriveBikeNightViews(docs.map(d=>d.record),{today,formatted});
 return tab==='raw'?{tab,values:views.raw,records:docs.map(d=>({id:d.id,revision:d.revision}))}:{tab,values:views[tab]};
}
