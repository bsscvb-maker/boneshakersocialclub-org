const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={};vm.createContext(sandbox);for(const f of ['FinanceNativeMutationPlan.gs','FinanceNativeTallyImportV37.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
const rev='2026-12-27T00:00:00Z',entry={date:'2026-12-26',moneyType:'Membership Dues',amount:50,payer:'Synthetic person',paymentMethod:'Check',event:'Annual Bug Run',treasurer:'Synthetic treasurer',time:'01:00 PM',checkNumber:'000',cardReference:''};
const ledger={source:'firebase',sheet:'Transactions-2026',ledgerRevision:rev,records:[]};
const proof={tallyScopeVerified:true,verifiedEntry:true,existingEntryKey:'synthetic-tally-key-001'};
const full={...proof,derivedFieldsVerified:true,type:'Income',communityImpact:false,blankClearedAcceptedByScopedTallyTransport:true};
const run=(l=ledger,e=entry,p=proof)=>JSON.parse(JSON.stringify(sandbox.orFinanceNativeTallyPlanV37_(l,e,p)));
test('preserves actual Tally category/fund/activity/note mapping, including explicit empty cleared',()=>{
 assert.equal(run().state,'needs-tally-derived-field-contract');
 const x=run(ledger,entry,full);assert.equal(x.state,'scoped-append-draft');assert.equal(x.cells[4],'Membership');assert.equal(x.cells[5],'Dues');assert.equal(x.cells[6],'General Fund');assert.equal(x.cells[7],'Bug Run');assert.equal(x.cells[12],'Income');assert.equal(x.cells[14],'');assert.equal(x.cells[15],false);assert.match(x.cells[16],/Check #/);
 const b=run(ledger,{...entry,moneyType:'Bikes for Tykes Ticket'},full);assert.equal(b.cells[6],'Bikes For Tykes');assert.equal(b.cells[5],'Presales');
});
test('exact existing duplicate remains for explicit decision and no automatic append',()=>{
 const row=run(ledger,entry,full).cells,r={document:'synthetic-existing',sourceRow:5,updateTime:rev,sourceCells:row};
 const l={...ledger,records:[r]};assert.equal(run(l,entry,full).state,'needs-existing-transaction-decision');assert.equal(run(l,entry,{...full,decision:'already-recorded',linkedDocument:r.document,linkedRevision:rev}).state,'link-existing-after-verified-confirmation');
 assert.throws(()=>run(l,entry,{...full,decision:'already-recorded',linkedDocument:r.document,linkedRevision:'wrong'}),/changed/);
 assert.equal(run(l,entry,{...full,decision:'not-already-recorded',decisionLedgerRevision:rev}).state,'scoped-append-draft');
});
test('receipt is idempotent; invalid auth and zero or non-cent amounts rejected',()=>{
 assert.equal(run(ledger,entry,{...proof,existingReceiptVerified:true}).state,'already-recorded');
 assert.throws(()=>run(ledger,entry,{...proof,tallyScopeVerified:false}),/scope/);assert.throws(()=>run(ledger,{...entry,amount:0},full),/Nonzero/);
});
