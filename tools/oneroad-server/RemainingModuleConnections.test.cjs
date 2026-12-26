const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(['VerifiedSnapshotAdapter.gs','RemainingModuleConnections.gs'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')+'\nthis.api={orRemainingView_,orRemainingRequest_,orRemainingRead_,orRemainingBatchGet_};',ctx);
const {orRemainingView_:view,orRemainingRead_:read,orRemainingBatchGet_:batch}=ctx.api;
const plain=x=>JSON.parse(JSON.stringify(x)),prefix='projects/bssc-members-portal/databases/(default)/documents/',ver='2026-12-26T12:00:00Z';
const all=[['sponsors','contributions',"'Sponsor Contributions'!A1:R2000"],['tracker','tasks','getAll'],['storage','inventory',"'Storage Inventory'!A1:K10000"],['marketplace','orders',"'Orders'!A1:T1000"],['membership','roster2026',"'2026'!A1:AH855"],['finance','transactions2026',"'Transactions-2026'!A1:Q"]];
function fixture(module,viewKey,count=1){
 const route=plain(view(module,viewKey)),records=module==='tracker',docs=[],rows=[];
 for(let i=0;i<count;i++){
  const name=prefix+'synthetic_'+module+'/d'+i;
  docs.push({found:{name,updateTime:ver,fields:{a:{stringValue:String(i)},b:{stringValue:'exact'},c:{stringValue:''}}}});
  rows.push({document:name,updateTime:ver,fields:records?['a','b']:['a','b','c']});
 }
 const manifest={project:'bssc-members-portal',schema:1,module,collections:['synthetic_'+module],source:{book:route.book,range:route.range,render:route.render},views:[{key:viewKey,format:records?'records':'sheet',columns:records?['id','text']:['a','b','c'],rowCount:count,rows,rowWidths:rows.map(()=>2)}]};
 const events=[],q={project:'bssc-members-portal',quotaEvidenceReady:true,quotaExecutionReady:true,missing:[],hold:[],waivedMissing:[],exceptionExpiresAt:null,checkedAt:new Date().toISOString()};
 const b={exclusive:f=>{events.push('lock');return f();},mode:()=> 'firestore',permission:()=>true,sparkVerified:()=>true,evidence:()=>q,manifest:()=>manifest,reconciled:()=>true,reserve:(r,bounds)=>{events.push(['reserve',plain(bounds)]);return {persisted:true,project:q.project,cap:0.9,bounds,quota:q};},scopedToken:()=>{events.push('token');return 'synthetic';},batchGet:names=>{events.push(['provider',names.length]);return docs.filter(d=>names.includes(d.found.name));}};
 return {route,manifest,events,q,b,docs,request:{action:'oneRoadRemainingRead',module,view:viewKey}};
}
for(const [module,key,range] of all)test(module+' exact source selector, reserved read and correct existing response',()=>{
 const f=fixture(module,key);
 assert.equal(f.route.range,range);
 assert.deepEqual(plain(read(f.request,'verified@example.invalid',f.b)),module==='tracker'?[{id:'0',text:'exact'}]:[['0','exact']]);
 assert.deepEqual(f.events,['lock',['reserve',[2,0,0,0,4194304]],'token',['provider',1]]);
});
const failures=[
 ['inactive mode',f=>f.b.mode=()=> 'sheets'],['denied role',f=>f.b.permission=()=>false],['not Spark',f=>f.b.sparkVerified=()=>false],
 ['unknown transfer',f=>{f.q.missing=['egress'];f.q.quotaEvidenceReady=false;}],
 ['historical exception',f=>{f.q.waivedMissing=['egress'];}],['stale metrics',f=>{f.q.checkedAt='2000-01-01T00:00:00Z';}],
 ['unverified manifest',f=>f.b.reconciled=()=>false],['wrong source book',f=>f.manifest.source.book='foreign'],['wrong range',f=>f.manifest.source.range='Other!A1:Z100'],
 ['wrong render',f=>f.manifest.source.render='FORMULA'],['wrong module',f=>f.manifest.module='finance'],
 ['failed reservation',f=>f.b.reserve=()=>({persisted:false})],['wrong cap',f=>{const old=f.b.reserve;f.b.reserve=(...args)=>({...old(...args),cap:1});}],
 ['wrong reservation',f=>{const old=f.b.reserve;f.b.reserve=(...args)=>({...old(...args),bounds:[0,0,0,0,0]});}],
 ['unknown view',f=>f.request.view='admin'],['caller supplied collection',f=>f.request.collection='test']
];
for(const [label,change] of failures)test('stops before provider: '+label,()=>{const f=fixture('sponsors','contributions');change(f);assert.throws(()=>read(f.request,'verified@example.invalid',f.b));assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]==='provider'),false);});
test('empty view cannot bypass missing metric',()=>{const f=fixture('sponsors','requests',0);f.q.missing=['egress'];assert.throws(()=>read(f.request,'verified@example.invalid',f.b));});
test('bounded batches reserve separately, preserve order, no retry',()=>{const f=fixture('finance','transactions2026',205);assert.equal(read(f.request,'verified@example.invalid',f.b).length,205);assert.deepEqual(f.events.filter(x=>Array.isArray(x)&&x[0]==='provider'),[['provider',100],['provider',100],['provider',5]]);});
test('duplicate task IDs remain a hard stop, never collapse data',()=>{const f=fixture('tracker','tasks',2);f.docs[1].found.fields.a.stringValue='0';assert.throws(()=>read(f.request,'verified@example.invalid',f.b));});
test('ragged legacy rows must not discard meaningful trailing data',()=>{const f=fixture('storage','inventory');f.docs[0].found.fields.c.stringValue='not blank';assert.throws(()=>read(f.request,'verified@example.invalid',f.b));});
test('no route for BFT dependencies, auth identities, or financial payment action',()=>{for(const [module,key] of [['sponsors','bft'],['membership','auth'],['marketplace','checkout'],['finance','payment']])assert.throws(()=>view(module,key));});
test('actual transport uses fixed REST project, bearer, no redirects or retries',()=>{
 let called=0;ctx.UrlFetchApp={fetch:(url,opts)=>{called++;assert.equal(url,'https://firestore.googleapis.com/v1/projects/bssc-members-portal/databases/(default)/documents:batchGet');assert.equal(opts.headers.Authorization,'Bearer aa.bb.cc');assert.equal(opts.followRedirects,false);assert.deepEqual(JSON.parse(opts.payload),{documents:[prefix+'test/doc']});return {getResponseCode:()=>200,getContentText:()=>'[{"found":{}}]'};}};
 assert.equal(batch([prefix+'test/doc'],'aa.bb.cc').length,1);assert.equal(called,1);
 assert.throws(()=>batch(['projects/other/databases/(default)/documents/test/doc'],'aa.bb.cc'));assert.equal(called,1);
 ctx.UrlFetchApp={fetch:()=>{called++;return {getResponseCode:()=>403}}};assert.throws(()=>batch([prefix+'test/doc'],'aa.bb.cc'));assert.equal(called,2);
});
