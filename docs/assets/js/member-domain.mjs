import {mountMemberHome} from './member-dashboard.mjs';
import {createMemberClient} from './member-domain-client.mjs';
const login=document.querySelector('#member-login'),dashboard=document.querySelector('#member-dashboard'),form=document.querySelector('#member-form'),email=document.querySelector('#email'),password=document.querySelector('#password'),toggle=document.querySelector('#show-password'),submit=document.querySelector('#sign-in'),status=document.querySelector('#status');
const client=createMemberClient({fetcher:fetch.bind(window)});
let unmount,expiryTimer;
function route(path){history.replaceState(null,'',path);}
function clear(){clearTimeout(expiryTimer);client.signOut();unmount?.destroy?.();unmount=null;dashboard.replaceChildren();dashboard.hidden=true;login.hidden=false;password.value='';toggle.textContent='Show';toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-label','Show password');password.type='password';route('/member-login');}
function denied(){clear();document.title='Member login | BoneShakers Social Club';status.textContent='Sign in again to continue.';}
if(location.pathname.replace(/\/$/,'')==='/members')route('/member-login');
toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.textContent=show?'Hide':'Show';toggle.setAttribute('aria-pressed',String(show));toggle.setAttribute('aria-label',show?'Hide password':'Show password');});
form.addEventListener('submit',async event=>{event.preventDefault();if(submit.disabled)return;submit.disabled=true;status.textContent='Checking your member account…';try{const snapshot=await client.signIn(email.value,password.value);if(snapshot.role!=='member')throw Error('Denied');password.value='';login.hidden=true;dashboard.hidden=false;route('/members');document.title='Members Only | BoneShakers Social Club';unmount=mountMemberHome(dashboard,snapshot,{onSignOut:()=>{clear();status.textContent='Signed out.';document.title='Member login | BoneShakers Social Club';email.focus();},onRequest:changes=>client.requestProfileChanges(changes),onRefresh:()=>client.refreshSession(),browserHistory:true});expiryTimer=setTimeout(denied,client.remaining());status.textContent='';}catch{clear();status.textContent='Unable to sign in. Check your email and password or contact the club.';}finally{submit.disabled=false;}});
window.addEventListener('pagehide',()=>{client.signOut();unmount?.destroy?.();unmount=null;dashboard.replaceChildren();dashboard.hidden=true;login.hidden=false;password.value='';});
window.addEventListener('pageshow',e=>{if(e.persisted)denied();});
window.addEventListener('popstate',()=>{if(!unmount&&location.pathname.replace(/\/$/,'')==='/members')denied();});
try{await client.initialize();submit.disabled=false;status.textContent='';}catch{status.textContent='Secure member access is not available in this preview. No credentials have been submitted.';}
