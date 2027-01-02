const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync('docs/management/index.html','utf8');
const code=src.slice(src.indexOf('async function membershipOverview11'),src.indexOf('async function loadMembershipSheetSource'));
const target={replaceChildren(){this.innerHTML=''},lastElementChild:{},firstElementChild:{}},status={classList:{remove(){}}};
let calls=0,report=0,reply={totals11:{active:48,prospects:5,suspended:1,other:0}};
const c={document:{getElementById:id=>id==='membershipStatus'?status:target},membershipSheetConfig:{'Dashboard 2027':{}},accessToken:'test',window:{async bsscNativeMembershipRequest(a,d){calls++;assert.equal(a,'portalMembershipNativeStatus');assert.equal(d.sheet,'2027');assert.equal(d.overview11,true);return reply}}};
const loader=src.slice(src.indexOf('async function loadMembershipSheetSource'),src.indexOf('const range = sheetName === \'2027\'')); 
vm.runInNewContext(code+loader+'throw Error("unexpected full read")}catch(e){throw e}}',c);
(async()=>{
 await c.loadMembershipSheetSource('Dashboard 2027',false,()=>true);
 assert.equal(calls,1);assert.match(target.innerHTML,/>48</);assert.match(status.textContent,/Firebase/);
 const open=()=>c.membershipOverview11(target,status,()=>true,()=>report++);
 await open();assert.equal(report,0);target.lastElementChild.onclick();assert.equal(report,1);
 reply={needsRefresh11:true};await open();assert.match(target.innerHTML,/Update totals/);assert.equal(calls,3);
 reply={};await open();assert.equal(target.innerHTML,'');assert.match(status.textContent,/unavailable/);
 reply={totals11:{active:48,prospects:5,suspended:1,other:0}};const p=open();c.accessToken='changed';await p;assert.equal(target.innerHTML,'');
 console.log('Membership entry, explicit details, stale totals, denial and session switch passed');
})().catch(e=>{console.error(e);process.exitCode=1});