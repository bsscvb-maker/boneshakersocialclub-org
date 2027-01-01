(() => {
  'use strict';
  const PROPERTY='571654744', BASE='https://analyticsdata.googleapis.com/v1beta/properties/'+PROPERTY;
  const GA='https://analytics.google.com/analytics/web/?authuser=1&hl=en#/p571654744/realtime/overview';
  // Consent is local to this browser. Only a genuine, generic management visit is measured.
  const MEASUREMENT='G-NP7PPVEYVQ', CONSENT_KEY='bssc-management-analytics-consent-v1';
  const SAFE_URL='https://boneshakerssocialclub.org/management/', SAFE_TITLE='Management Portal';
  let tagState='off', tagInitialized=false, visitRecorded=false;
  const denyAds={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  const savedConsent=()=>{try{return localStorage.getItem(CONSENT_KEY)==='yes'}catch{return false}};
  const setConsent=v=>{try{localStorage.setItem(CONSENT_KEY,v?'yes':'no')}catch{}};
  const tag=()=>{window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};return window.gtag;};
  function stopCollection(){window['ga-disable-'+MEASUREMENT]=true;if(tagInitialized)tag()('consent','update',{...denyAds,analytics_storage:'denied'});}
  function startCollection(authorized,report){
    if(!authorized()||location.origin!=='https://boneshakerssocialclub.org'||location.pathname!=='/management/')return;
    if(tagState==='blocked'){report('Google tag blocked or unavailable in this browser. Your choice is respected; no fallback tracking is used.');return;}
    window['ga-disable-'+MEASUREMENT]=false;const g=tag();
    if(!tagInitialized){
      g('consent','default',{...denyAds,analytics_storage:'denied'});
      g('set',{allow_google_signals:false,allow_ad_personalization_signals:false,page_location:SAFE_URL,page_referrer:'',page_title:SAFE_TITLE});
      g('js',new Date());g('consent','update',{...denyAds,analytics_storage:'granted'});
      g('config',MEASUREMENT,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:SAFE_URL,page_referrer:'',page_title:SAFE_TITLE});
      const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';script.src='https://www.googletagmanager.com/gtag/js?id='+MEASUREMENT;
      script.onload=()=>{tagState='loaded';if(authorized()&&savedConsent())report('Google tag loaded; a genuine management portal visit was submitted. Wait for Google to report it.');else stopCollection();};
      script.onerror=()=>{tagState='blocked';stopCollection();report('Google tag blocked or unavailable in this browser. Your choice is respected; no fallback tracking is used.');};
      tagInitialized=true;tagState='loading';document.head.append(script);
    }else g('consent','update',{...denyAds,analytics_storage:'granted'});
    if(!visitRecorded){visitRecorded=true;g('event','page_view',{send_to:MEASUREMENT,page_location:SAFE_URL,page_referrer:'',page_title:SAFE_TITLE});}
    report(tagState==='loaded'?'Google tag loaded; one genuine management portal visit submitted for this page load.':'Google tag loading; awaiting provider confirmation.');
  }
  const fmt=new Intl.NumberFormat('en-US'), pct=new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1});
  const dims=names=>names.map(name=>({name}));
  const metrics=names=>names.map(name=>({name}));
  const realtime=(dimensions,metricNames,extra={})=>({dimensions:dims(dimensions),metrics:metrics(metricNames),limit:20,...extra});
  const core=(range,dimensions,metricNames,extra={})=>({dateRanges:[range],dimensions:dims(dimensions),metrics:metrics(metricNames),limit:25,...extra});
  const order=(metricName)=>[{metric:{metricName},desc:true}];
  const count=value=>value==null||value===''||!Number.isFinite(Number(value))?'—':fmt.format(Number(value));
  const seconds=value=>value==null||value===''||!Number.isFinite(Number(value))?'—':Math.floor(Number(value)/60)+'m '+Math.round(Number(value)%60)+'s';
  const percentage=value=>value==null||value===''||!Number.isFinite(Number(value))?'—':pct.format(Number(value));
  const cell=(parent,tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;};
  function responseRows(r){if(!r||!Array.isArray(r.metricHeaders)||(!Array.isArray(r.rows)&&Number(r.rowCount||0)!==0))throw Error('Unexpected Google Analytics response');return r.rows||[];}
  function total(r,i){const rows=responseRows(r);return rows.length?rows[0].metricValues?.[i]?.value:null;}
  async function request(token,method,body,signal){
    const res=await fetch(BASE+':'+method,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal});
    if(!res.ok){let reason='';try{let e=await res.json();reason=e?.error?.details?.find(x=>x.reason)?.reason||e?.error?.status||'';}catch{}
      if(res.status===401||res.status===403)throw Error('Google Analytics access denied ('+res.status+(reason?' · '+reason:'')+'). Read-only property access is required.');
      if(res.status===429)throw Error('Google Analytics quota reached; retry later.');
      throw Error('Google Analytics request failed ('+res.status+').');
    }
    return res.json();
  }
  // Display ranges are visual scales only (not targets, limits or Google quotas).
  const gaugeSpecs=[
    {max:10,color:'#33c8ff',icon:'users'},
    {max:20,color:'#33c8ff',icon:'users'},
    {max:50,color:'#58f392',icon:'screen'},
    {max:10,color:'#ffc14e',icon:'events'},
    {max:10,color:'#d2dce9',icon:'key'}
  ];
  const iconPaths={
    users:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3zM15 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2h-3"/>',
    screen:'<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M8 21h8m-4-4v4M3 7h18"/>',
    events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h.01m4 0h.01m4 0h.01m-8 3h.01m4 0h.01m4 0h.01"/>',
    key:'<circle cx="16" cy="8" r="5"/><path d="m12.5 11.5-9 9v-4l2-2h3v-3l2-2"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
    activity:'<path d="M1 13h5l3-9 4 17 3-11 2 3h5"/>',
    history:'<path d="M4 20V12h3v8zm6 0V7h3v13zm6 0V3h3v17z"/>'
  };
  const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+iconPaths[name]+'</svg>';
  function visualScale(value,minimum){
    if(value==null||value<=minimum)return minimum;
    const power=10**Math.floor(Math.log10(value)),scaled=value/power;
    return Math.max(minimum,([1,2,5,10].find(n=>n>=scaled)||10)*power);
  }
  const scaleText=value=>value>=1000?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(value):fmt.format(value);
  function drawGauge(parent,name,value,i){
    const spec=gaugeSpecs[i],formatted=count(value);
    const number=formatted==='—'?null:Number(value);
    const actual=number!==null&&number>=0?number:null;
    const max=visualScale(actual,spec.max),fraction=actual===null?0:Math.min(1,actual/max);
    const gauge=cell(parent,'div','','fa-gauge');gauge.style.setProperty('--gauge-color',spec.color);
    gauge.dataset.metric=name;gauge.dataset.scaleMax=String(max);
    if(actual===null)gauge.setAttribute('data-unavailable','');
    gauge.title=name+': '+(actual===null?'Unavailable':formatted+' · visual scale 0–'+fmt.format(max));
    const face=cell(gauge,'div','','fa-gauge-face');
    const point=(radius,amount)=>{const angle=Math.PI+(Math.PI*amount);return [100+radius*Math.cos(angle),108+radius*Math.sin(angle)];};
    const ticks=Array.from({length:21},(_,j)=>{
      const major=j%5===0,a=point(major?74:78,j/20),b=point(83,j/20);
      return '<line x1="'+a[0].toFixed(2)+'" y1="'+a[1].toFixed(2)+'" x2="'+b[0].toFixed(2)+'" y2="'+b[1].toFixed(2)+'" stroke="'+(major?'#c4d1df':'#65768b')+'" stroke-width="'+(major?1.4:.9)+'"/>';
    }).join('');
    const tip=point(82,fraction),inner=point(70,fraction);
    face.innerHTML='<svg viewBox="0 0 200 152" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
      '<path d="M 13 108 A 87 87 0 0 1 187 108" fill="none" stroke="#4a5667" stroke-width="2"/>'+
      '<path d="M 17 108 A 83 83 0 0 1 183 108" stroke="#233040" stroke-width="6" fill="none" pathLength="100"/>'+
      (actual!==null&&fraction>0?'<path class="fa-gauge-sweep" d="M 17 108 A 83 83 0 0 1 183 108" stroke="'+spec.color+'" stroke-width="6" fill="none" pathLength="100" stroke-dasharray="'+(fraction*100)+' 100" stroke-linecap="butt"/>':'')+
      ticks+(actual!==null?'<line x1="'+inner[0]+'" y1="'+inner[1]+'" x2="'+tip[0]+'" y2="'+tip[1]+'" stroke="'+spec.color+'" stroke-width="3.4" stroke-linecap="round" class="fa-gauge-sweep"/>':'')+
      '<text x="15" y="131" class="fa-gauge-scale">0</text><text x="185" y="131" text-anchor="end" class="fa-gauge-scale">'+scaleText(max)+'</text></svg>';
    const display=cell(face,'div','','fa-gauge-value');
    display.innerHTML=icon(spec.icon);
    const digital=cell(display,'strong',actual===null?'—':formatted);
    if(formatted.length>5)digital.setAttribute('data-long','');
    cell(display,'span',name);
  }
  const CONSENT_CHANGED='bssc-management-analytics-consent-changed';
  let privacyDialog=null;
  async function openPrivacySettings(){
    try{await window.bsscEmbeddedPortalAccess('firebaseAnalytics',false);}catch{return;}
    const session=accessToken;
    const valid=()=>Boolean(session)&&accessToken===session&&(moduleLoadingKey==='admin'||moduleLoadingKey==='firebaseAnalytics');
    if(!valid())return;
    if(privacyDialog?.isConnected){privacyDialog.focus();return;}
    const dialog=document.createElement('dialog');privacyDialog=dialog;dialog.className='fa-privacy-dialog';dialog.setAttribute('aria-labelledby','faPrivacyTitle');
    dialog.innerHTML=`<style>
      .fa-privacy-dialog{box-sizing:border-box;width:min(92vw,540px);max-height:85vh;overflow:auto;background:#11171e;color:#ecf0f5;border:1px solid #6b7584;border-bottom:2px solid #d63c4f;border-radius:15px;padding:22px;box-shadow:0 16px 80px #000b;color-scheme:dark}
      .fa-privacy-dialog::backdrop{background:#06080bc9}.fa-privacy-dialog h2,.fa-privacy-dialog h3{color:#f4f6fa;margin:0 0 12px}.fa-privacy-dialog p{color:#c7d0dd;line-height:1.5;margin:10px 0}
      .fa-privacy-dialog .fa-privacy-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.fa-privacy-dialog .fa-privacy-actions{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}
      .fa-privacy-dialog button{font:inherit;font-weight:700;min-height:40px;padding:8px 12px;border-radius:8px;background:#242c36;color:#fff;border:1px solid #75808e;cursor:pointer}
      .fa-privacy-dialog button[data-privacy-allow]{background:#15472f;border-color:#51a779}.fa-privacy-dialog button[aria-pressed=true]{outline:2px solid #89cfff;outline-offset:2px}.fa-privacy-dialog button:focus-visible{outline:2px solid #9bd9ff;outline-offset:3px}
      .fa-privacy-dialog [data-privacy-status]{padding:10px;border-radius:7px;background:#080d13;border:1px solid #4b5564;color:#e5ecf7}
      </style><div class="fa-privacy-head"><h2 id="faPrivacyTitle">Privacy Settings</h2><button type="button" data-privacy-close aria-label="Close Privacy Settings">×</button></div>
      <h3>Optional management portal usage analytics</h3><p>With your permission, Google receives a generic management portal visit, not your identity, private club data or login details. No advertising. Your choice applies to this browser and can be changed at any time.</p>
      <p data-privacy-status role="status"></p><div class="fa-privacy-actions"><button type="button" data-privacy-allow>Allow usage analytics</button><button type="button" data-privacy-off>Keep analytics off</button></div>
      <p>Changing this preference does not change your ability to view existing aggregate analytics reports.</p>`;
    document.body.append(dialog);
    const allow=dialog.querySelector('[data-privacy-allow]'),off=dialog.querySelector('[data-privacy-off]'),state=dialog.querySelector('[data-privacy-status]');
    function sync(){const enabled=savedConsent();allow.setAttribute('aria-pressed',String(enabled));off.setAttribute('aria-pressed',String(!enabled));state.textContent=enabled?'Usage analytics: allowed in this browser.':'Usage analytics: off in this browser.';}
    function choose(value){if(!valid()){dialog.close();return;}setConsent(value);if(!value)stopCollection();window.dispatchEvent(new Event(CONSENT_CHANGED));sync();if(savedConsent()!==value)state.textContent='Unable to save your choice in this browser.';}
    const onStorage=e=>{if(e.key===CONSENT_KEY)sync();};
    const guard=new MutationObserver(()=>{if(!valid()&&dialog.open)dialog.close();});
    const gate=document.getElementById('authGate');if(gate)guard.observe(gate,{attributes:true,attributeFilter:['class']});
    dialog.addEventListener('close',()=>{guard.disconnect();window.removeEventListener('storage',onStorage);privacyDialog=null;dialog.remove();},{once:true});
    allow.onclick=()=>choose(true);off.onclick=()=>choose(false);dialog.querySelector('[data-privacy-close]').onclick=()=>dialog.close();
    window.addEventListener('storage',onStorage);sync();dialog.showModal();
  }
  function render(target,insideAdmin=false){
    target.innerHTML=`<section class="fa-dashboard" aria-label="Firebase Analytics">
      <style>
      .fa-dashboard{--fa-ink:#eef1f5;--fa-muted:#afb9c7;--fa-red:#fa3348;grid-column:1/-1;min-width:0;container-type:inline-size;color:var(--fa-ink);color-scheme:dark;padding:clamp(12px,2vw,24px);border:1px solid #353941;border-radius:15px;background:radial-gradient(ellipse at 50% 0,#232830 0,transparent 48%),repeating-linear-gradient(135deg,#ffffff03 0 1px,transparent 1px 5px),#090b0e;box-shadow:inset 0 1px #777b8740,0 8px 26px #0008;line-height:1.45}
      .fa-dashboard h2,.fa-dashboard h3{margin:0 0 8px;color:var(--fa-ink)!important}
      .fa-dashboard h2{font-size:clamp(1.25rem,2.4vw,1.8rem)!important;letter-spacing:-.025em}
      .fa-dashboard h3{font-size:1.02rem!important}.fa-dashboard p{margin:8px 0;color:inherit}
      .fa-dashboard .fa-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px}
      .fa-dashboard .fa-compact-header{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;margin-bottom:6px}
      .fa-dashboard .fa-compact-header h2{margin:0;font-size:clamp(1.2rem,1.7vw,1.5rem)!important}
      .fa-dashboard .fa-header-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      .fa-dashboard .fa-header-actions a{border:1px solid #65717e;background:#161d25;border-radius:8px;padding:8px 10px;text-decoration:none;font-weight:650;font-size:.82rem}
      .fa-dashboard .fa-header-actions button{padding:7px 10px;font-size:.82rem;min-height:34px}
      .fa-dashboard .fa-info{position:relative}.fa-dashboard .fa-info summary{list-style:none;cursor:pointer;width:34px;height:34px;border-radius:8px;border:1px solid #65717e;display:grid;place-items:center;color:#bce5ff;background:#161d25;font-weight:800;font-size:1rem}
      .fa-dashboard .fa-info summary::-webkit-details-marker{display:none}.fa-dashboard .fa-info summary:focus-visible{outline:2px solid #64c9ff;outline-offset:3px}
      .fa-dashboard .fa-info-content{position:absolute;right:0;top:calc(100% + 7px);z-index:30;width:min(340px,76vw);border:1px solid #65717e;border-radius:10px;background:#11171e;box-shadow:0 10px 28px #000b;padding:14px;color:#dce4ee;font-size:.84rem}
      .fa-dashboard .fa-info-content p{margin:0 0 12px;line-height:1.45}.fa-dashboard .fa-info-content button{width:100%}
      .fa-dashboard .fa-live-heading{font-size:clamp(1.05rem,1.5vw,1.25rem)!important;margin:10px 0 2px}
      .fa-dashboard .fa-live-heading .fa-heading-icon{width:21px;flex-basis:21px}
      @container(max-width:530px){.fa-dashboard .fa-header-actions{width:100%;justify-content:space-between}.fa-dashboard .fa-info-content{right:0}}
      body:has(#firebaseAnalyticsAdminHost .fa-dashboard [data-live-status]) #detail .detail-head{display:none!important}
      .fa-dashboard button,.fa-dashboard select{font:inherit;border-radius:8px;padding:9px 12px;min-height:38px;border:1px solid #65717e;background:linear-gradient(#242b34,#11151b);color:#f5f7fa;box-shadow:inset 0 1px #ffffff15}
      .fa-dashboard button{cursor:pointer;background:linear-gradient(#50131c,#270c10);color:#fff;font-weight:700;border-color:#b42f3d;box-shadow:0 0 12px #e42c3825,inset 0 1px #f46a7355}
      .fa-dashboard button:hover:not(:disabled){border-color:#ff7180;background:#62202a}
      .fa-dashboard button:disabled{opacity:.5;cursor:default}.fa-dashboard button:focus-visible,.fa-dashboard select:focus-visible,.fa-dashboard a:focus-visible{outline:2px solid #64c9ff;outline-offset:3px}
      .fa-dashboard [data-collection-yes]{background:linear-gradient(#144a32,#0a251a);border-color:#419d72;box-shadow:0 0 10px #3bec7733}
      .fa-dashboard a{color:#9bd9ff}.fa-dashboard .fa-muted{font-size:.83rem;color:var(--fa-muted)}
      .fa-dashboard .fa-status{display:flex;align-items:center;gap:9px;border:1px solid #3d4653;background:#12171d;border-radius:7px;padding:9px 12px;margin:8px 0 15px;overflow-wrap:anywhere;color:#dce4ee;font-size:.86rem}
      .fa-dashboard [data-live-status]{border:0;background:transparent;padding:3px 0;margin:0 0 8px;font-size:.82rem}
      .fa-dashboard .fa-status::before{content:"";width:8px;height:8px;flex:0 0 8px;background:#94a6bb;border-radius:50%;box-shadow:0 0 8px #94a6bb85}
      .fa-dashboard .fa-status[data-state=ok]::before{background:#50e78f;box-shadow:0 0 10px #50e78f}.fa-dashboard .fa-status[data-state=warning]::before{background:#ffc56e;box-shadow:0 0 8px #ffc56e70}
      .fa-dashboard .fa-section-title{display:flex;align-items:center;gap:10px}.fa-dashboard .fa-section-title::after{content:"";height:1px;flex:1;min-width:8px;background:linear-gradient(90deg,#e53b4d,#6c2533,transparent);box-shadow:0 0 8px #fa334866}
      .fa-dashboard .fa-heading-icon{display:inline-flex;width:29px;flex:0 0 29px;color:#ff5969;filter:drop-shadow(0 0 5px #fa334877)}
      .fa-dashboard .fa-heading-icon svg,.fa-dashboard .fa-table-icon svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
      .fa-dashboard .fa-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));gap:10px;margin:12px 0 20px}
      .fa-dashboard [data-live-totals]{grid-template-columns:repeat(5,minmax(0,1fr));align-items:stretch;gap:clamp(7px,1vw,12px)}
      .fa-dashboard .fa-gauge{container-type:inline-size;position:relative;min-width:0;aspect-ratio:1.3;isolation:isolate;color:#e9edf5;overflow:hidden;border-radius:48% 48% 16% 16% / 62% 62% 17% 17%;background:linear-gradient(180deg,#d6dce6 0,#777f8e 4%,#303641 9%,#818b99 12%,#1a1c22 19%,#06080b 73%,#2e1519 93%,#a83240 98%,#2d0d14);padding:5px;box-shadow:0 10px 22px #000a,0 3px 8px #ed1c3833;display:flex;align-items:center;justify-content:center}
      .fa-dashboard .fa-gauge-face{position:relative;width:100%;height:100%;border-radius:inherit;background:radial-gradient(ellipse at 50% 13%,#202c3a 0,transparent 57%),repeating-linear-gradient(135deg,#ffffff04 0 1px,transparent 1px 5px),#090c10;border:1px solid #444e60;box-shadow:inset 0 0 11px #000,inset 0 -2px #c62b3b;overflow:hidden}
      .fa-dashboard .fa-gauge-face>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
      .fa-dashboard .fa-gauge-value{position:absolute;top:31%;left:15%;right:15%;display:grid;justify-items:center;text-align:center;gap:2px;line-height:1.02;pointer-events:none}
      .fa-dashboard .fa-gauge-value>svg{width:clamp(13px,10.5cqi,28px);height:clamp(13px,10.5cqi,28px);fill:none;stroke:#d8dee7;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round;filter:drop-shadow(0 2px 2px #000)}
      .fa-dashboard .fa-gauge-value strong{font-size:clamp(1rem,17.5cqi,2.6rem);font-weight:800;line-height:1.03;letter-spacing:-.04em;font-variant-numeric:tabular-nums;text-shadow:0 2px 4px #000;max-width:100%;overflow-wrap:anywhere;color:#f4f6f9}
      .fa-dashboard .fa-gauge-value strong[data-long]{font-size:clamp(.7rem,11cqi,1.65rem);letter-spacing:-.035em}
      .fa-dashboard .fa-gauge-value span{font-size:clamp(.61rem,7cqi,.95rem);font-weight:650;line-height:1.15;max-width:100%;overflow-wrap:anywhere}
      .fa-dashboard .fa-gauge[data-unavailable] .fa-gauge-value strong{color:#abb5c3}.fa-dashboard .fa-gauge-sweep{filter:drop-shadow(0 0 4px var(--gauge-color))}
      .fa-dashboard .fa-gauge-scale{fill:#dce3ed;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums}
      .fa-dashboard .fa-card{padding:13px;min-width:0;background:linear-gradient(150deg,#20262e,#0e1217);border:1px solid #424a56;border-radius:10px;box-shadow:0 4px 12px #0004}
      .fa-dashboard .fa-card strong{display:block;font-size:1.65rem;line-height:1.2;margin-top:7px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;color:#f5f7fb}.fa-dashboard .fa-card span{font-size:.85rem;font-weight:700;color:#c3cbd6}
      .fa-dashboard .fa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px;margin:10px 0 24px}
      .fa-dashboard [data-live-tables]{grid-template-columns:repeat(4,minmax(0,1fr))}
      .fa-dashboard .fa-panel{border:1px solid #46515e;border-bottom-color:#bf3442;border-radius:12px;padding:14px;min-width:0;overflow:auto;background:linear-gradient(150deg,#1d242d,#0d1116 52%,#161317);box-shadow:inset 0 1px #ffffff19,0 4px 14px #0006,0 2px 8px #e5394922}
      .fa-dashboard .fa-table-title{display:flex;align-items:center;gap:8px;padding-bottom:9px;border-bottom:1px solid #a63843}.fa-dashboard .fa-table-icon{width:21px;height:21px;flex:0 0 21px;color:#cbd6e3}
      .fa-dashboard table{border-collapse:collapse;width:100%;font-size:.82rem;table-layout:auto;color:#e6edf7;background:transparent!important}
      .fa-dashboard td,.fa-dashboard th{padding:7px 6px;border-bottom:1px solid #35414d;text-align:left;overflow-wrap:anywhere;background:transparent!important;color:#e8edf4!important}
      .fa-dashboard th{font-size:.76rem;font-weight:750;color:#c1cbd9!important}.fa-dashboard td:not(:first-child),.fa-dashboard th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}.fa-dashboard tbody tr:nth-child(odd){background:#ffffff05}.fa-dashboard thead{background:#131a22!important}
      .fa-dashboard [data-error]{color:#ff9eab}.fa-dashboard .fa-section{border-top:1px solid #92313d;padding-top:18px;margin-top:18px}
      @container(max-width:1050px){.fa-dashboard [data-live-tables]{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @container(max-width:850px){.fa-dashboard [data-live-totals]{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @container(max-width:530px){.fa-dashboard [data-live-totals]{grid-template-columns:repeat(2,minmax(0,1fr))}.fa-dashboard [data-live-tables]{grid-template-columns:1fr}}
      @container(max-width:270px){.fa-dashboard [data-live-totals]{grid-template-columns:1fr}}
      /* Mobile Safari: inline-size containment + aspect ratio can shrink a grid item to its padding. */
      @media(max-width:760px){
        .fa-dashboard [data-live-totals]{width:100%;box-sizing:border-box;justify-items:stretch;align-items:start;gap:10px}
        .fa-dashboard [data-live-totals]>.fa-gauge{box-sizing:border-box;width:100%;min-width:0;max-width:100%;height:auto;aspect-ratio:1.3;justify-self:stretch;align-self:start;display:block}
        .fa-dashboard [data-live-totals]>.fa-gauge>.fa-gauge-face{position:absolute;inset:5px;width:auto;height:auto;box-sizing:border-box}
        .fa-dashboard .fa-gauge-value{top:28%;left:12%;right:12%;gap:1px}
        .fa-dashboard .fa-gauge-value span{font-size:clamp(.65rem,7cqi,.9rem)}
      }
      /* Scope the dark portal chrome to the actual dashboard, restoring the rest of the portal on navigation. */
      body:has(.fa-dashboard [data-live-status]) .topbar{background:linear-gradient(150deg,#1d222a,#080a0d)!important;border-bottom-color:#e12a3d!important;box-shadow:0 2px 14px #a6192e55;color:#eef1f5}
      body:has(.fa-dashboard [data-live-status]) .topbar .page-title{color:#eef2f6!important;text-shadow:0 2px 3px #000}body:has(.fa-dashboard [data-live-status]) .topbar .page-title small{color:#c3cbd6!important}
      body:has(.fa-dashboard [data-live-status]) .topbar #portalSearchInput{background:#141a22!important;border-color:#657386!important;color:#fff!important}body:has(.fa-dashboard [data-live-status]) .topbar #portalSearchInput::placeholder{color:#aeb8c7}
      body:has(.fa-dashboard [data-live-status]) .topbar .signout-btn,body:has(.fa-dashboard [data-live-status]) .topbar .menu-toggle{background:linear-gradient(#292f38,#11151a)!important;border:1px solid #525e6d!important;color:#f2f5f7!important}
      body:has(.fa-dashboard [data-live-status]) .detail-shell,body:has(.fa-dashboard [data-live-status]) .detail-body,body:has(.fa-dashboard [data-live-status]) #adminWorkspace,body:has(.fa-dashboard [data-live-status]) #adminCommandCenter{background:#090c0f!important;color:#eef1f5!important;border-color:#333c48!important}
      body:has(.fa-dashboard [data-live-status]) .detail-head{background:#10141a!important;color:#eef1f5!important;border-color:#333c48!important}body:has(.fa-dashboard [data-live-status]) .detail-head h1,body:has(.fa-dashboard [data-live-status]) .detail-head p{color:#edf1f5!important}
      body:has(.fa-dashboard [data-live-status]) #sidebar .admin-side-nav [data-firebase-analytics-section][aria-current=page]{background:linear-gradient(#a82435,#580e19);border:1px solid #e04a58;box-shadow:0 0 12px #ed273855,inset 0 1px #ff9b9e77}
      #adminCommandCenter:has(#firebaseAnalyticsAdminHost:not([hidden])) .ac-top{display:none}
      </style>
      <div class="fa-compact-header"><h2>Firebase Analytics</h2><div class="fa-header-actions"><button type="button" data-refresh aria-label="Refresh all">↻ Refresh all</button><a href="${GA}" target="_blank" rel="noopener">Google Analytics ↗</a><details class="fa-info"><summary aria-label="Analytics information" title="Analytics information">ⓘ</summary><div class="fa-info-content"><p><strong>Live reports:</strong> last 30 minutes unless specified. Select Refresh for current figures. Only aggregate measurements are displayed. Zero means a successful empty count report; a dash means unavailable. Dial scales expand with activity and are not quotas.</p><p><strong>History:</strong> Google may delay processed reports. Users are distinct for the selected period; tables may overlap or be privacy-thresholded. Analytics is not a security or login audit.</p><button type="button" data-open-privacy>Privacy Settings</button></div></details></div></div>
      <h2 class="fa-section-title fa-live-heading"><span class="fa-heading-icon">${icon('activity')}</span>Live activity</h2>
      <div class="fa-status" data-live-status role="status">Connecting to Google Analytics…</div>
      <div class="fa-cards" data-live-totals></div>
      <div class="fa-grid" data-live-tables></div>
      <div class="fa-section"><h2 class="fa-section-title"><span class="fa-heading-icon">${icon('history')}</span>Activity history</h2><div class="fa-toolbar"><label>Period <select data-range><option value="today">Today so far</option><option value="7" selected>Last 7 completed days</option><option value="30">Last 30 completed days</option><option value="90">Last 90 completed days</option></select></label><button type="button" data-history-refresh>Refresh history</button></div>
      <div class="fa-status" data-history-status role="status">Loading history…</div><div class="fa-cards" data-history-totals></div><div class="fa-grid" data-history-tables></div></div>
    </section>`;
    const section=target.querySelector('.fa-dashboard');
    const status=(which,msg)=>{const el=section.querySelector('[data-'+which+'-status]');el.textContent=msg;el.dataset.state=msg.startsWith('Updated ')?'ok':/unavailable|restricted|failed/i.test(msg)?'warning':'pending';};
    const group=(which,suffix)=>section.querySelector('[data-'+which+'-'+suffix+']');
    let token, timer, liveBusy=false, historyBusy=false, liveController, historyController;
    const still=()=>section.isConnected&&(moduleLoadingKey==='firebaseAnalytics'||insideAdmin&&moduleLoadingKey==='admin')&&accessToken===token&&Boolean(token);
    const stop=()=>{clearInterval(timer);liveController?.abort();historyController?.abort();stopCollection();window.removeEventListener('storage',onConsentStorage);window.removeEventListener(CONSENT_CHANGED,refreshConsent);};
    const observer=new MutationObserver(()=>{if(!still()){stop();observer.disconnect();section.replaceChildren();}});
    const collectionStatus=()=>{}; // Provider diagnostics do not clutter the dashboard.
    function refreshConsent(){if(!still())return;if(savedConsent())startCollection(still,collectionStatus);else stopCollection();}
    const onConsentStorage=e=>{if(e.key===CONSENT_KEY)refreshConsent();};
    function authorizeCollection(){
      window.addEventListener('storage',onConsentStorage);
      window.addEventListener(CONSENT_CHANGED,refreshConsent);
      refreshConsent();
    }
    function addCards(which,items){const g=group(which,'totals');g.replaceChildren();for(const [i,[name,value,format=count]] of items.entries()){if(which==='live'){drawGauge(g,name,value,i);continue;}const card=cell(g,'div','','fa-card');cell(card,'span',name);cell(card,'strong',format(value));}}
    function addTable(which,title,headers,result){
      const panel=cell(group(which,'tables'),'section','','fa-panel');const heading=cell(panel,'h3','','fa-table-title');const symbol=({'Pages & screens':'screen','Events':'events','Devices':'screen','Countries':'globe','Key events':'key','Daily activity':'history'})[title];if(symbol){const mark=cell(heading,'span','','fa-table-icon');mark.innerHTML=icon(symbol);}heading.append(document.createTextNode(title));
      if(result.status==='rejected'){cell(panel,'p',result.reason.message||'Report unavailable').setAttribute('data-error','');return;}
      let rows;try{rows=responseRows(result.value);}catch(e){cell(panel,'p',e.message);return;}
      if(!rows.length){cell(panel,'p','No data reported for this period.','fa-muted');return;}
      const table=cell(panel,'table');const head=cell(cell(table,'thead'),'tr');headers.forEach(x=>cell(head,'th',x));const body=cell(table,'tbody');
      for(const r of rows){const tr=cell(body,'tr');let info=r.dimensionValues?.map(d=>d.value)||[];cell(tr,'td',info.join(' · ')||'—');for(const v of r.metricValues||[])cell(tr,'td',count(v.value));}
      if(result.value.metadata?.subjectToThresholding)cell(panel,'p','Google applied privacy thresholds.','fa-muted');
    }
    const report=(key,force,work)=>window.BSSCPortalDemand?.snapshot?window.BSSCPortalDemand.snapshot(key,force,work,rows=>rows.every(r=>r.status==='fulfilled')):work().then(data=>({data,at:Date.now()}));
    async function live(force=false){
      if(!still()||liveBusy)return;liveBusy=true;liveController=new AbortController();const signal=liveController.signal;const timeout=setTimeout(()=>liveController.abort(),25000);
      status('live','Refreshing from Google Analytics…');
      const req=(body)=>request(token,'runRealtimeReport',body,signal);
      try{
        const {data:results,at}=await report('analytics-live',force,()=>Promise.allSettled([
          req(realtime([],['activeUsers','screenPageViews','eventCount','keyEvents'])),
          req(realtime([],['activeUsers'],{minuteRanges:[{startMinutesAgo:4,endMinutesAgo:0}]})),
          req(realtime(['unifiedScreenName'],['screenPageViews'],{orderBys:order('screenPageViews')})),
          req(realtime(['eventName'],['eventCount'],{orderBys:order('eventCount')})),
          req(realtime(['deviceCategory'],['activeUsers'],{orderBys:order('activeUsers')})),
          req(realtime(['country'],['activeUsers'],{orderBys:order('activeUsers')}))
        ]));
        if(!still())return;
        const get=(r,i)=>{if(r.status==='rejected')return null;try{return total(r.value,i)??(Number(r.value.rowCount||0)===0?'0':null);}catch{return null;}};
        addCards('live',[['Active users · 5 min',get(results[1],0)],['Active users · 30 min',get(results[0],0)],['Page views',get(results[0],1)],['Events',get(results[0],2)],['Key events',get(results[0],3)]]);
        group('live','tables').replaceChildren();
        [['Pages & screens',['Page / screen','Views']],['Events',['Event','Count']],['Devices',['Device','Active users']],['Countries',['Country','Active users']]].forEach(([t,h],i)=>addTable('live',t,h,results[i+2]));
        const failed=results.filter(x=>x.status==='rejected');status('live',failed.length?(failed.length+' live report(s) unavailable · '+failed[0].reason.message+' · '+new Date(at).toLocaleTimeString()):'Updated '+new Date(at).toLocaleTimeString()+' · Snapshot · Refresh for latest');
      }catch{if(still())status('live','Report unavailable. Refresh to retry.');}finally{clearTimeout(timeout);liveBusy=false;}
    }
    async function history(force=false){
      if(!still()||historyBusy)return;historyBusy=true;historyController=new AbortController();const signal=historyController.signal;const timeout=setTimeout(()=>historyController.abort(),35000);
      status('history','Loading processed Google Analytics history…');group('history','totals').replaceChildren();group('history','tables').replaceChildren();
      const selection=section.querySelector('[data-range]').value;
      const range=selection==='today'?{startDate:'today',endDate:'today'}:{startDate:selection+'daysAgo',endDate:'yesterday'};
      const reports=[
        ['Totals',[],[],['activeUsers','totalUsers','newUsers','sessions','screenPageViews','eventCount','keyEvents','engagementRate','averageSessionDuration']],
        ['Daily activity',['Date','Users','Views','Events'],['date'],['activeUsers','screenPageViews','eventCount']],
        ['Pages & screens',['Page / screen','Views','Users'],['unifiedScreenName'],['screenPageViews','activeUsers']],
        ['Events',['Event','Count'],['eventName'],['eventCount']],
        ['Traffic sources',['Source / medium','Sessions'],['sessionSourceMedium'],['sessions']],
        ['Devices',['Device','Users'],['deviceCategory'],['activeUsers']],
        ['Countries',['Country','Users'],['country'],['activeUsers']],
        ['Data streams',['Stream','Users','Views'],['streamName'],['activeUsers','screenPageViews']],
        ['Key events',['Event','Key events'],['eventName'],['keyEvents']]
      ];
      const make=([title,headers,ds,ms])=>core(range,ds,ms,ds.length?{limit:title==='Daily activity'?90:25,orderBys:title==='Daily activity'?[{dimension:{dimensionName:'date'}}]:order(ms[0])}:{});
      // Two small batches reduce network requests; if one batch fails, isolate each report.
      async function batch(items){try{const result=await request(token,'batchRunReports',{requests:items.map(make)},signal);if(!Array.isArray(result.reports)||result.reports.length!==items.length)throw Error('Unexpected batch result');return result.reports.map(value=>({status:'fulfilled',value}));}catch(e){if(signal.aborted||/access denied|quota reached/.test(e.message))return items.map(()=>({status:'rejected',reason:e}));const output=[];for(const item of items){try{output.push({status:'fulfilled',value:await request(token,'runReport',make(item),signal)});}catch(reason){output.push({status:'rejected',reason});}}return output;}}
      try{
        const {data:results,at}=await report(['analytics-history',selection],force,async()=>(await Promise.all([batch(reports.slice(0,5)),batch(reports.slice(5))])).flat());if(!still())return;
        const values=results[0].status==='fulfilled'?Array.from({length:9},(_,i)=>{try{const report=results[0].value;const v=total(report,i);return v??(i<7&&responseRows(report).length===0&&Number(report.rowCount||0)===0?'0':null);}catch{return null;}}):[];
        addCards('history',[['Active users',values[0]],['Total users',values[1]],['New users',values[2]],['Sessions',values[3]],['Page views',values[4]],['Events',values[5]],['Key events',values[6]],['Engagement rate',values[7],percentage],['Avg. session duration',values[8],seconds]]);
        reports.slice(1).forEach(([t,h],i)=>addTable('history',t,h,results[i+1]));
        const failed=results.filter(x=>x.status==='rejected');status('history',failed.length?(failed.length+' report(s) unavailable · '+failed[0].reason.message):'Updated '+new Date(at).toLocaleTimeString()+' · History'+(values[0]==null?' · No totals reported.':''));
      }catch{if(still())status('history','Report unavailable. Refresh to retry.');}finally{clearTimeout(timeout);historyBusy=false;}
    }
    section.querySelector('[data-open-privacy]').onclick=()=>{section.querySelector('.fa-info').open=false;void openPrivacySettings();};
    section.querySelector('[data-refresh]').onclick=()=>{void live(true);void history(true);};
    section.querySelector('[data-history-refresh]').onclick=()=>void history(true);
    section.querySelector('[data-range]').onchange=()=>{if(!historyBusy)void history();else status('history','Current report is loading; click Refresh history after it finishes.');};
    const loading=document.getElementById('moduleLoading');if(loading)loading.hidden=true;
    (async()=>{try{await window.bsscEmbeddedPortalAccess('firebaseAnalytics',false);token=accessToken;if(!still())throw Error('Authorized administrator session required.');observer.observe(document.getElementById('authGate'),{attributes:true,attributeFilter:['class']});observer.observe(target,{childList:true});authorizeCollection();void live();void history();}catch(e){status('live','Firebase Analytics is restricted to the authorized administrator.');status('history','No report requested.');}})();
  }
  window.BSSCFirebaseAnalytics={render};
  // Administration's dedicated sidebar is built dynamically. Add only one
  // owner-gated report and Privacy Settings entry; retain existing panels.
  // Mirror the existing owner-only sidebar entry in the mobile Administration tabs.
  // The mobile button forwards to the same authorization check and renderer.
  function syncAdminMobileMenu(){
    const source=document.querySelector('nav[aria-label="Administration sections"] [data-firebase-analytics-section]');
    const menu=document.querySelector('#adminCommandCenter .ac-mobile');
    if(!source||!menu)return;
    let mobile=menu.querySelector('[data-firebase-analytics-mobile]');
    if(!mobile){
      mobile=document.createElement('button');mobile.type='button';mobile.dataset.firebaseAnalyticsMobile='true';mobile.textContent='Firebase Analytics';
      mobile.addEventListener('click',()=>{if(source.isConnected)source.click();});
      menu.append(mobile);
      menu.addEventListener('click',event=>{
        if(event.target.closest('[data-admin-section]')){
          source.setAttribute('aria-current','false');source.classList.remove('active');
          const body=document.getElementById('adminCenterBody');if(body)body.hidden=false;
          document.getElementById('firebaseAnalyticsAdminHost')?.remove();
        }
      },true);
    }
    const current=source.getAttribute('aria-current')==='page';
    if(mobile.getAttribute('aria-current')!==(current?'page':'false'))mobile.setAttribute('aria-current',current?'page':'false');
    if(current)menu.querySelectorAll('[data-admin-section][aria-current="page"]').forEach(b=>b.setAttribute('aria-current','false'));
  }
  function attachAdminMenu(){
    const nav=document.querySelector('nav[aria-label="Administration sections"]');
    if(!nav||nav.querySelector('[data-firebase-analytics-section]'))return;
    const button=document.createElement('button');
    button.type='button';button.dataset.firebaseAnalyticsSection='true';
    button.setAttribute('aria-current','false');
    const icon=cell(button,'span','▥','nav-icon');icon.setAttribute('aria-hidden','true');
    button.append(document.createTextNode('Firebase Analytics'));
    const privacy=document.createElement('button');privacy.type='button';privacy.dataset.firebasePrivacySettings='true';
    const privacyIcon=cell(privacy,'span','⚙','nav-icon');privacyIcon.setAttribute('aria-hidden','true');privacy.append(document.createTextNode('Privacy Settings'));
    privacy.onclick=event=>{event.preventDefault();event.stopPropagation();void openPrivacySettings();};
    button.onclick=async event=>{
      event.preventDefault();event.stopPropagation();
      try{
        await window.bsscEmbeddedPortalAccess('firebaseAnalytics',false);
        if(!button.isConnected||moduleLoadingKey!=='admin'||!accessToken||(window.BSSCAdminWorkspace?.currentSection&&window.BSSCAdminWorkspace.currentSection()!=='firebase'))return;
        const body=document.getElementById('adminCenterBody');if(!body)return;
        let host=document.getElementById('firebaseAnalyticsAdminHost');
        if(!host){host=document.createElement('div');host.id='firebaseAnalyticsAdminHost';body.after(host);}
        body.hidden=true;host.hidden=false;
        nav.querySelectorAll('button[aria-current]').forEach(b=>b.setAttribute('aria-current',b===button?'page':'false'));
        button.classList.add('active');
        syncAdminMobileMenu();
        render(host,true);
      }catch{ /* Restricted sections never request data. */ }
    };
    nav.addEventListener('click',event=>{
      if(!button.contains(event.target)&&!privacy.contains(event.target)){button.setAttribute('aria-current','false');button.classList.remove('active');const body=document.getElementById('adminCenterBody');if(body)body.hidden=false;document.getElementById('firebaseAnalyticsAdminHost')?.remove();}
    },true);
    nav.append(button,privacy);
  }
  new MutationObserver(()=>{attachAdminMenu();syncAdminMobileMenu();const host=document.getElementById('firebaseAnalyticsAdminHost');if(host&&moduleLoadingKey!=='admin'){const body=document.getElementById('adminCenterBody');if(body)body.hidden=false;host.remove();}}).observe(document.body,{childList:true,subtree:true});
  attachAdminMenu();syncAdminMobileMenu();
})();

// Independent, owner-only GroupMe dashboard; failure never interrupts Firebase Analytics.
void import(new URL('groupme-analytics.js?v=20261231-demand2',document.currentScript?.src||location.href).href).catch(()=>console.warn('GroupMe Analytics module unavailable.'));
