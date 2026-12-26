/**
 * Standalone, owner-only Apps Script candidate. No deployment or integration.
 * Uses server identity and server-configured private Sheet only. No Firebase
 * API, token, IAM, writes, or caller-controlled data. A passing result is not
 * a production authorization. Never expose as an anonymous web app.
 */
const ONEROAD_READONLY = Object.freeze({
 project:'bssc-members-portal',zone:'America/Los_Angeles',gib:1073741824,
 metrics:['reads','writes','deletes','storage','egress'],
 free:[50000,20000,20000,1073741824,10737418240],
 relay:['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest'],
 manual:['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference'],
 ledger:['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind'],
 // Conservative bounds for one pilot mutation; not a provider observation.
 planned:[3,1,0,65536,1048576]
});
// Explicit owner-authorized single 24-hour exception. The private journal
// must contain this exact immutable approval. No caller may select a period;
// any different/missing/corrupt row disables the exception. It never makes
// unknown measurements zero or changes the numerical 90% limits.
const ONEROAD_BYTE_EXCEPTION=Object.freeze({
 tab:'Temporary Byte Exception',
 header:['Exception ID','Project','Starts UTC','Expires UTC','Scope','Approval'],
 row:['oneroad-byte-exception-20261225','bssc-members-portal','2026-12-26T02:03:39Z','2026-12-27T02:03:39Z','missing-storage-and-egress-only','Owner authorized 24 hours; Spark and 90% daily operation caps unchanged']
});
function oneRoadReadByteException_(ss){
 const p=ONEROAD_BYTE_EXCEPTION,tab=ss.getSheetByName(p.tab);
 if(!tab||tab.getLastRow()!==2)return null;
 try{
  const rows=oneRoadRead_(ss,p.tab,2,p.header);
  return JSON.stringify(rows[1])===JSON.stringify(p.row)?rows[1]:null;
 }catch(e){return null;}
}
function oneRoadByteException_(row,now){
 const p=ONEROAD_BYTE_EXCEPTION;
 if(!Array.isArray(row)||JSON.stringify(row)!==JSON.stringify(p.row))return null;
 const start=oneRoadTime_(row[2]),expires=oneRoadTime_(row[3]);
 return Number.isFinite(now)&&expires-start===24*3600000&&now>=start&&now<expires?{id:row[0],expiresAt:expires}:null;
}
function oneRoadServerPreflight(){
 const cfg=ONEROAD_READONLY,p=PropertiesService.getScriptProperties();
 const owner=String(p.getProperty('ONEROAD_OWNER_EMAIL')||'').trim().toLowerCase(),journal=String(p.getProperty('ONEROAD_PRIVATE_JOURNAL_ID')||'');
 const active=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 const effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(!owner||!active||active!==owner||effective!==owner||!/^[-a-zA-Z0-9_]{20,120}$/.test(journal))throw Error('Owner-only server preflight.');
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(1000))throw Error('Preflight busy; do not start another operation.');
 try{
   const ss=SpreadsheetApp.openById(journal);
   if(!ss.getName().startsWith('BSSC OneRoad'))throw Error('Private journal identity mismatch.');
   const now=Date.now();
   const relay=oneRoadRead_(ss,'Firebase Usage Relay',2,cfg.relay);
   const manual=oneRoadRead_(ss,'Verified Usage Snapshots',3,cfg.manual);
   const ledger=ss.getSheetByName('Ledger');if(!ledger||ledger.getLastRow()<5||ledger.getLastRow()>10005)throw Error('Private reservation journal unavailable.');
   const rows=oneRoadRead_(ss,'Ledger',ledger.getLastRow()-4,cfg.ledger,5,2);
   return oneRoadEvaluate_(relay,manual,rows,now,ONEROAD_READONLY.planned,oneRoadReadByteException_(ss));
 }finally{lock.releaseLock();}
}
function oneRoadRead_(ss,name,count,header,startRow=1,startCol=1){
 const tab=ss.getSheetByName(name);if(!tab||tab.getLastRow()<startRow+count-1)throw Error('Private journal tab unavailable: '+name);
 const rows=tab.getRange(startRow,startCol,count,header.length).getValues();
 if(JSON.stringify(rows[0])!==JSON.stringify(header))throw Error('Journal schema changed: '+name);
 return rows;
}
function oneRoadTime_(v){
 if(v instanceof Date)return Number.isFinite(+v)?+v:NaN;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v))return NaN;
 return Date.parse(v);
}
function oneRoadDay_(ms){return Utilities.formatDate(new Date(ms),ONEROAD_READONLY.zone,'yyyy-MM-dd');}
function oneRoadInteger_(v){return Number.isSafeInteger(v)&&v>=0;}
function oneRoadEvaluate_(relay,manual,ledger,now,planned=ONEROAD_READONLY.planned,approvedException=null){
 if(!Array.isArray(planned)||planned.length!==5||!planned.every(oneRoadInteger_))throw Error('Invalid server reservation bound.');
 const cfg=ONEROAD_READONLY,day=oneRoadDay_(now),month=day.slice(0,7);
 const a=relay[1],at=oneRoadTime_(a[4]),through=oneRoadTime_(a[5]);
 const values=[null,null,null,null,null],observedAt=[null,null,null,null,null];
 if(a[0]==='oneroad-relay-v1'&&a[1]==='cloud-monitoring'&&a[2]===cfg.project&&a[3]===day&&
    Number.isFinite(at)&&Number.isFinite(through)&&through<at&&at<=now&&at-through<=10*60000&&now-through<=15*60000&&oneRoadDay_(at)===day){
   // The provider doesn't expose monthly billable outbound transfer here.
   if(a[10]!==''&&a[10]!==null&&a[10]!==undefined)throw Error('Unsupported provider transfer value.');
   for(let i=0;i<4;i++){
     const n=a[6+i],seen=oneRoadTime_(a[11+i]);
     if(oneRoadInteger_(n)&&Number.isFinite(seen)&&seen<=through&&(i<3?oneRoadDay_(seen)===day:now-seen<=24*3600000)){
       values[i]=n;observedAt[i]=seen;
     }
   }
 }
 // Manual evidence follows the existing verified private-console snapshot contract.
 if(manual[1][0]!=='storage'||manual[2][0]!=='egress')throw Error('Manual evidence schema mismatch.');
 for(let i=3;i<5;i++){
   const row=manual[i-2],v=row[1],seen=oneRoadTime_(row[2]),recorded=oneRoadTime_(row[3]);
   if(oneRoadInteger_(v)&&Number.isFinite(seen)&&Number.isFinite(recorded)&&seen<=recorded&&recorded<=now&&
      now-seen<=(i===3?24:1)*3600000&&(i===3||oneRoadDay_(seen).slice(0,7)===month)&&
      ['Firebase console','Google Cloud console'].includes(row[4])&&typeof row[5]==='string'&&row[5].trim()&&row[5].length<=500&&
      (observedAt[i]===null||seen>observedAt[i])){
     values[i]=v;observedAt[i]=seen;
   }
 }
 const reserved=[0,0,0,0,0],ids=new Set();
 for(const row of ledger.slice(1)){
   if(row.every(v=>v===''||v===null))throw Error('Blank row in private reservation journal.');
   const [id,iso,mode,...tail]=row,t=oneRoadTime_(iso),counts=tail.slice(0,5);
   if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{8,100}$/.test(id)||ids.has(id)||!Number.isFinite(t)||t>now||!['migration','rehearsal'].includes(mode)||
      tail.length!==6||tail[5]!=='reserved'||!counts.every(oneRoadInteger_)||!counts.some(x=>x>0))throw Error('Invalid or duplicate reservation.');
   ids.add(id);if(mode!=='migration')continue;
   const d=oneRoadDay_(t);
   for(let i=0;i<5;i++){
     if(i<3&&d!==day||i===4&&d.slice(0,7)!==month)continue;
     reserved[i]+=counts[i];if(!oneRoadInteger_(reserved[i]))throw Error('Reservation overflow.');
   }
 }
 const missing=cfg.metrics.filter((m,i)=>values[i]===null);
 const hold=cfg.metrics.filter((m,i)=>{
   const cap=Math.floor(cfg.free[i]*.9),pending=planned[i];
   // Conservatively allow for unobserved activity by counting every migrated
   // reservation in the applicable quota period again against actual usage.
   return i===4 ? (values[i]!==null&&values[i]+pending>=cap) : (reserved[i]+pending>=cap*.8||(values[i]!==null&&values[i]+reserved[i]+pending>=cap));
 });
 const exception=oneRoadByteException_(approvedException,now);
 const waived=exception?missing.filter(m=>m==='storage'||m==='egress'):[];
 const requiredMissing=missing.filter(m=>!waived.includes(m));
 return {project:cfg.project,checkedAt:new Date(now).toISOString(),quotaDay:day,missing:missing,hold:hold,
   // Evidence remains genuinely missing. Only execution gating is temporarily relaxed.
   quotaEvidenceReady:missing.length===0&&hold.length===0,
   quotaExecutionReady:requiredMissing.length===0&&hold.length===0,
   waivedMissing:waived,exceptionExpiresAt:waived.length?new Date(exception.expiresAt).toISOString():null,
   productionEnabled:false,reason:'Read-only preflight; production runner, role mapping, source reconciliation, and rollback acceptance are separate gates.'};
}
