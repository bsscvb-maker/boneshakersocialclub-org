// Live provider adapter; compatible with the portal's existing Sheets-shaped reads/writes.
// Never silently fall back after source authority is Firestore.
const tabs=['DashBoard','Ticket Control Ledger','Tracking Tab','Finance Sync','Purchase Budget'];
const parse=range=>{const m=String(range).match(/^(?:'([^']+)'|([^!]+))!([A-Z]{1,2})(\d+)?(?::([A-Z]{1,2})(\d+)?)?$/);const tab=m?.[1]??m?.[2];if(!m||!tabs.includes(tab))return null;return {tab,range,start:Number(m[4]||1),end:m[5]?Number(m[6]||1000):Number(m[4]||1),firstCol:m[3],lastCol:m[5]??m[3]};};
export const isBftOperationalRange=range=>!!parse(range);
const col=s=>s.split('').reduce((a,c)=>a*26+c.charCodeAt(0)-64,0);
const fail=m=>{throw Error(m)};
export function parseBftOperationalMutation(url,options,book){
 let u;try{u=new URL(url);}catch{return null;}
 const root='/v4/spreadsheets/'+book+'/values';
 if(u.origin!=='https://sheets.googleapis.com'||!(u.pathname.startsWith(root+'/')||u.pathname===root+':batchUpdate'))return null;
 let body;try{body=JSON.parse(options?.body);}catch{fail('Invalid BFT write.');}
 const method=String(options?.method||'GET').toUpperCase();
 if(u.pathname===root+':batchUpdate'){
  if(method!=='POST'||body.valueInputOption!=='USER_ENTERED'||!Array.isArray(body.data)||!body.data.length)fail('Invalid BFT batch.');
  const parsed=body.data.map(x=>({p:parse(x.range),x}));if(parsed.every(x=>!x.p))return null;if(parsed.some(x=>!x.p))fail('BFT updates cannot mix providers.');
  const tab=parsed[0].p.tab,patches=parsed.map(({p,x})=>{if(p.tab!==tab||p.start!==p.end||p.firstCol!==p.lastCol||x.majorDimension!=='ROWS'||x.values?.length!==1||x.values[0]?.length!==1)fail('Expected one cell per BFT patch.');return {tab,row:p.start,col:col(p.firstCol),value:x.values[0][0]};});
  return {type:'patch',tab,patches};
 }
 const s=decodeURIComponent(u.pathname.slice(root.length+1)),append=s.endsWith(':append'),p=parse(append?s.slice(0,-7):s);
 if(!p)return null;if(body.majorDimension!=='ROWS'||body.values?.length!==1||!Array.isArray(body.values[0]))fail('Invalid BFT write values.');
 if(append){if(method!=='POST'||p.tab!=='Tracking Tab'||p.firstCol!=='A'||p.lastCol!=='V'||body.values[0].length!==22)fail('Only a donation can be appended.');return {type:'create',tab:p.tab,values:body.values[0]};}
 if(method!=='PUT'||p.start!==p.end||p.firstCol!==p.lastCol||body.values[0].length!==1)fail('Expected one BFT cell.');return {type:'patch',tab:p.tab,patches:[{tab:p.tab,row:p.start,col:col(p.firstCol),value:body.values[0][0]}]};
}
export function createBftOperationsCutover({book,request,getSession,legacyRead,legacyBatch,legacyWrite,onAudit=()=>{},onSource=()=>{}}){
 if(typeof request!=='function'||typeof getSession!=='function')fail('BFT connection unavailable.');
 let session,queue=[],scheduled=false,revisionByTab=new Map(),renderedTracking=new Map(),savedWrites=new Map();
 const requireSession=()=>{const token=getSession();if(!token)fail('Sign in to the BSSC portal.');if(session!==token){session=token;revisionByTab.clear();renderedTracking.clear();savedWrites.clear();}return token;};
 const verified=token=>{if(getSession()!==token)fail('Sign-in changed. Reload the portal.');};
 async function status(token){const r=await request('portalBftOpsStatus',{},token);verified(token);if(!r?.ok||!['sheets','firestore'].includes(r.source)||!r.rights||typeof r.rights!=='object')fail('BFT source unavailable. No spreadsheet fallback.');return r;}
 async function flush(){
  const group=queue;queue=[];scheduled=false;if(!group.length)return;
  const token=group[0].token;
  try{
   verified(token);const s=await status(token);
   if(s.source==='sheets'){await Promise.all(group.map(async x=>{try{verified(x.token);x.resolve(await legacyRead(x.range,book,x.option,x.track));onSource(x.tab,'sheets');}catch(e){x.reject(e)}}));return;}
   const byOption=new Map();
   for(const x of group){if(x.token!==token||s.rights[x.tab]?.read!==true){x.reject(Error('BFT access denied.'));continue;}if(!byOption.has(x.option))byOption.set(x.option,[]);byOption.get(x.option).push(x);}
   await Promise.all([...byOption.entries()].map(async([option,items])=>{for(let offset=0;offset<items.length;offset+=6){const chunk=items.slice(offset,offset+6);try{
     const response=await request('portalBftOpsRead',{ranges:chunk.map(x=>x.range),option},token);verified(token);
     if(!response?.ok||response.source!=='firestore'||!/^([a-f0-9]{64})$/.test(response.revision)||!Array.isArray(response.tables)||response.tables.length!==chunk.length)fail('BFT native read could not be verified.');
     chunk.forEach((x,i)=>{try{const table=response.tables[i],p=parse(x.range);if(table.range!==x.range||!Array.isArray(table.values)||table.values.some(r=>!Array.isArray(r)))fail('BFT response schema mismatch.');
       if(x.tab==='Tracking Tab'){
         const ids=table.rowIdentities||{};
         const primary=x.track!==false&&p.start===1&&p.firstCol==='A'&&p.lastCol==='V'&&p.end>=1000;
         if(primary){renderedTracking=new Map(Object.entries(ids).map(([row,key])=>[Number(row),key]));}
         if(p.start===p.end&&p.start>=4&&p.start<=68){const expected=renderedTracking.get(p.start),current=ids[p.start];if(expected&&current!==expected)fail('This finance row moved or changed. Reload BFT before editing.');}
       }
       if(x.track!==false)revisionByTab.set(x.tab,response.revision);onSource(x.tab,'firestore');x.resolve(table.values);
     }catch(e){x.reject(e)}});
    }catch(e){chunk.forEach(x=>x.reject(e));}}}));
  }catch(e){group.forEach(x=>x.reject(e));}
 }
 function read(range,id,option='FORMATTED_VALUE',track=true){const p=parse(range);if(id!==book||!p)return legacyRead(range,id,option,track);const token=requireSession();return new Promise((resolve,reject)=>{queue.push({...p,option,track,token,resolve,reject});if(!scheduled){scheduled=true;queueMicrotask(flush);}});}
 function batch(ranges,id){if(id!==book||!ranges.some(isBftOperationalRange))return legacyBatch(ranges,id);return Promise.all(ranges.map(r=>read(r,id)));}
 async function write(url,options,...audit){const mutation=parseBftOperationalMutation(url,options,book);if(!mutation)return legacyWrite(url,options,...audit);const token=requireSession(),signature=JSON.stringify([url,options?.method,options?.body]);if(savedWrites.has(signature))return savedWrites.get(signature);
  const work=(async()=>{const s=await status(token);if(s.source==='sheets')return legacyWrite(url,options,...audit);if(s.rights[mutation.tab]?.write!==true)fail('This BFT section is read only.');const rev=revisionByTab.get(mutation.tab);if(!rev)fail('Reload the BFT section before editing.');
    if(mutation.type==='patch'&&mutation.tab==='Tracking Tab'&&mutation.patches[0].row<=68){const key=renderedTracking.get(mutation.patches[0].row);if(!key)fail('Reload the finance-linked donation before editing.');mutation.expectedFinanceKey=key;}
    const r=await request('portalBftOpsSave',{mutation,expectedRevision:rev},token);verified(token);if(!r?.ok||r.source!=='firestore'||!/^([a-f0-9]{64})$/.test(r.revision))fail('BFT save could not be confirmed; refresh before retrying.');
    revisionByTab.set(mutation.tab,r.revision);onAudit(...audit);onSource(mutation.tab,'firestore');return r.updatedRow?{...r,updates:{updatedRange:"'Tracking Tab'!A"+r.updatedRow+":V"+r.updatedRow}}:r;
  })();
  savedWrites.set(signature,work);try{return await work;}finally{if(savedWrites.get(signature)===work)savedWrites.delete(signature);}
 }
 return {read,batch,write};
}
