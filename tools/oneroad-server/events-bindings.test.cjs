const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const now=Date.parse('2026-12-26T01:24:00Z'),iso=t=>new Date(t).toISOString(),day='2026-12-25';
const email='synthetic-admin@example.test',bookId='synthetic_source_abcdefgh',journalId='synthetic_journal_abcdefgh';
const id='event-001',req='2c6a118b-95d3-4a2d-8e59-53ed68a36cbf',rev='2026-12-26T01:23:00Z',newRev='2026-12-26T01:24:01Z',token='x'.repeat(150);
const fields={eventId:id,event:'Synthetic event',date:'2026-12-31',location:'Venue',lead:'',status:'Planning',notes:'',updatedAt:'2026-12-25',schemaVersion:1};
const enc=r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,k==='schemaVersion'?{integerValue:'1'}:{stringValue:v}]));
function fixture(options={}){
 let clock=options.clock??Date.parse('2026-12-26T01:24:00Z');
 const nowAtStart=clock;
 const pacific=t=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t);return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')};
 const day=pacific(clock);
 const now=nowAtStart;
 const keys=['scopeRulesVerified','childNamesVerified','legacyWritesFrozen','dependenciesVerified','reconciled','roleTestsVerified','durableServerOnly'];
 const props={ONEROAD_PLAN_POLICY:options.billing?"not-spark":"spark-only-20261226",ONEROAD_PRIVATE_JOURNAL_ID:journalId,ONEROAD_EVENTS_MODE:'firestore',ONEROAD_EVENTS_VERIFIED_GATES:JSON.stringify(Object.fromEntries(keys.map(k=>[k,true]))),ONEROAD_EVENTS_SOURCE_BOOK:bookId,ONEROAD_EVENTS_SECRETARY_EMAIL:'secretary@example.test',ONEROAD_EVENTS_API_KEY:'synthetic-key',ONEROAD_EVENTS_SERVICE_EMAIL:'scoped@example.test',ONEROAD_EVENTS_SERVICE_PASSWORD:'synthetic-password',ONEROAD_EVENTS_SERVICE_UID:'scope-uid',...options.props};
 const rows={
 'Firebase Usage Relay':[['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest'],['oneroad-relay-v1','cloud-monitoring','bssc-members-portal',day,iso(now-1000),iso(now-300000),100,100,1,1024,'',iso(now-300000),iso(now-300000),iso(now-300000),iso(now-300000)]],
 'Verified Usage Snapshots':[['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference'],['storage','','','','',''],['egress',2048,iso(now-1000),iso(now-500),'Firebase console','synthetic evidence']],
 Ledger:[['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind']],
 'Events Checkpoints':[['Request ID','Stage','UTC','Section','Document ID','Actor','Previous','After','Revision']]};
 options.mutate?.(rows);
 const log=[];let locked=false,num=0,db={name:'projects/bssc-members-portal/databases/(default)/documents/clubEvents/'+id,fields:enc(fields),updateTime:rev};
 function sheet(n){
  if(!rows[n])return null;
  const start=n==='Ledger'?5:1,col=n==='Ledger'?2:1;
  return {getLastRow:()=>rows[n].length+start-1,getRange:(r,c,count,width)=>{
    const a={setNumberFormat(){return a;},setValues(values){assert(locked);assert.equal(c,col);assert.equal(r,rows[n].length+start);assert.equal(count,1);rows[n].push(values[0].slice());log.push(['sheet-write',n]);if(n==='Events Checkpoints'&&values[0][1]==='prepared'&&options.expireBeforeCommit)clock=Date.parse('2026-12-27T02:03:39Z');return a;},getValues(){assert.equal(c,col);return rows[n].slice(r-start,r-start+count).map(v=>Array.from({length:width},(_,i)=>v[i]??''));}};return a;
  }};
 }
 function response(code,x){return {getResponseCode:()=>code,getContentText:()=>JSON.stringify(x)};}
 const env={Date:class extends Date{static now(){return clock} constructor(...args){super(...(args.length?args:[clock]))}},Utilities:{formatDate:d=>pacific(d),getUuid:()=>String(++num).padStart(8,'0')+'-35b1-4d5a-8b79-9d4576bbb5ab'},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},ScriptApp:{getOAuthToken:()=> 'synthetic-google-token'},LockService:{getScriptLock:()=>({tryLock:()=>{assert(!locked);locked=true;return true},releaseLock:()=>locked=false})},
 DriveApp:{getFileById:v=>{assert.equal(v,bookId);return {getAccess:()=>options.access??'EDIT',getOwner:()=>({getEmail:()=>''})}}},
 SpreadsheetApp:{openById:v=>{assert.equal(v,journalId);return {getName:()=> 'BSSC OneRoad synthetic',getSheetByName:sheet}},flush:()=>assert(locked)},
 UrlFetchApp:{fetch:(url,opt)=>{
   if(url.includes('cloudbilling.googleapis.com')||url.includes('monitoring.googleapis.com'))throw Error('No quota/billing API access expected');
   if(url.includes('identitytoolkit.googleapis.com')){assert(locked);log.push(['auth']);assert.equal(JSON.parse(opt.payload).password,'synthetic-password');return response(200,{localId:options.uid??'scope-uid',email:'scoped@example.test',idToken:token});}
   assert(locked);assert.equal(opt.headers.Authorization,'Bearer '+token);assert(!url.includes('google-token'));assert.equal(rows.Ledger.length,1);
   if(url.endsWith(':runQuery')){log.push(['query']);return options.quotaReject?response(429,{}):response(200,[{document:db}])}
   if(url.endsWith(':commit')){assert.equal(rows['Events Checkpoints'].at(-1)[1],'prepared');const w=JSON.parse(opt.payload).writes[0];assert.equal(w.currentDocument.updateTime,db.updateTime);db={...w.update,updateTime:newRev};log.push(['commit']);if(options.expireAfterCommit)clock=Date.parse('2026-12-27T02:03:39Z');if(options.lost)return response(500,{});return response(200,{writeResults:[{updateTime:newRev}]})}
   log.push(['get']);return response(200,db);
 }}
 };
 const c=vm.createContext(env);
 for(const f of ['Preflight.gs','EventsCoordinator.gs','EventsBindings.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),c);
 c.syntheticIdentity=e=>({email:e,isAdmin:true,permissions:{}});
 c.request={action:'portalEventsSave',kind:'events',id,requestId:req,expectedRevision:rev,values:['Synthetic event','2026-12-31','Venue','','Scheduled','']};
 c.verifiedEmail=email;
 const call=req=>{if(req)c.request=req;return JSON.parse(JSON.stringify(vm.runInContext('orEvtCoordinator_(orEvtBindings_(syntheticIdentity)).handle(request,verifiedEmail)',c)))};
 return {call,log,rows};
}
test('Spark-only binding uses scoped auth and exact durable checkpoint without aggregate reservation gate',()=>{
 const f=fixture();const result=f.call();assert.equal(result.record.values[5],'Scheduled');
 assert.deepEqual(f.log.map(x=>x.join(':')),['auth','get','sheet-write:Events Checkpoints','commit','get','sheet-write:Events Checkpoints']);
 assert.equal(f.rows.Ledger.length,1);assert.equal(f.rows['Events Checkpoints'][2][1],'verified');
});
test('missing actual metrics and even absent relay/ledger do not hold Spark-only operations',()=>{
 const f=fixture({mutate:r=>{delete r['Verified Usage Snapshots'];delete r['Firebase Usage Relay'];}});
 assert.equal(f.call().source,'firestore');assert.equal(f.rows.Ledger.length,1);
});
test('billing on, missing release gates or wrong service UID fail closed',()=>{
 for(const opt of [{billing:true},{props:{ONEROAD_EVENTS_VERIFIED_GATES:'{}'}}]){
  const f=fixture(opt);assert.throws(()=>f.call(),/not ready/);assert.deepEqual(f.log,[]);
 }
 const g=fixture({uid:'wrong'});assert.throws(()=>g.call(),/Scoped service identity mismatch/);assert.deepEqual(g.log.map(x=>x[0]),['auth']);
});
test('unresolved durable checkpoint holds next execution after lost receipt',()=>{
 const f=fixture({lost:true});assert.throws(()=>f.call(),/provider request failed/);assert.equal(f.rows['Events Checkpoints'].at(-1)[1],'prepared');
 const before=f.log.length;assert.throws(()=>f.call({action:'portalEventsList',kind:'events'}),/unresolved Events checkpoint/);assert.equal(f.log.length,before);
});
test('read-only current workbook role blocks mutation; no provider operations',()=>{
 const f=fixture({access:'VIEW'});assert.throws(()=>f.call(),/operation denied/);assert.deepEqual(f.log,[]);
});
test('former 90% threshold has no operational gate; provider 429 is visible and never retried',()=>{
 const f=fixture({mutate:r=>{r['Firebase Usage Relay'][1][6]=45000}});
 assert.equal(f.call({action:'portalEventsList',kind:'events'}).source,'firestore');
 const q=fixture({quotaReject:true});assert.throws(()=>q.call({action:'portalEventsList',kind:'events'}),/free-plan limit/);
 assert.equal(q.log.filter(x=>x[0]==='query').length,1);
});
test('operation and verification proceed after obsolete byte-exception expiry',()=>{
 const end=Date.parse('2026-12-27T02:03:39Z');
 for(const o of [{clock:end},{clock:end-1,expireBeforeCommit:true},{clock:end-1,expireAfterCommit:true}]){
  const f=fixture(o);assert.equal(f.call().source,'firestore');assert.equal(f.rows['Events Checkpoints'].at(-1)[1],'verified');
 }
});
