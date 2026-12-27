import {test} from 'node:test';
import assert from 'node:assert/strict';
import {financeCents,calculateFinanceBalanceRows,verifyFinanceBalanceRows} from '../docs/management/finance-native-balances.mjs';
const opts={openingBalanceCents:100000,firstReconciledRow:4,openingCheckNumber:'1234'};
const row=({date='1/1/2026',fund='General Fund',amount=0,type='Income',method='Check',cleared='Yes',description='',note='' }={})=>{const r=Array(17).fill('');Object.assign(r,{0:date,3:description,6:fund,9:amount,12:type,13:method,14:cleared,16:note});return r;};
const ledger=()=>[Array(17).fill('Header'),row({amount:-10,note:'Check # 1234'}),row({amount:-20,note:'Check # 12345'}),row({amount:100}),row({amount:42,method:'PayPal'}),row({amount:-2,method:'PayPal',type:'Expense'}),row({amount:40,method:'PayPal',type:'Transfer In'}),row({amount:-15,cleared:'No',type:'Expense'}),row({amount:-5,cleared:'Pending at Chase',type:'Expense'}),row({amount:-99,description:'VOIDED',type:'Expense'}),row({amount:8,fund:'Other'}),row({date:'',amount:0}),row({amount:0.01,fund:'Bikes For Tykes'})];
test('exact decimal cents with money display and negative parentheses',()=>{for(const [v,n] of [['$1,234.56',123456],['($12.34)',-1234],['-0.01',-1],[0.1,10],['',0]])assert.equal(financeCents(v),n);for(const v of ['1.234','1,2','$6oops',Infinity,'1e4'])assert.throws(()=>financeCents(v));});
test('cleared and pending logic, processor transfers, voids, blank anchors, distinct funds',()=>{const actual=calculateFinanceBalanceRows(ledger(),opts);assert.deepEqual(actual.map(r=>[r.clearedCents,r.projectedCents]),[[109000,109000],[109000,109000],[109000,109000],[113000,113000],[113000,111500],[112500,111000],[112500,111000],[112500,111000],[null,null],[112501,111001]]);});
test('parity reports row and calculated column only, not financial details',()=>{const rows=ledger();for(const b of calculateFinanceBalanceRows(rows,opts)){rows[b.row-1][10]=b.clearedCents===null?'':(b.clearedCents/100).toFixed(2);rows[b.row-1][11]=b.projectedCents===null?'':(b.projectedCents/100).toFixed(2);}assert.equal(verifyFinanceBalanceRows(rows,opts).verified,true);rows[7][10]='0.00';assert.deepEqual(verifyFinanceBalanceRows(rows,opts).discrepancies,[{row:8,column:11}]);});
test('requires explicit valid reconciliation anchor and rejects malformed active amount',()=>{assert.throws(()=>calculateFinanceBalanceRows(ledger(),{}));const rows=ledger();rows[3][9]='invalid';assert.throws(()=>calculateFinanceBalanceRows(rows,opts));});

import {calculateLegacyFinanceBalanceRows,verifyLegacyFinanceBalanceRows} from '../docs/management/finance-native-balances.mjs';
const eq=(column,value)=>({column,value,op:'eq'}),neq=(column,value)=>({column,value,op:'neq'});
const legacyTerm=(startRow,sign,...criteria)=>({startRow,sign,criteria});
const legacyRows=()=>[Array(17).fill('Header'),row({amount:10}),row({amount:-2}),row({amount:25}),row({amount:50,method:'PayPal'}),row({amount:9,method:'PayPal',type:'Transfer In'}),row({amount:-7,method:'Chase Payments',type:'Transfer Out'}),row({amount:-3,cleared:'No'}),row({amount:-4,cleared:'Pending at Chase'}),row({date:'',amount:0}),row({amount:1,cleared:'NO'})];
const legacyContract=()=>({targetRows:[6,8,9,10,11],openingRange:[2,3],openingRow:4,controlAmountCents:10000,adjustmentCents:300,clearedTerms:[
 legacyTerm(5,1,neq(13,'paypal'),neq(13,'chase payments'),eq(14,'yes')),
 legacyTerm(5,1,eq(12,'transfer in'),eq(13,'paypal'),eq(14,'yes')),
 legacyTerm(5,1,eq(12,'transfer out'),eq(13,'chase payments'),eq(14,'yes')),
 legacyTerm(5,1,eq(14,'pending at chase'))
],pendingTerms:[legacyTerm(5,1,eq(14,'no'),neq(13,'paypal'),neq(13,'chase payments'))]});
test('legacy terms retain independent opening adjustment, processor filters, case-insensitive matching and mixed target rows',()=>{
 const l=legacyRows();assert.deepEqual(calculateLegacyFinanceBalanceRows(l,legacyContract()).map(x=>[x.row,x.clearedCents,x.projectedCents]),[[6,13900,13900],[8,13200,12900],[9,12800,12500],[10,null,null],[11,12800,12600]]);
});
test('legacy term signs and independent starts are explicit, never inferred from ledger totals',()=>{
 const c=legacyContract();c.clearedTerms=[legacyTerm(6,-1,eq(12,'transfer in')),legacyTerm(7,1,eq(12,'transfer out'))];c.pendingTerms=[legacyTerm(11,1,eq(14,'no'))];
 assert.deepEqual(calculateLegacyFinanceBalanceRows(legacyRows(),c).map(x=>[x.clearedCents,x.projectedCents]),[[12100,12100],[11400,11400],[11400,11400],[null,null],[11400,11500]]);
});
test('legacy verification reports cell coordinates only, refuses unverified ranges and unsupported conditions',()=>{
 const l=legacyRows(),c=legacyContract();
 for(const b of calculateLegacyFinanceBalanceRows(l,c)){l[b.row-1][10]=b.clearedCents===null?'':(b.clearedCents/100).toFixed(2);l[b.row-1][11]=b.projectedCents===null?'':(b.projectedCents/100).toFixed(2);}
 assert.equal(verifyLegacyFinanceBalanceRows(l,c).verified,true);l[7][11]='0';assert.deepEqual(verifyLegacyFinanceBalanceRows(l,c).discrepancies,[{row:8,column:12}]);
 assert.throws(()=>calculateLegacyFinanceBalanceRows(l,{...c,openingRange:[2,6]}));
 assert.throws(()=>calculateLegacyFinanceBalanceRows(l,{...c,targetRows:[8,6]}));
 assert.throws(()=>calculateLegacyFinanceBalanceRows(l,{...c,clearedTerms:[legacyTerm(5,1,eq(13,'*'))]}));
 assert.throws(()=>calculateLegacyFinanceBalanceRows(l,{...c,adjustmentCents:1.1}));
});

test('legacy contract rejects sparse mappings and overlapping opening fields',()=>{const rows=legacyRows(),c=legacyContract();assert.throws(()=>calculateLegacyFinanceBalanceRows(rows,{...c,targetRows:[6,,9]}));assert.throws(()=>calculateLegacyFinanceBalanceRows(rows,{...c,openingRow:3}));assert.throws(()=>calculateLegacyFinanceBalanceRows(rows,{...c,clearedTerms:[,legacyTerm(5,1,eq(14,'yes'))]}));});
