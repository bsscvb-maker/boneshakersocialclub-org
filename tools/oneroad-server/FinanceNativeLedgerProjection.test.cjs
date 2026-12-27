const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const sandbox={};vm.createContext(sandbox);
for(const file of ['FinanceNativeMutationPlan.gs','FinanceNativeLedgerProjection.gs'])vm.runInContext(readFileSync(__dirname+'/'+file,'utf8'),sandbox);
const project=(ctx,docs,calculators)=>JSON.parse(JSON.stringify(sandbox.orFinanceProjectLedger_(ctx,docs,calculators)));
const prefix='projects/synthetic/databases/(default)/documents/financeTransactions/';
const stamp='2026-12-27T00:00:00Z';
const headers=['Date','Month','Year','Category','Description','Subcategory','Fund','Activity','Payee/Payer','Amount','Cleared Balance','Projected Balance','Type','Payment Method','Cleared','Community Impact','Note'];
const cells=Array(17).fill('');cells[0]='2026-12-01';cells[4]='synthetic';cells[9]=10;cells[10]=20;cells[11]=30;
const newCells=cells.slice();newCells[10]=newCells[11]='';
const ctx={authorized:true,nativeAuthority:true,source:'firebase',sheet:'Transactions-2026',ledgerRevision:stamp,dataPrefix:prefix,workbookId:'synthetic-workbook',headers,nextRow:6,importEndRow:4,importManifest:[{document:prefix+'old-2',row:2},{document:prefix+'old-4',row:4}],modernContract:{firstReconciledRow:4},legacyContract:{},legacyBalanceRows:[2]};
const old=(row)=>({document:prefix+'old-'+row,updateTime:stamp,fields:{sourceWorkbookId:ctx.workbookId,sourceSheet:ctx.sheet,sourceRow:row,sourceHeaders:headers,sourceCells:cells.slice()}});
const native={document:prefix+'native-abcdefghijklmnop-0',updateTime:stamp,fields:{nativeFinanceOrigin:'firebase',nativeFinanceSheet:ctx.sheet,nativeFinanceOriginalCells:newCells.slice(),nativeFinanceCells:newCells.slice(),nativeFinanceOrdinal:5,nativeFinanceArchived:false,nativeFinanceLastOperation:'abcdefghijklmnop'}};
const docs=()=>structuredClone([native,old(4),old(2)]);
const calculators={legacy:(r)=>[{row:2,clearedCents:2000,projectedCents:3000}],modern:(r)=>[{row:4,clearedCents:r[3][0]?4000:null,projectedCents:r[3][0]?5000:null},{row:5,clearedCents:6000,projectedCents:7000}],formatCents:c=>c/100};
test('sorts imported and native rows; retains stable blank gap and recomputes balances',()=>{const x=project(ctx,docs(),calculators);assert.equal(x.rows.length,5);assert.deepEqual(x.rows[2],Array(17).fill(''));assert.equal(x.rows[4][10],60);assert.equal(x.records[2].sourceRow,5);assert.equal(x.records[2].sourceCells[10],'');});
test('archive blanks source fields while retaining reversible original',()=>{const ds=docs();Object.assign(ds[1].fields,{nativeFinanceCells:cells.slice(),nativeFinanceArchived:true,nativeFinanceOrdinal:4,nativeFinanceLastOperation:'abcdefghijklmnop'});const x=project(ctx,ds,calculators);assert.deepEqual(x.rows[3],Array(17).fill(''));assert.equal(x.records[1].sourceCells[4],'synthetic');});
test('denies wrong authorization and missing imports',()=>{assert.throws(()=>project({...ctx,authorized:false},docs(),calculators),/authority/);assert.throws(()=>project(ctx,docs().slice(0,2),calculators),/Missing imported/);});
test('rejects wrong workbook, source schema and duplicate documents',()=>{let ds=docs();ds[1].fields.sourceWorkbookId='other';assert.throws(()=>project(ctx,ds,calculators),/anchor/);ds=docs();ds[1].fields.sourceHeaders=Array(17).fill('wrong');assert.throws(()=>project(ctx,ds,calculators),/anchor/);assert.throws(()=>project(ctx,[...docs(),old(2)],calculators),/duplicate/);});
test('rejects fabricated import anchors, missing native row, and duplicate ordinal',()=>{let ds=docs();ds[0].fields.sourceRow=5;assert.throws(()=>project(ctx,ds,calculators),/Unexpected native/);assert.throws(()=>project(ctx,docs().slice(1),calculators),/Missing native/);ds=docs();ds[0].fields.nativeFinanceOrdinal=4;assert.throws(()=>project(ctx,ds,calculators),/overlaps/);});
test('rejects modified computed balances and invalid overlay',()=>{let ds=docs();ds[0].fields.nativeFinanceCells[10]=999;assert.throws(()=>project(ctx,ds,calculators),/altered calculated/);ds=docs();delete ds[0].fields.nativeFinanceArchived;assert.throws(()=>project(ctx,ds,calculators),/Incomplete/);});
test('rejects missing, wrong or invalid balance rows',()=>{assert.throws(()=>project(ctx,docs(),{...calculators,legacy:()=>[]}),/Incomplete/);assert.throws(()=>project(ctx,docs(),{...calculators,legacy:()=>[{row:3,clearedCents:0,projectedCents:0}]}),/Unexpected projected/);assert.throws(()=>project(ctx,docs(),{...calculators,legacy:()=>[{row:2,clearedCents:0.2,projectedCents:0}]}),/Invalid projected/);});
test('holds edited rows without verified balance coverage',()=>{let ds=docs();Object.assign(ds[2].fields,{nativeFinanceCells:cells.slice(),nativeFinanceArchived:false,nativeFinanceOrdinal:2,nativeFinanceLastOperation:'abcdefghijklmnop'});assert.throws(()=>project({...ctx,legacyBalanceRows:[]},ds,calculators),/lacks a verified/);});

test('retains verified legacy helper formula values without expanding editable transaction width',()=>{
 const ds=docs();ds[1].fields.sourceCells.push(25,'synthetic helper total');ds[1].fields.sourceHeaders=[...headers,'',''];
 const x=project({...ctx,importWidth:19,importHelperColumnsVerified:true},ds,calculators);
 assert.equal(x.rows[3].length,17);assert.equal(x.records[1].sourceCells.length,17);
 assert.deepEqual(x.records[1].originalHelperCells,[25,'synthetic helper total']);
 assert.equal(ds[1].fields.sourceCells.length,19);
 assert.throws(()=>project(ctx,ds,calculators),/anchor|Invalid stored/);
});
test('rejects nonblank extra headers and unverified columns beyond the two preserved helpers',()=>{
 let ds=docs();ds[1].fields.sourceHeaders=[...headers,'unexpected'];ds[1].fields.sourceCells.push(25);
 const c={...ctx,importWidth:19,importHelperColumnsVerified:true};
 assert.throws(()=>project(c,ds,calculators),/anchor/);
 ds=docs();ds[1].fields.sourceCells.push(1,2,3);assert.throws(()=>project(c,ds,calculators),/Invalid stored/);
});

test('supports proof-selected legacy formulas interleaved after the modern anchor',()=>{
 const c={...ctx,legacyBalanceRows:[2,4]};
 const calc={...calculators,legacy:()=>[{row:2,clearedCents:2000,projectedCents:3000},{row:4,clearedCents:4100,projectedCents:5100}],modern:()=>[{row:5,clearedCents:6000,projectedCents:7000}]};
 const x=project(c,docs(),calc);
 assert.equal(x.rows[3][10],41);assert.equal(x.rows[4][10],60);
 assert.throws(()=>project(c,docs(),calculators),/Incomplete running-balance/);
});

test('owner preview is explicitly non-authoritative and returns no writable ledger revision',()=>{
 const c={...ctx,nativeAuthority:false,previewAuthorized:true,source:'firebase-preview'};
 const x=project(c,docs(),calculators);assert.equal(x.source,'firebase-preview');assert.equal(x.ledgerRevision,null);
 assert.throws(()=>project({...c,previewAuthorized:false},docs(),calculators),/authority/);
 assert.throws(()=>project({...c,source:'firebase'},docs(),calculators),/authority/);
});
