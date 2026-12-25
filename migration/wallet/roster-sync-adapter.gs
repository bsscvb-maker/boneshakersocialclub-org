/**
 * Staged source adapter for the private BSSC roster/grant service.
 * Register operation "walletSync" ahead of normal Firebase-token routing ONLY
 * once the server-only secret and authoritative resolver are installed.
 *
 * The supplied resolver MUST resolve an immutable Firebase UID via the same
 * verified grant registry and current roster as session. It returns
 * {state:'active',session:{...}} or {state:'revoked'} only for independently
 * confirmed revoked/inactive/expired access. Temporary lookup failures throw.
 * Do not infer revocation from an empty spreadsheet row or missing permission.
 */
function walletSyncResponse_(body, resolveByUid) {
  const secret=PropertiesService.getScriptProperties().getProperty('BSSC_WALLET_SYNC_SECRET');
  const supplied=typeof body?.serviceSecret==='string'?body.serviceSecret:'';
  if(!secret||secret.length<32||supplied.length!==secret.length)return {ok:false};
  let diff=0;for(let i=0;i<secret.length;i++)diff|=secret.charCodeAt(i)^supplied.charCodeAt(i);
  if(diff!==0||body.operation!=='walletSync'||typeof body.uid!=='string'||!body.uid||body.uid.length>128)return {ok:false};
  try{
    const result=resolveByUid(body.uid);
    if(result?.state==='revoked')return {ok:true,data:{uid:body.uid,state:'revoked'}};
    const s=result?.session,p=s?.profile;
    if(result?.state!=='active'||s?.sparkReadOnly!==true||s?.testAccount!==false||s?.prospectAccess===true||
       s?.activationRequired===true||!p||String(p.status).trim().toLowerCase()!=='active')return {ok:false};
    const profile={};for(const k of ['firstName','lastName','roadName','membershipType','memberSince','currentOffice','year','status','dues'])profile[k]=p[k]??'';
    // Resolve next-year renewal separately from current-year dues. Never infer
    // it from the current year's dues; pass 'unknown' until confirmed.
    const renewal=result.renewal;
    const verifiedRenewal=renewal&&/^\d{4}$/.test(String(renewal.targetYear))&&['due','renewed','exempt','not_due','unknown'].includes(renewal.state)
      ?{targetYear:String(renewal.targetYear),state:renewal.state,votingDeadlineApplies:typeof renewal.votingDeadlineApplies==='boolean'?renewal.votingDeadlineApplies:undefined}:undefined;
    return {ok:true,data:{uid:body.uid,state:'active',session:{sparkReadOnly:true,testAccount:false,prospectAccess:false,activationRequired:false,profile,renewal:verifiedRenewal}}};
  }catch{return {ok:false};}
}
