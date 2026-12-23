import {requestMembershipPass,requestGoogleMembershipPass,googleWalletURL,verifyMembershipQR,verifyGoogleMembershipQR,parseMembershipQR} from './wallet-client.mjs';

const isActive=s=>String(s?.profile?.status??'').trim().toLowerCase()==='active';
function el(doc,tag,text,cls){const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
export function walletUIAllowed({config,session,user}){
  if(config?.enabled!==true||!session||session.testAccount||!isActive(session)||!user?.uid||session.authorizedUid!==user.uid)return false;
  try{if(config.transport==='google')return Boolean(googleWalletURL(config.baseURL));const url=new URL(config.baseURL);return url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash;}catch{return false;}
}
// Mount inside the existing Membership Card view, not a second credential.
// Caller supplies fresh view state; the private server independently authorizes issuance.
export function mountWalletDownload({container,config,getSession,getUser,download,fetcher=fetch}){
  const doc=container.ownerDocument;
  const user=getUser(),session=getSession();
  if(!walletUIAllowed({config,session,user}))return null;
  const refreshMode=config.mode==='download-only';
  const group=el(doc,'div','','wallet-download');const button=el(doc,'button',refreshMode?'Add or refresh Apple Wallet card':'Add membership card to Apple Wallet','wallet-add');
  button.type='button';
  const status=el(doc,'p','','wallet-message');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  group.append(button,status);
  if(refreshMode)group.append(el(doc,'p','After renewing your membership, tap above to replace your card. Officer QR verification always checks the current roster.','wallet-message'));
  container.append(group);
  let disposed=false;
  function valid(){return !disposed&&group.isConnected&&getUser()?.uid===user.uid&&walletUIAllowed({config,session:getSession(),user:getUser()});}
  async function click(){
    if(!valid()||button.disabled)return;
    button.disabled=true;status.textContent='Preparing your membership card…';
    try{
      const token=await user.getIdToken(true);
      if(!valid())return;
      const request=config.transport==='google'?requestGoogleMembershipPass:requestMembershipPass;
      const pass=await request({base:config.baseURL,identityToken:token,fetcher});
      if(!valid())return;
      if(download)await download(pass);
      else{
        const href=URL.createObjectURL(pass);
        const anchor=el(doc,'a');anchor.href=href;anchor.download='BSSC-Membership.pkpass';anchor.hidden=true;group.append(anchor);
        anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
      }
      if(valid())status.textContent=refreshMode?'Updated card prepared. Follow the Apple Wallet prompt on your iPhone.':'Pass prepared. Follow the Apple Wallet prompt on your iPhone.';
    }catch{if(valid())status.textContent='The membership pass is not available. Try again later.';}
    finally{if(valid())button.disabled=false;}
  }
  button.addEventListener('click',click);
  return {dispose(){disposed=true;group.remove();}};
}

// Scanner page or approved officer view. No scan-based attendance or dues writes.
// Fragment should be removed from the address bar immediately after parsing,
// while keeping the token in memory only. No login details are exposed here.
export function mountWalletVerifier({container,config,getUser,canScan,initialQR='',clearFragment=()=>{},fetcher=fetch}){
  if(config?.enabled!==true||canScan()!==true||!getUser()?.uid)return null;
  if(config.transport==='google'){try{googleWalletURL(config.verificationBaseURL||config.baseURL);}catch{return null;}}
  const doc=container.ownerDocument,user=getUser();const panel=el(doc,'section','','wallet-verifier');
  const title=el(doc,'h2','Verify membership');const intro=el(doc,'p','Scan or paste a club Wallet QR link. Check the displayed member against the person presenting it.');
  const form=el(doc,'form');const label=el(doc,'label','Membership QR link');const input=el(doc,'input');input.type='text';input.name='qr';input.autocomplete='off';input.required=true;input.placeholder='Paste scanned club QR link';label.append(input);
  const button=el(doc,'button','Verify membership');button.type='submit';const output=el(doc,'p','','wallet-verification-result');output.setAttribute('role','status');output.setAttribute('aria-live','polite');
  form.append(label,button);panel.append(title,intro,form,output);container.append(panel);
  let disposed=false;
  function valid(){return !disposed&&panel.isConnected&&canScan()===true&&getUser()?.uid===user.uid;}
  async function check(value){
    if(!valid()||button.disabled)return;
    input.value='';output.textContent='Checking current roster…';button.disabled=true;
    try{
      parseMembershipQR(value);
      const token=await user.getIdToken(true);if(!valid())return;
      const verify=config.transport==='google'?verifyGoogleMembershipQR:verifyMembershipQR;
      const result=await verify({base:config.transport==='google'?(config.verificationBaseURL||config.baseURL):config.baseURL,identityToken:token,qr:value,fetcher});
      if(!valid())return;
      output.textContent=result.valid?'ACTIVE — '+result.name+' · '+result.year:'NOT VERIFIED — '+(result.status==='inactive'?'Inactive member':'Unknown credential');
      output.dataset.result=result.valid?'active':'invalid';
    }catch{if(valid()){output.textContent='UNVERIFIED — do not accept this credential.';output.dataset.result='unverified';}}
    finally{if(valid())button.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();check(input.value.trim());});
  if(initialQR){try{parseMembershipQR(initialQR);clearFragment();check(initialQR);}catch{clearFragment();output.textContent='Invalid club QR link.';}}
  return {dispose(){disposed=true;panel.remove();}};
}

