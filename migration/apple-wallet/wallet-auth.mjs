// Server-side authorization only. The Firebase Admin SDK must be initialized for
// the club's own project by the private host. Never trust browser-provided roles.
export function createFirebaseWalletAdapters({firebaseAuth,roster}){
  if(typeof firebaseAuth?.verifyIdToken!=='function'||typeof roster?.resolveGrant!=='function'||typeof roster?.lookup!=='function')throw Error('Verified identity and authoritative roster adapters required');
  async function grant(req){
    try{
      const bearer=req.headers.get('Authorization');
      const match=/^Bearer ([A-Za-z0-9_.-]{20,8192})$/.exec(bearer||'');
      if(!match)return null;
      const claims=await firebaseAuth.verifyIdToken(match[1],true);
      if(typeof claims?.uid!=='string'||!claims.uid||typeof claims.email!=='string')return null;
      const g=await roster.resolveGrant({uid:claims.uid,email:claims.email.toLowerCase(),emailVerified:claims.email_verified===true},match[1]);
      if(!g||g.authorized!==true||g.active!==true||g.testAccount!==false||g.uid!==claims.uid||typeof g.memberKey!=='string'||!g.memberKey||g.memberKey.length>128)return null;
      // Accounts using the existing personal-username alias flow must be
      // independently and explicitly verified by the trusted roster gateway.
      if(claims.email_verified!==true&&g.personalAliasVerified!==true)return null;
      return g;
    }catch{return null;}
  }
  return {
    authorizeMember:async req=>{const g=await grant(req);return g?{memberKey:g.memberKey,testAccount:false}:null;},
    authorizeScanner:async req=>{const g=await grant(req);return g?.walletScanner===true;},
    lookup:async key=>{try{const r=await roster.lookup(key);if(r?.kind==='active'&&r.profile)return {kind:'active',profile:r.profile};if(r?.kind==='inactive')return {kind:'inactive'};}catch{}return {kind:'unavailable'};}
  };
}

// Contract for a future private backend bridge. Both routes are read-only,
// require a service credential, and must be implemented on the authoritative host.
// Do not configure the public Apps Script web app as this bridge.
export function createPrivateRosterGateway({baseURL,serviceCredential,fetcher=fetch,timeoutMs=8000}){
  const base=new URL(baseURL);
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||typeof serviceCredential!=='string'||serviceCredential.length<32)throw Error('Private HTTPS roster bridge and service credential required');
  const root=base.toString().replace(/\/$/,'');
  async function read(path,payload){
    const res=await fetcher(root+path,{method:'POST',headers:{Authorization:'Bearer '+serviceCredential,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeoutMs),redirect:'error',cache:'no-store'});
    if(!res.ok)throw Error('Roster bridge unavailable');
    return res.json();
  }
  return {resolveGrant:identity=>read('/wallet/grant',identity),lookup:memberKey=>read('/wallet/lookup',{memberKey})};
}

