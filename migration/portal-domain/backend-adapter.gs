// Add to the existing *standalone staging* Member project only after review.
// Do not replace the original doGet or portalMemberDashboardSession.
// The script property BSSC_DOMAIN_RELAY_SECRET must be created out of band.
function domainRelaySecretMatches_(given,expected){
 if(typeof given!=='string'||typeof expected!=='string'||expected.length<43||given.length!==expected.length)return false;
 let difference=0;for(let i=0;i<expected.length;i++)difference|=given.charCodeAt(i)^expected.charCodeAt(i);return difference===0;
}
function doPost(e){
 const reply=value=>ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
 const deny=()=>reply({error:'Unavailable'});
 try{
  if(typeof e?.postData?.contents!=='string'||e.postData.contents.length>10000)return deny();
  const data=JSON.parse(e.postData.contents);
  if(!domainRelaySecretMatches_(data.relaySecret,PropertiesService.getScriptProperties().getProperty('BSSC_DOMAIN_RELAY_SECRET')))return deny();
  const config=portalAuthConfig_();
  // Private single-account pilot only. No activation of the broader cohort from this adapter.
  if(!config||config.mode!=='pilot')return deny();
  if(data.action==='config')return reply({mode:'pilot',apiKey:config.apiKey});
  if(data.action!=='session'||typeof data.idToken!=='string'||data.idToken.length>6000)return deny();
  const snapshot=portalMemberDashboardSession({idToken:data.idToken});
  return snapshot?.role==='member'?reply(snapshot):deny();
 }catch(_){return deny();}
}
