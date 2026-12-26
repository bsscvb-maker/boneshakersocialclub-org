const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),cp=require('node:child_process');
const now=Date.parse('2026-12-26T02:10:00Z'),end=Date.parse('2026-12-27T02:03:39Z'),iso=t=>new Date(t).toISOString();
const ROOT='projects/bssc-members-portal/databases/(default)/documents/bikeNights/',email='test@example.invalid',req='2c6a118b-95d3-4a2d-8e59-53ed68a36cbf',rev='2026-12-25T23:01:00Z',newRev='2026-12-26T02:10:01Z',token='x'.repeat(150);
const ids=Array.from({length:149},(_,i)=>'bn_'+i.toString(16).padStart(32,'0'));
const day='2026-12-31',serial=Date.parse(day+'T00:00:00Z')/86400000+25569;
const enc=r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v===null?{nullValue:null}:typeof v==='boolean'?{booleanValue:v}:Number.isSafeInteger(v)?{integerValue:String(v)}:{stringValue:v}]));
const pacific=t=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t);return ['year','month','day'].map(k=>p.find(v=>v.type===k).value).join('-')};
function fixture(opt={}){
 let clock=opt.clock??now,seq=0,locked=false;
 const initialDay=pacific(clock);
 const keys=['scopeRulesVerified','legacyWritesFrozen','dependenciesVerified','reconciled','roleTestsVerified','durableServerOnly','stableOrderVerified','formulaParityVerified','rolloverWorkflowVerified'];
 const props={ONEROAD_PLAN_POLICY:opt.billing?"not-spark":"spark-only-20261226",ONEROAD_PRIVATE_JOURNAL_ID:'synthetic_journal_abcdefgh',ONEROAD_BIKE_MODE:'firestore',ONEROAD_BIKE_VERIFIED_GATES:JSON.stringify(Object.fromEntries(keys.map(k=>[k,true]))),ONEROAD_BIKE_SOURCE_BOOK:'synthetic_source_abcdefgh',ONEROAD_BIKE_API_KEY:'synthetic-key',ONEROAD_BIKE_SERVICE_EMAIL:'bike-scope@example.invalid',ONEROAD_BIKE_SERVICE_PASSWORD:'synthetic-password',ONEROAD_BIKE_SERVICE_UID:'synthetic-uid',...opt.props};
 const rows={
  'Firebase Usage Relay':[['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest'],['oneroad-relay-v1','cloud-monitoring','bssc-members-portal',initialDay,iso(clock-1000),iso(clock-300000),100,50,1,'','',iso(clock-300000),iso(clock-300000),iso(clock-300000),'']],
  'Verified Usage Snapshots':[['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference'],['storage'],['egress']],
  'Temporary Byte Exception':[['Exception ID','Project','Starts UTC','Expires UTC','Scope','Approval'],['oneroad-byte-exception-20261225','bssc-members-portal','2026-12-26T02:03:39Z','2026-12-27T02:03:39Z','missing-storage-and-egress-only','Owner authorized 24 hours; Spark and 90% daily operation caps unchanged']],
  Ledger:[['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind']],
  'Bike Nights Source Order':[['Ordinal','Document ID'],...ids.slice().reverse().map((id,i)=>[i+1,id])],
  'Bike Nights Checkpoints':[['Request ID','Stage','UTC','Document ID','Actor','Previous','After','Revision']]
 };
 const db=new Map(ids.map((id,i)=>[id,{name:ROOT+id,updateTime:rev,fields:enc({club:'Synthetic '+i,dateLocal:day,dateSerial:serial,timeText:'7 PM',location:'Place',visited:null,planToAttend:null,schemaVersion:1})}]));
 opt.mutate?.(rows,db);const log=[];
 const sheet=n=>{
  if(!rows[n])return null;
  const start=n==='Ledger'?5:1,col=n==='Ledger'?2:1;
  return {getLastRow:()=>rows[n].length+start-1,getRange(r,c,count,width){
   assert.equal(c,col);
   const ret={setNumberFormat(){return ret},setValues(v){assert(locked);assert.equal(count,1);assert.equal(r,rows[n].length+start);rows[n].push(Array.from(v[0]));log.push(['sheet',n]);if(n==='Bike Nights Checkpoints'&&v[0][1]==='prepared'&&opt.expireBefore)clock=end;return ret},getValues(){return rows[n].slice(r-start,r-start+count).map(v=>Array.from({length:width},(_,i)=>v[i]??''))}};return ret
  }};
 };
 const response=(status,body)=>({getResponseCode:()=>status,getContentText:()=>JSON.stringify(body)});
 const env={Date:class extends Date{static now(){return clock}constructor(...args){super(...(args.length?args:[clock]))}},Utilities:{formatDate:d=>pacific(d),getUuid:()=>String(++seq).padStart(8,'0')+'-35b1-4d5a-8b79-9d4576bbb5ab'},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},ScriptApp:{getOAuthToken:()=> 'synthetic-google-token'},LockService:{getScriptLock:()=>({tryLock:()=>{assert(!locked);locked=true;return true},releaseLock:()=>locked=false})},DriveApp:{getFileById:v=>{assert.equal(v,'synthetic_source_abcdefgh');return{getAccess:()=>opt.access??'EDIT',getOwner:()=>({getEmail:()=>''})}}},SpreadsheetApp:{openById:v=>{assert.equal(v,'synthetic_journal_abcdefgh');return{getName:()=> 'BSSC OneRoad synthetic',getSheetByName:sheet}},flush:()=>assert(locked)},UrlFetchApp:{fetch:(url,o)=>{
  if(url.includes('cloudbilling.googleapis.com')||url.includes('monitoring.googleapis.com'))throw Error('No quota/billing API access expected');
  if(url.includes('identitytoolkit.googleapis.com')){assert(locked);assert.equal(JSON.parse(o.payload).password,'synthetic-password');log.push(['auth']);return response(200,{localId:opt.uid??'synthetic-uid',email:'bike-scope@example.invalid',idToken:token})}
  assert(locked);assert.equal(rows.Ledger.length,1);assert.equal(o.headers.Authorization,'Bearer '+token);
  if(url.endsWith(':runQuery')){
   const q=JSON.parse(o.payload).structuredQuery;assert.equal(q.from[0].collectionId,'bikeNights');assert.equal(q.limit,50);
   const cursor=q.startAt?.values[0].referenceValue?.slice(ROOT.length),records=[...db.keys()].sort().filter(id=>!cursor||id>cursor).slice(0,50).map(id=>({document:db.get(id)}));log.push(['query',records.length]);
   if(opt.quotaReject)return response(429,{});return response(200,opt.duplicate?[records[0],records[0]]:records);
  }
  if(url.endsWith(':commit')){
   const w=JSON.parse(o.payload).writes[0],id=w.update.name.slice(ROOT.length),old=db.get(id);
   assert.equal(rows['Bike Nights Checkpoints'].at(-1)[1],'prepared');if(w.currentDocument.exists===false){assert.equal(old,undefined);assert.equal(w.updateMask,undefined);}
   else assert.equal(w.currentDocument.updateTime,old.updateTime);
   const record={name:w.update.name,updateTime:newRev,fields:{...(old?.fields||{}),...w.update.fields}};db.set(id,record);log.push(['commit',w.updateMask?.fieldPaths??'create']);
   if(opt.expireAfter)clock=end;
   return opt.lost?response(500,{}):response(200,{writeResults:[{updateTime:newRev}]});
  }
  const id=url.split('/').at(-1);log.push(['get',id]);return db.has(id)?response(200,db.get(id)):response(404,{});
 }}};
 const c=vm.createContext(env);
 for(const f of ['Preflight.gs','BikeNightsCore.gs','BikeNightsCoordinator.gs','BikeNightsBindings.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),c);
 c.identity=e=>({email:e,isAdmin:opt.admin??true,permissions:opt.permissions??{}});
 c.verifiedEmail=email;c.request={action:'portalBikeCutoverSave',id:ids[0],expectedRevision:rev,column:7,value:true,requestId:req};
 const call=r=>{if(r)c.request=r;return JSON.parse(JSON.stringify(vm.runInContext('orBikeCoordinator_(orBikeBindings_(identity)).handle(request,verifiedEmail)',c)))};
 return {call,log,rows,db};
}
test('bundle deterministic from reviewed pure helpers',()=>{
 const expected=fs.readFileSync(path.join(__dirname,'BikeNightsCore.gs'),'utf8');
 const actual=cp.execFileSync('python',['-c',`import runpy;print(runpy.run_path(r"${path.join(__dirname,'bundle-bike-nights.py')}")["bundle"](),end="")`],{encoding:'utf8'});
 assert.equal(actual,expected);
});
test('all three authorized tabs share one 149-record query, three bounded pages, stable source order',()=>{
 const f=fixture();const r=f.call({action:'portalBikeCutoverList',tabs:['dashboard','scorecard','raw']});
 assert.equal(r.source,'firestore');assert.equal(r.views.raw.records.length,149);assert.equal(r.views.raw.records[0].id,ids.at(-1));assert.equal(r.views.raw.values[1][0],'Synthetic 148');
 assert.deepEqual(f.log.filter(x=>x[0]==='query').map(x=>x[1]),[50,50,49]);assert.equal(f.rows.Ledger.length,1);
});
test('scoped dashboard-only role receives no raw data and cannot write',()=>{
 const f=fixture({admin:false,access:'NONE',permissions:{bikenights:'read','bikenights/raw':'none','bikenights/scorecard':'none'}});
 const r=f.call({action:'portalBikeCutoverList',tabs:['dashboard']});assert.deepEqual(Object.keys(r.views),['dashboard']);assert.deepEqual(Object.keys(r.views.dashboard),['values']);
 const before=f.log.length;assert.throws(()=>f.call({action:'portalBikeCutoverList',tabs:['raw']}),/section access denied/);assert.equal(f.log.length,before);
 assert.throws(()=>f.call({action:'portalBikeCutoverSave',id:ids[0],expectedRevision:rev,column:7,value:true,requestId:req}),/write restricted/);
});
test('raw edit authenticated and reserved with durable checkpoint and exact typed readback',()=>{
 const f=fixture();const r=f.call();assert.equal(r.record.record.visited,true);assert.equal(r.record.record.planToAttend,null);
 assert.deepEqual(f.log.map(x=>x[0]),['auth','get','sheet','commit','get','sheet']);assert.equal(f.rows['Bike Nights Checkpoints'].at(-1)[1],'verified');assert.equal(f.rows.Ledger.length,1);
 const before=f.log.length;assert.throws(()=>f.call(),/Duplicate request/);assert.equal(f.log.length,before);
});
test('sheets mode, missing gates, billing on, wrong UID and missing stable order fail closed',()=>{
 for(const opt of [{props:{ONEROAD_BIKE_MODE:'sheets'}},{props:{ONEROAD_BIKE_VERIFIED_GATES:'{}'}},{billing:true}]){
  const f=fixture(opt);assert.throws(()=>f.call(),/not ready/);assert.deepEqual(f.log,[]);
 }
 const uid=fixture({uid:'wrong'});assert.throws(()=>uid.call(),/identity mismatch/);assert.deepEqual(uid.log.map(x=>x[0]),['auth']);
 const cap=fixture({mutate:r=>r['Firebase Usage Relay'][1][7]=18000});assert.equal(cap.call().source,'firestore');
 const empty=fixture({mutate:r=>r['Bike Nights Source Order'].splice(1)});assert.throws(()=>empty.call(),/order unavailable/);assert.deepEqual(empty.log,[]);
});
test('invalid revision, formula edit and duplicate query do not cause mutation',()=>{
 const f=fixture();assert.throws(()=>f.call({action:'portalBikeCutoverSave',id:ids[0],expectedRevision:rev,column:4,value:'January',requestId:req}),/invalid/i);assert.deepEqual(f.log,[]);
 assert.throws(()=>f.call({action:'portalBikeCutoverSave',id:ids[0],expectedRevision:newRev,column:7,value:true,requestId:req}),/Record changed/);assert(!f.log.some(x=>x[0]==='commit'));
 const duplicate=fixture({duplicate:true});assert.throws(()=>duplicate.call({action:'portalBikeCutoverList',tabs:['raw']}),/Duplicate/);
});
test('lost receipt holds next operation; no second mutation or fallback',()=>{
 const f=fixture({lost:true});assert.throws(()=>f.call(),/provider request failed/);assert.equal(f.rows['Bike Nights Checkpoints'].at(-1)[1],'prepared');const before=f.log.length;assert.throws(()=>f.call({action:'portalBikeCutoverList',tabs:['dashboard']}),/unresolved/);assert.equal(f.log.length,before);
});
test('obsolete byte-exception expiry no longer blocks Spark-only operations or readback',()=>{
 for(const opt of [{clock:end,mutate:r=>{delete r['Firebase Usage Relay'];delete r['Verified Usage Snapshots'];delete r['Temporary Byte Exception'];}},{clock:end-1,expireBefore:true},{clock:end-1,expireAfter:true}]){
  const f=fixture(opt);assert.equal(f.call().source,'firestore');assert.equal(f.rows['Bike Nights Checkpoints'].at(-1)[1],'verified');
 }
});
test('provider quota rejection is visible and never automatically retried',()=>{
 const f=fixture({quotaReject:true});assert.throws(()=>f.call({action:'portalBikeCutoverList',tabs:['raw']}),/free-plan limit/);assert.equal(f.log.filter(x=>x[0]==='query').length,1);
});
test('candidate provider fragment permits schema-validated scoped create but no delete or broad write (not provider simulation)',()=>{
 const rules=fs.readFileSync(path.join(__dirname,'bike-nights-rules.fragment'),'utf8');assert.match(rules,/match \/bikeNights\/\{id\}/);assert.match(rules,/request.auth.uid/);assert.match(rules,/request.auth.token.email/);assert.match(rules,/allow create: if orBikeService\(\) && orBikeData\(id\)/);assert.doesNotMatch(rules,/allow\s+(?:delete|write)/);assert.match(rules,/affectedKeys\(\).hasOnly/);
});

const year2027='2027-01-09',newRecord={club:'Synthetic next-year record',dateLocal:year2027,dateSerial:Date.parse(year2027+'T00:00:00Z')/86400000+25569,timeText:'6 PM',location:'New venue',visited:null,planToAttend:false,schemaVersion:1};
const createRequest={action:'portalBikeCutoverCreate',requestId:req,year:'2027',record:newRecord};
test('next year is available without deleting or changing the 149 archived records',()=>{
 const f=fixture(),r=f.call({action:'portalBikeCutoverList',tabs:['dashboard','scorecard','raw'],year:'2027'});
 assert.equal(r.year,'2027');assert.deepEqual(r.availableYears,['2027','2026']);assert.equal(r.views.raw.records.length,0);assert.equal(r.views.raw.values.length,1);assert.equal(f.db.size,149);
 const archive=f.call({action:'portalBikeCutoverList',tabs:['raw'],year:'2026'});assert.equal(archive.views.raw.records.length,149);assert.equal(f.db.size,149);
});
test('new year record is created once, reserved, exact readback verified and appended in durable registry',()=>{
 const f=fixture(),r=f.call(createRequest),id='bn_'+req.replace(/-/g,'');
 assert.equal(r.record.id,id);assert.deepEqual(r.record.record,newRecord);assert.equal(f.db.size,150);
 assert.equal(f.rows['Bike Nights Checkpoints'].at(-2)[5],'null');assert.equal(f.rows['Bike Nights Checkpoints'].at(-1)[1],'verified');
 assert.deepEqual(f.rows['Bike Nights Source Order'].at(-1),[150,id]);
 assert.deepEqual(f.log.filter(x=>x[0]==='commit'),[['commit','create']]);
 const before=f.log.length;assert.throws(()=>f.call(createRequest),/Duplicate request/);assert.equal(f.log.length,before);
 const list=f.call({action:'portalBikeCutoverList',tabs:['raw'],year:'2027'});assert.deepEqual(list.views.raw.records,[{id,revision:newRev}]);assert.equal(list.views.raw.values[1][0],newRecord.club);
});
test('new record cannot be added by an unauthorized user, or into a wrong year or with a bad schema',()=>{
 const denied=fixture({admin:false,access:'NONE',permissions:{bikenights:'read'}});assert.throws(()=>denied.call(createRequest),/write restricted/);assert.equal(denied.log.length,0);
 for(const bad of [{year:'2026'},{record:{...newRecord,location:''}},{record:{...newRecord,dateSerial:0}}]){
 const f=fixture();assert.throws(()=>f.call({...createRequest,...bad}));assert.equal(f.db.size,149);assert(!f.log.some(x=>x[0]==='commit'));
 }
});
test('lost new record receipt holds without retry, and the registry is unchanged',()=>{
 const f=fixture({lost:true});assert.throws(()=>f.call(createRequest),/provider request failed/);assert.equal(f.db.size,150);assert.equal(f.rows['Bike Nights Source Order'].length,150);assert.equal(f.rows['Bike Nights Checkpoints'].at(-1)[1],'prepared');
 const before=f.log.length;assert.throws(()=>f.call({action:'portalBikeCutoverList',tabs:['raw'],year:'2027'}),/unresolved/);assert.equal(f.log.length,before);
});
