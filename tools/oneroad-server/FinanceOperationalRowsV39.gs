/** Private adapter. Caller must hold the broker lock and supply a verified writer session. */
function orFinanceOperationV39_(session,req,io){
 const check=orFinancePlanAssert_, widths={'bank-feed':11,'bank-review':8,'bank-status':2,control:8,tally:15};
 const {kind,key,operationId,revision,cells}=req;
 check(Object.prototype.hasOwnProperty.call(widths,kind)&&typeof key==='string'&&/^[a-f0-9]{64}$/.test(key),'Invalid Finance row');
 check(orFinanceFenceRoleV38_(session,req.scope,[kind]),'Writer not authorized');
 check(typeof operationId==='string'&&orFinanceFenceIdV38_(operationId)&&Number.isSafeInteger(revision)&&revision>=0&&revision<10000000,'Invalid operation');
 check(Array.isArray(cells)&&cells.length===widths[kind]&&cells.every(v=>v===null||typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=1024),'Invalid operational values');
 check(io.authority()==='firebase-native-verified','Finance operation held');
 const path='/financeOperationalRows2026/'+kind+'-'+key;
 io.reserve('operational',[2,1,0,65536,139264]);
 const prior=io.get(path,true);
 const verify=d=>d?.data?.key===key&&d.data.kind===kind&&d.data.revision===revision+1&&d.data.operationId===operationId&&orFinanceStableRequestV36_(d.data.cells)===orFinanceStableRequestV36_(cells);
 if(prior?.data.operationId===operationId){
   check(verify(prior),'Operation reference conflict');
   return {verified:true,duplicate:true,operationId,revision:revision+1};
 }
 check(prior?prior.data.revision===revision&&prior.data.kind===kind&&prior.data.key===key&&!!prior.updateTime:revision===0,'Stale operational record');
 const fields=orFinanceAtomicFields_({kind,key,operationId,revision:revision+1,cells});
 const write={update:{name:io.config.documentsRoot+path.slice(1),fields},updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}],currentDocument:prior?{updateTime:prior.updateTime}:{exists:false}};
 check(io.authority()==='firebase-native-verified','Finance authority changed');
 const result=io.fetch('post',':commit',{writes:[write]},8192);
 check(result.code===200&&JSON.parse(result.body).writeResults?.length===1,'Unconfirmed Finance operation; reconcile by original reference');
 check(verify(io.get(path,false)),'Finance operation readback mismatch');
 return {verified:true,duplicate:false,operationId,revision:revision+1};
}
