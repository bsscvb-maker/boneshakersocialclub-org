/** Private owner-run verification only. Firebase Auth login is not a
 * Firestore document operation. No ID or refresh token, password, API key,
 * response body or member information is ever logged or returned. */
function oneRoadServiceAuthSelfTest(){
 const p=PropertiesService.getScriptProperties(),owner=p.getProperty('ONEROAD_OWNER_EMAIL');
 if(!owner||Session.getActiveUser().getEmail()!==owner||Session.getEffectiveUser().getEmail()!==owner)throw Error('Owner-only authentication test.');
 const verified=[];
 for(const name of ['EVENTS','BIKE']){
  const cfg=k=>p.getProperty('ONEROAD_'+name+'_'+k),key=cfg('API_KEY'),email=cfg('SERVICE_EMAIL'),pwd=cfg('SERVICE_PASSWORD'),uid=cfg('SERVICE_UID');
  if(cfg('MODE')!=='sheets'||!/^AIza[0-9A-Za-z_-]{35}$/.test(key||'')||!email||!pwd||!uid)throw Error('Incomplete private '+name+' configuration, or source not Sheets.');
  const resp=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),{method:'post',contentType:'application/json',payload:JSON.stringify({email,password:pwd,returnSecureToken:true}),followRedirects:false,muteHttpExceptions:true});
  if(resp.getResponseCode()!==200){
   // Never include the raw provider response; only fixed non-secret status.
   let code='UNKNOWN';try{const v=JSON.parse(resp.getContentText()).error?.message;if(typeof v==='string'&&/^[A-Z0-9_]{1,80}$/.test(v))code=v;}catch(e){}
   throw Error(name+' service authentication rejected HTTP '+resp.getResponseCode()+' '+code+'.');
  }
  let a,claims;try{a=JSON.parse(resp.getContentText());const pieces=a.idToken.split('.');if(pieces.length!==3)throw Error('invalid');claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pieces[1]+('='.repeat((4-pieces[1].length%4)%4)))).getDataAsString());}catch(e){throw Error(name+' authentication receipt invalid.');}
  if(a.localId!==uid||a.email!==email||claims.sub!==uid||claims.email!==email||claims.aud!=='bssc-members-portal'||claims.iss!=='https://securetoken.google.com/bssc-members-portal'||claims.firebase?.sign_in_provider!=='password')throw Error(name+' service identity or Firebase project mismatch.');
  verified.push(name);
 }
 console.log('ONEROAD_SERVICE_AUTH_PASS '+verified.join(',')+' exactUidEmailProject=true noFirestore=true');
}
