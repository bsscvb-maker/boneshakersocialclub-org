// Passwords go only to the existing Firebase password provider, never the portal relay.
// The verified ID token is retained only in memory for the short, authorized member session.
export function createMemberClient({fetcher,now=Date.now}){
 let apiKey=null,expiresAt=0,token=null,generation=0,profileEnabled=false,requestInFlight=false;
 const denied=()=>Error('Denied');
 const json=async(url,opts)=>{const response=await fetcher(url,{...opts,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!response.ok)throw denied();return response.json();};
 const send=(url,data)=>json(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 function signOut(){generation++;expiresAt=0;token=null;profileEnabled=false;requestInFlight=false;}
 function remaining(){return Math.max(0,expiresAt-now());}
 return {
  async initialize(){apiKey=null;const config=await json('/api/member/config');if(config?.mode!=='pilot'||!/^[A-Za-z0-9_-]{20,100}$/.test(config.apiKey||''))throw denied();apiKey=config.apiKey;},
  async signIn(email,password){
   signOut();const attempt=generation;
   try{
    if(!apiKey)throw denied();
    const result=await send('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{email:email.trim(),password,returnSecureToken:true});
    if(attempt!==generation||typeof result.idToken!=='string'||result.idToken.length>6000)throw denied();
    const ttl=Math.min(15*60,Number(result.expiresIn)||0);if(!Number.isFinite(ttl)||ttl<=0)throw denied();
    const expiration=now()+ttl*1000;
    const snapshot=await send('/api/member/session',{idToken:result.idToken});
    if(attempt!==generation||now()>=expiration||snapshot?.role!=='member'||!snapshot.profile||typeof snapshot.profile.firstName!=='string')throw denied();
    expiresAt=expiration;token=result.idToken;profileEnabled=snapshot.profileRequestsEnabled===true;return snapshot;
   }catch(e){if(attempt===generation)signOut();throw denied();}
  },
  async refreshSession(){
   const attempt=generation,current=token;
   if(!current||!remaining())throw denied();
   const snapshot=await send('/api/member/session',{idToken:current});
   if(attempt!==generation||token!==current||!remaining()||snapshot?.role!=='member'||!snapshot.profile||typeof snapshot.profile.firstName!=='string')throw denied();
   profileEnabled=snapshot.profileRequestsEnabled===true;return snapshot;
  },
  async requestProfileChanges(changes){
   const attempt=generation,current=token;
   if(!current||!profileEnabled||!remaining()||requestInFlight||!changes||typeof changes!=='object'||Array.isArray(changes))throw denied();
   requestInFlight=true;
   try{
    const result=await send('/api/member/profile',{idToken:current,changes});
    if(attempt!==generation||token!==current||!remaining()||result?.status!=='Pending review'||typeof result.id!=='string'||!result.id)throw denied();
    return {id:result.id,status:result.status};
   }finally{if(attempt===generation)requestInFlight=false;}
  },
  remaining,signOut
 };
}
