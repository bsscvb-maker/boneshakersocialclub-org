const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'SponsorNativeRequestRead.gs'),'utf8');
const header=['Timestamp','Name','Email','Company','Phone','Level','Amount','Documentation Needed','Notes','Invoice #','Status','Invoice Date','Due Date','Payment Received Date','Paid'];
const context=vm.createContext({OR_SR_HEADERS_:header,OR_QUICK_PREFIX_:'projects/demo/databases/(default)/documents/',orSrAssert_:(v,m)=>{if(!v)throw Error(m)}});
vm.runInContext(source,context);
function make(r,opts={}){return {name:'projects/demo/databases/(default)/documents/sponsorRequests/requests-r'+String(r).padStart(6,'0'),data:{sourceRow:r,sourceWorkbookId:'book',sourceSheet:'Requests',sourceHeaders:header,sourceCells:[46000,'Synthetic','test@example.invalid','','','Tier',25,'','','','Pending',46000,46030,'',false],...opts}}}
function project(docs){context.docs=docs;return JSON.parse(JSON.stringify(vm.runInContext("orSponsorNativeRequestsProject_(docs,'book')",context)))}
test('Native request read preserves row anchors, sparse gaps, dates, amount and unchecked status',()=>{const r=project([make(4),make(2)]);assert.deepEqual(r[0],header);assert.deepEqual(r[2],[]);assert.equal(r[1][0],'2025-12-09T00:00:00');assert.equal(r[1][6],25);assert.equal(r[1][14],false);assert.equal(r[3][13],'')});
test('Reject wrong source, duplicate row or malformed checkbox without fallback',()=>{assert.throws(()=>project([make(2),make(2)]),/mapping/);assert.throws(()=>project([make(2,{sourceWorkbookId:'other'})]),/mapping/);const d=make(2);d.data.sourceCells[14]='yes';assert.throws(()=>project([d]),/checkbox/)});
test('Empty view has headers and bounded results fail closed',()=>{assert.deepEqual(project([]),[header]);assert.throws(()=>project(Array.from({length:51},(_,i)=>make(i+2))),/limit/)});
