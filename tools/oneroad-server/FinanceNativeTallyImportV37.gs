/** Staged Tally payment conversion, derived from existing club transactionMapping
 * and duplicate decision flow. Does not create transactions, update Tally status,
 * send emails, or accept permissions from an untrusted client. */
function orFinanceTallyMappingV37_(entry){
 const rules={
  'Bikes for Tykes Donation':['Donations','Individual Donation','Bikes For Tykes'],
  'Bikes for Tykes Ticket':['Fundraising','Presales','Bikes For Tykes'],
  'Merchandise':['Merchandise','','General Fund'],
  'Membership Dues':['Membership','Dues','General Fund'],
  'General Donation':['Donations','Individual Donation','General Fund'],
  'Event / Ride Registration':['Fundraising','Event Donation','General Fund'],
  'Raffle / 50-50 Ticket Sales':['Fundraising','50/50','General Fund'],
  'Sponsorship / Vendor Donation':['Sponsorships','Corporate Donation','General Fund'],
  'Other Cash Received':['','','General Fund']
 },rule=rules[entry.moneyType]||['','','General Fund'];
 const activityMap={'Annual Bug Run':'Bug Run','Athena Memorial Ride':'Athena’s Ride','Biker Bash':'Biker Bash','Bill & Marion’s Memorial Poker Run':'Bill and Marion’s Memorial Poker Run','Blessing of the Bikes':'Blessing of the Bikes','Maci Ride':'Maci Ride','Pink Ride':'Pink Ride','81 Beachside Golf Tournament':'81 Beachside Golf Tournament'};
 const note=[entry.event&&'Event: '+entry.event,entry.treasurer&&'Treasurer: '+entry.treasurer,entry.time&&'Entry time: '+entry.time,entry.checkNumber&&'Check #: '+entry.checkNumber,entry.cardReference&&(entry.paymentMethod==='PayPal'?'PayPal transaction ID: ':'Card reference: ')+entry.cardReference].filter(Boolean).join(' | ');
 return {description:entry.moneyType+(entry.payer?' — '+entry.payer:''),category:rule[0],subcategory:rule[1],fund:rule[2],activity:activityMap[entry.event]||'',payer:entry.payer,note};
}
function orFinanceNativeTallyPlanV37_(projection,entry,proof){
 const assert=orFinancePlanAssert_;
 assert(projection?.source==='firebase'&&projection.sheet==='Transactions-2026'&&orFinancePlanRevision_(projection.ledgerRevision)&&Array.isArray(projection.records),'Verified current Finance projection required');
 assert(proof?.tallyScopeVerified===true&&proof.verifiedEntry===true&&typeof proof.existingEntryKey==='string'&&proof.existingEntryKey.length>=16&&proof.existingEntryKey.length<=128,'Verified existing Tally scope and stable entry key required');
 assert(entry&&typeof entry.moneyType==='string'&&entry.moneyType.trim()&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(entry.date)&&['Cash','Check','Credit Card','PayPal'].includes(entry.paymentMethod)&&typeof entry.payer==='string','Invalid existing Tally entry');
 const cents=orFinancePlanAmount_(entry.amount);assert(cents>0,'Tally amount must be positive');
 const mapped=orFinanceTallyMappingV37_(entry),text=x=>String(x??'').trim();
 const matches=projection.records.filter(r=>!r.archived&&Array.isArray(r.sourceCells)).filter(r=>{
   const a=r.sourceCells;
   return text(a[12])==='Income'&&text(a[13])===entry.paymentMethod&&Math.round(Number(a[9])*100)===cents&&text(a[3]).toLowerCase()===mapped.description.toLowerCase()&&text(a[4])===mapped.category&&text(a[6])===mapped.fund;
 }).map(r=>({document:r.document,sourceRow:r.sourceRow,revision:r.updateTime}));
 const result={source:'firebase',entryKey:proof.existingEntryKey,ledgerRevision:projection.ledgerRevision,matchingTransactions:matches};
 if(proof.existingReceiptVerified===true)return {...result,state:'already-recorded',append:false};
 if(matches.length){
   if(proof.decision==='already-recorded'){
     assert(matches.some(r=>r.document===proof.linkedDocument&&r.revision===proof.linkedRevision),'Existing Tally link changed; refresh');
     return {...result,state:'link-existing-after-verified-confirmation',append:false,linkedDocument:proof.linkedDocument,linkedRevision:proof.linkedRevision};
   }
   if(proof.decision!=='not-already-recorded'||proof.decisionLedgerRevision!==projection.ledgerRevision)return {...result,state:'needs-existing-transaction-decision',append:false};
 }
 // Actual old Tally writes an empty Cleared and copies template type/community
 // formulas. The current last template no longer has formulas in M/P; do not
 // make up a value or expose a generic mutation bypass. Explicit private
 // derived-field parity and Tally-only blank-cleared acceptance must be
 // verified first, independently of the source migration.
 if(proof.derivedFieldsVerified!==true||proof.type!=='Income'||typeof proof.communityImpact!=='boolean'||proof.blankClearedAcceptedByScopedTallyTransport!==true)return {...result,state:'needs-tally-derived-field-contract',append:false};
 const d=new Date(entry.date+'T12:00:00Z');assert(!Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===entry.date,'Invalid Tally date');
 const cells=orFinancePlanCells_([entry.date,d.toLocaleString('en-US',{month:'long',timeZone:'UTC'}),Number(entry.date.slice(0,4)),mapped.description,mapped.category,mapped.subcategory,mapped.fund,mapped.activity,mapped.payer,cents/100,'','',proof.type,entry.paymentMethod,'',proof.communityImpact,mapped.note],true);
 return {...result,state:'scoped-append-draft',append:true,cells};
}
