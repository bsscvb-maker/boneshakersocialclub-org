// Bikes for Tykes operational calculations, independent of Google Sheets.
// Source formulas audited Dec 26, 2026. No club records are embedded.
// This module is a migration building block, not an activated data source.

const blank = value => value === null || value === undefined || value === '';
const arithmetic = value => {
  if (blank(value)) return 0;
  if (typeof value === 'boolean') return Number(value);
  if ((typeof value === 'number' || typeof value === 'string') && Number.isFinite(Number(value))) return Number(value);
  throw new Error('Non-numeric operational input');
};
const numeric = value => typeof value === 'number' && Number.isFinite(value) ? value : typeof value === 'boolean' ? Number(value) : 0;
const roundMoney = value => Math.sign(value) * Math.round(Math.abs(value) * 100 + Number.EPSILON * Math.max(1, Math.abs(value) * 100)) / 100;
const matrix = (rows, h, w) => {
  if (!Array.isArray(rows) || rows.length > h || rows.some(row => !Array.isArray(row) || row.length > w)) throw new Error('Invalid operational matrix');
  return Array.from({length:h}, (_,i) => Array.from({length:w}, (_,j) => rows[i]?.[j] ?? null));
};
function evaluate(rows, specs, h, w) {
  const data=matrix(rows,h,w);
  const cell = (r,c) => data[r-1][c-1];
  const n = (r,c) => arithmetic(cell(r,c));
  const sum = (a,b,c) => {
    let total=0;
    for(let r=a;r<=b;r++) {
      const value=cell(r,c);
      if (typeof value === 'number') total += arithmetic(value);
    }
    return total;
  };
  for(const {row,col,calc} of specs) {
    const value=calc({cell,n,sum});
    if (!Number.isFinite(value)) throw new Error('Invalid operational result');
    data[row-1][col-1]=value;
  }
  return data;
}
const ledgerSpecs = [
  ...Array.from({length:6},(_,i)=>i+2).flatMap(row=>[
    {row,col:5,formula:`=C${row}-D${row}-N(I${row})`,calc:({n,cell})=>n(row,3)-n(row,4)-numeric(cell(row,9))},
    {row,col:7,formula:`=E${row}*20`,calc:({n})=>n(row,5)*20},
  ]),
  ...[3,4,5,6,7,9].map(col=>({row:8,col,formula:`=SUM(${String.fromCharCode(64+col)}2:${String.fromCharCode(64+col)}7)`,calc:({sum})=>sum(2,7,col)})),
];
const product = row=>({row,col:3,formula:`=ROUND(B${row}*D${row},2)`,calc:({n})=>roundMoney(n(row,2)*n(row,4))});
const totals = (row,a,b)=>[2,3].map(col=>({row,col,formula:`=SUM(${String.fromCharCode(64+col)}${a}:${String.fromCharCode(64+col)}${b})`,calc:({sum})=>sum(a,b,col)}));
const budgetSpecs = [
  ...[5,6,7,8,9,10,11].map(product),
  ...totals(12,5,11),...totals(18,15,17),
  ...[21,22].map(product),...totals(23,21,22),product(26),
  {row:33,col:2,formula:'=SUM(B29:B32)',calc:({sum})=>sum(29,32,2)},
  {row:34,col:2,formula:'=B12+B18-B33-B35',calc:({n})=>n(12,2)+n(18,2)-n(33,2)-n(35,2)},
  ...[2,3].map(col=>({row:37,col,formula:`=SUM(${String.fromCharCode(64+col)}6:${String.fromCharCode(64+col)}11,${String.fromCharCode(64+col)}15:${String.fromCharCode(64+col)}17)`,calc:({sum})=>sum(6,11,col)+sum(15,17,col)})),
  ...[2,3].map(col=>({row:38,col,formula:`=${String.fromCharCode(64+col)}5`,calc:({n})=>n(5,col)})),
  ...[2,3].map(col=>({row:39,col,formula:`=${String.fromCharCode(64+col)}23`,calc:({n})=>n(23,col)})),
  {row:40,col:3,formula:'=SUM(C37:C39)',calc:({sum})=>sum(37,39,3)},
  {row:42,col:2,formula:'=B26*2',calc:({n})=>n(26,2)*2},
  {row:42,col:3,formula:'=C26',calc:({n})=>n(26,3)},
  {row:44,col:3,formula:'=SUM(C40,C42)',calc:({n})=>n(40,3)+n(42,3)},
];
const definitions=Object.freeze({ticketLedger:{specs:ledgerSpecs,h:8,w:13},purchaseBudget:{specs:budgetSpecs,h:46,w:5}});
function definition(kind) {
  if (!Object.hasOwn(definitions,kind)) throw new Error('Unknown operational tab');
  return definitions[kind];
}
export function auditedFormulaCells(kind) {
  return definition(kind).specs.map(({row,col,formula})=>({row,col,formula}));
}
// Import only a reviewed, matching formula layout; reject new/changed formulas.
export function extractOperationalInputs(kind, formulaRows) {
  const {specs,h,w}=definition(kind), data=matrix(formulaRows,h,w);
  const expected=new Map(specs.map(s=>[`${s.row}:${s.col}`,s.formula]));
  for(let r=1;r<=h;r++) for(let c=1;c<=w;c++) {
    const value=data[r-1][c-1], formula=expected.get(`${r}:${c}`);
    if(formula!==undefined) {
      if(value!==formula) throw new Error('Operational formula layout changed');
      data[r-1][c-1]=null;
    } else if(typeof value==='string'&&value.startsWith('=')) throw new Error('Unexpected operational formula');
  }
  return data;
}
export function projectOperationalRows(kind, rows) {
  const {specs,h,w}=definition(kind);
  return evaluate(rows,specs,h,w);
}
export function reconcileOperationalFormulaCells(kind, inputs, actualRows, tolerance=1e-8) {
  const projected=projectOperationalRows(kind,inputs);
  const {specs}=definition(kind);
  const mismatches=specs.filter(({row,col})=> {
    const actual=actualRows[row-1]?.[col-1], result=projected[row-1][col-1];
    return typeof actual!=='number'||!Number.isFinite(actual)||Math.abs(actual-result)>tolerance;
  }).map(({row,col})=>({row,col}));
  return {checked:specs.length,matching:specs.length-mismatches.length,mismatches};
}
