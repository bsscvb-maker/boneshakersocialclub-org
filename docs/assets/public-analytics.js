/* Consent-first public .org analytics. Never loaded on private routes or standalone forms. */
(()=>{
  'use strict';
  const hosts=new Set(['boneshakerssocialclub.org','www.boneshakerssocialclub.org']);
  const publicPaths=new Set(['/',...['about','bike-night','bikes-for-tykes','code-of-conduct','contact','events','gallery','history','impact','index','join','leadership','marketplace','ride-partners','signature-rides','sponsors','volunteer'].flatMap(name=>['/'+name,'/'+name+'.html'])]);
  const path=location.pathname.replace(/\/$/,'')||'/';
  if(location.protocol!=='https:'||!hosts.has(location.hostname)||!publicPaths.has(path)||window.__bsscPublicAnalyticsInitialized)return;
  window.__bsscPublicAnalyticsInitialized=true;
  const id='G-JWZPHKYVMR',key='bssc-public-analytics-consent-v1';
  const blocked=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||navigator.doNotTrack==='yes'||window.doNotTrack==='1';
  let preference=null,started=false,notice=null;
  try{preference=localStorage.getItem(key)}catch{}
  const save=value=>{preference=value;try{localStorage.setItem(key,value)}catch{}};
  const track=()=>{
    if(blocked||preference!=='allow'||started)return;
    started=true;window['ga-disable-'+id]=false;
    const page=location.origin+path;let ref='';
    try{const u=new URL(document.referrer);const refPath=u.pathname.replace(/\/$/,'')||'/';if(/^https?:$/.test(u.protocol))ref=u.origin+(hosts.has(u.hostname)&&publicPaths.has(refPath)?refPath:'');}catch{}
    const layer=window.dataLayer=window.dataLayer||[];
    window.gtag=window.gtag||function(){layer.push(arguments)};
    const g=window.gtag;
    g('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    g('js',new Date());
    // An explicit browser-local preference, never a person or device identifier.
    // Do not read or send it before opt-in analytics consent is established.
    let visitClass='unmarked';
    try{if(localStorage.getItem('bssc-analytics-internal-browser-v1')==='yes')visitClass='marked_internal';}catch{}
    g('set',{bssc_visit_class:visitClass});
    g('config',id,{send_page_view:false,page_location:page,page_referrer:ref,allow_google_signals:false,allow_ad_personalization_signals:false});
    g('event','page_view',{send_to:id,page_location:page,page_referrer:ref,page_title:document.title,bssc_visit_class:visitClass});
    const script=document.createElement('script');script.async=true;script.referrerPolicy='origin';script.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(script);
  };
  const disable=()=>{window['ga-disable-'+id]=true;};
  const choose=value=>{save(value);if(value==='allow')track();else disable();if(notice){notice.remove();notice=null;}if(started&&value==='deny')location.reload();};
  const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);b.style.cssText='font:inherit;padding:8px 12px;min-height:40px;border:1px solid #aaa;border-radius:6px;background:#fff;color:#222;cursor:pointer';return b;};
  const show=()=>{
    if(notice||blocked)return;
    notice=document.createElement('aside');notice.setAttribute('aria-label','Website analytics privacy preferences');
    notice.style.cssText='position:fixed;z-index:9999;inset:auto 12px 12px;max-width:560px;margin:0 auto;background:#171717;color:#fff;padding:14px;border:1px solid #8b8b8b;border-radius:9px;box-shadow:0 4px 14px #0006;font:14px/1.4 system-ui,sans-serif';
    const p=document.createElement('p');p.style.margin='0 0 10px';p.textContent='Help BoneShakers understand public website traffic. Optional Google Analytics collects page visits and standard device/referrer information and an optional internal-browser marker; it does not collect form entries or private member activity.';
    const controls=document.createElement('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
    controls.append(makeButton('Allow analytics',()=>choose('allow')),makeButton('No thanks',()=>choose('deny')));
    notice.append(p,controls);document.body.append(notice);
  };
  const ready=()=>{
    const footer=document.querySelector('footer')||document.body;
    const control=document.createElement('div');control.style.cssText='text-align:center;padding:8px;font:12px/1.4 system-ui,sans-serif';
    if(blocked){control.textContent='Website analytics disabled by your browser privacy setting.';}else{
      const manage=makeButton('Analytics privacy preferences',show);manage.style.cssText='font:inherit;color:inherit;background:transparent;border:0;text-decoration:underline;cursor:pointer;padding:6px';control.append(manage);
    }
    footer.append(control);
    if(blocked||preference==='deny')disable();
    else if(preference==='allow')track();
    else show();
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
