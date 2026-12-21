// Passwords go only to the existing Firebase password provider, never the portal relay.
// No persistent storage, URL tokens, refresh tokens, or role assertions from the client.
export function createMemberClient({fetcher}){
 let apiKey=null,expiresAt=0;
 const json=async(url,opts)=>{const response=await fetcher(url,{...opts,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Denied');return response.json();};
 const send=(url,data)=>json(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 return {async initialize(){const config=await json('/api/member/config');if(config?.mode!=='pilot'||!/^[A-Za-z0-9_-]{20,100}$/.test(config.apiKey||''))throw Error('Unavailable');apiKey=config.apiKey;},
 async signIn(email,password){expiresAt=0;if(!apiKey)throw Error('Unavailable');const result=await send('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{email:email.trim(),password,returnSecureToken:true});if(typeof result.idToken!=='string'||result.idToken.length>6000)throw Error('Denied');
 const snapshot=await send('/api/member/session',{idToken:result.idToken});
 if(snapshot?.role!=='member'||!snapshot.profile||typeof snapshot.profile.firstName!=='string')throw Error('Denied');
 expiresAt=Date.now()+Math.min(15*60,Number(result.expiresIn)||0)*1000;if(expiresAt<=Date.now())throw Error('Denied');return snapshot;},
 remaining(){return Math.max(0,expiresAt-Date.now());},signOut(){expiresAt=0;}};
}
