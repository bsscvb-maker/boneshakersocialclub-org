const assert=(ok,message)=>{if(!ok)throw Error(message);};
const keys=(v,names)=>{assert(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(k=>Object.prototype.hasOwnProperty.call(v,k)),'Unexpected Finance aggregate fields');};
const integerFields=(v,names)=>{keys(v,names);for(const k of names)assert(Number.isSafeInteger(v[k]),'Invalid Finance aggregate amount');return v;};
const sum=(...n)=>{const result=n.reduce((a,b)=>a+b,0);assert(Number.isSafeInteger(result),'Finance aggregate amount outside exact cents');return result;};
const HOME=['cashCombinedCents','generalCashCents','bftCashCents','lifetimeImpactCents','impact2025Cents','impact2026Cents'];
const DASH=['bankCombinedCents','generalCashCents','bftCashCents','impact2026Cents','lifetimeImpactCents'];
const FUND=['grossCents','feesCents','incomeCents','expenseCents','availableCents'];
const PENDING=['outgoingCents','paypalCents','otherDepositsCents','bankNetCents','reservedCents'];
const CASH=['generalBankCents','bftBankCents','generalAvailableCents','bftAvailableCents','generalPresentCents','bftPresentCents','generalDifferenceCents','bftDifferenceCents','generalHoldCents','bftHoldCents'];
const BASE=['schema','source','scope','sparkOnly'];
const STATUS=['OUT OF BALANCE — Chase totals do not match','NEEDS RECONCILIATION — unexplained difference','RECONCILED — pending items remain uncleared','BALANCED ✓'];
function verifyResponse(v,scope){assert(v?.schema===1&&v.scope===scope&&v.sparkOnly===true,'Finance report authority not verified');}
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
export function projectFinanceAggregate(v,scope){
 verifyResponse(v,scope);assert(v.source==='firebase','Native Finance report source not verified');
 if(scope==='home'){
  keys(v,[...BASE,'metrics','fundraiser']);const m=integerFields(v.metrics,HOME),f=integerFields(v.fundraiser,FUND);
  assert(sum(m.generalCashCents,m.bftCashCents)===m.cashCombinedCents&&sum(f.grossCents,-f.feesCents)===f.incomeCents&&sum(f.incomeCents,-f.expenseCents)===f.availableCents,'Finance aggregate totals inconsistent');
  return {cash:money(m.cashCombinedCents),general:money(m.generalCashCents),bft:money(m.bftCashCents),lifetime:money(m.lifetimeImpactCents),impact2025:money(m.impact2025Cents),impact2026:money(m.impact2026Cents),fundraiser:{income:f.incomeCents/100,expenses:f.expenseCents/100,available:f.availableCents/100}};
 }
 assert(scope==='dashboard','Unknown Finance report scope');keys(v,[...BASE,'metrics','cash','periods']);const m=integerFields(v.metrics,DASH),c=v.cash,p=v.periods;
 keys(c,[...CASH,'generalPending','bftPending','bankSplitMismatch','needsReconciliation','status']);for(const k of CASH)assert(Number.isSafeInteger(c[k]),'Invalid Finance cash amount');
 const g=integerFields(c.generalPending,PENDING),b=integerFields(c.bftPending,PENDING);assert(typeof c.bankSplitMismatch==='boolean'&&typeof c.needsReconciliation==='boolean'&&STATUS.includes(c.status),'Invalid reconciliation status');
 keys(p,['generalMonth','bftMonth','generalYtd','bftYtd']);for(const x of Object.values(p))integerFields(x,['incomeCents','expenseCents']);
 const net=x=>sum(x.incomeCents,-x.expenseCents);
 return {bankCombined:money(m.bankCombinedCents),bankGeneral:money(m.generalCashCents),bankBft:money(m.bftCashCents),reserveCombined:money(sum(c.generalAvailableCents,c.bftAvailableCents)),reserveGeneral:money(c.generalAvailableCents),reserveBft:money(c.bftAvailableCents),paypal:money(sum(g.paypalCents,b.paypalCents)),deposits:money(sum(g.otherDepositsCents,b.otherDepositsCents)),outgoing:money(-sum(g.outgoingCents,b.outgoingCents)),present:money(sum(c.generalPresentCents,c.bftPresentCents)),hold:money(sum(c.generalHoldCents,c.bftHoldCents)),difference:money(sum(c.generalDifferenceCents,c.bftDifferenceCents)),monthNet:money(sum(net(p.generalMonth),net(p.bftMonth))),generalYtd:money(net(p.generalYtd)),bftYtd:money(net(p.bftYtd)),impact:money(m.impact2026Cents),lifetime:money(m.lifetimeImpactCents),status:c.status};
}
export function createFinanceAggregateReader({getSession,request}){
 assert(typeof getSession==='function'&&typeof request==='function','Finance native reader not configured');
 return {async read(scope,legacyRead){
  assert(['home','dashboard'].includes(scope),'Unknown Finance report scope');const session=getSession();assert(session,'Sign in to view Finance reports');
  const same=()=>assert(getSession()===session,'Finance session changed; reload');
  const authority=await request('portalFinanceAggregateStatus',{scope});same();verifyResponse(authority,scope);keys(authority,BASE);
  if(authority.source==='sheets'){
   assert(typeof legacyRead==='function','Legacy report not available');const legacy=await legacyRead();same();return {source:'sheets',legacy};
  }
  assert(authority.source==='firebase','Finance report temporarily unavailable during source cutover');
  const snapshot=await request('portalFinanceAggregateRead',{scope});same();return {source:'firebase',view:projectFinanceAggregate(snapshot,scope)};
 }};
}
