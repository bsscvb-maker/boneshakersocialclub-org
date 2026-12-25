// The live site must leave this null until Apple credentials and issuer deployment are approved.
const ISSUER = null;
export function walletEligible(session) {
 const p=session?.profile;
 return session?.sparkReadOnly===true && session?.testAccount===false && session?.prospectAccess!==true &&
  session?.activationRequired!==true && String(p?.status||'').trim().toLowerCase()==='active' &&
  !!String(p?.membershipType||'').trim() && !/prospect/i.test(p.membershipType);
}
function element(doc,tag,text,cls) {
 const el=doc.createElement(tag); if(text)el.textContent=text; if(cls)el.className=cls; return el;
}
export function mountWalletPanel(mount,session,crest,getToken,isCurrent) {
 const doc=mount.ownerDocument,p=session?.profile||{};
 if(!walletEligible(session))return;
 const wrap=element(doc,'details','','wallet-panel');
 wrap.append(element(doc,'summary','Apple Wallet membership card'));
 const preview=element(doc,'article','','wallet-sample');
 preview.setAttribute('aria-label','Illustrative Wallet pass preview');
 const top=element(doc,'div','','wallet-preview-top');
 const name=[p.firstName,p.lastName].filter(Boolean).join(' ');
 top.append(element(doc,'strong','BONESHAKERS'),element(doc,'small','ROSTER YEAR · '+(p.year||'Not recorded')));
 const main=element(doc,'div','','wallet-preview-main'),identity=element(doc,'div');
 identity.append(element(doc,'small',p.roadName?'ROAD NAME':'MEMBER'),element(doc,'h3',p.roadName||name));
 if(p.roadName)identity.append(element(doc,'p',name));
 const img=doc.createElement('img');img.src=crest;img.alt='BoneShakers Social Club crest';main.append(identity,img);
 const bottom=element(doc,'div','','wallet-preview-bottom');
 for(const [label,value] of [['MEMBERSHIP',p.membershipType==='General'?'General member':p.membershipType],['MEMBER SINCE',p.memberSince]]){
  if(!value)continue;const field=element(doc,'div');field.append(element(doc,'small',label),element(doc,'strong',String(value)));bottom.append(field);
 }
 preview.append(top,main,bottom);wrap.append(preview);
 const status=element(doc,'p',ISSUER?'Preview only. Wallet controls the final layout.':'Preview only. Apple Wallet enrollment and signing are pending.');status.setAttribute('role','status');wrap.append(status);
 const button=element(doc,'button',ISSUER?'Add to Apple Wallet':'Wallet not available yet');button.type='button';button.disabled=!ISSUER;wrap.append(button);
 button.addEventListener('click',async()=>{
  if(!ISSUER||!isCurrent()||button.disabled)return;
  button.disabled=true;status.textContent='Preparing your signed membership pass…';
  try{
   const token=await getToken();if(!isCurrent())return;
   const response=await fetch(ISSUER,{method:'POST',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
   if(!response.ok||!response.headers.get('content-type')?.includes('application/vnd.apple.pkpass'))throw Error('Issuer unavailable');
   const blob=await response.blob();if(!isCurrent())return;
   const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='BSSC-Membership.pkpass';mount.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent='Signed pass downloaded. Open on your iPhone to add it to Wallet.';
  }catch{if(isCurrent())status.textContent='Could not prepare your pass. Try again or contact club leadership.';}
  finally{if(isCurrent())button.disabled=false;}
 });
 mount.append(wrap);
}
