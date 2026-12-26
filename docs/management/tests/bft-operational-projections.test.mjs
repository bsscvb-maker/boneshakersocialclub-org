import test from 'node:test';
import assert from 'node:assert/strict';
import {auditedFormulaCells,extractOperationalInputs,projectOperationalRows,reconcileOperationalFormulaCells} from '../bft-operational-projections.mjs';

const source = (kind,h,w) => {
  const rows = Array.from({length:h}, () => Array(w).fill(null));
  for(const {row,col,formula} of auditedFormulaCells(kind)) rows[row-1][col-1]=formula;
  return rows;
};
test('ticket ledger recomputes sold and proceeds without stored formula output',()=>{
  const rows=source('ticketLedger',8,13);
  rows[1][2]=100;rows[1][3]=10;rows[1][8]=5;rows[1][5]=4;
  rows[2][2]=20;rows[2][3]=2;rows[2][8]='ignored by N';
  const inputs=extractOperationalInputs('ticketLedger',rows);
  assert.equal(inputs[1][4],null);
  const p=projectOperationalRows('ticketLedger',inputs);
  assert.equal(p[1][4],85);assert.equal(p[1][6],1700);
  assert.equal(p[2][4],18);assert.equal(p[7][4],103);
  assert.equal(p[7][6],2060);assert.equal(p[7][8],5);
});
test('purchase budget recalculates item price, subtotals, allocation, and final program budget',()=>{
  const rows=source('purchaseBudget',46,5);
  rows[4][1]=2;rows[4][3]=9.995;
  rows[5][1]=3;rows[5][3]=5;
  rows[14][1]=1;rows[14][2]=4;
  rows[20][1]=4;rows[20][3]=2;
  rows[25][1]=2;rows[25][3]=3;
  rows[28][1]=1;rows[34][1]=1;
  rows[45][4]='{"example":true}';
  const inputs=extractOperationalInputs('purchaseBudget',rows);
  const p=projectOperationalRows('purchaseBudget',inputs);
  assert.equal(p[4][2],19.99);assert.ok(Math.abs(p[11][2]-34.99)<1e-8);
  assert.equal(p[33][1],4);assert.ok(Math.abs(p[39][2]-46.99)<1e-8);
  assert.ok(Math.abs(p[43][2]-52.99)<1e-8);assert.equal(p[45][4],'{"example":true}');
});
test('formula drift, unknown formulas, unexpected input shape fail closed',()=>{
  const l=source('ticketLedger',8,13);l[1][6]='=E2*25';
  assert.throws(()=>extractOperationalInputs('ticketLedger',l),/layout changed/);
  const m=source('purchaseBudget',46,5);m[45][4]='=1+2';
  assert.throws(()=>extractOperationalInputs('purchaseBudget',m),/Unexpected/);
  assert.throws(()=>projectOperationalRows('unknown',[]),/Unknown/);
  assert.throws(()=>projectOperationalRows('ticketLedger',Array(9).fill([])),/Invalid/);
});
test('reconciliation identifies mismatched computed cells without logging sensitive inputs',()=>{
  const rows=source('ticketLedger',8,13);
  const inputs=extractOperationalInputs('ticketLedger',rows);
  const p=projectOperationalRows('ticketLedger',inputs);
  p[1][4]=99;
  assert.deepEqual(reconcileOperationalFormulaCells('ticketLedger',inputs,p),{checked:18,matching:17,mismatches:[{row:2,col:5}]});
});
test('invalid nonnumeric arithmetic rejects without producing NaN',()=>{
  const rows=source('ticketLedger',8,13);rows[1][2]='not a number';
  assert.throws(()=>projectOperationalRows('ticketLedger',extractOperationalInputs('ticketLedger',rows)),/Non-numeric/);
});
