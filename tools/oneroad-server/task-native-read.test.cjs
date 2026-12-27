const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function context(){
 const ctx=vm.createContext({Date,OR_QUICK_PREFIX_:'projects/bssc-members-portal/databases/(default)/documents/',orSrAssert_:(ok,msg)=>{if(!ok)throw Error(msg)},orPrivateSourceHash_:v=>v,orSrCell_:v=>v instanceof Date?v.toISOString():v,orSrEqual_:(raw,shown,v)=>raw===v||shown===v});
 vm.runInContext(fs.readFileSync(__dirname+'/TaskTrackerNativeRead.gs','utf8')+';this.views=OR_TASK_NATIVE_VIEWS_',ctx);return ctx;
}
function fixture(ctx,tab){
 const spec=ctx.views[tab],raw=[Array(spec.width).fill('Header')],docs=[];
 for(let i=0;i<spec.expected;i++){
  const row=Array(spec.width).fill('');
  row[0]=i<2?'duplicate':'id'+i;row[1]='Description '+i;
  if(tab==='Tasks'){row[2]='tier2';row[3]='ready';row[4]=new Date('2026-12-25T00:00:00Z')}
  else{row[2]='Intake '+i;row[6]='Open'}
  raw.push(row);docs.push({name:ctx.OR_QUICK_PREFIX_+spec.collection+'/doc'+i,data:{sourceWorkbookId:spec.book,sourceSheet:tab,sourceRow:i+2,sourceCells:row.map(v=>v instanceof Date?v.toISOString():v)}});
 }
 return {docs,source:{raw,display:raw.map(r=>r.map(v=>String(v))),zone:'America/New_York'}};
}
test('saved tasks retain duplicate business IDs, distinct rows, order and dates',()=>{
 const c=context(),{docs,source}=fixture(c,'Tasks'),m=c.orTaskNativeBuild_(docs,'Tasks',source),rows=c.orTaskNativeProject_(docs.slice().reverse(),m);
 assert.equal(rows.length,121);assert.equal(rows[0].id,rows[1].id);assert.notEqual(rows[0].text,rows[1].text);assert.equal(rows[0].createdAt,'2026-12-25T00:00:00.000Z');
});
test('intake retains all rows and existing formatted API shape',()=>{
 const c=context(),{docs,source}=fixture(c,'BSSC Task Intake'),m=c.orTaskNativeBuild_(docs,'BSSC Task Intake',source),rows=c.orTaskNativeProject_(docs,m);
 assert.equal(rows.length,157);assert.equal(rows[0][0],'duplicate');assert.equal(rows[0][2],'Intake 0');assert.equal(rows[0].length,7);
});
test('missing documents and duplicate source anchors fail closed',()=>{
 const c=context(),{docs,source}=fixture(c,'Tasks');assert.throws(()=>c.orTaskNativeBuild_(docs.slice(1),'Tasks',source),/dimensions/);
 docs[1].data.sourceRow=2;assert.throws(()=>c.orTaskNativeBuild_(docs,'Tasks',source),/anchor/);
});
test('wrong collection or changed value cannot pass acceptance',()=>{
 const c=context(),{docs,source}=fixture(c,'Tasks');
 docs[0].name=docs[0].name.replace('taskTrackerHistory','taskIntakeHistory');assert.throws(()=>c.orTaskNativeBuild_(docs,'Tasks',source),/anchor/);
 docs[0].name=docs[0].name.replace('taskIntakeHistory','taskTrackerHistory');docs[0].data.sourceCells[1]='Changed';assert.throws(()=>c.orTaskNativeBuild_(docs,'Tasks',source),/parity/);
});
