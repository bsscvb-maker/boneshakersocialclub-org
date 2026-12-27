const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={};vm.createContext(sandbox);
for(const f of ['FinanceNativeMutationPlan.gs','FinanceNativeLedgerProjection.gs','FinanceNativeBankReconcileV37.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const rev='2026-12-27T00:00:00Z',headers=['Date','Month','Year','Description','Category','Subcategory','Fund','Activity','Payee/Payer','Amount','Running Balance','Total Running Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const c=['2026-12-26','December',2026,'Synthetic Vendor','Other','','General Fund','','Synthetic Vendor',-10,'','','Expense','Check','No','',''];
const sourceRow=322,record={document:'projects/synthetic/databases/(default)/documents/financeTransactions/record-322',updateTime:rev,sourceRow,archived:false};
function projection(cells=c){return {source:'firebase',sheet:'Transactions-2026',ledgerRevision:rev,rows:[headers,...Array.from({length:320},()=>Array(17).fill('')),cells],records:[record]};}
const bank=['synthetic-bank-1','general','2026-12-26','Synthetic Vendor',-10,'Posted','','Synthetic Vendor','USD','2026-12-26',''];
const options={existingBankScopeVerified:true,now:'2026-12-27T13:30:00Z',updateStatus:'HISTORICAL_UPDATE_COMPLETE',fundByMask:{general:'General Fund',bft:'Bikes For Tykes'},fieldPolicy:()=>({clearedEditable:true,noteEditable:true,clearedAllowsYes:true})};
const run=(p,b,o=options)=>JSON.parse(JSON.stringify(sandbox.orFinanceBankReconcileV37_(p,b,o)));
test('unique exact posted USD bank match changes only cleared and note, no appended transaction',()=>{
 const r=run(projection(),[bank]);assert.equal(r.added,0);assert.equal(r.targets.length,1);assert.deepEqual(r.targets[0].changes,[{column:16,value:'[BANK-ID:synthetic-bank-1]'},{column:14,value:'Yes'}]);assert.equal(r.targets[0].expectedRevision,rev);
});
test('pending or removed, incomplete coverage, foreign currency and unknown fund do not clear',()=>{
 for(const x of [[...bank.slice(0,5),'Pending',...bank.slice(6)],[...bank.slice(0,8),'EUR',...bank.slice(9)],[bank[0],'unknown',...bank.slice(2)]]){
  const r=run(projection(),[x]);assert.equal(r.targets.length,0);assert.equal(r.review.length,1);
 }
 assert.equal(run(projection(),[bank],{...options,updateStatus:'NOT_CONFIRMED'}).targets.length,0);
});
test('ambiguous same-row bank candidates and excluded transfers remain review only',()=>{
 const r=run(projection(),[bank,['synthetic-bank-2',...bank.slice(1)]]);assert.equal(r.targets.length,0);assert.equal(r.review.length,2);
 const transfer=c.slice();transfer[12]='Transfer Out';assert.equal(run(projection(transfer),[bank]).targets.length,0);
});
test('formula/validation proof must exist; existing cleared records remain unchanged',()=>{
 const r=run(projection(),[bank],{...options,fieldPolicy:()=>({clearedEditable:false,noteEditable:true,clearedAllowsYes:true})});assert.equal(r.targets.length,0);assert.equal(r.review.length,1);
 const cleared=c.slice();cleared[14]='Yes';assert.equal(run(projection(cleared),[bank]).targets.length,0);
});
test('rejects non-native authority, unauthorized service, mismatched ledger header',()=>{
 assert.throws(()=>run({...projection(),source:'sheets'},[bank]),/native ledger/);
 assert.throws(()=>run(projection(),[bank],{...options,existingBankScopeVerified:false}),/scope/);
 const p=projection();p.rows[0]=Array(17).fill('wrong');assert.throws(()=>run(p,[bank]),/header/);
});
