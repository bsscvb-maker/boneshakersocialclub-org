// Standalone BSSC Wallet download gateway. Deploy ONLY after explicit approval.
// No public file links, no signing key, no actual account identifiers in source.
function walletDeliveryCore_(req,deps){
  try{
    if(deps.enabled!==true)return {ok:false,error:'unavailable'};
    if(!req||req.operation!=='walletDownload'||typeof req.idToken!=='string'||! /^[A-Za-z0-9_.-]{20,8192}$/.test(req.idToken)||Object.keys(req).sort().join(',')!=='idToken,operation')return {ok:false,error:'denied'};
    var identity=deps.identity(req.idToken);
    if(!identity||!identity.uid||identity.emailVerified!==true||identity.disabled===true)return {ok:false,error:'denied'};
    var grant=deps.grant(req.idToken,identity);
    if(!grant||grant.uid!==identity.uid||grant.active!==true||grant.testAccount!==false)return {ok:false,error:'denied'};
    // File lookup happens exclusively after authenticated current membership.
    var card=deps.card(identity.uid,grant);
    if(!card||String(card.year)!==String(grant.year)||typeof card.base64!=='string'||! /^UEsDB[A-Za-z0-9+/=]*$/.test(card.base64)||card.base64.length>700000)return {ok:false,error:'unavailable'};
    return {ok:true,data:{year:String(grant.year),mime:'application/vnd.apple.pkpass',base64:card.base64}};
  }catch(e){return {ok:false,error:'unavailable'};}
}
function walletNorm_(v){return String(v===undefined||v===null?'':v).trim().toLowerCase();}
function walletConfig_(){
 var p=PropertiesService.getScriptProperties();
 // Default is intentionally OFF. Owner must configure privately and approve later.
 if(p.getProperty('WALLET_RELEASE_APPROVED')!=='YES')return {enabled:false};
 var cfg=JSON.parse(p.getProperty('WALLET_PRIVATE_CONFIG')||'{}');
 if(!cfg.firebaseApiKey||!/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(cfg.sparkURL||'')||!cfg.bindings||!cfg.ownerEmail)return {enabled:false};
 return Object.assign(cfg,{enabled:true});
}
function walletIdentity_(token,cfg){
 // Firebase rejects invalid/expired tokens. Additionally verify project audience
 // and revocation cutoff using the token claims and authoritative user record.
 var r=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(cfg.firebaseApiKey),{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:token}),muteHttpExceptions:true,followRedirects:false});
 if(r.getResponseCode()!==200)return null;
 var users=JSON.parse(r.getContentText()).users;if(!Array.isArray(users)||users.length!==1)return null;
 var u=users[0],seg=token.split('.');
 if(seg.length!==3)return null;
 var claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(seg[1])).getDataAsString());
 if(claims.aud!=='bssc-members-portal'||claims.iss!=='https://securetoken.google.com/bssc-members-portal'||claims.sub!==u.localId||!Number.isFinite(claims.auth_time)||!Number.isFinite(Number(u.validSince))||Number(u.validSince)<=0||claims.auth_time<Number(u.validSince)||u.disabled===true||u.emailVerified!==true)return null;
 return {uid:u.localId,email:u.email,emailVerified:true,disabled:false};
}
function walletGrant_(token,identity,cfg){
 var b=Object.prototype.hasOwnProperty.call(cfg.bindings,identity.uid)?cfg.bindings[identity.uid]:null;
 if(!b||b.revoked===true||walletNorm_(identity.email)!==walletNorm_(b.loginEmail||b.rosterEmail))return null;
 var r=UrlFetchApp.fetch(cfg.sparkURL,{method:'post',contentType:'text/plain;charset=UTF-8',payload:JSON.stringify({operation:'session',idToken:token}),muteHttpExceptions:true,followRedirects:false});
 if([302,303].indexOf(r.getResponseCode())!==-1){
   var h=r.getAllHeaders(),loc=h.Location||h.location;
   if(typeof loc!=='string'||!/^https:\/\/script\.googleusercontent\.com\//.test(loc))return null;
   r=UrlFetchApp.fetch(loc,{method:'get',followRedirects:false,muteHttpExceptions:true});
 }
 if(r.getResponseCode()!==200)return null;
 var s=JSON.parse(r.getContentText()),d=s.data||{},p=d.profile||{};
 var y=Utilities.formatDate(new Date(),'America/New_York','yyyy');
 if(s.ok!==true||d.sparkReadOnly!==true||d.activationRequired===true||d.testAccount!==false||walletNorm_(p.status)!=='active'||String(p.year)!==y||walletNorm_(p.firstName)!==walletNorm_(b.firstName)||walletNorm_(p.lastName)!==walletNorm_(b.lastName))return null;
 // The existing Spark session is the club's authoritative roster gateway.
 // It reads the current yearly sheet, validates the member grant and denies test accounts.
 // Do not request independent Sheets edit permissions for this download gateway.
 var profile={year:y,status:'Active',lastName:String(p.lastName||'').trim(),firstName:String(p.firstName||'').trim(),roadName:String(p.roadName||'').trim(),memberSince:String(p.memberSince||'').trim(),currentOffice:String(p.currentOffice||'').trim(),membershipType:String(p.membershipType||'').trim()};
 return {uid:identity.uid,active:true,testAccount:false,year:y,profile:profile};
}
function walletHash_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function walletCard_(uid,grant,cfg){
 var b=Object.prototype.hasOwnProperty.call(cfg.bindings,uid)?cfg.bindings[uid]:null;
 // The private batch signer records a digest and a full projected profile hash.
 // A changed roster profile (including year) invalidates stale stored bytes.
 if(!b||!b.card||b.card.year!==grant.year||!b.card.fileId||! /^[a-f0-9]{64}$/.test(b.card.sha256||'')||walletHash_(Utilities.newBlob(JSON.stringify(grant.profile)).getBytes())!==b.card.profileHash)return null;
 var f=DriveApp.getFileById(b.card.fileId);
 if(f.isTrashed()||f.getSize()<4||f.getSize()>500000||f.getSharingAccess()!==DriveApp.Access.PRIVATE||walletNorm_(f.getOwner().getEmail())!==walletNorm_(cfg.ownerEmail)||f.getViewers().length||f.getEditors().some(function(e){return walletNorm_(e.getEmail())!==walletNorm_(cfg.ownerEmail);}))return null;
 // Require a root-owned/private folder or direct My Drive; reject inherited sharing
 // by checking every parent (single parent chain) up to My Drive root.
 var seen=0,parents=f.getParents();
 while(parents.hasNext()){
   if(++seen>25)return null;
   var parent=parents.next();
   if(parents.hasNext()||parent.getSharingAccess()!==DriveApp.Access.PRIVATE||walletNorm_(parent.getOwner().getEmail())!==walletNorm_(cfg.ownerEmail)||parent.getViewers().length||parent.getEditors().some(function(e){return walletNorm_(e.getEmail())!==walletNorm_(cfg.ownerEmail);}))return null;
   parents=parent.getParents();
 }
 var bytes=f.getBlob().getBytes();
 if(bytes.length!==f.getSize()||walletHash_(bytes)!==b.card.sha256)return null;
 return {year:grant.year,base64:Utilities.base64Encode(bytes)};
}
function doPost(e){
 var cfg=walletConfig_(),raw=e&&e.postData&&e.postData.contents;
 if(typeof raw!=='string'||raw.length>9000)return ContentService.createTextOutput('{"ok":false,"error":"denied"}').setMimeType(ContentService.MimeType.JSON);
 var req;try{req=JSON.parse(raw);}catch(x){req=null;}
 var result=walletDeliveryCore_(req,{enabled:cfg.enabled,identity:function(t){return walletIdentity_(t,cfg);},grant:function(t,i){return walletGrant_(t,i,cfg);},card:function(uid,g){return walletCard_(uid,g,cfg);}});
 return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
// Read-only default; no download via URLs or query parameters.
function doGet(){return ContentService.createTextOutput('{"ok":false,"error":"unavailable"}').setMimeType(ContentService.MimeType.JSON);}
function walletPrivateSelfTest(){
 var reads=0,t='fictional_token_1234567890123456789',req={operation:'walletDownload',idToken:t};
 var d={enabled:true,identity:function(){return {uid:'fictional',emailVerified:true};},grant:function(){return {uid:'fictional',active:true,testAccount:false,year:'2027'};},card:function(){reads++;return {year:'2027',base64:'UEsDBA=='};}};
 if(walletDeliveryCore_(req,Object.assign({},d,{enabled:false})).ok||reads!==0)throw Error('Release gate failed');
 if(walletDeliveryCore_({operation:'walletDownload',idToken:t,uid:'other'},d).ok||reads!==0)throw Error('Untrusted request rejected incorrectly');
 if(walletDeliveryCore_(req,Object.assign({},d,{identity:function(){return null;}})).ok||reads!==0)throw Error('Identity gate failed');
 if(walletDeliveryCore_(req,Object.assign({},d,{grant:function(){return null;}})).ok||reads!==0)throw Error('Roster gate failed');
 if(!walletDeliveryCore_(req,d).ok||reads!==1)throw Error('Fixture retrieval failed');
 if(walletDeliveryCore_(req,Object.assign({},d,{card:function(){return {year:'2026',base64:'UEsDBA=='};}})).ok)throw Error('Stale card accepted');
 if(walletConfig_().enabled!==false)throw Error('Unexpected release approval; stop');
 console.log('PASS: disabled by default, malformed request, identity, roster, fixture delivery, stale year; no real member data or passes.');
}
