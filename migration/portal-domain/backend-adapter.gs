// Add to the existing *standalone staging* Member project only after review.
// Do not replace the original doGet or portalMemberDashboardSession.
// The script properties BSSC_DOMAIN_RELAY_SECRET and (optionally)
// BSSC_DOMAIN_PROFILE_REQUESTS_ENABLED must be configured privately.
function domainRelaySecretMatches_(given,expected){
 if(typeof given!=='string'||typeof expected!=='string'||expected.length<43||given.length!==expected.length)return false;
 let difference=0;for(let i=0;i<expected.length;i++)difference|=given.charCodeAt(i)^expected.charCodeAt(i);return difference===0;
}
function doPost(e){
 const reply=value=>ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
 const deny=()=>reply({error:'Unavailable'});
 try{
  if(typeof e?.postData?.contents!=='string'||e.postData.contents.length>10000)return deny();
  const data=JSON.parse(e.postData.contents),settings=PropertiesService.getScriptProperties();
  if(!data||typeof data!=='object'||Array.isArray(data)||!domainRelaySecretMatches_(data.relaySecret,settings.getProperty('BSSC_DOMAIN_RELAY_SECRET')))return deny();
  const config=portalAuthConfig_();
  // Private single-account pilot only. No activation of the broader cohort from this adapter.
  if(!config||config.mode!=='pilot')return deny();
  if(data.action==='config'&&Object.keys(data).length===2)return reply({mode:'pilot',apiKey:config.apiKey});
  if(typeof data.idToken!=='string'||data.idToken.length>6000)return deny();
  if(data.action==='session'&&Object.keys(data).length===3){
   const snapshot=portalMemberDashboardSession({idToken:data.idToken});
   if(snapshot?.role!=='member')return deny();
   return reply({...snapshot,profileRequestsEnabled:settings.getProperty('BSSC_DOMAIN_PROFILE_REQUESTS_ENABLED')==='true'&&snapshot.profileRequestsEnabled===true});
  }
  if(data.action==='profile'&&Object.keys(data).length===4&&settings.getProperty('BSSC_DOMAIN_PROFILE_REQUESTS_ENABLED')==='true'){
   // Only the exact pilot identity may reach the existing guarded approval-request function.
   const context=portalAuthorizedContext_({idToken:data.idToken});
   if(!context||context.config.mode!=='pilot'||!config.pilotUids.includes(context.identity.uid)||!portalAccessStillConfigured_(config,context.identity.uid))return deny();
   if(!data.changes||typeof data.changes!=='object'||Array.isArray(data.changes))return deny();
   if(settings.getProperty('BSSC_DOMAIN_PROFILE_REQUESTS_ENABLED')!=='true')return deny();
   const result=portalMemberSubmitProfileRequest({idToken:data.idToken,changes:data.changes});
   return result?.status==='Pending review'&&typeof result.id==='string'?reply({id:result.id,status:result.status}):deny();
  }
  return deny();
 }catch(_){return deny();}
}
