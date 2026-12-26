// Optional, aggregate Google Analytics for the Firebase-linked member web stream.
// Never read member records, forms, routes, authentication identifiers, or API responses.
const ID='G-NP7PPVEYVQ', KEY='bssc-member-analytics-consent-v1';
const PAGE='https://boneshakerssocialclub.org/member-login/';
let allowed=()=>false, panel, opted=false, initialized=false, recorded=false, timer;
const choice=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const save=value=>{try{localStorage.setItem(KEY,value)}catch{}};
const disabled=()=>{window['ga-disable-'+ID]=true};
disabled();
function tag(){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};return window.gtag}
function stop(){disabled();if(initialized)tag()('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});}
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
  script.onerror=()=>{script.remove();initialized=false;recorded=false;stop();if(panel)panel.querySelector('[role=status]').textContent='Analytics unavailable; membership access is unaffected.';};
  initialized=true;document.head.append(script);
 }else g('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 if(!recorded){recorded=true;g('event','page_view',{send_to:ID,page_location:PAGE,page_referrer:'',page_title:'Members Only'});}
}
function paint(){
 if(!allowed()){if(panel)panel.hidden=true;stop();recorded=false;return}
 if(!panel){
  panel=document.createElement('aside');panel.id='bssc-analytics-preferences';panel.style.cssText='margin:12px auto 20px;max-width:820px;padding:12px 16px;border:1px solid #444;border-radius:8px;color:#ddd;background:#191919;font:14px/1.45 system-ui,sans-serif';
  const title=document.createElement('strong');title.textContent='Optional usage analytics';
  const info=document.createElement('p');info.textContent='Help the club understand portal usage. Google Analytics receives a generic portal visit and standard device/browser usage measurements, not your member details, login identity, or private records. No advertising. This choice is optional and can be changed anytime.';info.style.margin='6px 0';
  const status=document.createElement('p');status.setAttribute('role','status');status.style.margin='6px 0';
  const yes=document.createElement('button');yes.type='button';yes.textContent='Allow usage analytics';
  const no=document.createElement('button');no.type='button';no.textContent='Keep analytics off';no.style.marginLeft='8px';
  yes.onclick=()=>{if(!allowed())return;save('yes');opted=true;start();paint()};
  no.onclick=()=>{save('no');opted=false;stop();paint()};
  panel.append(title,info,status,yes,no);document.body.append(panel);
 }
 panel.hidden=false;panel.querySelector('[role=status]').textContent=opted?'Usage analytics allowed on this browser.':'Usage analytics is off.';
}
export function activate(isAuthorized){
 allowed=isAuthorized;opted=choice()==='yes';paint();if(opted)start();
 if(!timer){timer=setInterval(()=>{if(!allowed()&&!document.hidden){if(panel&&!panel.hidden)paint();}},1000);
 window.addEventListener('storage',e=>{if(e.key===KEY){opted=choice()==='yes';if(opted)start();else stop();paint()}});
 document.addEventListener('visibilitychange',()=>{if(!allowed())paint()});
 window.addEventListener('pagehide',()=>{if(!allowed())stop()});}
}
