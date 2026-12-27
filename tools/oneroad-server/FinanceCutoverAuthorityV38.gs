/** Shared fail-closed transaction/report authority. Private broker only.
 * The owner orchestration is responsible for storing independently verified
 * V36 and V38 acceptance receipts; this module never creates them or flips mode.
 */
function orFinanceCutoverAuthorityV38_(p){
 const sparkOnly=p.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226';
 const hold={schema:1,source:'hold',sparkOnly,transactionAuthority:'hold',reports:'hold'};
 if(!sparkOnly)return hold;
 try{
  const mode=p.getProperty('ONEROAD_FINANCE_MODE'),state=orFinanceLegacyWriterReadStateV38_(p);
  const accepted=JSON.parse(p.getProperty('ONEROAD_FINANCE_WRITER_ACCEPTED_V38')||'null');
  const fence=orFinanceFenceStatusV38_(state,mode,sparkOnly,accepted);
  if(fence.source==='sheets')return {...hold,source:'sheets',transactionAuthority:'sheets',reports:'sheets'};
  if(fence.source!=='firebase')return hold;
  const tx=JSON.parse(p.getProperty('ONEROAD_FINANCE_CUTOVER_ACCEPTED_V36')||'null');
  if(!(tx?.schema===1&&tx.transactionsVerified===true&&tx.legacyWritersFenced===true&&tx.controlsVerified===true&&tx.bankAndTallyVerified===true&&tx.livePortalVerified===true&&tx.sparkOnly===true))return hold;
  const report=JSON.parse(p.getProperty('ONEROAD_FINANCE_REPORT_ACCEPTED_V38')||'null');
  const ok=report?.schema===1&&report.generation===fence.generation&&report.liveControlsVerified===true&&report.legacyWritersFenced===true&&report.reportParityVerified===true&&report.sparkOnly===true;
  // Do not allow even the transaction source switch until the coordinated
  // report acceptance is also present. The same closed generation is required.
  if(!ok)return hold;
  return {schema:1,source:'firebase',sparkOnly:true,transactionAuthority:'firebase-native-verified',reports:'firebase',generation:fence.generation};
 }catch(error){return hold;}
}
