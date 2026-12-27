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
