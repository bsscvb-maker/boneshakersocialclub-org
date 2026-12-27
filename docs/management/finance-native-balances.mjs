// Staged Finance calculation contract for Transactions-2026. No live writes.
// Replaces only the post-reconciliation running-balance calculation after parity.
const lower=v=>String(v??'').toLowerCase();
const present=v=>String(v??'')!=='';
export function financeCents(value){
 if(value===null||value===undefined||value==='')return 0;
 let s=String(value).trim();if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1);
 // Accepted display formats: signed decimal, dollar display, comma-grouped dollar display.
 if(!/^-?\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error('Unverified ledger amount');
 const negative=s.startsWith('-');s=s.replace(/[-$,]/g,'');const [whole,fraction='']=s.split('.');
 const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(n))throw Error('Ledger amount outside safe cents range');
 return negative?-n:n;
}
function sum(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('Ledger balance outside safe cents range');return n}
export function calculateFinanceBalanceRows(rows,{openingBalanceCents,firstReconciledRow,openingCheckNumber}){
 if(!Array.isArray(rows)||!Number.isSafeInteger(openingBalanceCents)||!Number.isSafeInteger(firstReconciledRow)||firstReconciledRow<3||!/^\d+$/.test(String(openingCheckNumber)))throw Error('Verified finance reconciliation anchor required');
 if(rows.length>10000||rows.length<firstReconciledRow-1||!rows.every(r=>Array.isArray(r)&&r.length<=17))throw Error('Ledger shape outside verified bounds');
 const checkPattern=new RegExp('\\bcheck\\s*#\\s*'+openingCheckNumber+'\\b','i');
 let opening=openingBalanceCents;
 for(let i=1;i<firstReconciledRow-1;i++){
  const r=rows[i];if(lower(r[13])==='check'&&lower(r[14])==='yes'&&checkPattern.test(String(r[16]??'')))opening=sum(opening,financeCents(r[9]));
 }
 let cleared=opening,pending=0;
 const output=[];
 for(let i=firstReconciledRow-1;i<rows.length;i++){
  const r=rows[i],eligible=['general fund','bikes for tykes'].includes(lower(r[6])),processor=['paypal','chase payments'].includes(lower(r[13])),transfer=/^Transfer (In|Out)$/.test(String(r[12]??'')),voided=/\bvoid(ed)?\b/i.test([3,4,5,12,14,16].map(c=>r[c]??'').join(' '));
  if(eligible&&(!processor||transfer)&&!voided){
   const state=lower(r[14]);
   if(['yes','pending at chase','no'].includes(state)){
    const n=financeCents(r[9]);
    if(state==='no')pending=sum(pending,n);else cleared=sum(cleared,n);
   }
  }
  output.push({row:i+1,clearedCents:present(r[0])?cleared:null,projectedCents:present(r[0])?sum(cleared,pending):null});
 }
 return output;
}
export function verifyFinanceBalanceRows(rows,options){
 const calculated=calculateFinanceBalanceRows(rows,options);
 const discrepancies=[];
 for(const b of calculated){
  const r=rows[b.row-1];
  for(const [column,value] of [[10,b.clearedCents],[11,b.projectedCents]]){
   let actual;try{actual=present(r[column])?financeCents(r[column]):null;}catch{actual=undefined;}
   if(actual!==value)discrepancies.push({row:b.row,column:column+1});
  }
 }
 return {verified:discrepancies.length===0,rows:calculated.length,discrepancies};
}

// Legacy running balances are a separate, verified contract. Supply only private,
// reconciled parameters; never infer an opening adjustment from displayed totals.
// Each SUMIFS-equivalent term has an explicit start, sign and literal conditions.
export function calculateLegacyFinanceBalanceRows(rows,contract){
 if(!Array.isArray(rows)||rows.length>10000||!Array.from(rows).every(r=>Array.isArray(r)&&r.length<=17)||!contract||typeof contract!=='object')throw Error('Invalid legacy ledger shape');
 const {targetRows,openingRange,openingRow,controlAmountCents,adjustmentCents,clearedTerms,pendingTerms}=contract;
 const rowNumber=n=>Number.isSafeInteger(n)&&n>=2&&n<=rows.length;
 if(!Array.isArray(targetRows)||!targetRows.length||!Array.from(targetRows).every((n,i)=>rowNumber(n)&&(!i||n>targetRows[i-1])))throw Error('Explicit ordered legacy row mapping required');
 const first=targetRows[0],last=targetRows.at(-1);
 if(!Array.isArray(openingRange)||openingRange.length!==2||!openingRange.every(rowNumber)||openingRange[0]>openingRange[1]||openingRange[1]>=first||!rowNumber(openingRow)||openingRow>=first||(openingRow>=openingRange[0]&&openingRow<=openingRange[1])||!Number.isSafeInteger(controlAmountCents)||!Number.isSafeInteger(adjustmentCents))throw Error('Verified legacy opening parameters required');
 const allowed=new Map([[12,new Set(['transfer in','transfer out'])],[13,new Set(['chase payments','paypal'])],[14,new Set(['yes','pending at chase','no'])]]);
 const validated=terms=>{
  if(!Array.isArray(terms)||!terms.length||terms.length>20)throw Error('Invalid legacy balance terms');
  return Array.from(terms).map(t=>{
   if(!t||!rowNumber(t.startRow)||t.startRow>last||![1,-1].includes(t.sign)||!Array.isArray(t.criteria)||!t.criteria.length||t.criteria.length>6)throw Error('Invalid legacy balance term');
   const criteria=Array.from(t.criteria).map(c=>{
    if(!c||!['eq','neq'].includes(c.op)||typeof c.value!=='string'||!allowed.get(c.column)?.has(lower(c.value)))throw Error('Unsupported legacy balance condition');
    return {column:c.column,op:c.op,value:lower(c.value)};
   });
   return {startRow:t.startRow,sign:t.sign,criteria,total:0};
  });
 };
 const bank=validated(clearedTerms),pending=validated(pendingTerms);
 let base=controlAmountCents;
 for(let n=openingRange[0];n<=openingRange[1];n++)base=sum(base,financeCents(rows[n-1][9]));
 base=sum(sum(base,financeCents(rows[openingRow-1][9])),-adjustmentCents);
 const addTerms=(terms,row,n)=>{
  let total=0;
  for(const t of terms){
   if(n>=t.startRow&&t.criteria.every(c=>(lower(row[c.column])===c.value)===(c.op==='eq')))t.total=sum(t.total,t.sign*financeCents(row[9]));
   total=sum(total,t.total);
  }
  return total;
 };
 const wanted=new Set(targetRows),out=[];
 for(let n=Math.min(first,...bank.map(t=>t.startRow),...pending.map(t=>t.startRow));n<=last;n++){
  const row=rows[n-1],cleared=sum(base,addTerms(bank,row,n)),projected=sum(cleared,addTerms(pending,row,n));
  if(wanted.has(n))out.push({row:n,clearedCents:present(row[0])?cleared:null,projectedCents:present(row[0])?projected:null});
 }
 return out;
}
export function verifyLegacyFinanceBalanceRows(rows,contract){
 const calculated=calculateLegacyFinanceBalanceRows(rows,contract),discrepancies=[];
 for(const b of calculated)for(const [column,value] of [[10,b.clearedCents],[11,b.projectedCents]]){
  let actual;try{actual=present(rows[b.row-1][column])?financeCents(rows[b.row-1][column]):null;}catch{actual=undefined;}
  if(actual!==value)discrepancies.push({row:b.row,column:column+1});
 }
 return {verified:discrepancies.length===0,rows:calculated.length,discrepancies};
}
