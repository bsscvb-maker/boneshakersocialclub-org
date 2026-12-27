const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'Preflight.gs'),'utf8');
const now=Date.parse('2026-12-26T01:00:00Z'),owner='synthetic@club.example',day='2026-12-25',id='synthetic_private_journal_12345';
const iso=t=>new Date(t).toISOString(),pacific=ts=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(ts);const m=Object.fromEntries(p.map(x=>[x.type,x.value]));return m.year+'-'+m.month+'-'+m.day};
function fixture(options={}){
 const now=options.clock??Date.parse('2026-12-26T01:00:00Z'),day=pacific(new Date(now));
 const relay=[['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest'],['oneroad-relay-v1','cloud-monitoring','bssc-members-portal',day,iso(now-1000),iso(now-5*60000),100,50,1,1024,'',iso(now-5*60000),iso(now-5*60000),iso(now-5*60000),iso(now-5*60000)]];
 const manual=[['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference'],['storage','','','','',''],['egress',2048,iso(now-1000),iso(now-500),'Firebase console','synthetic evidence']];
 const ledger=[['Event ID','Timestamp UTC','Mode','Reads','Writes','Deletes','Storage bytes reserved','Transfer bytes reserved','Kind']];
 const sheets={'Firebase Usage Relay':relay,'Verified Usage Snapshots':manual,Ledger:ledger};
 options.mutate?.(sheets);
 const audit={opened:0,locked:0,released:0,read:0};
 const env={Date:class extends Date{static now(){return now}},Utilities:{formatDate:(d)=>pacific(d)},Session:{getActiveUser:()=>({getEmail:()=>options.active===undefined?owner:options.active}),getEffectiveUser:()=>({getEmail:()=>options.effective===undefined?owner:options.effective})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='ONEROAD_OWNER_EMAIL'?owner:k==='ONEROAD_PRIVATE_JOURNAL_ID'?id:null})},LockService:{getScriptLock:()=>({tryLock:()=>{audit.locked++;return options.busy!==true},releaseLock:()=>audit.released++})},
 SpreadsheetApp:{openById:(v)=>{
   assert.equal(v,id);audit.opened++;
   return {getName:()=>options.name||'BSSC OneRoad — synthetic',getSheetByName:n=>{
     if(!sheets[n])return null;
     return {getLastRow:()=>sheets[n].length+(n==='Ledger'?4:0),getRange:(start,col,count,width)=>{
       assert.equal(start,n==='Ledger'?5:1);assert.equal(col,n==='Ledger'?2:1);audit.read++;
       return {getValues:()=>sheets[n].slice(0,count).map(r=>Array.from({length:width},(_,i)=>r[i]??''))};
     }};
   }};
 }}};

 const context=vm.createContext(env);vm.runInContext(source,context);
 return {call:()=>JSON.parse(JSON.stringify(vm.runInContext('oneRoadServerPreflight()',context))),audit};
}
test('Owner identity is server-derived; missing/wrong identity cannot open journal',()=>{for(const cfg of [{active:''},{active:'member@club.example'},{effective:'other@club.example'}]){const f=fixture(cfg);assert.throws(f.call,/Owner-only/);assert.equal(f.audit.opened,0);assert.equal(f.audit.locked,0)}});
test('Read-only preflight uses owner, lock, private source, all five metrics; production remains false',()=>{const f=fixture(),r=f.call();assert.equal(r.quotaEvidenceReady,true);assert.deepEqual(r.missing,[]);assert.deepEqual(r.hold,[]);assert.equal(r.productionEnabled,false);assert.deepEqual(f.audit,{opened:1,locked:1,released:1,read:3})});
test('Missing actual storage and egress cannot become zero or authorize a cutover',()=>{const f=fixture({mutate:s=>{s['Firebase Usage Relay'][1][9]='';s['Verified Usage Snapshots'][2]=['egress']}}),r=f.call();assert.deepEqual(r.missing,['storage','egress']);assert.equal(r.quotaEvidenceReady,false);assert.equal(r.productionEnabled,false)});
test('Unsupported outbound value from relay is rejected even when manual evidence exists',()=>{const f=fixture({mutate:s=>s['Firebase Usage Relay'][1][10]=42});assert.throws(f.call,/Unsupported provider transfer/);assert.equal(f.audit.released,1)});
test('Stale or future snapshot and month mismatch refuse quota evidence',()=>{const f=fixture({mutate:s=>{s['Firebase Usage Relay'][1][5]=iso(now-60*60000);s['Verified Usage Snapshots'][2][2]=iso(now+1000)}}),r=f.call();assert.equal(r.quotaEvidenceReady,false);assert.deepEqual(r.missing,['reads','writes','deletes','storage','egress'])});
test('Exact manual storage evidence can fill absent provider sample but unverified evidence cannot',()=>{const make=source=>fixture({mutate:s=>{s['Firebase Usage Relay'][1][9]='';s['Verified Usage Snapshots'][1]=['storage',3000,iso(now-1000),iso(now-500),source,'synthetic evidence']}}).call();assert.equal(make('Google Cloud console').quotaEvidenceReady,true);assert.deepEqual(make('Estimated from file sizes').missing,['storage'])});
test('No custom percentage or independent reservation stop remains',()=>{const f=fixture({mutate:s=>{s['Firebase Usage Relay'][1][6]=45000;s.Ledger.push(['reserve-001',iso(now-1000),'migration',36000,0,0,0,0,'reserved'])}}),r=f.call();assert.deepEqual(r.hold,[]);assert.equal(r.quotaEvidenceReady,true)});
test('Historical reservations are audit only, including storage and egress',()=>{const f=fixture({mutate:s=>{s.Ledger.push(['reserve-001',iso(now-86400000),'migration',40000,20000,0,800000000,0,'reserved'],['reserve-002',iso(now-86400000),'rehearsal',100000,0,0,0,10000000000,'reserved'])}}),r=f.call();assert.deepEqual(r.hold,[]);assert.equal(r.productionEnabled,false)});
test('Malformed or duplicate durable journal refuses; lock is released',()=>{const f=fixture({mutate:s=>{const row=['reserve-001',iso(now-500),'migration',1,0,0,0,0,'reserved'];s.Ledger.push(row,row)}});assert.throws(f.call,/Invalid or duplicate/);assert.equal(f.audit.released,1)});
test('Concurrent lock refusal performs no read; wrong journal name fails closed',()=>{const f=fixture({busy:true});assert.throws(f.call,/busy/);assert.equal(f.audit.opened,0);const g=fixture({name:'Other'});assert.throws(g.call,/identity mismatch/);assert.equal(g.audit.released,1)});

test('Fresh previous-month transfer evidence cannot cross Pacific month boundary',()=>{
 const at=Date.parse('2027-01-01T08:06:00Z');
 const f=fixture({clock:at,mutate:s=>{s['Verified Usage Snapshots'][2][2]=iso(at-7*60000);s['Verified Usage Snapshots'][2][3]=iso(at-1000)}});
 const r=f.call();assert.deepEqual(r.missing,['egress']);assert.equal(r.quotaEvidenceReady,false);
});
test('Current journal schema and project cannot be replaced by caller',()=>{
 const f=fixture({mutate:s=>s['Firebase Usage Relay'][1][2]='another-project'});
 assert.deepEqual(f.call().missing,['reads','writes','deletes','storage']);
 const g=fixture({mutate:s=>s.Ledger[0][0]='wrong-header'});assert.throws(g.call,/schema changed/);
});

const exceptionStart=Date.parse('2026-12-26T02:03:39Z'),exceptionEnd=exceptionStart+86400000;
const exceptionRows=()=>[
 ['Exception ID','Project','Starts UTC','Expires UTC','Scope','Approval'],
 ['oneroad-byte-exception-20261225','bssc-members-portal','2026-12-26T02:03:39Z','2026-12-27T02:03:39Z','missing-storage-and-egress-only','Owner authorized 24 hours; Spark and 90% daily operation caps unchanged']
];
const missingBytes=s=>{s['Firebase Usage Relay'][1][9]='';s['Verified Usage Snapshots'][2]=['egress'];s['Temporary Byte Exception']=exceptionRows();};
test('owner exception permits only missing bytes during exact 24-hour window, never claims measured evidence',()=>{
 for(const clock of [exceptionStart,exceptionStart+1000,exceptionEnd-1]){
  const r=fixture({clock,mutate:missingBytes}).call();
  assert.equal(r.quotaExecutionReady,true);assert.equal(r.quotaEvidenceReady,false);assert.deepEqual(r.waivedMissing,['storage','egress']);assert.deepEqual(r.missing,['storage','egress']);assert.equal(r.exceptionExpiresAt,iso(exceptionEnd));assert.equal(r.productionEnabled,false);
 }
 for(const clock of [exceptionStart-1,exceptionEnd,exceptionEnd+1]){
  const r=fixture({clock,mutate:missingBytes}).call();assert.equal(r.quotaExecutionReady,false);assert.deepEqual(r.waivedMissing,[]);
 }
});
test('altered/missing/duplicated approval row or altered duration never grants exception',()=>{
 for(const alter of [s=>delete s['Temporary Byte Exception'],s=>s['Temporary Byte Exception'][1][3]=iso(exceptionEnd+1),s=>s['Temporary Byte Exception'][1][1]='other-project',s=>s['Temporary Byte Exception'][1][4]='all-metrics',s=>s['Temporary Byte Exception'].push(s['Temporary Byte Exception'][1])]){
  const r=fixture({clock:exceptionStart+1000,mutate:s=>{missingBytes(s);alter(s)}}).call();assert.equal(r.quotaExecutionReady,false);assert.deepEqual(r.waivedMissing,[]);
 }
});
test('active exception does not waive stale daily ops or full measured Spark limits',()=>{
 const daily=fixture({clock:exceptionStart+1000,mutate:s=>{missingBytes(s);s['Firebase Usage Relay'][1][6]='';}}).call();assert.equal(daily.quotaExecutionReady,false);assert(daily.missing.includes('reads'));
 for(const [col,value,metric] of [[6,50000,'reads'],[7,20000,'writes'],[9,1073741824,'storage']]){
  const r=fixture({clock:exceptionStart+1000,mutate:s=>{missingBytes(s);s['Firebase Usage Relay'][1][col]=value;}}).call();assert.equal(r.quotaExecutionReady,false);assert(r.hold.includes(metric));assert(!r.waivedMissing.includes(metric));
 }
 const x=fixture({clock:exceptionStart+1000,mutate:s=>{missingBytes(s);s.Ledger.push(['reserve-bytes',iso(exceptionStart),'migration',0,0,0,900000000,0,'reserved']);}}).call();assert.equal(x.quotaExecutionReady,true);assert(!x.hold.includes('storage'));
});

test('Owner retired historical estimated egress and missing-transfer stop; measured limits and other evidence remain',()=>{
 const ledger=s=>s.Ledger.push(['reserve-egress',iso(now-1000),'migration',0,0,0,0,9000000000,'reserved']);
 const low=fixture({mutate:ledger}).call();assert(!low.hold.includes('egress'));assert.equal(low.quotaEvidenceReady,true);
 const high=fixture({mutate:s=>{ledger(s);s['Verified Usage Snapshots'][2][1]=10*1073741824;}}).call();assert(high.hold.includes('egress'));assert.equal(high.quotaExecutionReady,false);
 const unknown=fixture({mutate:s=>{ledger(s);s['Verified Usage Snapshots'][2]=['egress'];}}).call();assert(unknown.missing.includes('egress'));assert(!unknown.hold.includes('egress'));assert.equal(unknown.quotaExecutionReady,true);assert.equal(unknown.quotaEvidenceReady,false);
});

test('Exact published free limit allowed, projected overflow held, unrelated exhausted metric never blocks operation',()=>{let x=fixture({mutate:s=>s['Firebase Usage Relay'][1][6]=49997}).call();assert.equal(x.quotaExecutionReady,true);x=fixture({mutate:s=>s['Firebase Usage Relay'][1][6]=49998}).call();assert(x.hold.includes('reads'));assert.equal(x.quotaExecutionReady,false);x=fixture({mutate:s=>s['Firebase Usage Relay'][1][8]=20000}).call();assert.equal(x.quotaExecutionReady,true);});
