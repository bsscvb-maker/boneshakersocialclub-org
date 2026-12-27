// Same-origin release checking. No identity or member data is transmitted.
export const RELEASE_FORMAT=/^\d{8}-\d{2}$/;
export function isNewerRelease(current,next){return typeof current==='string'&&typeof next==='string'&&RELEASE_FORMAT.test(current)&&RELEASE_FORMAT.test(next)&&next>current;}
export function releaseUrl(href,version,now=Date.now()){if(!RELEASE_FORMAT.test(version))throw Error('Invalid release');const url=new URL(href);url.searchParams.set('release',version);url.searchParams.set('refresh',String(now));return url.href;}
export function startPortalUpdates(currentVersion,{canReload=()=>true}={}){
 if(!RELEASE_FORMAT.test(currentVersion))return;
 const refreshCopyright=()=>{const year=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date());const notice='© 2005–'+year+' BoneShakers Social Club · Virginia Beach, VA';const footer=document.querySelector('#app footer.footer');if(footer&&footer.firstChild?.nodeType===3&&/^(?:© 2005–\d{4} )?BoneShakers Social Club · Virginia Beach, VA/.test(footer.firstChild.nodeValue)){const next=footer.firstChild.nodeValue.replace(/^(?:© 2005–\d{4} )?BoneShakers Social Club · Virginia Beach, VA/,notice);if(next!==footer.firstChild.nodeValue)footer.firstChild.nodeValue=next;}const login=document.querySelector('#app .login-fields');if(login){let copyright=login.querySelector('[data-bssc-login-copyright]');if(!copyright){copyright=document.createElement('p');copyright.dataset.bsscLoginCopyright='';copyright.className='muted';copyright.style.cssText='font-size:12px;text-align:center;margin:12px 0';login.append(copyright);}if(copyright.textContent!==notice)copyright.textContent=notice;}};
 refreshCopyright();setInterval(refreshCopyright,60000);
 const copyrightRoot=document.getElementById('app');if(copyrightRoot)new MutationObserver(refreshCopyright).observe(copyrightRoot,{subtree:true,childList:true});
 let pending='',busy=false,updated=false,lastCheck=0,banner=null,dirty=new Set();
 const track=e=>{let target=e.target;if(target?.closest){const form=target.closest('form,textarea,[contenteditable=true]');if(form)dirty.add(form);}};
 document.addEventListener('input',track,true);document.addEventListener('change',track,true);document.addEventListener('submit',track,true);
 const safe=()=>{for(const node of dirty)if(!node.isConnected)dirty.delete(node);return !document.hidden&&canReload()&&!dirty.size&&!document.querySelector('.garage-form,dialog[open],form button[type=submit]:disabled')&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]');};
 const notice=()=>{if(banner?.isConnected)return;banner=document.createElement('aside');banner.id='member-update-banner';banner.setAttribute('role','status');banner.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;margin:auto;max-width:640px;z-index:10000;background:#242424;color:white;border:1px solid #a32338;padding:12px;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 5px 20px #0009';const label=document.createElement('span');label.textContent='Portal update ready. Finish or cancel your current changes before refreshing.';const button=document.createElement('button');button.textContent='Update now';button.type='button';button.style.cssText='background:#a32338;color:white;border:0;border-radius:6px;padding:10px;min-height:44px;white-space:nowrap';button.onclick=()=>{if(canReload()&&!document.querySelector('.garage-form,dialog[open],form button[type=submit]:disabled')&&(!dirty.size||confirm('Refresh the member portal? Any unsaved form entries will be lost.')))apply(true);else label.textContent='Please finish or cancel the current action before updating.';};banner.append(label,button);document.body.append(banner);};
 const apply=(manual=false)=>{if(updated||!pending||(!manual&&!safe()))return;const key='bssc-release-attempt-'+pending;try{const previous=Number(sessionStorage.getItem(key)||0);if(!manual&&Date.now()-previous<60000){notice();return;}sessionStorage.setItem(key,String(Date.now()));}catch{}updated=true;location.replace(releaseUrl(location.href,pending));};
 async function check(force=false){
  if(document.hidden||updated||busy)return;
  if(pending){if(safe())apply();else notice();}
  if(updated||(!force&&Date.now()-lastCheck<15000))return;
  busy=true;lastCheck=Date.now();
  try{const response=await fetch('./portal-release.json?check='+Date.now(),{cache:'no-store',credentials:'same-origin',redirect:'error'});if(!response.ok)return;const release=await response.json();if(isNewerRelease(currentVersion,release.version)){pending=release.version;if(safe())apply();else notice();}}catch{/* Never interrupt login or editing for a failed release check. */}finally{busy=false;}
 }
 const foreground=()=>{if(!document.hidden)void check(true);};
 document.addEventListener('visibilitychange',foreground);window.addEventListener('focus',foreground);window.addEventListener('pageshow',foreground);window.addEventListener('hashchange',foreground);
 setInterval(()=>void check(),30000);void check(true);
}
