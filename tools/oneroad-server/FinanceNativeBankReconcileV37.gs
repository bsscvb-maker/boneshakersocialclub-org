/** Staged conversion of existing conservative GitHub bank reconciliation.
 * The provider's bank-feed/review/control persistence is separate and not yet switched.
 * Caller must supply authenticated bank scope, exact native ledger projection, and private
 * proof that Cleared/Note on each legacy row are editable; no credentials or bank data here.
 */
function orFinanceBankDayV37_(v){
  if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
  if(typeof v==='number')return new Date(Math.round((v-25569)*86400000)).toISOString().slice(0,10);
  const d=new Date(v);return Number.isNaN(d.getTime())?'':Utilities.formatDate(d,'America/New_York','yyyy-MM-dd');
}
function orFinanceBankReconcileV37_(projection,bankRows,options){
  const assert=orFinancePlanAssert_;
  assert(projection?.source==='firebase'&&projection.sheet==='Transactions-2026'&&orFinancePlanRevision_(projection.ledgerRevision)&&Array.isArray(projection.rows)&&Array.isArray(projection.records),'Verified native ledger required');
  assert(options?.existingBankScopeVerified===true&&typeof options.now==='string'&&Number.isFinite(Date.parse(options.now))&&options.fundByMask&&typeof options.fieldPolicy==='function','Verified existing reconciliation scope required');
  assert(Array.isArray(bankRows)&&bankRows.length<=10000&&bankRows.every(b=>Array.isArray(b)&&b.length>=11&&typeof b[0]==='string'&&b[0].length>0&&b[0].length<=256&&!/[\[\]\r\n]/.test(b[0])),'Invalid bank feed rows');
  const expected=['Date','Month','Year','Description','Category','Subcategory','Fund','Activity','Payee/Payer','Amount','Running Balance','Total Running Balance','Type','Payment Method','Cleared','Community Impact','Note'];
  assert(orFinanceProjectionSame_(projection.rows[0],expected),'Existing bank reconciliation header changed');
  const available=new Map(projection.records.filter(r=>!r.archived).map(r=>[r.sourceRow,r]));
  const lines=projection.rows.slice(1),cutoff=new Date(Date.parse(options.now)-14*86400000).toISOString().slice(0,10);
  const cents=v=>Number.isFinite(Number(v))?Math.round(Number(v)*100):NaN;
  const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const fund=b=>norm(options.fundByMask[String(b[1])]);
  const excluded=(r,b)=>/transfer|settlement|paypal|paymentech|chase payments|refund|\bfee\b/i.test([r[12],r[13],r[3],b[3],b[7]].join(' '));
  const review=[],targets=[],candidates=new Map();
  const addReview=(b,reason)=>{const text=String(b[3]);review.push([b[0],b[1],orFinanceBankDayV37_(b[2]),/^[=+@-]/.test(text)?"'"+text:text,b[4],b[5],reason,options.now]);};
  for(const b of bankRows.filter(b=>orFinanceBankDayV37_(b[2])>=cutoff||String(b[10]||'').slice(0,10)>=cutoff)){
    const day=orFinanceBankDayV37_(b[2]),id=b[0];
    if(!fund(b)){addReview(b,'Bank account not in verified club fund scope');continue;}
    if(b[5]!=='Posted'||b[9]===''||String(b[8])!=='USD'||options.updateStatus!=='HISTORICAL_UPDATE_COMPLETE'){addReview(b,b[5]==='Posted'?'Transaction coverage not confirmed':'Pending or removed; leave ledger unchanged');continue;}
    const hits=lines.map((r,i)=>({r,row:i+2})).filter(({r,row})=>row>=322&&available.has(row)&&norm(r[6])===fund(b)&&cents(r[9])===cents(b[4])&&orFinanceBankDayV37_(r[0])===day&&!excluded(r,b)&&!r.slice(3,17).some(x=>/\bvoid(?:ed)?\b/i.test(String(x||'')))&&(String(r[16]||'').includes('[BANK-ID:'+id+']')||[norm(r[3]),norm(r[8])].some(v=>v.length>=4&&[norm(b[3]),norm(b[7])].includes(v))));
    if(hits.length!==1){addReview(b,hits.length?'Multiple ledger candidates':'No unique exact evidence; review transfers, fees, refunds and split entries');continue;}
    const h=hits[0];if(!candidates.has(h.row))candidates.set(h.row,[]);candidates.get(h.row).push({h,b,id});
  }
  for(const [row,matches] of candidates){
    if(matches.length!==1){for(const {b} of matches)addReview(b,'Multiple bank records for one ledger row');continue;}
    const {h,b,id}=matches[0],record=available.get(row);
    if(String(h.r[14]).toLowerCase()==='yes')continue;
    const policy=options.fieldPolicy(row,record);
    if(policy?.clearedEditable!==true||policy?.noteEditable!==true){addReview(b,'Ledger formula or editable-field proof unavailable; review manually');continue;}
    if(policy.clearedAllowsYes!==true){addReview(b,'Cleared validation does not permit Yes');continue;}
    assert(record&&orFinancePlanRevision_(record.updateTime)&&record.sourceRow===row,'Missing verified transaction revision');
    const tag='[BANK-ID:'+id+']',old=String(h.r[16]||''),changes=[];
    if(!old.includes(tag))changes.push({column:16,value:(old+' '+tag).trim()});
    changes.push({column:14,value:'Yes'});
    targets.push({document:record.document,expectedRevision:record.updateTime,sourceRow:row,changes});
  }
  return {source:'firebase',existingBankScopeVerified:true,ledgerRevision:projection.ledgerRevision,targets,review,added:0};
}
