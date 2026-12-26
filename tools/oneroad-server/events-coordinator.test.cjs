const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'EventsCoordinator.gs'),'utf8'),ctx);
const api=vm.runInContext('({orEvtCoordinator_,orEvtRights_,orEvtName_,orEvtFields_,OR_EVENTS})',ctx);
const clone=x=>JSON.parse(JSON.stringify(x)),time='2026-12-26T01:24:00.000Z',rev='2026-12-26T01:23:00Z',newRev='2026-12-26T01:24:01Z';
const parentId='event-001',uuid='12c76f60-35b1-4d5a-8b79-9d4576bbb5ab',reqId='2c6a118b-95d3-4a2d-8e59-53ed68a36cbf';
const admin={email:'admin@example.test',isAdmin:true,permissions:{}},secretary={email:'secretary@example.test',isAdmin:false,permissions:{volunteers:'write','volunteers/events':'write','volunteers/volunteer-assignments':'read'}};
const valid={mode:'firestore',scopeRulesVerified:true,childNamesVerified:true,legacyWritesFrozen:true,dependenciesVerified:true,reconciled:true,roleTestsVerified:true,durableServerOnly:true,sparkPlanConfirmed:true};
const old={eventId:parentId,event:'Synthetic event',date:'2026-12-31',location:'Venue',lead:'',status:'Planning',notes:'',updatedAt:'2026-12-25',schemaVersion:1};
const doc=(kind,r,revision)=>({name:api.orEvtName_(kind,r[api.OR_EVENTS[kind].fields[0]]),fields:clone(api.orEvtFields_(r)),updateTime:revision});
function fixture(opts={}){
 const audit=[],db=new Map([[parentId,doc('events',old,rev)]]),cp=new Map();let locked=false;
 const depend={secretaryEmail:secretary.email,identity:email=>opts.identity??admin,bookAccess:()=>opts.book??'owner',state:()=>opts.state??valid,now:()=>Date.parse(time),
  exclusive:fn=>{assert(!locked);locked=true;try{return fn()}finally{locked=false}},
  assertNoPending:()=>{if([...cp.values()].some(v=>v.stage==='prepared'))throw Error('pending checkpoint')},
  checkpointExists:id=>cp.has(id),
  reserve:b=>{assert(locked);audit.push(['reserve',clone(b)]);if(opts.capHold)throw Error('quota hold')},
  get:(k,id)=>{assert(locked);audit.push(['get',k,id]);return db.get(id)||null},
  query:(k,cursor,limit)=>{assert(locked);audit.push(['query',k,cursor,limit]);return opts.page?.(k,cursor,limit)??[...db.values()].filter(v=>v.name.includes('/'+api.OR_EVENTS[k].collection+'/')&&(!cursor||v.name.split('/').at(-1)>cursor)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,limit)},
  prepare:c=>{assert(locked);audit.push(['prepare',c.requestId]);cp.set(c.requestId,clone(c));if(opts.prepareFail)throw Error('checkpoint failed')},
  commit:w=>{assert(locked);audit.push(['commit']);const id=w.update.name.split('/').at(-1),prev=db.get(id);assert(w.currentDocument.exists===false?!prev:prev?.updateTime===w.currentDocument.updateTime);db.set(id,{...clone(w.update),updateTime:newRev});if(opts.commitFail)throw Error('lost response');return {writeResults:[{updateTime:opts.mismatch?rev:newRev}]}},
  complete:(id,revision)=>{assert(locked);audit.push(['complete']);cp.set(id,{...cp.get(id),stage:'verified',revision})}};
 const runner=api.orEvtCoordinator_(depend);
 return {call:(request,email=opts.identity?.email??admin.email)=>clone(runner.handle(request,email)),audit,db,cp};
}
const list=kind=>({action:'portalEventsList',kind}),save=(changes={})=>({action:'portalEventsSave',kind:'events',id:parentId,requestId:reqId,expectedRevision:rev,values:['Synthetic event','2026-12-31','Venue','','Scheduled',''],...changes});
test('server authority defaults to explicitly configured mode; no fallback or client mode override',()=>{
 const f=fixture({state:{mode:'sheets'}});assert.equal(f.call({action:'portalEventsStatus',mode:'firestore'}).source,'sheets');assert.throws(()=>f.call(list('events')),/not ready/);assert.deepEqual(f.audit,[]);
 const g=fixture({state:{...valid,sparkPlanConfirmed:false}});assert.throws(()=>g.call(save()),/not ready/);assert.deepEqual(g.audit,[]);
});
test('missing or changed identity, missing workbook grant and unknown section denied',()=>{
 assert.throws(()=>fixture().call(list('events'),'imposter@example.test'),/identity mismatch/);
 assert.throws(()=>fixture({book:'none'}).call(list('events')),/access denied/);
 assert.throws(()=>fixture().call(list('finance')),/Unknown Events section/);
});
test('secretary route remains scoped read-only even if configured write',()=>{
 const f=fixture({identity:secretary,book:'none'});
 assert.equal(f.call(list('events')).records.length,1);assert.throws(()=>f.call(save()),/operation denied/);assert.throws(()=>f.call(list('checklist')),/operation denied/);
 const r=f.call({action:'portalEventsStatus'}).rights;assert.equal(r.events.write,false);assert.equal(r.checklist.read,false);
});
test('limited role requires both current file access and portal write level',()=>{
 const identity={email:'other@example.test',isAdmin:false,permissions:{volunteers:'write','volunteers/events':'read'}};
 const f=fixture({identity,book:'write'});assert.equal(f.call(list('events')).records.length,1);assert.throws(()=>f.call(save()),/operation denied/);
 assert.throws(()=>fixture({identity,book:'none'}).call(list('events')),/access denied/);
});
test('full record listing reserves before Firestore and retains precise IDs/revisions',()=>{
 const f=fixture();const r=f.call(list('events'));assert.deepEqual(f.audit.map(x=>x[0]),['reserve','query']);
 assert.deepEqual(r.records[0],{id:parentId,revision:rev,values:[parentId,'Synthetic event','2026-12-31','Venue','','Planning','','2026-12-25']});
});
test('bounded pagination reserves per page; duplicate or unordered cursor rejected',()=>{
 const rows=Array.from({length:27},(_,i)=>doc('events',{...old,eventId:'event-'+String(i).padStart(3,'0')},rev));
 const f=fixture({page:(k,c)=>rows.filter(d=>!c||d.name.split('/').at(-1)>c).slice(0,25)});
 assert.equal(f.call(list('events')).records.length,27);assert.deepEqual(f.audit.map(x=>x[0]),['reserve','query','reserve','query']);
 const g=fixture({page:()=>rows.slice(0,25)});assert.throws(()=>g.call(list('events')),/duplicate query cursor/);
});
test('missing quota evidence blocks any Firestore request and checkpoint',()=>{
 const f=fixture({capHold:true});assert.throws(()=>f.call(save()),/quota hold/);assert.deepEqual(f.audit.map(x=>x[0]),['reserve']);assert.equal(f.cp.size,0);
});
test('conditional edit persists durable checkpoint before commit and verifies exact readback',()=>{
 const f=fixture(),r=f.call(save());assert.equal(r.record.values[5],'Scheduled');assert.equal(r.record.values[7],time);assert.deepEqual(f.audit.map(x=>x[0]),['reserve','get','prepare','commit','get','complete']);
 assert.equal(f.cp.get(reqId).previous.revision,rev);assert.equal(f.cp.get(reqId).stage,'verified');assert.throws(()=>f.call(save()),/Duplicate request/);
});
test('new parent requires UUID and no existing document; stale edit refused before commit',()=>{
 const f=fixture();const created=f.call(save({id:uuid,expectedRevision:null}));assert.equal(created.record.id,uuid);
 const g=fixture();assert.throws(()=>g.call(save({expectedRevision:newRev})),/Record changed/);assert.ok(!g.audit.some(x=>x[0]==='commit'));
 assert.throws(()=>g.call(save({id:'arbitrary',expectedRevision:null})),/Invalid Events save request/);
});
test('child saves check referenced parent, preserve quarter hours and date/shift types',()=>{
 const f=fixture(),q=save({kind:'assignments',id:uuid,expectedRevision:null,values:[parentId,'Synthetic member','Role','2026-12-31T13:00','2026-12-31T14:00','Confirmed','1.25','']});
 assert.equal(f.call(q).record.values[7],'1.25');assert.deepEqual(f.audit.filter(x=>x[0]==='get').map(x=>x.slice(1)),[['assignments',uuid],['events',parentId],['assignments',uuid]]);
 const g=fixture();assert.throws(()=>g.call({...q,values:['missing-parent',...q.values.slice(1)]}),/Parent event not found/);
 assert.throws(()=>fixture().call({...q,values:[...q.values.slice(0,6),'1.1','']}),/Invalid volunteer hours/);
});
test('invalid field data and oversized notes refused before reservation',()=>{
 for(const values of [['Synthetic event','2026-02-30','X','','Scheduled',''],['Synthetic event','2026-12-31','X','','Scheduled','x'.repeat(9000)],['Synthetic event','2026-12-31','X','','bad','']]){
  const f=fixture();assert.throws(()=>f.call(save({values})));assert.deepEqual(f.audit,[]);
 }
});
test('ambiguous result or lost response freezes future operations, never retries',()=>{
 for(const opt of [{commitFail:true},{mismatch:true},{prepareFail:true}]){
  const f=fixture(opt);assert.throws(()=>f.call(save()));assert.equal(f.cp.get(reqId).stage,'prepared');
  assert.throws(()=>f.call(list('events')),/pending checkpoint/);
  assert.ok(f.audit.filter(x=>x[0]==='commit').length<=1);
 }
});
