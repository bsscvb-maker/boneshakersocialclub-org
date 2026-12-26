// Optional, aggregate Google Analytics for the Firebase-linked member web stream.
// Never read member records, forms, routes, authentication identifiers, or API responses.
const ID='G-NP7PPVEYVQ', KEY='bssc-member-analytics-consent-v1';
const PAGE='https://boneshakerssocialclub.org/member-login/';
let allowed=()=>false, mount=null, panel=null, opted=false, initialized=false, recorded=false, enabled=false, timer;
const choice=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const save=value=>{try{localStorage.setItem(KEY,value)}catch{}};
const disabled=()=>{window['ga-disable-'+ID]=true};
disabled();
function tag(){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};return window.gtag}
function stop(){disabled();if(initialized&&enabled)tag()('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});enabled=false;}
function start(){
 if(!opted||!allowed()||location.origin!=='https://boneshakerssocialclub.org'||location.pathname!=='/member-login/')return;
 window['ga-disable-'+ID]=false;
 const g=tag();
 if(!initialized){
  g('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  g('set',{allow_google_signals:false,allow_ad_personalization_signals:false,page_location:PAGE,page_referrer:'',page_title:'Members Only'});
  g('js',new Date());
  g('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  g('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:PAGE,page_referrer:'',page_title:'Members Only'});
  const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';script.src='https://www.googletagmanager.com/gtag/js?id='+ID;
  script.onerror=()=>{script.remove();initialized=false;recorded=false;stop();if(panel?.isConnected)panel.querySelector('[role=status]').textContent='Analytics unavailable; membership access is unaffected.';};
  initialized=true;document.head.append(script);
 }else if(!enabled)g('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 enabled=true;
 if(!recorded){recorded=true;g('event','page_view',{send_to:ID,page_location:PAGE,page_referrer:'',page_title:'Members Only'});}
}
function unmount(){if(panel){panel.remove();panel=null;}}
function checkAuthorization(){
 if(!allowed()){stop();recorded=false;unmount();return false;}
 return true;
}
function paint(){
 // Authorization and consent are independent from the preferences UI.
 if(!checkAuthorization())return;
 if(!mount?.isConnected){unmount();return;}
 if(!panel||panel.parentElement!==mount){
  unmount();
  panel=document.createElement('div');panel.id='bssc-analytics-preferences';
  const title=document.createElement('h2');title.textContent='Optional usage analytics';
  const info=document.createElement('p');info.textContent='Help the club understand portal usage. Google Analytics receives a generic portal visit and standard device/browser usage measurements, not your member details, login identity, or private records. No advertising. This choice is optional and can be changed anytime.';
  const status=document.createElement('p');status.setAttribute('role','status');
  const buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
  const yes=document.createElement('button');yes.type='button';yes.textContent='Allow usage analytics';yes.dataset.analyticsChoice='yes';
  const no=document.createElement('button');no.type='button';no.textContent='Keep analytics off';no.dataset.analyticsChoice='no';
  yes.onclick=()=>{if(!allowed()||!panel?.isConnected)return;save('yes');opted=true;start();paint()};
  no.onclick=()=>{if(!allowed()||!panel?.isConnected)return;save('no');opted=false;stop();paint()};
  buttons.append(yes,no);panel.append(title,info,status,buttons);mount.replaceChildren(panel);
 }
 panel.querySelector('[role=status]').textContent=opted?'Usage analytics allowed on this browser.':'Usage analytics is off.';
 panel.querySelector('[data-analytics-choice="yes"]').setAttribute('aria-pressed',String(opted));
 panel.querySelector('[data-analytics-choice="no"]').setAttribute('aria-pressed',String(!opted));
}
export function activate(isAuthorized,target=null){
 allowed=isAuthorized;mount=target;opted=choice()==='yes';
 if(checkAuthorization()){if(opted)start();else stop();paint();}
 if(!timer){
  timer=setInterval(()=>{if(!allowed())checkAuthorization();},1000);
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){opted=choice()==='yes';if(checkAuthorization()){if(opted)start();else stop();paint();}}});
  document.addEventListener('visibilitychange',()=>{if(!allowed())checkAuthorization()});
  window.addEventListener('pagehide',()=>{if(!allowed())checkAuthorization()});
 }
}
