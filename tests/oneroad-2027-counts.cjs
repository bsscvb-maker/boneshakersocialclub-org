const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const page=fs.readFileSync('docs/management/index.html','utf8'),nav=fs.readFileSync('docs/management/portal-navigation.js','utf8');
const src=page.slice(page.indexOf('function currentRosterSummary('),page.indexOf('function renderMembershipDashboard('));
const ctx={}; vm.runInNewContext(src,ctx);
const rows=[['Status','Last Name','First Name','Director Position']];
for(let i=0;i<48;i++)rows.push(['Active','Example',String(i),['Director; Road Captain','Director','Director; Tailgunner'][i]||'']);
for(let i=0;i<5;i++)rows.push(['Prospect','Example','P','']);
rows.push(['Suspended','Example','S','Director']);
const summary=ctx.currentRosterSummary(rows);
assert.equal(summary.active,48);assert.equal(summary.prospects,5);assert.equal(summary.directors.length,3);
assert.throws(()=>ctx.currentRosterSummary([['Status'],['Active']]));
const filter=nav.split('const tasks=names.filter(')[1].split(').map(name=>commandStart')[0];
const selected=(force,only,result)=>vm.runInNewContext("['membership'].filter("+filter+")",{force,only,commandState:new Map([['membership',{result}]])}).length;
assert.equal(selected(false,null,null),0);
assert.equal(selected(false,'membership',null),1);
assert.equal(selected(true,null,null),0);
assert.equal(selected(false,null,summary),1);
assert(!nav.includes("'2026'!A1:AH855"));
assert(!page.slice(page.indexOf("async function loadOperationsOverview"),page.indexOf("async function loadOperationsOverview")+3300).includes("'2026'!A1:AH855"));
console.log('Roster count, director selection and on-demand checks passed');
const finance={revision:0,settled:-1},membership={revision:0,settled:-1};
let calls=0,now=Date.parse('2027-01-02T04:58:00Z');
let visible;
const home={document:{hidden:true,addEventListener(type,fn){assert.equal(type,'visibilitychange');visible=fn}},commandPaintKey:null,commandState:new Map([['finance',finance],['membership',membership]]),commandGroups:['finance','membership'],commandEpoch:1,commandToken:'x',accessToken:'x',commandAuthorized:()=>true,commandHome:()=>true,commandSession:()=>true,commandPaint(){},saveCommand(){},commandRead(name,force){assert.equal(name,'finance');assert.equal(force,calls===2);return ++calls},commandProject:(name,v)=>v,Date:{now:()=>now}};
vm.runInNewContext(nav.slice(nav.indexOf('const commandDay='),nav.indexOf('  function dirtyCommand(')),home);
(async()=>{
 await home.loadOperationsOverview();assert.equal(calls,0);
 home.document.hidden=false;visible();
 await Promise.all([home.loadOperationsOverview(),home.loadOperationsOverview()]);
 assert.equal(calls,1);
 now+=60000;await home.loadOperationsOverview();assert.equal(calls,1);
 now+=60000;home.document.hidden=true;await home.loadOperationsOverview();assert.equal(calls,1);
 home.document.hidden=false;visible();await home.loadOperationsOverview();assert.equal(calls,2);
 visible();visible();
 await home.loadOperationsOverview();assert.equal(calls,2);
 await home.loadOperationsOverview(true);assert.equal(calls,3);
 assert.equal(finance.result.value,3);
})().catch(e=>{console.error(e);process.exitCode=1});

const entry=nav.slice(nav.indexOf('function financeEntry('),nav.indexOf('  showModule = async function(key,explicitFinanceTab'));
function checkEntry(explicit,grant,hidden){
 const parts=['dashboard','transactions2026'].map(key=>({dataset:{financeTab:key,financePanel:key},active:key==='transactions2026',classList:{contains:()=>hidden&&key==='dashboard',toggle(k,on){parts.find(x=>x.dataset.financeTab===key).active=on}}}));
 vm.runInNewContext(entry+';financeEntry({},explicit)',{explicit,canUse:()=>grant,document:{querySelectorAll:()=>parts}});
 return parts.filter(n=>n.active).map(n=>n.dataset.financeTab).join();
}
assert.equal(checkEntry(false,true,false),'dashboard');
assert.equal(checkEntry(true,true,false),'transactions2026');
assert.equal(checkEntry(false,false,false),'transactions2026');
assert.equal(checkEntry(false,true,true),'transactions2026');
assert(nav.includes("if(key==='finance')financeEntry(user,explicitFinanceTab)"));
assert(nav.includes("showModule(key,key==='finance'&&!!page)"));
assert(page.includes("const provider=targetId==='financeTransactions2025Table'||"));
assert(nav.includes("data.source!=='firebase'||data.sheet!=='Transactions-2025'"));

async function checkLedgerDemand(){
 const calls=[], builds=[];
 const capture={source:'firebase',write:true,rows:[['current']],formulas:[]};
 const fixture={FINANCE_SPREADSHEET_ID:'fixture',accessToken:'A',moduleLoadingKey:'finance',loadedFinanceTabs:new Set(),financeTransactionScreenCapture:null,
  financeTabConfig:{transactions2026:{editable:true},transactions2025:{editable:false}},
  document:{readyState:'complete',getElementById:()=>({querySelector:()=>null})},
  financeTransactionScreen:async()=>({load:async()=>{calls.push(2026);return capture}}),
  window:{bsscFinanceHistory:async()=>{calls.push(2025);return [['prior']]},bsscCatalog66:async()=>{calls.push('catalog');return {rows:[]}}},
  rememberFinanceReportRows(){},refreshFinanceReconciliationCount(){},renderDataTable(){},showPendingFinanceSave(){},
  buildFinanceTransactionOptions(...args){builds.push(args)}
 };
 vm.runInNewContext(page.slice(page.indexOf('async function loadFinanceTab('),page.indexOf('function setPortalHealth('))+
 page.slice(page.indexOf('async function prepareTransactionEditor('),page.indexOf('function buildFinanceTransactionOptions(')),fixture);
 await fixture.loadFinanceTab('transactions2026');
 await fixture.loadFinanceTab('transactions2026');
 assert.deepEqual(calls,[2026]);
 assert(fixture.loadedFinanceTabs.has('transactions2026'));
 await fixture.loadFinanceTab('transactions2025');
 await fixture.loadFinanceTab('transactions2026');
 await fixture.loadFinanceTab('transactions2025');
 assert.deepEqual(calls,[2026,2025]);
 const btn={isConnected:true,closest:()=>({classList:{contains:()=>true}})};
 capture.write=false;assert.equal(await fixture.prepareTransactionEditor(btn),false);
 assert.deepEqual(calls,[2026,2025]);
 capture.write=true;const first=fixture.prepareTransactionEditor(btn);
 assert.equal(await fixture.prepareTransactionEditor(btn),false);
 assert.equal(await first,true);assert.equal(builds.length,1);assert.equal(builds[0][2][0][0],'prior');
 const pending=fixture.prepareTransactionEditor(btn);fixture.accessToken='B';
 assert.equal(await pending,false);assert.equal(btn.disabled,false);assert.equal(builds.length,1);
 console.log('Finance view, return, history, editor and account change tests passed');
}
checkLedgerDemand().catch(e=>{console.error(e);process.exitCode=1});

assert(!page.includes('setInterval(loadAdminSystemStatus'));
(async()=>{
 const requests=[];
 const ctx={window:{bsscNativeMembershipRequest:async(a,d)=>{assert.equal(a,'portalMembershipNativeStatus');assert.equal(d.overview11,true);return {totals11:{active:48,prospects:5}}}},commandAmount:Number,request:async(a,d)=>{requests.push([a,d.manual]);return {due:'1',profit:'2',merchandise:'3'}}};
 vm.runInNewContext(nav.slice(nav.indexOf('async function commandRead('),nav.indexOf('  function commandPaint(')),ctx);
 assert.equal((await ctx.commandRead('goal')).amount,14000);
 assert.equal((await ctx.commandRead('membership')).active,48);
 assert.equal(requests.length,0);
 assert.equal((await ctx.commandRead('marketplace')).due,1);
 await ctx.commandRead('marketplace',true);
 assert.deepEqual(requests,[['portalHomeSummary15',false],['portalHomeSummary15',true]]);
 console.log('Home summary-only routing and manual refresh passed');
})().catch(e=>{console.error(e);process.exitCode=1});
