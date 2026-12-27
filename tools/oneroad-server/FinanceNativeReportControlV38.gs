/** Pure, bounded report-control projection. This implements the exact existing
 * formula shapes without committing the club's private adjustment amounts,
 * source workbook identifiers, or formula contents. The production broker must
 * obtain the verified immutable Control rows and native ledger internally; no
 * caller-supplied formula, source rows, or anchor is accepted at an RPC boundary.
 */
function orFinanceReportAssertV38_(ok,message){if(!ok)throw Error(message);}
function orFinanceReportCentsV38_(value,blank=false){
 const a=orFinanceReportAssertV38_;
 if(value===null||value===undefined||value===''){a(blank,'Missing Finance amount');return 0;}
 if(typeof value==='number'){const n=Math.round(value*100);a(Number.isSafeInteger(n)&&Math.abs(value*100-n)<1e-6,'Non-cent Finance amount');return n;}
 a(typeof value==='string','Invalid Finance amount');
 let text=value.trim().replace(/[$,]/g,'');if(/^\(.*\)$/.test(text))text='-'+text.slice(1,-1);
 a(/^-?\d+(?:\.\d{1,2})?$/.test(text),'Invalid Finance amount');
 const neg=text.startsWith('-'),parts=text.replace(/^-/, '').split('.');
 const n=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
 a(Number.isSafeInteger(n),'Finance amount outside exact cents');return neg?-n:n;
}
function orFinanceReportFormulaV38_(raw){
 orFinanceReportAssertV38_(typeof raw==='string'&&raw.startsWith('=')&&raw.length<2048,'Missing private report formula');
 return raw.split(/("[^"]*")/).map((part,i)=>(i%2?part:part.replace(/\s+/g,'')).toUpperCase()).join('');
}
function orFinanceReportControlContractV38_(formulas,values){
 const a=orFinanceReportAssertV38_;
 a(Array.isArray(formulas)&&formulas.length>=35&&Array.isArray(values)&&values.length>=35,'Control source rows unavailable');
 const f=(r,c)=>orFinanceReportFormulaV38_(formulas[r-1]?.[c-1]);
 const fixed=(r,c,expected)=>a(f(r,c)===expected,'Control formula changed at row '+r+'; reconcile only that formula');
 const suffix=(r,c,prefix,pattern)=>{const raw=f(r,c);a(raw.startsWith(prefix),'Control formula prefix differs at row '+r);const m=pattern.exec(raw.slice(prefix.length));a(m,'Control formula adjustment differs at row '+r);return m.slice(1);};
 const t26="'TRANSACTIONS-2026'!",t25="'TRANSACTIONS-2025'!";
 const sum=(fund,type,exclude)=>'SUMIFS('+t26+'J:J,'+t26+'G:G,"'+fund+'",'+t26+'M:M,"'+type+'"'+(exclude?','+t26+'E:E,"<>OPENING BALANCE"':'')+')';
 const cents=orFinanceReportCentsV38_;
 fixed(6,2,'=E7');fixed(8,2,'=E8');fixed(9,2,'=B6+B8');
 fixed(17,2,'=B15-B16');fixed(23,2,'=B21-B22');
 const gRef=suffix(15,2,'='+sum('GENERAL FUND','INCOME',true),/^-'TRANSACTIONS-2026'!J([1-9]\d{0,3})$/);
 const gExp=suffix(16,2,'=ABS('+sum('GENERAL FUND','EXPENSE',true)+')',/^-(\d+(?:\.\d{1,2})?)$/);
 const bRef=suffix(21,2,'='+sum('BIKES FOR TYKES','INCOME',false),/^-(\d+(?:\.\d{1,2})?)\+'TRANSACTIONS-2026'!J([1-9]\d{0,3})$/);
 a(gRef[0]===bRef[1]&&Number(gRef[0])>=2,'Control allocation reference mismatch');
 fixed(22,2,'=ABS('+sum('BIKES FOR TYKES','EXPENSE',true)+')');
 const impact26='ABS(SUMIFS('+t26+'J:J,'+t26+'M:M,"EXPENSE",'+t26+'P:P,TRUE,'+t26+'C:C,2026))';
 const impact25='ABS(SUMIFS('+t25+'J:J,'+t25+'K:K,"EXPENSE",'+t25+'N:N,TRUE,'+t25+'C:C,2025))';
 const impact=suffix(28,2,'='+impact26,/^\+(\d+(?:\.\d{1,2})?)$/);
 const impactCopy=suffix(25,5,'='+impact26,/^\+(\d+(?:\.\d{1,2})?)$/);
 a(impact[0]===impactCopy[0],'Duplicate impact formula adjustment differs');
 fixed(26,5,'='+impact25);
 const lifetime=suffix(23,5,'=E22+E25+E26',/^-(\d+(?:\.\d{1,2})?)$/);
 const prior=cents(values[21]?.[4]);
 a(!formulas[21]?.[4],'Historical community anchor must remain a private manual value');
 // Only trusted manual cells are read from the snapshot. Formula values are
 // recomputed from the current native ledger, never the stale imported displays.
 const generalCash=cents(values[6]?.[4]),bftCash=cents(values[7]?.[4]),combinedBank=cents(values[5]?.[4]);
 a(![5,6,7].some(i=>formulas[i]?.[4]),'Manual bank snapshot layout changed');
 return {schema:1,allocationOrdinal:Number(gRef[0]),generalExpenseOffsetCents:cents(gExp[0]),bftIncomeOffsetCents:cents(bRef[0]),impactOffsetCents:cents(impact[0]),lifetimeOffsetCents:cents(lifetime[0]),historicalManualCents:prior,generalCashCents:generalCash,bftCashCents:bftCash,combinedBankCents:combinedBank};
}
function orFinanceReportProjectControlV38_(contract,rows26,rows25){
 const a=orFinanceReportAssertV38_,cents=orFinanceReportCentsV38_;
 a(contract?.schema===1&&Number.isInteger(contract.allocationOrdinal)&&contract.allocationOrdinal>=2,'Private report control contract required');
 for(const k of ['generalExpenseOffsetCents','bftIncomeOffsetCents','impactOffsetCents','lifetimeOffsetCents','historicalManualCents','generalCashCents','bftCashCents','combinedBankCents'])a(Number.isSafeInteger(contract[k]),'Invalid private control amount');
 a(Array.isArray(rows26)&&rows26.length>=contract.allocationOrdinal&&rows26.length<=10000&&Array.isArray(rows25)&&rows25.length<=10000,'Verified ledger projection missing allocation row');
 const norm=v=>String(v??'').toLowerCase(),eq=(v,w)=>norm(v)===w;
 const hasYear=(v,y)=>String(v??'')===String(y);
 const flag=v=>v===true||typeof v==='string'&&/^true$/i.test(v);
 const sum=(rows,match)=>rows.slice(1).reduce((total,row)=>{if(!match(row))return total;const n=total+cents(row[9],true);a(Number.isSafeInteger(n),'Report sum outside exact cents');return n;},0);
 const generalRows=(r,t)=>eq(r[6],'general fund')&&eq(r[12],t)&&!eq(r[4],'opening balance');
 const bftRows=(r,t,exclude)=>eq(r[6],'bikes for tykes')&&eq(r[12],t)&&(!exclude||!eq(r[4],'opening balance'));
 const allocation=cents(rows26[contract.allocationOrdinal-1]?.[9],true);
 const gi=sum(rows26,r=>generalRows(r,'income'))-allocation;
 const ge=Math.abs(sum(rows26,r=>generalRows(r,'expense')))-contract.generalExpenseOffsetCents;
 const bi=sum(rows26,r=>bftRows(r,'income',false))-contract.bftIncomeOffsetCents+allocation;
 const be=Math.abs(sum(rows26,r=>bftRows(r,'expense',true)));
 const iy=Math.abs(sum(rows26,r=>eq(r[12],'expense')&&flag(r[15])&&hasYear(r[2],2026)))+contract.impactOffsetCents;
 const ip=Math.abs(sum(rows25,r=>eq(r[10],'expense')&&flag(r[13])&&hasYear(r[2],2025)));
 const lifetime=contract.historicalManualCents+iy+ip-contract.lifetimeOffsetCents;
 const result={generalIncomeCents:gi,generalExpenseCents:ge,generalNetCents:gi-ge,bftIncomeCents:bi,bftExpenseCents:be,bftNetCents:bi-be,impact2026Cents:iy,impact2025Cents:ip,lifetimeImpactCents:lifetime,cashCombinedCents:contract.generalCashCents+contract.bftCashCents,generalCashCents:contract.generalCashCents,bftCashCents:contract.bftCashCents,bankCombinedCents:contract.combinedBankCents};
 a(Object.values(result).every(Number.isSafeInteger),'Report result outside exact cents');
 return result;
}
// Supply recomputed values to existing Finance report arithmetic internally;
// this is never a response to a limited user. Original snapshots stay immutable.
function orFinanceReportRecomputeDisplayV38_(controlRows,metrics){
 const out=controlRows.map(r=>r.slice()),money=n=>n/100;
 const set=(r,c,v)=>{orFinanceReportAssertV38_(Array.isArray(out[r-1]),'Control row missing');out[r-1][c-1]=money(v);};
 set(6,2,metrics.generalCashCents);set(8,2,metrics.bftCashCents);set(9,2,metrics.cashCombinedCents);set(15,2,metrics.generalIncomeCents);set(16,2,metrics.generalExpenseCents);set(17,2,metrics.generalNetCents);set(21,2,metrics.bftIncomeCents);set(22,2,metrics.bftExpenseCents);set(23,2,metrics.bftNetCents);set(25,5,metrics.impact2026Cents);set(26,5,metrics.impact2025Cents);set(28,2,metrics.impact2026Cents);set(23,5,metrics.lifetimeImpactCents);
 return out;
}
