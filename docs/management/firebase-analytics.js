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
  function render(target,insideAdmin=false){
    target.innerHTML=`<section class="fa-dashboard" aria-label="Firebase Analytics">
      <style>
      .fa-dashboard{grid-column:1/-1;min-width:0;background:#fff;color:#171a20;padding:clamp(12px,2vw,24px);border:1px solid #cad0d7;border-radius:12px}
      .fa-dashboard h2,.fa-dashboard h3{margin:0 0 8px}.fa-dashboard p{margin:8px 0}.fa-dashboard .fa-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px}
      .fa-dashboard button,.fa-dashboard select{font:inherit;border-radius:6px;padding:9px 12px;border:1px solid #c7cbd1;background:#fff;color:#171a20}.fa-dashboard button{background:#960d2d;color:#fff;font-weight:700;border-color:#960d2d}.fa-dashboard button:disabled{opacity:.55}
      .fa-dashboard a{color:#8a102b}.fa-dashboard .fa-muted{font-size:.83rem;color:#58616b}.fa-dashboard .fa-status{border-left:3px solid #a0a8b1;background:#f1f3f5;padding:9px 12px;margin:8px 0 15px;overflow-wrap:anywhere}
      .fa-dashboard .fa-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:10px;margin:12px 0 20px}.fa-dashboard .fa-card{padding:13px;background:#f4f5f7;border:1px solid #e0e3e7;border-radius:8px}.fa-dashboard .fa-card strong{display:block;font-size:1.65rem;line-height:1.2;margin-top:7px;font-variant-numeric:tabular-nums}.fa-dashboard .fa-card span{font-size:.85rem;font-weight:700}
      .fa-dashboard .fa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin:10px 0 24px}.fa-dashboard .fa-panel{border:1px solid #dde1e6;border-radius:8px;padding:12px;min-width:0;overflow:auto}.fa-dashboard table{border-collapse:collapse;width:100%;font-size:.88rem}.fa-dashboard td,.fa-dashboard th{padding:7px 6px;border-bottom:1px solid #e4e7ea;text-align:left;overflow-wrap:anywhere}.fa-dashboard td:not(:first-child),.fa-dashboard th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}.fa-dashboard thead{background:#f4f5f7}
      .fa-dashboard [data-error]{color:#8a102b}.fa-dashboard .fa-section{border-top:1px solid #dce0e4;padding-top:18px;margin-top:18px}
      </style>
      ${insideAdmin?'<h2>Firebase Analytics</h2>':''}<div class="fa-toolbar"><a href="${GA}" target="_blank" rel="noopener">Open Google Analytics ↗</a><button type="button" data-refresh>Refresh all</button><span class="fa-muted">Firebase project: BSSC Members Portal · Google Analytics property 571654744</span></div>
      <div class="fa-panel" style="margin-bottom:16px"><h3>Optional portal usage analytics</h3><p class="fa-muted">With your permission, Google receives a generic management portal visit, not your identity, private club data, or login details. Member and management visits appear separately in Pages &amp; screens. No advertising. Change your choice at any time.</p><div class="fa-toolbar"><button type="button" data-collection-yes disabled>Allow usage analytics</button><button type="button" data-collection-no disabled>Keep analytics off</button></div><p data-collection-status role="status">Usage collection is off until you allow it.</p></div>
      <h2>Live activity</h2><p class="fa-muted">Last 30 minutes unless specified. Refreshes every minute while this page is open. Only aggregate Google Analytics measurements are displayed. Zero counts mean Google returned an empty successful count report; dashes indicate unavailable metrics.</p>
      <div class="fa-status" data-live-status role="status">Connecting to Google Analytics…</div>
      <div class="fa-cards" data-live-totals></div>
      <div class="fa-grid" data-live-tables></div>
      <div class="fa-section"><h2>Activity history</h2><div class="fa-toolbar"><label>Period <select data-range><option value="today">Today so far</option><option value="7" selected>Last 7 completed days</option><option value="30">Last 30 completed days</option><option value="90">Last 90 completed days</option></select></label><button type="button" data-history-refresh>Refresh history</button></div>
      <p class="fa-muted">Historical reports may be delayed by Google. Users are distinct for the selected period; table totals may overlap or be privacy-thresholded. Analytics is not an exact security or login audit.</p><div class="fa-status" data-history-status role="status">Loading history…</div><div class="fa-cards" data-history-totals></div><div class="fa-grid" data-history-tables></div></div>
    </section>`;
    const section=target.querySelector('.fa-dashboard');
    const status=(which,msg)=>{section.querySelector('[data-'+which+'-status]').textContent=msg;};
    const group=(which,suffix)=>section.querySelector('[data-'+which+'-'+suffix+']');
    let token, timer, liveBusy=false, historyBusy=false, liveController, historyController;
    const still=()=>section.isConnected&&(moduleLoadingKey==='firebaseAnalytics'||insideAdmin&&moduleLoadingKey==='admin')&&accessToken===token&&Boolean(token);
    const stop=()=>{clearInterval(timer);liveController?.abort();historyController?.abort();stopCollection();window.removeEventListener('storage',onConsentStorage);};
    const observer=new MutationObserver(()=>{if(!still()){stop();observer.disconnect();section.replaceChildren();}});
    const collectionStatus=message=>{const el=section.querySelector('[data-collection-status]');if(el)el.textContent=message;};
    const onConsentStorage=e=>{if(e.key!==CONSENT_KEY||!still())return;if(savedConsent())startCollection(still,collectionStatus);else{stopCollection();collectionStatus('Usage collection is off.');}};
    function authorizeCollection(){
      const yes=section.querySelector('[data-collection-yes]'),no=section.querySelector('[data-collection-no]');
      yes.disabled=false;no.disabled=false;
      yes.onclick=()=>{if(!still())return;setConsent(true);startCollection(still,collectionStatus);};
      no.onclick=()=>{setConsent(false);stopCollection();collectionStatus('Usage collection is off.');};
      window.addEventListener('storage',onConsentStorage);
      if(savedConsent())startCollection(still,collectionStatus);
    }
    function addCards(which,items){const g=group(which,'totals');g.replaceChildren();for(const [name,value,format=count] of items){const card=cell(g,'div','','fa-card');cell(card,'span',name);cell(card,'strong',format(value));}}
    function addTable(which,title,headers,result){
      const panel=cell(group(which,'tables'),'section','','fa-panel');cell(panel,'h3',title);
      if(result.status==='rejected'){cell(panel,'p',result.reason.message||'Report unavailable').setAttribute('data-error','');return;}
      let rows;try{rows=responseRows(result.value);}catch(e){cell(panel,'p',e.message);return;}
      if(!rows.length){cell(panel,'p','No data reported for this period.','fa-muted');return;}
      const table=cell(panel,'table');const head=cell(cell(table,'thead'),'tr');headers.forEach(x=>cell(head,'th',x));const body=cell(table,'tbody');
      for(const r of rows){const tr=cell(body,'tr');let info=r.dimensionValues?.map(d=>d.value)||[];cell(tr,'td',info.join(' · ')||'—');for(const v of r.metricValues||[])cell(tr,'td',count(v.value));}
      if(result.value.metadata?.subjectToThresholding)cell(panel,'p','Google applied privacy thresholds.','fa-muted');
    }
    async function live(){
      if(!still()||liveBusy)return;liveBusy=true;liveController=new AbortController();const signal=liveController.signal;const timeout=setTimeout(()=>liveController.abort(),25000);
      status('live','Refreshing from Google Analytics…');
      const req=(body)=>request(token,'runRealtimeReport',body,signal);
      try{
        const results=await Promise.allSettled([
          req(realtime([],['activeUsers','screenPageViews','eventCount','keyEvents'])),
          req(realtime([],['activeUsers'],{minuteRanges:[{startMinutesAgo:4,endMinutesAgo:0}]})),
          req(realtime(['unifiedScreenName'],['screenPageViews'],{orderBys:order('screenPageViews')})),
          req(realtime(['eventName'],['eventCount'],{orderBys:order('eventCount')})),
          req(realtime(['deviceCategory'],['activeUsers'],{orderBys:order('activeUsers')})),
          req(realtime(['country'],['activeUsers'],{orderBys:order('activeUsers')}))
        ]);
        if(!still())return;
        const get=(r,i)=>{if(r.status==='rejected')return null;try{return total(r.value,i)??(Number(r.value.rowCount||0)===0?'0':null);}catch{return null;}};
        addCards('live',[['Active users · 5 min',get(results[1],0)],['Active users · 30 min',get(results[0],0)],['Page views',get(results[0],1)],['Events',get(results[0],2)],['Key events',get(results[0],3)]]);
        group('live','tables').replaceChildren();
        [['Pages & screens',['Page / screen','Views']],['Events',['Event','Count']],['Devices',['Device','Active users']],['Countries',['Country','Active users']]].forEach(([t,h],i)=>addTable('live',t,h,results[i+2]));
        const failed=results.filter(x=>x.status==='rejected');status('live',failed.length?(failed.length+' live report(s) unavailable · '+failed[0].reason.message+' · '+new Date().toLocaleTimeString()):'Updated '+new Date().toLocaleTimeString()+' · Google Analytics Realtime · 0 = successful empty count report; — = unavailable.');
      }finally{clearTimeout(timeout);liveBusy=false;}
    }
    async function history(){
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
        const results=(await Promise.all([batch(reports.slice(0,5)),batch(reports.slice(5))])).flat();if(!still())return;
        const values=results[0].status==='fulfilled'?Array.from({length:9},(_,i)=>{try{const report=results[0].value;const v=total(report,i);return v??(i<7&&responseRows(report).length===0&&Number(report.rowCount||0)===0?'0':null);}catch{return null;}}):[];
        addCards('history',[['Active users',values[0]],['Total users',values[1]],['New users',values[2]],['Sessions',values[3]],['Page views',values[4]],['Events',values[5]],['Key events',values[6]],['Engagement rate',values[7],percentage],['Avg. session duration',values[8],seconds]]);
        reports.slice(1).forEach(([t,h],i)=>addTable('history',t,h,results[i+1]));
        const failed=results.filter(x=>x.status==='rejected');status('history',failed.length?(failed.length+' report(s) unavailable · '+failed[0].reason.message):'Updated '+new Date().toLocaleTimeString()+' · Google Analytics processed reports'+(values[0]==null?' · No totals reported.':''));
      }finally{clearTimeout(timeout);historyBusy=false;}
    }
    section.querySelector('[data-refresh]').onclick=()=>{void live();void history();};
    section.querySelector('[data-history-refresh]').onclick=()=>void history();
    section.querySelector('[data-range]').onchange=()=>{if(!historyBusy)void history();else status('history','Current report is loading; click Refresh history after it finishes.');};
    const loading=document.getElementById('moduleLoading');if(loading)loading.hidden=true;
    (async()=>{try{await window.bsscEmbeddedPortalAccess('firebaseAnalytics',false);token=accessToken;if(!still())throw Error('Authorized administrator session required.');observer.observe(document.getElementById('authGate'),{attributes:true,attributeFilter:['class']});observer.observe(target,{childList:true});authorizeCollection();void live();void history();timer=setInterval(()=>{if(!still()){stop();observer.disconnect();return;}if(!document.hidden)void live();},60000);}catch(e){status('live','Firebase Analytics is restricted to the authorized administrator.');status('history','No report requested.');}})();
  }
  window.BSSCFirebaseAnalytics={render};
  // Administration's dedicated sidebar is built dynamically. Add only one
  // owner-gated section; retain its existing navigation and all other panels.
  function attachAdminMenu(){
    const nav=document.querySelector('nav[aria-label="Administration sections"]');
    if(!nav||nav.querySelector('[data-firebase-analytics-section]'))return;
    const button=document.createElement('button');
    button.type='button';button.dataset.firebaseAnalyticsSection='true';
    button.setAttribute('aria-current','false');
    const icon=cell(button,'span','▥','nav-icon');icon.setAttribute('aria-hidden','true');
    button.append(document.createTextNode('Firebase Analytics'));
    button.onclick=async event=>{
      event.preventDefault();event.stopPropagation();
      try{
        await window.bsscEmbeddedPortalAccess('firebaseAnalytics',false);
        if(!button.isConnected||moduleLoadingKey!=='admin'||!accessToken)return;
        const body=document.getElementById('adminCenterBody');if(!body)return;
        let host=document.getElementById('firebaseAnalyticsAdminHost');
        if(!host){host=document.createElement('div');host.id='firebaseAnalyticsAdminHost';body.after(host);}
        body.hidden=true;host.hidden=false;
        nav.querySelectorAll('button[aria-current]').forEach(b=>b.setAttribute('aria-current',b===button?'page':'false'));
        button.classList.add('active');
        render(host,true);
      }catch{ /* Restricted sections never request data. */ }
    };
    nav.addEventListener('click',event=>{
      if(!button.contains(event.target)){button.setAttribute('aria-current','false');button.classList.remove('active');const body=document.getElementById('adminCenterBody');if(body)body.hidden=false;document.getElementById('firebaseAnalyticsAdminHost')?.remove();}
    },true);
    nav.append(button);
  }
  new MutationObserver(()=>{attachAdminMenu();const host=document.getElementById('firebaseAnalyticsAdminHost');if(host&&moduleLoadingKey!=='admin'){const body=document.getElementById('adminCenterBody');if(body)body.hidden=false;host.remove();}}).observe(document.body,{childList:true,subtree:true});
  attachAdminMenu();
})();
