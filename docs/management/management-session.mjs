// Reuse the portal's existing same-origin OAuth session. No separate token store.
const KEY='bssc-google-session-edit-v2',IDLE=60*60*1000;
export function readPortalSession(now=Date.now()){
 try{const s=JSON.parse(localStorage.getItem(KEY)||'null');return typeof s?.accessToken==='string'&&s.accessToken.length>20&&Number.isFinite(s.expiresAt)&&Number.isFinite(s.lastActivity)&&s.expiresAt>now&&now-s.lastActivity<IDLE?s:null;}catch{return null;}
}
export function managementLoginUrl(){
 const page=location.pathname.split('/').pop(),q=new URLSearchParams();
 if(['members-audit.html','profile-requests.html'].includes(page)){q.set('returnTo',page);const request=new URLSearchParams(location.search).get('request');if(page==='profile-requests.html'&&/^[a-f0-9-]{36}$/i.test(request||''))q.set('request',request);}
 return './?'+q.toString();
}
export function watchPortalSession(token,onEnd){
 let ended=false,last=0;
 const check=()=>{if(ended)return false;const s=readPortalSession();if(!s||s.accessToken!==token){ended=true;onEnd();return false;}return true;};
 const touch=()=>{if(!check()||Date.now()-last<5000)return;last=Date.now();try{const s=readPortalSession();if(s?.accessToken===token)localStorage.setItem(KEY,JSON.stringify({...s,lastActivity:last}));}catch{}};
 window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)check()});window.addEventListener('focus',check);document.addEventListener('pointerdown',touch,{passive:true});document.addEventListener('keydown',touch,{passive:true});setInterval(check,5000);return check;
}
export function signOutPortal(){
 const s=readPortalSession();try{if(s?.accessToken)window.google?.accounts?.oauth2?.revoke(s.accessToken,()=>{});}catch{}
 try{localStorage.removeItem(KEY)}catch{}location.assign('./?reauth=1');
}
