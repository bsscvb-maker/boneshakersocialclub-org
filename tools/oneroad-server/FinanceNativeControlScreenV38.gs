/** Scope-specific Finance Control reader; separate from dashboard aggregates.
 * Control has its own existing role, original workbook ACL and token check.
 * This reader cannot write any supporting document or invoke a raw-ledger RPC.
 */
function orFinanceControlScreenRightsV38_(identity,direct,email){
 if(!identity||identity.email!==email||typeof email!=='string'||!email.includes('@'))return {read:false,write:false};
 const read=['owner','write','read'].includes(direct),write=['owner','write'].includes(direct);
 if(identity.isAdmin===true)return {read,write};
 const p=identity.permissions||{},level=p['finance/control']??p.finance,r=v=>v==='read'||v==='write';
 if(!Object.keys(p).length)return {read,write:false};
 return {read:read&&r(p.finance)&&r(level),write:write&&p.finance==='write'&&level==='write'};
}
function orFinanceControlScreenDispatchV38_(request,session,io){
 const a=orFinanceReportAssertV38_,action=request?.action;
 a(['portalFinanceControlStatus','portalFinanceControlRead','portalFinanceControlRevision'].includes(action),'Unknown Finance Control read action');
 const rights=orFinanceControlScreenRightsV38_(session?.identity,session?.direct,session?.verifiedEmail);
 a(session?.workbookTokenVerified===true&&rights.read,'Finance Control access denied');
 const status=()=>{const s=io.status();a(s?.sparkOnly===true&&['sheets','hold','firebase'].includes(s.source),'Finance Control authority unavailable');return s;};
 const first=status(),base={schema:1,scope:'control',sparkOnly:true,source:first.source};
 // Native write availability is deliberately false until the existing private
 // support writer has separately passed its signed authorization and readback.
 if(action==='portalFinanceControlStatus')return {...base,write:false};
 a(first.source==='firebase','Finance Control native source unavailable');
 return io.withLock(()=>{
  a(status().source==='firebase','Finance Control source changed');
  if(action==='portalFinanceControlRevision'){
   const r=io.readRevision();
   a(r?.reserved===true&&orFinancePlanRevision_(r.ledgerRevision)&&orFinanceLiveControlRevisionV39_(r.controlRevision)&&status().source==='firebase','Verified Finance Control revision required');
   return {...base,ledgerRevision:r.ledgerRevision,controlRevision:r.controlRevision};
  }
  const s=io.readAggregateSource();
  a(s?.source==='firebase'&&s.verified===true&&s.liveControlsVerified===true&&s.quotaReserved===true&&orFinancePlanRevision_(s.ledgerRevision)&&orFinanceLiveControlRevisionV39_(s.controlRevision)&&status().source==='firebase','Verified current Finance Control snapshot required');
  const contract=orFinanceReportControlContractV38_(s.controlFormulas,s.controlValues),metrics=orFinanceReportProjectControlV38_(contract,s.rows26,s.rows25);
  const rows=orFinanceReportRecomputeDisplayV38_(s.controlValues,metrics);
  // The actual Control screen also displays E27: average lifetime giving per
  // year. Its existing spreadsheet formula divides E23 by YEAR(TODAY())-2005.
  a(orFinanceReportFormulaV38_(s.controlFormulas[26]?.[4])==='=E23/(YEAR(TODAY())-2005)','Control average formula changed');
  const year=io.easternYear();a(Number.isInteger(year)&&year>2005&&year<2200,'Verified Finance calendar year required');
  rows[26][4]=metrics.lifetimeImpactCents/(year-2005)/100;
  // Preserve formatted currency rather than interpreting a numeric zero as
  // blank in the existing Control renderer. Keep the imported labels intact.
  const displayMoney=n=>{a(typeof n==='number'&&Number.isFinite(n),'Control display amount invalid');return (n<0?'-':'')+'$'+Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');};
  for(const [r,c] of [[6,2],[8,2],[9,2],[15,2],[16,2],[17,2],[21,2],[22,2],[23,2],[25,5],[26,5],[28,2],[23,5],[27,5],[6,5],[7,5],[8,5],[34,5],[34,8],[35,5],[35,8]])rows[r-1][c-1]=displayMoney(rows[r-1][c-1]);
  // The existing Control screen used these exact three workbook ranges; never
  // return provider document identifiers, private formulas, or role overrides.
  return {...base,ledgerRevision:s.ledgerRevision,controlRevision:s.controlRevision,write:false,rows,transactions:s.rows26,priorYear:s.rows25};
 });
}
function orFinanceControlScreenBrokerV38_(request,email){
 const a=orFinanceReportAssertV38_,p=PropertiesService.getScriptProperties(),book=OR_PRIVATE_SOURCE_V1.find(x=>x[0]==='finance')?.[1];
 a(typeof book==='string'&&typeof request?.token==='string'&&['portalFinanceControlStatus','portalFinanceControlRead','portalFinanceControlRevision'].includes(request.action),'Invalid Finance Control request');
 const identity=portalControlRequest_({action:'portalAccess'},email),direct=orEvtStageFileAccess_(DriveApp.getFileById(book),email);
 a(orFinanceControlScreenRightsV38_(identity,direct,email).read,'Finance Control access denied');
 const probe=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(book)+'?fields=spreadsheetId',{headers:{Authorization:'Bearer '+request.token},muteHttpExceptions:true});
 a(probe.getResponseCode()===200&&JSON.parse(probe.getContentText()).spreadsheetId===book,'Previous Finance workbook access denied');
 const transport=orFinanceNativeTransportV36_(p,book);
 return orFinanceControlScreenDispatchV38_(request,{identity,direct,verifiedEmail:email,workbookTokenVerified:true},{status:()=>{const x=orFinanceCutoverAuthorityV38_(p);return {source:x.reports==='firebase'&&!transport.reportReady()?'hold':x.reports,sparkOnly:x.sparkOnly};},withLock:transport.withLock,readRevision:transport.readControlRevision,readAggregateSource:transport.readAggregateSource,easternYear:()=>Number(Utilities.formatDate(new Date(),'America/New_York','yyyy'))});
}
