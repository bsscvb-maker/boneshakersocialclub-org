// Draft integration of the existing portal's exact Sheets-shaped Events API.
// The server decides authority. Non-Events modules keep their original routes.
import {createEventsCutoverClient,EVENTS_CUTOVER_TABS} from './events-cutover-client.mjs';
const widths={'Club Events':'H','Volunteer Assignments':'J','Event Checklist':'H'};
const fail=m=>{throw Error(m);};
export function isEventRange(range){
 return typeof range==='string'&&EVENTS_CUTOVER_TABS.some(t=>range.startsWith("'"+t+"'!")||range.startsWith(t+'!'));
}
function parse(range,{append=false}={}){
 if(!isEventRange(range))return null;
 const match=/^'?([^'!]+)'?!A(\d*):([A-Z]+)(\d*)$/.exec(range);
 if(!match||widths[match[1]]!==match[3])fail('Unsupported Events spreadsheet range.');
 const [,tab,a,,b]=match;
 if(append){if(a||b)fail('Invalid Events append range.');return {tab,append:true};}
 const start=Number(a),end=Number(b);
 if(a==='1'&&b==='2000')return {tab,full:true};
 if(start>=2&&start===end&&start<=2000)return {tab,row:start};
 fail('Unsupported Events spreadsheet row range.');
}
export function isEventWrite(url,book){
 try{const u=new URL(url);if(u.origin!=='https://sheets.googleapis.com'||!u.pathname.startsWith('/v4/spreadsheets/'+book+'/values/'))return false;
 return isEventRange(decodeURIComponent(u.pathname.split('/values/')[1]));
 }catch{return false}
}
function parseWrite(url,book,options){
 if(!isEventWrite(url,book))return null;
 const u=new URL(url),tail=decodeURIComponent(u.pathname.split('/values/')[1]),append=tail.endsWith(':append');
 const p=parse(append?tail.slice(0,-7):tail,{append});
 if(!p||(append?options?.method!=='POST':options?.method!=='PUT'||!p.row))fail('Invalid Events write request.');
 if(u.searchParams.get('valueInputOption')!=='RAW')fail('Unsupported Events write mode.');
 let body;try{body=JSON.parse(options.body)}catch{fail('Invalid Events write body.');}
 if(body?.majorDimension!=='ROWS'||!Array.isArray(body.values)||body.values.length!==1||!Array.isArray(body.values[0]))fail('Only one Events record may be saved.');
 return {...p,values:body.values[0]};
}
export function createEventsCutoverWiring({book,request,legacyRead,legacyBatch,legacyWrite,audit,uuid}){
 if(!book||typeof audit!=='function')fail('Events wiring not configured.');
 const loaded=new Map();
 const client=createEventsCutoverClient({request,uuid,
  legacyRead:tab=>legacyRead("'"+tab+"'!A1:"+widths[tab]+"2000",book),
  legacySave:(_tab,{legacyContext})=>{if(!legacyContext)fail('Legacy write context missing.');return legacyWrite(...legacyContext);}
 });
 async function eventRead(range,expectedSource=null){
  const p=parse(range),rows=await client.load(p.tab,{expectedSource});
  loaded.set(p.tab,{rows,source:client.source()});
  return p.full?rows:(rows[p.row-1]?[rows[p.row-1].slice()]:[]);
 }
 async function read(range,spreadsheet,...options){
  if(spreadsheet!==book||!isEventRange(range))return legacyRead(range,spreadsheet,...options);
  return eventRead(range);
 }
 async function batch(ranges,spreadsheet){
  if(spreadsheet!==book||!ranges.some(isEventRange))return legacyBatch(ranges,spreadsheet);
  // Reassemble in original order and use the original batch for unrelated tabs.
  // Only Events tabs route to their dedicated service.
  const authority=(await client.status()).source;
  const out=Array(ranges.length),others=[];
  ranges.forEach((r,i)=>{if(!isEventRange(r))others.push({r,i});});
  if(others.length){
   const v=await legacyBatch(others.map(x=>x.r),spreadsheet);
   if(!Array.isArray(v)||v.length!==others.length)fail('Incomplete non-Events batch response.');
   others.forEach((x,j)=>out[x.i]=v[j]);
  }
  // Serial requests avoid exhausting the exclusive server lock.
  for(let i=0;i<ranges.length;i++)if(isEventRange(ranges[i]))out[i]=await eventRead(ranges[i],authority);
  return out;
 }
 async function write(url,options,...details){
  const p=parseWrite(url,book,options);
  if(!p)return legacyWrite(url,options,...details);
  const loadedTab=loaded.get(p.tab);if(!loadedTab)fail('Load Events before saving.');
  const original=p.append?null:loadedTab.rows[p.row-1];
  if(!p.append&&(!original||original[0]!==p.values[0]))fail('Events row changed. Refresh and reopen.');
  const response=await client.save(p.tab,{original,row:p.values,legacyContext:[url,options,...details],expectedSource:loadedTab.source});
  // Legacy writes already audit through the original portal method.
  // Firestore returns a row array; broker persisted its private checkpoint.
  if(Array.isArray(response)){
   // Audit failure must not trigger an automatic second mutation.
   try{audit(...details);}catch{}
   return {source:'firestore',values:[response]};
  }
  return response;
 }
 return {read,batch,write,clear(){loaded.clear();client.clear();}};
}
