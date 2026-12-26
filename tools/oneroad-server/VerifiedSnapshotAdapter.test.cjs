const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/VerifiedSnapshotAdapter.gs','utf8');
const ctx=vm.createContext({});
vm.runInContext(src+'\nthis.api={orSnapshotPlan_,orSnapshotProject_,orSnapshotEvidenceReady_};',ctx);
const {orSnapshotPlan_:plan,orSnapshotProject_:project,orSnapshotEvidenceReady_:ready}=ctx.api;
const plain=x=>JSON.parse(JSON.stringify(x));
const prefix='projects/bssc-members-portal/databases/(default)/documents/';
const version='2026-12-26T12:34:56.123456Z';
function fixture(module='sponsors',format='sheet'){
 const collection='synthetic_'+module,document=prefix+collection+'/record-1';
 const row={document,updateTime:version,fields:['name','count','active','empty','formula']};
 const view={key:'example',format,columns:['name','count','active','empty','formula'],rowCount:format==='sheet'?3:1,rows:format==='sheet'?[{literal:['Name','Count','Active','Empty','Formula']},row,{literal:['','','','','']}]:[row]};
 const manifest={module,schema:1,project:'bssc-members-portal',collections:[collection],views:[view]};
 const found={found:{name:document,updateTime:version,fields:{name:{stringValue:'00123'},count:{integerValue:'0'},active:{booleanValue:false},empty:{stringValue:''},formula:{stringValue:'=A1'}}}};
 return {manifest,view,row,found};
}
for(const module of ['sponsors','tracker','storage','marketplace','membership','finance']){
 test(module+' exact projection of synthetic sheet',()=>{
  const {manifest,found}=fixture(module);
  assert.deepEqual(plain(plan(manifest,'example').documents),[found.found.name]);
  assert.deepEqual(plain(project(manifest,'example',[found])),{values:[['Name','Count','Active','Empty','Formula'],['00123',0,false,'','=A1'],['','','','','']]});
 });
 test(module+' record projection preserves types',()=>{
  const {manifest,found}=fixture(module,'records');
  assert.deepEqual(plain(project(manifest,'example',[found])),{records:[{name:'00123',count:0,active:false,empty:'',formula:'=A1'}]});
 });
}
const rejects=[
 ['foreign project',(f)=>f.manifest.project='other'],
 ['foreign document',(f)=>f.row.document=f.row.document.replace('bssc-members-portal','other')],
 ['unexpected collection',(f)=>f.row.document=prefix+'other/test'],
 ['subcollection',(f)=>f.row.document+='/other/test'],
 ['unknown module',(f)=>f.manifest.module='admin'],
 ['duplicate view',(f)=>f.manifest.views.push(f.view)],
 ['incomplete rows',(f)=>f.view.rows.pop()],
 ['missing field',(f)=>delete f.found.found.fields.empty],
 ['wrong revision',(f)=>f.found.found.updateTime='2026-12-27T00:00:00Z'],
 ['wrong document',(f)=>f.found.found.name+='2'],
 ['unsafe integer',(f)=>f.found.found.fields.count={integerValue:'9007199254740993'}],
 ['ambiguous value',(f)=>f.found.found.fields.count={integerValue:'1',doubleValue:1}],
 ['implicit null',(f)=>f.found.found.fields.empty={nullValue:null}],
 ['unmapped timestamp',(f)=>f.found.found.fields.empty={timestampValue:version}],
 ['prototype field',(f)=>f.row.fields[0]='__proto__'],
 ['invalid literal width',(f)=>f.view.rows[0].literal.pop()]
];
for(const [name,change] of rejects)test('rejects '+name,()=>{const f=fixture();change(f);assert.throws(()=>project(f.manifest,'example',[f.found]),/Verified snapshot unavailable/);});
test('rejects missing, duplicated or extra responses',()=>{
 const f=fixture();
 for(const r of [[],[f.found,f.found],[{missing:f.found.found.name}]])assert.throws(()=>project(f.manifest,'example',r));
});
test('provider order does not change legacy order',()=>{
 const f=fixture(),second=JSON.parse(JSON.stringify(f.found)),row=JSON.parse(JSON.stringify(f.row));
 second.found.name+='2';second.found.fields.name.stringValue='second';row.document=second.found.name;f.view.rows.push(row);f.view.rowCount++;
 assert.equal(project(f.manifest,'example',[second,f.found]).values[3][0],'second');
});
test('explicit blank slot is preserved; not an implicit missing field',()=>{
 const f=fixture();f.row.fields[3]=null;delete f.found.found.fields.empty;
 assert.equal(project(f.manifest,'example',[f.found]).values[1][3],'');
});
test('strict gate rejects unknown transfer and historical exception',()=>{
 const full={project:'bssc-members-portal',quotaEvidenceReady:true,quotaExecutionReady:true,missing:[],hold:[],waivedMissing:[],exceptionExpiresAt:null};
 assert.equal(ready(full),true);
 for(const patch of [{quotaEvidenceReady:false},{missing:['egress']},{hold:['reads']},{waivedMissing:['egress']},{exceptionExpiresAt:version},{quotaExecutionReady:false},{project:'other'}])assert.equal(ready({...full,...patch}),false);
 assert.equal(ready(null),false);
});
