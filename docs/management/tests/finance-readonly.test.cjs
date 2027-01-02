const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function section(start,end){const a=html.indexOf(start), b=html.indexOf(end,a); assert.ok(a>=0&&b>a); return html.slice(a,b);}
const helper=section('    function countLegacyPayPalReviewRows(', '    function buildFinanceTransactionOptions');
const dashboard=section('    async function readLiveFinanceDashboard(', '    async function readFinanceControl');
const ledger=section('    async function loadFinanceTab(', '    function setPortalHealth');
const rows=Object.freeze([
 ['description','payee/payer','amount','type','note'],
 ['PayPal to bank transfer','PayPal','0','Transfer In','PayPal bank transfer: $125.50'],
 ['PayPal to bank transfer','PayPal',0,'Transfer In','PayPal bank transfer: $20'],
 ['PayPal to bank transfer','PayPal','','Transfer In','PayPal bank transfer: $25'],
 ['PayPal to bank transfer','PayPal','10','Transfer In','PayPal bank transfer: $10'],
 ['PayPal to bank transfer','PayPal','0','Transfer Out','PayPal bank transfer: $10'],
 ['PayPal to bank transfer','PayPal','0','Transfer In','No verified amount'],
 ['PayPal to bank transfer','Other','0','Transfer In','PayPal bank transfer: $10']
].map(Object.freeze));
const makeNodes=()=>{const nodes={}; return {nodes,document:{readyState:'complete',getElementById(id){return nodes[id]??=( {textContent:'',innerHTML:'',querySelector:()=>null} );}}};};
const forbidden=()=>{throw Error('Read path attempted a write');};
test('legacy PayPal review flags only confirmed zero amounts and leaves frozen records untouched',()=>{
 const context=vm.createContext({updateSheetRanges:forbidden}); vm.runInContext(helper,context);
 assert.equal(context.countLegacyPayPalReviewRows(rows),2);
 assert.equal(context.countLegacyPayPalReviewRows([['amount'],['0']]),0);
 assert.equal(context.countLegacyPayPalReviewRows([]),0);
 assert.equal(rows[1][2],'0'); assert.equal(rows[2][2],0);
});
test('legacy Finance dashboard uses only the original three reads and reports candidates without writing', async()=>{
 const {nodes,document}=makeNodes(), reads=[], rendered=[];
 const context=vm.createContext({document,accessToken:'session',financeSnapshotSession:null,FINANCE_SPREADSHEET_ID:'synthetic',loadedFinanceTabs:new Set(),updateSheetRanges:forbidden,
  financeAggregateReader:async()=>({read:async(_scope,read)=>({source:'sheets',legacy:await read()})}),
  getSheetValues:async(range)=>{reads.push(range); return range.includes('Transactions')?rows:[];},
  renderFinanceDashboard:(_dash,_control,transactions)=>rendered.push(transactions),renderFinanceNativeDashboard:forbidden});
 vm.runInContext(helper+dashboard,context); await context.readLiveFinanceDashboard('session');
 assert.equal(reads.length,3); assert.equal(rendered[0],rows); assert.match(nodes.financeDashboardStatus.textContent,/manual reconciliation/); assert.ok(context.loadedFinanceTabs.has('dashboard'));
});
test('legacy transaction screen preserves source write-fence, does not restore historical amounts, and renders once', async()=>{
 const {nodes,document}=makeNodes(), rendered=[]; let fence=0, loads=0;
 const capture={source:'sheets',write:true,rows,formulas:[]}; const controller={load:async()=>{loads++;return capture;},legacyWrite:async c=>{assert.equal(c,capture);fence++;}};
 const context=vm.createContext({document,accessToken:'session',FINANCE_SPREADSHEET_ID:'synthetic',loadedFinanceTabs:new Set(),financeTransactionScreenCapture:null,
  financeTabConfig:{transactions2026:{status:'status',target:'table',sheet:'Transactions-2026',editable:true}}, financeTransactionScreen:async()=>controller,
  window:{bsscNativeFinanceAggregateRequest:true,bsscCatalog66:async()=>({rows:[]}),bsscFinanceHistory:async()=>[]},
  rememberFinanceReportRows:async()=>{},refreshFinanceReconciliationCount:()=>{},buildFinanceTransactionOptions:()=>{},showPendingFinanceSave:()=>{},
  renderDataTable:(_target,_status,data)=>rendered.push(data),updateSheetRanges:forbidden});
 vm.runInContext(helper+ledger,context); await context.loadFinanceTab('transactions2026');
 assert.equal(loads,1);assert.equal(fence,1);assert.equal(rendered[0],rows); assert.match(nodes.status.textContent,/manual reconciliation/);assert.ok(context.loadedFinanceTabs.has('transactions2026'));
 await context.loadFinanceTab('transactions2026');assert.equal(loads,1);
});
