/** Scope-limited server-side Finance report views. This exposes only the
 * existing Home/Finance Dashboard aggregate metrics, not raw transaction data,
 * private formula anchors, document names, or member/payee details.
 * Broker verifies the legacy workbook ACL and passes private trusted inputs.
 */
function orFinanceAggregateReadAllowedV38_(identity,direct,email,scope){
 if(!identity||identity.email!==email||typeof email!=='string'||!email.includes('@')||!['owner','write','read'].includes(direct)||!['home','dashboard'].includes(scope))return false;
 // Home's previous summary was accessible to portal users who had direct
 // workbook read access. Preserve only that aggregate; no ledger access.
 if(scope==='home'||identity.isAdmin===true)return true;
 const p=identity.permissions||{};
 if(Object.keys(p).length===0)return true; // existing unrestricted read mode
 const readable=x=>x==='read'||x==='write';
 return readable(p.finance)&&readable(Object.prototype.hasOwnProperty.call(p,'finance/dashboard')?p['finance/dashboard']:p.finance);
}
function orFinanceAggregateVoidedV38_(row){return [3,4,5,12,14,16].some(i=>/\bvoid(?:ed)?\b/i.test(String(row?.[i]||'')));}
function orFinanceAggregateFeeV38_(r){return String(r[12]||'').trim().toLowerCase()==='expense'&&(/processing fee/i.test(String(r[5]||''))||/^(PayPal|Chase) Processing Fee/i.test(String(r[3]||'')));}
function orFinanceAggregateSettingsV38_(s){
 const a=orFinanceReportAssertV38_;
 a(s?.verified===true&&Number.isSafeInteger(s.generalOpeningCents)&&Number.isSafeInteger(s.bftOpeningCents)&&Number.isInteger(s.openingLastOrdinal)&&s.openingLastOrdinal>=2&&/^\d{1,10}$/.test(s.outstandingCheckReference||'')&&typeof s.generalIncomeOverrideMarker==='string'&&s.generalIncomeOverrideMarker.length>0&&s.generalIncomeOverrideMarker.length<=100&&typeof s.fundraiserEventName==='string'&&s.fundraiserEventName.length>0&&s.fundraiserEventName.length<=200&&Number.isInteger(s.fundraiserYear)&&s.fundraiserYear>=2000&&s.fundraiserYear<=2200,'Private verified report settings required');
 return s;
}
function orFinanceAggregateFundV38_(r,s){
 const paid=String(r[6]||'').trim(),type=String(r[12]||'').trim().toLowerCase();
 if(type==='income'&&String(r[16]||'').includes(s.generalIncomeOverrideMarker))return 'General Fund';
 if(type==='income'&&/bikes for tykes|\bbft\b/i.test(String(r[7]||'')))return 'Bikes for Tykes';
 if(type!=='expense'||orFinanceAggregateFeeV38_(r))return paid;
 const owner=String(r[16]||'').match(/expense belongs to\s+(Bikes (?:for|For) Tykes|General Fund)/i);
 return owner?owner[1]:/bikes for tykes|\bbft\b/i.test(String(r[7]||''))?'Bikes for Tykes':paid;
}
function orFinanceAggregateMonthV38_(value){
 const s=String(value||'').trim();let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/);
 if(m)return {year:Number(m[1]),month:Number(m[2])};
 m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 return m?{year:Number(m[3]),month:Number(m[1])}:null;
}
function orFinanceAggregatePeriodV38_(fund,period,rows,metrics,settings,clock){
 const a=orFinanceReportAssertV38_,amount=r=>orFinanceReportCentsV38_(r[9],true),norm=v=>String(v||'').trim().toLowerCase(),target=fund.toLowerCase();
 a(['General Fund','Bikes for Tykes'].includes(fund)&&['month','ytd'].includes(period),'Unexpected Finance report fund/period');
 a(Number.isInteger(clock?.year)&&Number.isInteger(clock?.month)&&clock.month>=1&&clock.month<=12,'Verified Eastern calendar month required');
 const select=(type,includeVoided=false)=>rows.slice(1).filter(r=>{
  if(!includeVoided&&orFinanceAggregateVoidedV38_(r)||norm(orFinanceAggregateFundV38_(r,settings))!==target)return false;
  const fee=orFinanceAggregateFeeV38_(r),rowType=norm(r[12]);
  if(type==='income'?rowType!=='income'&&!fee:rowType!=='expense'||fee)return false;
  if(period==='ytd')return type==='income'&&!fee&&fund!=='General Fund'||norm(r[4])!=='opening balance';
  const date=orFinanceAggregateMonthV38_(r[0]);return date?.year===clock.year&&date.month===clock.month;
 });
 const income=select('income'),expenses=select('expense'),fees=income.filter(orFinanceAggregateFeeV38_).reduce((n,r)=>n+Math.abs(amount(r)),0);
 if(period==='month')return {incomeCents:income.reduce((n,r)=>n+(orFinanceAggregateFeeV38_(r)?-Math.abs(amount(r)):amount(r)),0),expenseCents:expenses.reduce((n,r)=>n+Math.abs(amount(r)),0)};
 const allIncome=select('income',true),voidIncome=allIncome.filter(r=>orFinanceAggregateVoidedV38_(r)&&!orFinanceAggregateFeeV38_(r)).reduce((n,r)=>n+amount(r),0);
 const voidFees=allIncome.filter(r=>orFinanceAggregateVoidedV38_(r)&&orFinanceAggregateFeeV38_(r)).reduce((n,r)=>n+Math.abs(amount(r)),0);
 const voidExpenses=select('expense',true).filter(orFinanceAggregateVoidedV38_).reduce((n,r)=>n-amount(r),0);
 const allocation=rows.slice(1).filter(r=>!orFinanceAggregateVoidedV38_(r)&&norm(r[12])==='expense'&&!orFinanceAggregateFeeV38_(r)).reduce((n,r)=>{const paid=norm(r[6]),owner=norm(orFinanceAggregateFundV38_(r,settings));return paid===owner?n:n+(owner===target?Math.abs(amount(r)):0)-(paid===target?Math.abs(amount(r)):0);},0);
 const baseIncome=fund==='General Fund'?metrics.generalIncomeCents:metrics.bftIncomeCents,baseExpense=fund==='General Fund'?metrics.generalExpenseCents:metrics.bftExpenseCents;
 return {incomeCents:baseIncome-fees-voidIncome,expenseCents:baseExpense-fees-voidFees-voidExpenses+allocation};
}
function orFinanceAggregateFundraiserV38_(rows,s){
 const a=orFinanceReportAssertV38_,ledger=rows.slice(1),norm=v=>String(v||'').trim().toLowerCase(),amount=r=>orFinanceReportCentsV38_(r[9],true),event=s.fundraiserEventName;
 const active=r=>!orFinanceAggregateVoidedV38_(r)&&String(r[2])===String(s.fundraiserYear);
 const belongs=r=>String(r[7]||'').trim()===event||String(r[16]||'').includes('Event: '+event);
 const incomes=ledger.filter(r=>active(r)&&norm(r[12])==='income'&&!/opening balance|internal transfer/i.test(String(r[4])+' '+String(r[5]))&&!/bank interest/i.test(String(r[3]||''))&&!(norm(r[6])==='general fund'&&norm(r[4])==='merchandise')&&(belongs(r)||norm(r[6])==='bikes for tykes'&&/bikes for tykes|pink ride/i.test(String(r[3]||''))));
 const selected=new Set(incomes),linked=new Set();
 ledger.forEach((r,i)=>{const next=ledger[i+1];if(selected.has(r)&&next&&active(next)&&orFinanceAggregateFeeV38_(next)&&String(next[0])===String(r[0])&&String(next[8])===String(r[8])&&String(next[13])===String(r[13]))linked.add(next);});
 const fees=ledger.filter(r=>active(r)&&orFinanceAggregateFeeV38_(r)&&(belongs(r)||linked.has(r)));
 const costs=ledger.filter(r=>active(r)&&belongs(r)&&norm(r[12])==='expense'&&!orFinanceAggregateFeeV38_(r));
 const gross=incomes.reduce((n,r)=>n+amount(r),0),fee=fees.reduce((n,r)=>n+Math.abs(amount(r)),0),expense=costs.reduce((n,r)=>n+Math.abs(amount(r)),0);
 const out={grossCents:gross,feesCents:fee,incomeCents:gross-fee,expenseCents:expense,availableCents:gross-fee-expense};
 a(Object.values(out).every(Number.isSafeInteger),'Fundraiser total outside exact cents');return out;
}
function orFinanceAggregateCashV38_(rows,control,metrics,s){
 const a=orFinanceReportAssertV38_,norm=v=>String(v||'').trim().toLowerCase(),amount=r=>orFinanceReportCentsV38_(r[9],true);
 a(rows.length>s.openingLastOrdinal,'Current native ledger missing opening boundary');
 const giving=r=>{if(norm(r[13])!=='paypal'||norm(r[12])!=='income')return false;const note=String(r[16]||''),payout=note.match(/transaction\s+([A-Z0-9]+)/i)?.[1];return !!payout&&/PPGF.*Payout received in PayPal/i.test(note)&&!rows.slice(1).some(x=>!orFinanceAggregateVoidedV38_(x)&&norm(x[12])==='transfer in'&&/paypal/i.test(String(x[13]||''))&&String(x[16]||'').includes(payout));};
 const processor=r=>['paypal','chase payments'].includes(norm(r[13]))&&!['transfer in','transfer out'].includes(norm(r[12]));
 const pending=fund=>rows.slice(1).reduce((o,r)=>{const cleared=norm(r[14]);if(orFinanceAggregateVoidedV38_(r)||norm(r[6])!==fund||!['no','pending at chase'].includes(cleared)||processor(r)&&!giving(r))return o;const n=amount(r);if(n>0){if(norm(r[13])==='paypal')o.paypalCents+=n;else o.otherDepositsCents+=n;}if(n<0)o.outgoingCents+=-n;if(cleared==='pending at chase')o.bankNetCents+=n;else if(n<0)o.reservedCents+=-n;return o;},{outgoingCents:0,paypalCents:0,otherDepositsCents:0,bankNetCents:0,reservedCents:0});
 const outstanding=new RegExp('\\bcheck\\s*#\\s*'+s.outstandingCheckReference+'\\b','i');
 const openingRows=rows.slice(1,s.openingLastOrdinal).filter(r=>norm(r[13])==='check'&&outstanding.test(String(r[16]||'')));
 const cleared=(fund,opening)=>[...openingRows,...rows.slice(s.openingLastOrdinal)].reduce((n,r)=>orFinanceAggregateVoidedV38_(r)||norm(r[6])!==fund||norm(r[14])!=='yes'||processor(r)?n:n+amount(r),opening);
 const gp=pending('general fund'),bp=pending('bikes for tykes'),gBank=cleared('general fund',s.generalOpeningCents),bBank=cleared('bikes for tykes',s.bftOpeningCents);
 const manual=(r,c,fallback)=>{const v=control[r-1]?.[c-1];return v===''||v===undefined||v===null?fallback:orFinanceReportCentsV38_(v);};
 const gPresent=manual(34,5,metrics.generalCashCents),bPresent=manual(35,5,metrics.bftCashCents),gRef=manual(34,8,0),bRef=manual(35,8,0);
 const gDiff=gPresent-gBank-gRef,bDiff=bPresent-bBank-bRef;
 const split=metrics.bankCombinedCents!==metrics.generalCashCents+metrics.bftCashCents,needs=gDiff!==0||bDiff!==0,has=o=>o.paypalCents>0||o.otherDepositsCents>0||o.outgoingCents>0;
 const status=split?'OUT OF BALANCE — Chase totals do not match':needs?'NEEDS RECONCILIATION — unexplained difference':has(gp)||has(bp)?'RECONCILED — pending items remain uncleared':'BALANCED ✓';
 return {generalPending:gp,bftPending:bp,generalBankCents:gBank,bftBankCents:bBank,generalAvailableCents:metrics.generalCashCents-gp.reservedCents,bftAvailableCents:metrics.bftCashCents-bp.reservedCents,generalPresentCents:gPresent,bftPresentCents:bPresent,generalDifferenceCents:gDiff,bftDifferenceCents:bDiff,generalHoldCents:gPresent-metrics.generalCashCents,bftHoldCents:bPresent-metrics.bftCashCents,bankSplitMismatch:split,needsReconciliation:needs,status};
}
function orFinanceAggregateReportV38_(session,scope,source,clock){
 const a=orFinanceReportAssertV38_;
 // Role check precedes access to any financial values. A transaction-only
 // permission is not inferred from dashboard permission, or vice versa.
 a(session?.workbookTokenVerified===true&&orFinanceAggregateReadAllowedV38_(session.identity,session.direct,session.verifiedEmail,scope),'Finance report not authorized');
 a(source?.verified===true&&source.source==='firebase'&&source.sparkOnly===true&&Array.isArray(source.rows26)&&Array.isArray(source.rows25)&&Array.isArray(source.controlValues)&&Array.isArray(source.controlFormulas),'Verified native report source required');
 const settings=orFinanceAggregateSettingsV38_(source.settings);
 const contract=orFinanceReportControlContractV38_(source.controlFormulas,source.controlValues),m=orFinanceReportProjectControlV38_(contract,source.rows26,source.rows25);
 const base={schema:1,source:'firebase',scope,sparkOnly:true};
 // Exact Home cards only. No pending receipt details, private control rows,
 // transaction records or IDs are serialized.
 if(scope==='home')return {...base,metrics:{cashCombinedCents:m.cashCombinedCents,generalCashCents:m.generalCashCents,bftCashCents:m.bftCashCents,lifetimeImpactCents:m.lifetimeImpactCents,impact2025Cents:m.impact2025Cents,impact2026Cents:m.impact2026Cents},fundraiser:orFinanceAggregateFundraiserV38_(source.rows26,settings)};
 const cash=orFinanceAggregateCashV38_(source.rows26,source.controlValues,m,settings);
 const period=(fund,p)=>orFinanceAggregatePeriodV38_(fund,p,source.rows26,m,settings,clock);
 const voidImpact=source.rows26.slice(1).filter(r=>orFinanceAggregateVoidedV38_(r)&&/^(true|yes)$/i.test(String(r[15]||'').trim())).reduce((n,r)=>n+Math.abs(orFinanceReportCentsV38_(r[9],true)),0);
 return {...base,metrics:{bankCombinedCents:m.bankCombinedCents,generalCashCents:m.generalCashCents,bftCashCents:m.bftCashCents,impact2026Cents:m.impact2026Cents-voidImpact,lifetimeImpactCents:m.lifetimeImpactCents-voidImpact},cash,periods:{generalMonth:period('General Fund','month'),bftMonth:period('Bikes for Tykes','month'),generalYtd:period('General Fund','ytd'),bftYtd:period('Bikes for Tykes','ytd')}};
}
