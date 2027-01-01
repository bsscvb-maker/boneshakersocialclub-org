// Staged only: do not set until Apple credentials, private host and source are tested.
const ISSUER=null;
export function mountWalletDownload(mount,session,getToken,isCurrent){
 if(!ISSUER||session?.sparkReadOnly!==true||session?.testAccount!==false||session?.prospectAccess===true||session?.activationRequired===true||String(session?.profile?.status).trim().toLowerCase()!=='active')return;
 const d=mount.ownerDocument,button=d.createElement('button'),status=d.createElement('p');button.type='button';button.textContent='Add to Apple Wallet';status.setAttribute('role','status');mount.append(button,status);
 button.onclick=async()=>{
  if(!isCurrent()||button.disabled)return;
  button.disabled=true;status.textContent='Preparing your membership pass…';
  try{const token=await getToken();if(!isCurrent())return;const result=await fetch(ISSUER,{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!result.ok||!result.headers.get('content-type')?.includes('application/vnd.apple.pkpass'))throw Error('Unavailable');const blob=await result.blob();if(!isCurrent())return;const url=URL.createObjectURL(blob),link=d.createElement('a');link.href=url;link.download='BSSC-Membership.pkpass';mount.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Open your signed pass on iPhone to add it to Wallet.';}catch{if(isCurrent())status.textContent='Could not prepare your pass. Try again later.';}finally{if(isCurrent())button.disabled=false;}
 };
}
