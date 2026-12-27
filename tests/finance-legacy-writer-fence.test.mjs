import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyFinanceLegacyWrite,createFinanceLegacyWriterFence} from '../docs/management/finance-legacy-writer-fence.mjs';
const book='synthetic-workbook',base='https://sheets.googleapis.com/v4/spreadsheets/'+book,ids={123:'Transactions-2026'};
const put=range=>({url:base+'/values/'+encodeURIComponent(range),options:{method:'PUT',body:JSON.stringify({range,values:[[1]]})}});
const batch=ranges=>({url:base+'/values:batchUpdate',options:{method:'POST',body:JSON.stringify({data:ranges.map(range=>({range,values:[[1]]}))})}});
const cls=(x)=>classifyFinanceLegacyWrite(x.url,x.options,book,ids);
test('exact direct and batch legacy writer targets protected, unrelated planning and audit paths stay available',()=>{
 assert.deepEqual(cls(put("'Transactions-2026'!A2:Q2")),{kind:'protected',targets:['transactions']});
 assert.deepEqual(cls(put("'Tally 2026'!L2")),{kind:'protected',targets:['tally']});
 assert.deepEqual(cls(batch(["'Transactions-2026'!O12","'Control-2026'!E7","'Bank Sync Status'!B2"])),{kind:'protected',targets:['bank-status','control','transactions']});
 assert.deepEqual(cls(batch(["'Budget-2027 Draft'!F2","'Portal Activity Log'!A:E"])),{kind:'unrelated',targets:[]});
 assert.deepEqual(cls({url:base+'/values/'+encodeURIComponent("'Chase Bank Feed'!A1:K"),options:{method:'GET'}}),{kind:'read',targets:[]});
});
test('mixed protected and planning batch needs permit; unknown, historical, summary or structural write fails closed',()=>{
 assert.deepEqual(cls(batch(["'Operating Budget'!A1","'Tally 2026'!A2:O2"])),{kind:'protected',targets:['tally']});
 for(const x of [put("'Transactions-2025'!A2"),put("'Dashboard-2026'!B2"),put("'Unknown'!A2"),put('A2'),{url:base+':batchUpdate',options:{method:'POST',body:JSON.stringify({requests:[{deleteSheet:{sheetId:123}}]})}},{url:base+'/values:batchUpdateByDataFilter',options:{method:'POST',body:'{}'}}]){
  assert.equal(cls(x).kind,'deny');
 }
 const bad=put("'Transactions-2026'!A2");bad.options.body=JSON.stringify({range:"'Operating Budget'!A2"});assert.equal(cls(bad).kind,'deny');
});
test('existing append date formatting and audit creation have distinct scopes; alternate official sheets endpoint is covered',()=>{
 assert.deepEqual(cls({url:base+':batchUpdate',options:{method:'POST',body:JSON.stringify({requests:[{repeatCell:{range:{sheetId:123,startRowIndex:1,endRowIndex:2},fields:'userEnteredFormat.numberFormat'}}]})}}),{kind:'protected',targets:['transactions']});
 assert.deepEqual(cls({url:base+':batchUpdate',options:{method:'POST',body:JSON.stringify({requests:[{addSheet:{properties:{title:'Portal Activity Log'}}}]})}}),{kind:'unrelated',targets:[]});
 const x=put("'Tally 2026'!B2");x.url=x.url.replace('https://sheets.googleapis.com/v4/','https://www.googleapis.com/sheets/v4/');assert.equal(cls(x).kind,'protected');
});
function setup({permit=true,resolve=true,sendMode='ok',expire=false}={}){
 let session='authorized',calls=[],sent=0;
 const fence=createFinanceLegacyWriterFence({workbookId:book,protectedSheetIds:ids,getSession:()=>session,getScope:()=> 'transactions2026',uuid:()=> 'synthetic-permit-00001',request:async(action,payload)=>{
  calls.push({action,payload});
  if(action==='portalFinanceLegacyWriterPermit'){if(!permit)throw Error('legacy fenced');return {schema:1,source:'sheets',legacyWritesAllowed:true,permitId:payload.permitId,generation:2,targets:payload.targets,deadlineAt:Date.now()+(expire?-1:60000)};}
  if(!resolve)throw Error('receipt unavailable');
  return {schema:1,permitId:payload.permitId,outcome:payload.outcome,verified:true};
 }});
 const send=async()=>{sent++;if(sendMode==='network')throw Error('timeout');if(sendMode==='session')session='changed';return {ok:sendMode!=='http',status:sendMode==='http'?500:200};};
 return {fence,calls,sent:()=>sent,send};
}
test('protected write receives exact permit and verified completion, no business data sent to permit route',async()=>{
 const a=setup(),x=put("'Transactions-2026'!A2:Q2");await a.fence(x.url,x.options,a.send);assert.equal(a.sent(),1);assert.deepEqual(a.calls.map(x=>x.action),['portalFinanceLegacyWriterPermit','portalFinanceLegacyWriterResolve']);assert.deepEqual(a.calls[0].payload.targets,['transactions']);assert.equal(a.calls[1].payload.outcome,'confirmed');assert.doesNotMatch(JSON.stringify(a.calls),/values|A2:Q2/);
});
test('fenced or malformed scope never dispatches a protected request; unrelated writes use old path',async()=>{
 const a=setup({permit:false}),x=put("'Transactions-2026'!A2");await assert.rejects(a.fence(x.url,x.options,a.send),/fenced/);assert.equal(a.sent(),0);
 const y=put("'Budget-2027 Draft'!F2");await a.fence(y.url,y.options,a.send);assert.equal(a.sent(),1);assert.equal(a.calls.length,1);
});
test('expired permit acknowledged as not dispatched, network or HTTP failure remains uncertain without retry',async()=>{
 for(const [options,outcome,sent] of [[{expire:true},'not-dispatched',0],[{sendMode:'network'},'uncertain',1],[{sendMode:'http'},'uncertain',1]]){
  const a=setup(options),x=put("'Transactions-2026'!A2");await assert.rejects(a.fence(x.url,x.options,a.send));assert.equal(a.sent(),sent);assert.equal(a.calls.at(-1).payload.outcome,outcome);
 }
});
test('successful write with lost receipt or changed session is not automatically retried or falsely resolved',async()=>{
 const x=put("'Transactions-2026'!A2");const a=setup({resolve:false});await assert.rejects(a.fence(x.url,x.options,a.send),/Do not retry/);assert.equal(a.sent(),1);
 const b=setup({sendMode:'session'});await assert.rejects(b.fence(x.url,x.options,b.send),/changed sign-in/);assert.equal(b.sent(),1);assert.equal(b.calls.length,1);
});
