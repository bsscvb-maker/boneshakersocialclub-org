/**
 * Draft server-side Events coordinator. Install only inside the existing
 * access broker after its Google-token verification, never as a separate
 * anonymous privileged endpoint. No production binding or credential is
 * included here. All dependencies are trusted SERVER code, not request fields.
 * Proposed empty child collections must be confirmed against live inventory
 * and provider rules before activation.
 */
const OR_EVENTS = Object.freeze({
 events:{sheet:'Club Events',scope:'volunteers/events',collection:'clubEvents',
   headers:['Event ID','Event','Date','Location','Lead','Status','Notes','Updated At'],
   fields:['eventId','event','date','location','lead','status','notes','updatedAt'],
   required:['event','date'],statuses:['','Planning','Scheduled','Completed','Cancelled']},
 assignments:{sheet:'Volunteer Assignments',scope:'volunteers/volunteer-assignments',collection:'clubVolunteerAssignments',
   headers:['Assignment ID','Event ID','Member','Role','Shift Start','Shift End','Status','Hours','Notes','Updated At'],
   fields:['assignmentId','eventId','member','role','shiftStart','shiftEnd','status','hours','notes','updatedAt'],
   required:['eventId','member'],statuses:['','Open','Assigned','Confirmed','Completed','Cancelled']},
 checklist:{sheet:'Event Checklist',scope:'volunteers/event-checklist',collection:'clubEventChecklist',
   headers:['Checklist ID','Event ID','Task','Owner','Due Date','Status','Notes','Updated At'],
   fields:['checklistId','eventId','task','owner','dueDate','status','notes','updatedAt'],
   required:['eventId','task'],statuses:['','Open','In progress','Completed','Cancelled']}
});
const OR_EVENTS_ROOT='projects/bssc-members-portal/databases/(default)/documents';
const OR_EVENTS_PAGE=25, OR_EVENTS_MAX_ROWS=1999;
const orEvtOwn_=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const orEvtFail_=m=>{throw Error(m)};
const orEvtRequire_=(ok,m)=>{if(!ok)orEvtFail_(m)};
const orEvtSpec_=kind=>{orEvtRequire_(orEvtOwn_(OR_EVENTS,kind),'Unknown Events section.');return OR_EVENTS[kind]};
const orEvtId_=v=>typeof v==='string'&&/^[-A-Za-z0-9_]{1,120}$/.test(v);
const orEvtUuid_=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const orEvtInstant_=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v)&&Number.isFinite(Date.parse(v));
const orEvtDate_=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const orEvtShift_=v=>v===''||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)&&orEvtDate_(v.slice(0,10));
const orEvtSize_=v=>encodeURIComponent(JSON.stringify(v)).replace(/%[0-9A-F]{2}/g,'x').length;
const orEvtEqual_=(a,b)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>orEvtOwn_(b,k)&&a[k]===b[k]);
const orEvtReadable_=v=>v==='read'||v==='write';

/** Role policy: verified broker identity only. File permission is current,
 * derived server-side, never an email or role sent by the browser. Secretary
 * access uses the preexisting scoped broker and is read-only for Events. */
function orEvtRights_(identity,bookAccess,kind,secretary){
 const spec=orEvtSpec_(kind);
 if(!identity||typeof identity.email!=='string'||!identity.email||typeof identity.isAdmin!=='boolean'||!identity.permissions||typeof identity.permissions!=='object'||Array.isArray(identity.permissions))return {read:false,write:false};
 const p=identity.permissions,parent=orEvtOwn_(p,'volunteers')?p.volunteers:undefined,child=orEvtOwn_(p,spec.scope)?p[spec.scope]:undefined;
 if(identity.email===secretary)return {read:orEvtReadable_(parent)&&orEvtReadable_(child),write:false};
 const directRead=['read','write','owner'].includes(bookAccess),directWrite=['write','owner'].includes(bookAccess);
 if(identity.isAdmin)return {read:directRead,write:directWrite};
 if(Object.keys(p).length===0)return {read:directRead,write:directWrite};
 const level=orEvtOwn_(p,spec.scope)?child:parent;
 return {read:directRead&&orEvtReadable_(parent)&&orEvtReadable_(level),write:directWrite&&parent==='write'&&level==='write'};
}
function orEvtRecord_(kind,record,newWrite=false){
 const s=orEvtSpec_(kind),keys=s.fields;
 orEvtRequire_(record&&Object.keys(record).length===keys.length+1&&orEvtOwn_(record,'schemaVersion')&&record.schemaVersion===1&&keys.every(k=>orEvtOwn_(record,k)&&typeof record[k]==='string')&&orEvtId_(record[keys[0]])&&s.required.every(k=>record[k].trim()),'Invalid Events record.');
 orEvtRequire_(kind==='events'||orEvtId_(record.eventId),'Invalid parent event.');
 for(const k of ['date','dueDate'])if(orEvtOwn_(record,k))orEvtRequire_((k==='dueDate'&&record[k]==='')||orEvtDate_(record[k]),'Invalid date.');
 orEvtRequire_(orEvtInstant_(record.updatedAt)||(!newWrite&&orEvtDate_(record.updatedAt)),'Invalid update timestamp.');
 if(kind==='assignments'){
   orEvtRequire_(orEvtShift_(record.shiftStart)&&orEvtShift_(record.shiftEnd)&&(!record.shiftStart||!record.shiftEnd||record.shiftStart<=record.shiftEnd),'Invalid volunteer shift.');
   orEvtRequire_(record.hours===''||/^\d+(?:\.\d+)?$/.test(record.hours)&&Number.isFinite(Number(record.hours))&&Number(record.hours)*4%1===0,'Invalid volunteer hours.');
 }
 if(newWrite){
   orEvtRequire_(s.statuses.includes(record.status),'Invalid status.');
   for(const k of ['event','location','lead','member','role','task','owner'])if(orEvtOwn_(record,k))orEvtRequire_(record[k].length<=1000,'Field exceeds bounded size.');
   orEvtRequire_(record.notes.length<=4000&&(!orEvtOwn_(record,'hours')||record.hours.length<=20),'Field exceeds bounded size.');
 }
 orEvtRequire_(orEvtSize_(record)<=8192,'Record exceeds bounded size.');
 return Object.fromEntries([...keys.map(k=>[k,record[k]]),['schemaVersion',1]]);
}
function orEvtDecode_(kind,doc,id){
 const s=orEvtSpec_(kind);
 orEvtRequire_(doc&&typeof doc.name==='string'&&doc.fields&&orEvtInstant_(doc.updateTime),'Invalid Firestore response.');
 orEvtRequire_(Object.keys(doc.fields).length===s.fields.length+1,'Unexpected Firestore field count.');
 const record=Object.create(null);
 for(const [k,v] of Object.entries(doc.fields)){
   orEvtRequire_(k==='schemaVersion'||s.fields.includes(k),'Unknown Firestore field.');
   orEvtRequire_(v&&Object.keys(v).length===1,'Invalid Firestore field.');
   if(k==='schemaVersion'&&v.integerValue==='1')record[k]=1;
   else{orEvtRequire_(typeof v.stringValue==='string','Unexpected Firestore field type.');record[k]=v.stringValue;}
 }
 const data=orEvtRecord_(kind,record),key=data[s.fields[0]];
 orEvtRequire_(doc.name===OR_EVENTS_ROOT+'/'+s.collection+'/'+key&&(!id||key===id),'Wrong document identity.');
 return {id:key,revision:doc.updateTime,record:data};
}
const orEvtName_=(kind,id)=>{orEvtRequire_(orEvtId_(id),'Invalid record ID.');return OR_EVENTS_ROOT+'/'+orEvtSpec_(kind).collection+'/'+id};
const orEvtFields_=record=>Object.fromEntries(Object.entries(record).map(([k,v])=>[k,k==='schemaVersion'?{integerValue:'1'}:{stringValue:v}]));
function orEvtRow_(kind,r){return orEvtSpec_(kind).fields.map(k=>r[k]);}
function orEvtRows_(kind,docs){return docs.map(d=>({id:d.id,revision:d.revision,values:orEvtRow_(kind,d.record)}));}
function orEvtConfigured_(s){
 return s&&s.mode==='firestore'&&s.scopeRulesVerified===true&&s.childNamesVerified===true&&s.legacyWritesFrozen===true&&s.dependenciesVerified===true&&s.reconciled===true&&s.roleTestsVerified===true&&s.durableServerOnly===true&&s.sparkPlanConfirmed===true;
}
/** Trusted dependencies implement one exclusive server lock, actual quota
 * reserve+readback, exact Firestore queries, and durable checkpoint storage.
 * No Firestore request precedes a successful reservation. A pending checkpoint
 * freezes all further use until reconciliation, including reads. */
function orEvtCoordinator_(d){
 function handle(request,verifiedEmail){
   orEvtRequire_(request&&typeof request==='object'&&typeof verifiedEmail==='string'&&verifiedEmail,'Verified broker identity required.');
   const actions=['portalEventsStatus','portalEventsList','portalEventsSave'];
   orEvtRequire_(actions.includes(request.action),'Unknown Events action.');
   const identity=d.identity(verifiedEmail);
   orEvtRequire_(identity?.email===verifiedEmail,'Verified identity mismatch.');
   const direct=d.bookAccess(verifiedEmail);
   const rights=Object.fromEntries(Object.keys(OR_EVENTS).map(k=>[k,orEvtRights_(identity,direct,k,d.secretaryEmail)]));
   orEvtRequire_(Object.values(rights).some(r=>r.read),'Events access denied.');
   const initial=d.state();
   orEvtRequire_(initial&&['sheets','firestore','hold'].includes(initial.mode),'Events source unavailable.');
   if(request.action==='portalEventsStatus')return {ok:true,source:initial.mode==='firestore'&&!orEvtConfigured_(initial)?'hold':initial.mode,rights};
   const kind=request.kind,s=orEvtSpec_(kind),r=rights[kind];
   // Do not serve stale Sheets from this route; legacy reads are explicitly
   // selected by the portal only when the trusted status says "sheets".
   orEvtRequire_(orEvtConfigured_(initial),'HOLD: Firestore route is not ready.');
   orEvtRequire_(request.action==='portalEventsList'?r.read:r.write,'Events operation denied.');
   return d.exclusive(()=>{
     orEvtRequire_(orEvtConfigured_(d.state()),'HOLD: source authority changed.');
     // Recheck role and direct access under server lock, not cached client grants.
     const current=d.identity(verifiedEmail);
     orEvtRequire_(current?.email===verifiedEmail,'Verified identity changed.');
     const currentRights=orEvtRights_(current,d.bookAccess(verifiedEmail),kind,d.secretaryEmail);
     orEvtRequire_(request.action==='portalEventsList'?currentRights.read:currentRights.write,'Events operation denied.');
     d.assertNoPending();
     if(request.action==='portalEventsList'){
       const docs=[];let cursor=null;
       for(;;){
         // Reserve a full page incl. one empty-query read, and conservative
         // 512 KiB outbound for <=25 bounded 8 KiB records + REST overhead.
         d.reserve({reads:OR_EVENTS_PAGE+1,writes:0,deletes:0,storage:0,egress:512*1024});
         const page=d.query(kind,cursor,OR_EVENTS_PAGE);
         orEvtRequire_(Array.isArray(page)&&page.length<=OR_EVENTS_PAGE,'Incomplete query.');
         let previous=cursor;
         for(const raw of page){
           const doc=orEvtDecode_(kind,raw);
           orEvtRequire_(!previous||doc.id>previous,'Non-increasing or duplicate query cursor.');
           docs.push(doc);previous=doc.id;
         }
         orEvtRequire_(docs.length<=OR_EVENTS_MAX_ROWS,'Events list exceeds existing portal capacity.');
         if(page.length<OR_EVENTS_PAGE)break;
         cursor=previous;
       }
       return {ok:true,source:'firestore',kind,headers:s.headers.slice(),records:orEvtRows_(kind,docs)};
     }
     // Revision is from trusted server read, not the Sheets row number.
     // Accept only known fields, and assign updatedAt on the server.
     const {id,expectedRevision,values,requestId}=request;
     orEvtRequire_(orEvtId_(id)&&orEvtUuid_(requestId)&&Array.isArray(values)&&values.length===s.fields.length-2&&values.every(v=>typeof v==='string')&&(expectedRevision===null?orEvtUuid_(id):orEvtInstant_(expectedRevision)),'Invalid Events save request.');
     orEvtRequire_(!d.checkpointExists(requestId),'Duplicate request; refresh rather than retry.');
     const record=orEvtRecord_(kind,Object.fromEntries([[s.fields[0],id],...s.fields.slice(1,-1).map((k,i)=>[k,values[i]]),['updatedAt',new Date(d.now()).toISOString()],['schemaVersion',1]]),true);
     // Covers prior get, optional parent get, post-commit readback, and
     // a spare read. Rollback is separate and separately reserved.
     d.reserve({reads:4,writes:1,deletes:0,storage:65536,egress:1024*1024});
     const raw=d.get(kind,id),before=raw?orEvtDecode_(kind,raw,id):null;
     orEvtRequire_(expectedRevision===null?!before:before&&before.revision===expectedRevision,'Record changed. Refresh and reopen.');
     if(kind!=='events'){
       const parent=d.get('events',record.eventId);
       orEvtRequire_(parent&&orEvtDecode_('events',parent,record.eventId),'Parent event not found.');
     }
     const checkpoint={requestId,kind,id,actor:verifiedEmail,previous:before,after:record,stage:'prepared'};
     // prepare() MUST atomically persist and verify private checkpoint.
     d.prepare(checkpoint);
     const write={update:{name:orEvtName_(kind,id),fields:orEvtFields_(record)},currentDocument:before?{updateTime:before.revision}:{exists:false}};
     // Any exception after preparation leaves a durable pending checkpoint.
     // Never retry automatically or quietly return to Sheets.
     const receipt=d.commit(write),saved=orEvtDecode_(kind,d.get(kind,id),id);
     orEvtRequire_(receipt&&Array.isArray(receipt.writeResults)&&receipt.writeResults.length===1&&receipt.writeResults[0].updateTime===saved.revision&&orEvtEqual_(saved.record,record),'HOLD: commit outcome requires reconciliation.');
     d.complete(requestId,saved.revision);
     return {ok:true,source:'firestore',kind,record:orEvtRows_(kind,[saved])[0]};
   });
 }
 return {handle};
}
