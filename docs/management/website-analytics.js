(() => {
  const property = '565139028';
  const analyticsUrl = 'https://analytics.google.com/analytics/web/?authuser=bsscvb%40boneshakerssocialclub.com#/a416966110p565139028/reports/intelligenthome';
  const sites={org:{label:'boneshakerssocialclub.org',hosts:['boneshakerssocialclub.org','www.boneshakerssocialclub.org'],streamId:'16625008881'}};
  const filterFor=site=>({andGroup:{expressions:[{filter:{fieldName:'hostName',inListFilter:{values:sites[site].hosts}}},{filter:{fieldName:'streamId',stringFilter:{matchType:'EXACT',value:sites[site].streamId}}}]}});
  const totalMetrics=['screenPageViews','totalUsers','sessions','activeUsers','newUsers','eventCount','keyEvents','engagementRate','averageSessionDuration'];
  const markerKey='bssc-analytics-internal-browser-v1';
  const classDimension='customEvent:bssc_visit_class';
  function trafficFilter(base,hideMarked) {
    return hideMarked ? {andGroup:{expressions:[base,{notExpression:{filter:{fieldName:classDimension,stringFilter:{matchType:'EXACT',value:'marked_internal'}}}}]}} : base;
  }
  const breakdowns=[
    {id:'daily',title:'Daily activity',dimension:'date',metric:'screenPageViews',label:'Date',value:'Page views'},
    {id:'acquisition',title:'First user acquisition',dimension:'firstUserSourceMedium',metric:'activeUsers',label:'First source / medium',value:'Active users'},
    {id:'returning',title:'New versus returning',dimension:'newVsReturning',metric:'activeUsers',label:'Visitor type',value:'Active users'},
    {id:'devices',title:'Devices',dimension:'deviceCategory',metric:'activeUsers',label:'Device',value:'Active users'},
    {id:'browsers',title:'Browsers',dimension:'browser',metric:'activeUsers',label:'Browser',value:'Active users'},
    {id:'os',title:'Operating systems',dimension:'operatingSystem',metric:'activeUsers',label:'Operating system',value:'Active users'},
    {id:'regions',title:'States / regions',dimension:'region',metric:'activeUsers',label:'Region',value:'Active users'},
    {id:'countries',title:'Countries',dimension:'country',metric:'activeUsers',label:'Country',value:'Active users'},
    {id:'cities',title:'Cities',dimension:'city',metric:'activeUsers',label:'City',value:'Active users'},
    {id:'events',title:'Events',dimension:'eventName',metric:'eventCount',label:'Event',value:'Count'},
    {id:'keyevents',title:'Key events by platform',dimension:'platform',metric:'keyEvents',label:'Platform',value:'Key events'},
    {id:'audience',title:'Audiences',dimension:'audienceName',metric:'activeUsers',label:'Audience',value:'Active users'}
  ];
  const actionLabels = {
    candidate_open_austin_reiter:'Austin Reiter interview',
    candidate_open_debby_farland:'Debby Farland interview',
    candidate_open_toni_biffle:'Toni Biffle interview',
    bssc_event_open:'Open event calendar',
    bssc_calendar_add:'Add to calendar',
    bssc_support_link_open:'Open a support request form',
    bssc_donate_click:'Donate',
    bssc_marketplace_item_open:'Open Marketplace item',
    bssc_support_request_start:'Start support request',
    bssc_support_request_complete:'Complete support request'
  };
  const number = new Intl.NumberFormat('en-US');
  // The management login now requests the read-only Analytics scope once.
  async function fetchReport(token, settings, method='runReport') {
    const response = await fetch('https://analyticsdata.googleapis.com/v1beta/properties/' + property + ':' + method, {
      method:'POST',
      headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'},
      body:JSON.stringify(settings),
      signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw Error('Analytics access was denied. Sign out and sign in to the Management Portal to grant read-only Analytics access, or verify this account has access to the property.');
      }
      throw Error('Google Analytics could not load the report. Try again.');
    }
    return response.json();
  }

  const realtimeMetrics=['activeUsers','screenPageViews','eventCount','keyEvents'];
  const realtimeLabels=['Active visitors','Page views','Events','Key events'];
  const realtimeFilter={filter:{fieldName:'streamId',stringFilter:{matchType:'EXACT',value:sites.org.streamId}}};
  const refreshedAt=()=>new Date().toLocaleString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
  async function fetchRealtime(token){
    const result=await fetchReport(token,{dimensions:[{name:'streamId'}],metrics:realtimeMetrics.map(name=>({name})),dimensionFilter:realtimeFilter,limit:5},'runRealtimeReport');
    const rows=result.rows||[];
    if(rows.some(row=>row.dimensionValues?.[0]?.value!==sites.org.streamId)||rows.length>1)throw Error('Google returned an unexpected stream. Realtime data was not displayed.');
    if(!rows.length)return realtimeMetrics.map(()=>0);
    return realtimeMetrics.map((_,i)=>{const value=rows[0].metricValues?.[i]?.value;return value==null||value===''?null:Number(value);});
  }

  function report(dateRanges, dimensions, metrics, dimensionFilter) {
    return {dateRanges, dimensions:dimensions.map(name=>({name})), metrics:metrics.map(name=>({name})), dimensionFilter, limit:10000};
  }

  function pagePath(value) {
    try { return encodeURI(decodeURIComponent(value)).replace(/\/$/, '') || '/'; }
    catch { return value.replace(/\/$/, '') || '/'; }
  }

  function labelForPage(path) {
    if (path === '/') return 'Home';
    try { return decodeURIComponent(path).slice(1).replace(/\.html$/i,'').replace(/-/g,' '); }
    catch { return path; }
  }

  function cell(parent, tag, value, className='') {
    const element = document.createElement(tag);
    element.textContent = value;
    if(className)element.className=className;
    parent.append(element);
    return element;
  }

  // Display ranges are visual scales only (not targets, limits or Google quotas).
  const gaugeSpecs=[
    {max:10,color:'#33c8ff',icon:'users'},
    {max:20,color:'#58f392',icon:'screen'},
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
  const scaleText=value=>value>=1000?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(value):number.format(value);
  function drawGauge(parent,name,value,i){
    const spec=gaugeSpecs[i];
    const actual=Number.isFinite(value)&&value>=0?value:null,formatted=actual===null?'—':number.format(actual);
    const max=visualScale(actual,spec.max),fraction=actual===null?0:Math.min(1,actual/max);
    const gauge=cell(parent,'div','','wa-gauge');gauge.setAttribute('style','--gauge-color:'+spec.color);
    gauge.setAttribute('data-metric',name);gauge.setAttribute('data-scale-max',String(max));
    if(actual===null)gauge.setAttribute('data-unavailable','');
    gauge.title=name+': '+(actual===null?'Unavailable':formatted+' · visual scale 0–'+number.format(max));
    const face=cell(gauge,'div','','wa-gauge-face');
    const point=(radius,amount)=>{const angle=Math.PI+(Math.PI*amount);return [100+radius*Math.cos(angle),108+radius*Math.sin(angle)];};
    const ticks=Array.from({length:21},(_,j)=>{
      const major=j%5===0,a=point(major?74:78,j/20),b=point(83,j/20);
      return '<line x1="'+a[0].toFixed(2)+'" y1="'+a[1].toFixed(2)+'" x2="'+b[0].toFixed(2)+'" y2="'+b[1].toFixed(2)+'" stroke="'+(major?'#c4d1df':'#65768b')+'" stroke-width="'+(major?1.4:.9)+'"/>';
    }).join('');
    const tip=point(82,fraction),inner=point(70,fraction);
    face.innerHTML='<svg viewBox="0 0 200 152" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
      '<path d="M 13 108 A 87 87 0 0 1 187 108" fill="none" stroke="#4a5667" stroke-width="2"/>'+
      '<path d="M 17 108 A 83 83 0 0 1 183 108" stroke="#233040" stroke-width="6" fill="none" pathLength="100"/>'+
      (actual!==null&&fraction>0?'<path class="wa-gauge-sweep" d="M 17 108 A 83 83 0 0 1 183 108" stroke="'+spec.color+'" stroke-width="6" fill="none" pathLength="100" stroke-dasharray="'+(fraction*100)+' 100" stroke-linecap="butt"/>':'')+
      ticks+(actual!==null?'<line x1="'+inner[0]+'" y1="'+inner[1]+'" x2="'+tip[0]+'" y2="'+tip[1]+'" stroke="'+spec.color+'" stroke-width="3.4" stroke-linecap="round" class="wa-gauge-sweep"/>':'')+
      '<text x="15" y="131" class="wa-gauge-scale">0</text><text x="185" y="131" text-anchor="end" class="wa-gauge-scale">'+scaleText(max)+'</text></svg>';
    const display=cell(face,'div','','wa-gauge-value');
    display.innerHTML=icon(spec.icon);
    const digital=cell(display,'strong',actual===null?'—':formatted);
    if(formatted.length>5)digital.setAttribute('data-long','');
    cell(display,'span',name);
  }

  function render(target,mode='website') {
    const visitor=mode==='visitor';
    const displayTitle=visitor?'Visitor Intelligence':'Website Analytics';
    const shownBreakdowns=visitor?breakdowns.filter(b=>['acquisition','returning','devices','browsers','os','regions','countries','cities'].includes(b.id)):breakdowns;
    const classPanel=`<article class="wa-panel wa-wide"><h3>Visitor intelligence · all measured traffic</h3>
        <p>Aggregate activity by browser classification. Unmarked does not prove an external visitor; historical or missing classifications remain unknown. Visitor counts across rows can overlap. Google may withhold small counts.</p>
        <div class="wa-table"><table><thead><tr><th>Traffic classification</th><th>Visitors</th><th>Page views</th></tr></thead><tbody data-wa-class></tbody></table></div></article>`;
    target.innerHTML = `<section class="website-analytics" data-wa-mode="${mode==='visitor'?'visitor':'website'}" aria-label="${displayTitle} report">
      <style>
        .website-analytics{--wa-ink:#eef1f5;--wa-muted:#b3bdcc;--wa-red:#fa3348;grid-column:1/-1;min-width:0;container-type:inline-size;color:var(--wa-ink);color-scheme:dark;padding:clamp(12px,2vw,24px);border:1px solid #353941;border-radius:15px;background:radial-gradient(ellipse at 50% 0,#232830 0,transparent 48%),repeating-linear-gradient(135deg,#ffffff03 0 1px,transparent 1px 5px),#090b0e;box-shadow:inset 0 1px #777b8740,0 8px 26px #0008;line-height:1.45}
        .website-analytics *, .website-analytics *::before,.website-analytics *::after{box-sizing:border-box}
        .website-analytics [hidden]{display:none!important}
        .website-analytics h2,.website-analytics h3{margin:0 0 8px;color:var(--wa-ink)!important}
        .website-analytics p{margin:8px 0;color:inherit}
        .website-analytics .wa-header{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap;margin-bottom:12px}
        .website-analytics .wa-header h2{margin:0;font-size:clamp(1.25rem,2.4vw,1.8rem)!important;letter-spacing:-.025em}
        .website-analytics .wa-domain{font-size:.83rem;color:#b6c2d2;margin-top:2px;overflow-wrap:anywhere}
        .website-analytics .wa-header-actions,.website-analytics form{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
        .website-analytics form{margin:12px 0;align-items:end}
        .website-analytics label{display:grid;gap:5px;color:#cbd4e0;font-size:.8rem;font-weight:700}
        .website-analytics button,.website-analytics select,.website-analytics .wa-link{font:inherit;border-radius:8px;padding:8px 12px;min-height:38px;border:1px solid #65717e;background:linear-gradient(#242b34,#11151b);color:#f5f7fa;box-shadow:inset 0 1px #ffffff15}
        .website-analytics button{cursor:pointer;background:linear-gradient(#50131c,#270c10);color:#fff;font-weight:700;border-color:#b42f3d;box-shadow:0 0 12px #e42c3825,inset 0 1px #f46a7355}
        .website-analytics button:hover:not(:disabled){border-color:#ff7180;background:#62202a}
        .website-analytics button:disabled{opacity:.55;cursor:default}
        .website-analytics .wa-link{display:inline-flex;align-items:center;font-size:.82rem;font-weight:650;text-decoration:none;color:#a8deff}
        .website-analytics button:focus-visible,.website-analytics select:focus-visible,.website-analytics a:focus-visible,.website-analytics summary:focus-visible{outline:2px solid #64c9ff;outline-offset:3px}
        .website-analytics .wa-info{position:relative}
        .website-analytics .wa-info summary{list-style:none;cursor:pointer;width:38px;height:38px;border-radius:8px;border:1px solid #65717e;display:grid;place-items:center;color:#bce5ff;background:#161d25;font-weight:800;font-size:1.1rem}
        .website-analytics .wa-info summary::-webkit-details-marker{display:none}
        .website-analytics .wa-info-content{position:absolute;right:0;top:calc(100% + 7px);z-index:30;width:min(340px,76vw);border:1px solid #65717e;border-radius:10px;background:#11171e;box-shadow:0 10px 28px #000b;padding:14px;color:#dce4ee;font-size:.84rem}
        .website-analytics .wa-info-content p{margin:0 0 10px;line-height:1.45}.website-analytics .wa-info-content p:last-child{margin-bottom:0}
        .website-analytics .wa-status{display:flex;align-items:flex-start;gap:9px;color:#dce4ee;font-size:.84rem;margin:5px 0 12px;overflow-wrap:anywhere}
        .website-analytics .wa-status::before{content:"";width:8px;height:8px;flex:0 0 8px;margin-top:5px;background:#94a6bb;border-radius:50%;box-shadow:0 0 8px #94a6bb85}
        .website-analytics .wa-status[data-state=ok]::before{background:#50e78f;box-shadow:0 0 10px #50e78f}
        .website-analytics .wa-status[data-state=warning]::before{background:#ffc56e;box-shadow:0 0 8px #ffc56e70}
        .website-analytics .wa-section-title{display:flex;align-items:center;gap:10px;font-size:clamp(1.05rem,1.5vw,1.35rem)!important;letter-spacing:-.015em;margin:12px 0 6px}
        .website-analytics .wa-section-title::after{content:"";height:1px;flex:1;min-width:8px;background:linear-gradient(90deg,#e53b4d,#6c2533,transparent);box-shadow:0 0 8px #fa334866}
        .website-analytics .wa-heading-icon{display:inline-flex;width:25px;flex:0 0 25px;color:#ff5969;filter:drop-shadow(0 0 5px #fa334877)}
        .website-analytics .wa-heading-icon svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
        .website-analytics .wa-cards{display:grid;gap:clamp(8px,1vw,12px);margin:12px 0 20px}
        .website-analytics [data-live-totals]{grid-template-columns:repeat(4,minmax(0,1fr));align-items:stretch}
        .website-analytics [data-totals]{grid-template-columns:repeat(5,minmax(0,1fr))}
        .website-analytics .wa-gauge{container-type:inline-size;position:relative;min-width:0;aspect-ratio:1.3;isolation:isolate;color:#e9edf5;overflow:hidden;border-radius:48% 48% 16% 16% / 62% 62% 17% 17%;background:linear-gradient(180deg,#d6dce6 0,#777f8e 4%,#303641 9%,#818b99 12%,#1a1c22 19%,#06080b 73%,#2e1519 93%,#a83240 98%,#2d0d14);padding:5px;box-shadow:0 10px 22px #000a,0 3px 8px #ed1c3833;display:flex;align-items:center;justify-content:center}
        .website-analytics .wa-gauge-face{position:relative;width:100%;height:100%;border-radius:inherit;background:radial-gradient(ellipse at 50% 13%,#202c3a 0,transparent 57%),repeating-linear-gradient(135deg,#ffffff04 0 1px,transparent 1px 5px),#090c10;border:1px solid #444e60;box-shadow:inset 0 0 11px #000,inset 0 -2px #c62b3b;overflow:hidden}
        .website-analytics .wa-gauge-face>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
        .website-analytics .wa-gauge-value{position:absolute;top:31%;left:15%;right:15%;display:grid;justify-items:center;text-align:center;gap:2px;line-height:1.02;pointer-events:none}
        .website-analytics .wa-gauge-value>svg{width:clamp(13px,10.5cqi,28px);height:clamp(13px,10.5cqi,28px);fill:none;stroke:#d8dee7;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round;filter:drop-shadow(0 2px 2px #000)}
        .website-analytics .wa-gauge-value strong{font-size:clamp(1rem,17.5cqi,2.6rem);font-weight:800;line-height:1.03;letter-spacing:-.04em;font-variant-numeric:tabular-nums;text-shadow:0 2px 4px #000;max-width:100%;overflow-wrap:anywhere;color:#f4f6f9}
        .website-analytics .wa-gauge-value strong[data-long]{font-size:clamp(.7rem,11cqi,1.65rem);letter-spacing:-.035em}
        .website-analytics .wa-gauge-value span{font-size:clamp(.61rem,7cqi,.95rem);font-weight:650;line-height:1.15;max-width:100%;overflow-wrap:anywhere}
        .website-analytics .wa-gauge[data-unavailable] .wa-gauge-value strong{color:#abb5c3}
        .website-analytics .wa-gauge-sweep{filter:drop-shadow(0 0 4px var(--gauge-color))}
        .website-analytics .wa-gauge-scale{fill:#dce3ed;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums}
        .website-analytics .wa-card{position:relative;min-width:0;padding:12px 14px;background:linear-gradient(155deg,#222b35,#11161d 60%,#0d1117);border:1px solid #46515f;border-top:2px solid var(--wa-accent,#7d92ad);border-radius:10px;box-shadow:0 4px 14px #0006,inset 0 1px #ffffff13}
        .website-analytics .wa-card span{font-size:.79rem;font-weight:700;color:#c7d1dd;display:block}
        .website-analytics .wa-card strong{display:block;color:#f4f7fa;font-size:clamp(1.5rem,2.3cqi,2rem);line-height:1.2;margin:5px 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
        .website-analytics .wa-card small{display:block;font-size:.74rem;color:#aebac9}
        .website-analytics .wa-history{margin-top:20px}
        .website-analytics .wa-report-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px;margin:16px 0 22px}
        .website-analytics .wa-panel{border:1px solid #46515e;border-bottom-color:#bf3442;border-radius:12px;padding:14px;min-width:0;background:linear-gradient(150deg,#1d242d,#0d1116 52%,#161317);box-shadow:inset 0 1px #ffffff19,0 4px 14px #0006,0 2px 8px #e5394922}
        .website-analytics .wa-panel h3{font-size:1rem!important;padding-bottom:9px;border-bottom:1px solid #a63843}
        .website-analytics .wa-panel.wa-wide{grid-column:1/-1}
        .website-analytics .wa-panel p,.website-analytics .wa-note{font-size:.78rem;color:var(--wa-muted)}
        .website-analytics .wa-table{overflow:auto;max-width:100%}
        .website-analytics table{width:100%;border-collapse:collapse;font-size:.82rem;color:#e6edf7!important;background:transparent!important}
        .website-analytics .wa-wide table{min-width:540px}
        .website-analytics th,.website-analytics td{padding:8px 6px;border-bottom:1px solid #35414d;text-align:left;overflow-wrap:anywhere;background:transparent!important;color:#e8edf4!important}
        .website-analytics th{font-size:.76rem;font-weight:750;color:#c1cbd9!important}
        .website-analytics td:not(:first-child),.website-analytics th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}
        .website-analytics tbody tr:nth-child(odd){background:#ffffff05}.website-analytics thead{background:#131a22!important}
        .website-analytics .wa-path{font-size:.75rem;color:#aab9c9;display:block;overflow-wrap:anywhere}
        @container(max-width:880px){.website-analytics [data-totals]{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @container(max-width:740px){.website-analytics [data-live-totals]{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @container(max-width:530px){.website-analytics .wa-header-actions{width:100%;justify-content:space-between}.website-analytics .wa-header-actions .wa-info{margin-left:auto}.website-analytics [data-totals]{grid-template-columns:repeat(2,minmax(0,1fr))}.website-analytics .wa-report-grid{grid-template-columns:1fr}}
        @container(max-width:320px){.website-analytics .wa-header-actions{justify-content:flex-start}.website-analytics .wa-header-actions .wa-info{margin-left:auto}}
        @container(max-width:270px){.website-analytics [data-live-totals],.website-analytics [data-totals]{grid-template-columns:1fr}.website-analytics .wa-info-content{right:0;width:min(248px,80vw)}}
        /* Match the Firebase dashboard chrome only while Website Analytics is open. */
        body:has(#detail.active .website-analytics),body:has(#detail.active .website-analytics) .main{background:#090c0f!important;color:#eef1f5}
        body:has(#detail.active .website-analytics) .topbar{background:linear-gradient(150deg,#1d222a,#080a0d)!important;border-bottom-color:#e12a3d!important;box-shadow:0 2px 14px #a6192e55;color:#eef1f5}
        body:has(#detail.active .website-analytics) .topbar .page-title{color:#eef2f6!important;text-shadow:0 2px 3px #000}
        body:has(#detail.active .website-analytics) .topbar .page-title small{color:#c3cbd6!important}
        body:has(#detail.active .website-analytics) .topbar #portalSearchInput{background:#141a22!important;border-color:#657386!important;color:#fff!important}
        body:has(#detail.active .website-analytics) .topbar #portalSearchInput::placeholder{color:#aeb8c7}
        body:has(#detail.active .website-analytics) .topbar .signout-btn,body:has(#detail.active .website-analytics) .topbar .menu-toggle,body:has(#detail.active .website-analytics) .topbar .portal-browser-button,body:has(#detail.active .website-analytics) .topbar .mobile-page-refresh{background:linear-gradient(#292f38,#11151a)!important;border:1px solid #525e6d!important;color:#f2f5f7!important}
        #detail.active:has(.website-analytics) .detail-shell,#detail.active:has(.website-analytics) .detail-body{background:#090c0f!important;color:#eef1f5!important;border-color:#333c48!important}
        body:has(#detail.active .website-analytics) .topbar .portal-account-email{background:#143723!important;border:1px solid #40805a!important;color:#b1f2c8!important}
        #detail.active:has(.website-analytics) .detail-head{display:none!important}
        #adminCommandCenter:has(#adminCenterBody .website-analytics)>.ac-top{display:none!important}
      </style>
      <div class="wa-header"><div><h2>${displayTitle}</h2><div class="wa-domain">Official public website · boneshakerssocialclub.org</div></div>
        <div class="wa-header-actions"><button type="button" data-refresh-live ${visitor?'hidden':''}>↻ Refresh live</button><a class="wa-link" href="${analyticsUrl}" target="_blank" rel="noopener">Google Analytics ↗</a><details class="wa-info"><summary aria-label="${displayTitle} information" title="${displayTitle} information">ⓘ</summary><div class="wa-info-content"><p><strong>Public .org only.</strong> Google Analytics property 565139028 · stream 16625008881. The .com site and private member analytics are excluded. The Google Analytics link opens the full property.</p>${visitor?'<p>Realtime totals are available in Website Analytics. This view uses the same historical public-site reports.</p>':'<p><strong>Live:</strong> Last 30 minutes; refreshes every minute while visible. Dial scales expand with activity and are not goals or limits. A dash means unavailable.</p>'}<p><strong>History:</strong> Public .org analytics began December 25, 2026. Completed-day reports refresh every five minutes while visible; Google processing may lag. Only consenting visitors are measured; Google may withhold breakdowns for privacy. Distinct user counts across rows are not additive.</p></div></details></div>
      </div>
      <section aria-label="Realtime public website analytics" ${visitor?'hidden':''}>
        <h2 class="wa-section-title"><span class="wa-heading-icon">${icon('activity')}</span>Realtime activity · last 30 minutes · all traffic</h2>
        <p class="wa-status" role="status" data-live-status>Loading live activity…</p>
        <div class="wa-cards" data-live-totals></div>
      </section>
      <section class="wa-history" aria-label="Historical public website analytics">
      <h2 class="wa-section-title"><span class="wa-heading-icon">${icon('history')}</span>${visitor?'Visitor activity':'Historical activity'}</h2>
      <form><label>Date range<select><option value="7" selected>Last 7 completed days</option><option value="30">Last 30 completed days</option><option value="90">Last 90 completed days</option><option value="today">Today so far</option></select></label><label>Visitor view<select data-wa-traffic><option value="all">All measured traffic</option><option value="hide">Hide marked internal activity</option></select></label><button type="submit">↻ Refresh report</button></form>
      <article class="wa-panel" aria-label="My browser">
        <h3>My browser</h3><p data-wa-marker-status role="status"></p>
        <button type="button" data-wa-marker>Mark this browser as internal</button>
        <p>Mark each browser you use for club testing (including your phone). Classification applies to future consenting visits on this same website domain; reload any already-open public pages. Clearing site data removes the mark. The marker adds no name or unique device identifier; Google Analytics continues its existing anonymous measurement.</p>
      </article>
      <p class="wa-status" role="status" data-history-status>Loading official website activity…</p>
      <div data-report hidden>
        ${visitor?classPanel:''}
        <div class="wa-cards" data-totals></div>
        <div class="wa-report-grid">
        ${visitor?'':classPanel}
        <article class="wa-panel wa-wide"><h3>Pages</h3><p>Click totals cover measured actions. A dash means no clicks were reported or configured for that page.</p>
        <div class="wa-table"><table><thead><tr><th>Page</th><th>Views</th><th>Previous views</th><th>Visitors</th><th>Measured clicks</th><th>Clicks / 100 views</th></tr></thead><tbody data-pages></tbody></table></div></article>
        <article class="wa-panel"><h3>Clicks and actions</h3><p>Destination links and the site actions configured for measurement.</p>
        <div class="wa-table"><table><thead><tr><th>Page</th><th>Action or destination</th><th>Count</th></tr></thead><tbody data-actions></tbody></table></div></article>
        <article class="wa-panel"><h3>Where visitors came from</h3>
        <div class="wa-table"><table><thead><tr><th>Source / medium</th><th>Sessions</th></tr></thead><tbody data-sources></tbody></table></div></article>
        ${shownBreakdowns.map(b=>`<article class="wa-panel"><h3>${b.title}</h3><div class="wa-table"><table><thead><tr><th>${b.label}</th><th>${b.value}</th></tr></thead><tbody data-${b.id}></tbody></table></div></article>`).join('')}
        </div>
      </div>
      </section>
    </section>`;
    const section = target.querySelector('.website-analytics');
    const moduleStatus = document.getElementById('moduleLoading');
    if (moduleStatus) moduleStatus.hidden = true;
    const form = section.querySelector('form');
    const button = form.querySelector('button');
    const range = form.querySelector('select');
    const traffic = form.querySelector('[data-wa-traffic]');
    const markerButton=section.querySelector('[data-wa-marker]');
    const markerStatus=section.querySelector('[data-wa-marker-status]');
    const readMarker=()=>{try{return localStorage.getItem(markerKey)==='yes';}catch{return null;}};
    const syncMarker=()=>{
      const marked=readMarker();
      markerButton.disabled=marked===null;
      markerButton.textContent=marked?'Unmark this browser':'Mark this browser as internal';
      markerStatus.textContent=marked===null?'Browser storage unavailable. No marker was saved.':marked?'Marked: consenting public website activity from this browser will be classified as internal.':'Not marked: this browser is not identified as internal.';
    };
    markerButton.onclick=()=>{
      const marked=readMarker();
      if(marked===null)return;
      try{if(marked)localStorage.removeItem(markerKey);else localStorage.setItem(markerKey,'yes');syncMarker();}
      catch{markerStatus.textContent='Unable to save the marker. Browser settings may prevent storage.';}
    };
    syncMarker();
    const status = section.querySelector('[data-history-status]');
    const liveStatus=section.querySelector('[data-live-status]');
    const liveButton=section.querySelector('[data-refresh-live]');
    const liveCards=section.querySelector('[data-live-totals]');
    const output = section.querySelector('[data-report]');
    const selected='org'; let request=0, liveRequest=0, liveHasData=false, displayedRange=null, displayedTraffic=null, displayedSession=null, historyHasTotals=false;
    const visible=()=>document.visibilityState==='visible'&&section.getClientRects().length>0;
    const loadLive=async()=>{
      const session=accessToken,id=++liveRequest;
      if(!session){liveStatus.textContent='Sign in to the portal to load realtime activity.';return;}
      liveButton.disabled=true;
      liveStatus.setAttribute('data-state','loading');
      liveStatus.textContent=liveHasData?'Refreshing live activity… Last successful figures shown below.':'Loading live activity…';
      try{
        const values=await fetchRealtime(session);
        if(!section.isConnected||accessToken!==session||id!==liveRequest)return;
        liveCards.replaceChildren();
        realtimeLabels.forEach((label,i)=>drawGauge(liveCards,label,values[i],i));
        liveHasData=true;
        liveStatus.setAttribute('data-state','ok');
        liveStatus.textContent='Updated '+refreshedAt()+' · Google Analytics Realtime · .org stream only · Auto-refresh 1 min.';
      }catch(error){if(section.isConnected&&accessToken===session&&id===liveRequest){liveStatus.setAttribute('data-state','warning');liveStatus.textContent='Realtime report unavailable: '+error.message+(liveHasData?' Last successful figures remain displayed.':'');}}
      finally{if(id===liveRequest)liveButton.disabled=false;}
    };
    const load=async()=>{
      const site=selected,baseFilter=filterFor(site),requestedTraffic=traffic.value,hostFilter=trafficFilter(baseFilter,requestedTraffic==='hide'),active=++request;
      const session = accessToken;
      if (!session) { status.textContent = 'Sign in to the portal to load Analytics.'; return; }
      const requestedRange=range.value||'7';
      const keepPrevious=historyHasTotals&&displayedRange===requestedRange&&displayedTraffic===requestedTraffic&&displayedSession===session&&!output.hidden;
      button.disabled = true;
      output.hidden = !keepPrevious;
      status.setAttribute('data-state','loading');
      status.textContent = keepPrevious?'Refreshing historical activity… Last successful figures shown below.':'Loading '+sites[site].label+' activity…';
      try {
        const token = session;
        const days = Number(requestedRange);
        const current = {name:'current',startDate:days ? days+'daysAgo' : 'today',endDate:days ? 'yesterday' : 'today'};
        const previous = {name:'previous',startDate:days ? 2*days+'daysAgo' : 'yesterday',endDate:days ? (days+1)+'daysAgo' : 'yesterday'};
        const actionFilter = {andGroup:{expressions:[hostFilter,{filter:{fieldName:'eventName',inListFilter:{values:['click',...Object.keys(actionLabels)]}}}]}};
        const results = await Promise.allSettled([
          fetchReport(token, report([current,previous],[],totalMetrics,hostFilter)),
          fetchReport(token, report([current,previous],['pagePath'],['screenPageViews','totalUsers'],hostFilter)),
          fetchReport(token, report([current],['pagePath','eventName','linkDomain'],['eventCount'],actionFilter)),
          fetchReport(token, report([current],['sessionSourceMedium'],['sessions'],hostFilter)),
          fetchReport(token, report([current],[classDimension],['totalUsers','screenPageViews'],baseFilter))
        ]);
        if (!section.isConnected || accessToken !== session || active!==request) return;
        const keys=['totals','pages','actions','sources','visitor classification'];
        const unavailable=keys.filter((_,i)=>results[i].status==='rejected');
        if(unavailable.includes('totals')&&keepPrevious){
          status.setAttribute('data-state','warning');
          status.textContent='Historical totals could not refresh: '+results[0].reason.message+' Last successful figures remain displayed. Auto-refresh 5 min while visible.';
          return;
        }
        const reports=Object.fromEntries(keys.map((key,i)=>[key,results[i].status==='fulfilled'?results[i].value:{rows:[]}]));
        fillReport(section, reports, Boolean(days),site,unavailable,visitor);
        fillVisitorClass(section,results[4]);
        displayedRange=requestedRange;displayedTraffic=requestedTraffic;displayedSession=session;historyHasTotals=!unavailable.includes('totals');
        for(const b of shownBreakdowns) section.querySelector('[data-'+b.id+']').replaceChildren();
        for(const b of shownBreakdowns) cell(cell(section.querySelector('[data-'+b.id+']'),'tr',''),'td','Loading…').colSpan=2;
        output.hidden = false;
        const currentViews=readTotals(reports.totals).get('current')?.[0];
        const historyMessage=unavailable.includes('totals')?'Historical totals unavailable from Google Analytics: '+results[0].reason.message:currentViews>0?'Processed activity loaded. Google Analytics processing can lag.':'No processed page views for this selected period yet. Visitors may decline analytics or Google may still be processing data.';
        status.setAttribute('data-state',unavailable.length?'warning':'ok');
        status.textContent = 'Updated '+refreshedAt()+' · '+sites[site].label+' · '+(requestedTraffic==='hide'?'Marked activity hidden (unclassified traffic retained)':'All measured traffic')+': '+historyMessage+
          (unavailable.length?' Unavailable sections: '+unavailable.join(', ')+'.':'')+' Auto-refresh 5 min while visible.'+
          (days ? '' : ' Today’s in-progress totals are compared with all of yesterday.');
        for(let i=0;i<shownBreakdowns.length;i+=3){
          if(!section.isConnected||accessToken!==session||active!==request)return;
          const batch=shownBreakdowns.slice(i,i+3);
          const results=await Promise.allSettled(batch.map(b=>fetchReport(token,report([current],[b.dimension],[b.metric],hostFilter))));
          if(!section.isConnected||accessToken!==session||active!==request)return;
          results.forEach((result,j)=>fillBreakdown(section,batch[j],result));
        }
      } catch (error) {
        if (section.isConnected && accessToken === session && active===request){status.setAttribute('data-state','warning');status.textContent = error.message+(keepPrevious?' Last successful figures remain displayed.':'');}
      } finally { if(active===request)button.disabled = false; }
    };
    form.onsubmit=event=>{event.preventDefault();load();}; range.onchange=traffic.onchange=()=>load();
    if(!visitor){
      liveButton.onclick=()=>loadLive();
      realtimeLabels.forEach((label,i)=>drawGauge(liveCards,label,null,i));
      loadLive();
      const liveTimer=setInterval(()=>{if(!section.isConnected||!accessToken){clearInterval(liveTimer);return;}if(visible()&&!liveButton.disabled)loadLive();},60000);
    }
    load();
    const historyTimer=setInterval(()=>{if(!section.isConnected||!accessToken){clearInterval(historyTimer);return;}if(visible()&&!button.disabled)load();},300000);
  }

  function fillVisitorClass(section,result){
    const table=section.querySelector('[data-wa-class]');table.replaceChildren();
    if(result.status!=='fulfilled'){cell(cell(table,'tr',''),'td','Classification unavailable from Google Analytics. Newly created dimensions may take 24–48 hours to appear.').colSpan=3;return;}
    const rows=result.value.rows||[];
    const labels={marked_internal:'Marked internal browsers',unmarked:'Unmarked browsers','(not set)':'Unclassified / historical'};
    if(!rows.length){cell(cell(table,'tr',''),'td','No classified activity reported for this period yet.').colSpan=3;return;}
    for(const data of rows){
      const row=cell(table,'tr',''),value=data.dimensionValues?.[0]?.value;
      cell(row,'td',labels[value]||'Unclassified / other');
      for(let i=0;i<2;i++){const raw=data.metricValues?.[i]?.value;const n=raw==null||raw===''?NaN:Number(raw);cell(row,'td',Number.isFinite(n)?number.format(n):'—');}
    }
  }

  function fillBreakdown(section,b,result){
    const table=section.querySelector('[data-'+b.id+']');table.replaceChildren();
    if(result.status!=='fulfilled'){cell(cell(table,'tr',''),'td','Report unavailable from Google Analytics.').colSpan=2;return;}
    const rows=[...(result.value.rows||[])];
    rows.sort(b.dimension==='date'?(a,c)=>a.dimensionValues[0].value.localeCompare(c.dimensionValues[0].value):(a,c)=>Number(c.metricValues[0].value)-Number(a.metricValues[0].value));
    for(const data of rows.slice(0,100)){const row=cell(table,'tr','');let label=data.dimensionValues[0].value;if(b.dimension==='date'&&/^\d{8}$/.test(label))label=label.slice(0,4)+'-'+label.slice(4,6)+'-'+label.slice(6);cell(row,'td',label);cell(row,'td',number.format(Number(data.metricValues[0].value)));}
    if(!rows.length)cell(cell(table,'tr',''),'td','No data reported for this period.').colSpan=2;
  }

  // GA4 supplies a dateRange dimension for multiple date ranges; use the
  // response headers, not assumptions about the position of that dimension.
  function getDimension(report,row,name,fallback){
    const index=report.dimensionHeaders?.findIndex(header=>header.name===name);
    return row.dimensionValues?.[index>=0?index:fallback]?.value;
  }
  function periodName(value){return value==='date_range_0'?'current':value==='date_range_1'?'previous':value;}
  function readTotals(report){
    return new Map((report.rows||[]).map(row=>[periodName(getDimension(report,row,'dateRange',0)),row.metricValues.map(x=>x.value==null||x.value===''?null:Number(x.value))]));
  }
  function fillReport(section, {totals,pages,actions,sources}, compareFullPeriod,site,unavailable=[],visitor=false) {
    const get = attribute => {
      const element = section.querySelector('[data-'+attribute+']');
      element.replaceChildren();
      return element;
    };
    const totalRows = readTotals(totals);
    const formatMetric=(value,i)=>{if(i===7)return Number.isFinite(value)?(value*100).toFixed(1)+'%':'—';if(i===8)return Number.isFinite(value)?Math.round(value)+' s':'—';return Number.isFinite(value)?number.format(value):'—';};
    const cards = get('totals');
    ['Page views','Visitors','Sessions','Active users','New users','Events','Key events','Engagement rate','Average session duration'].forEach((label,i)=>{
      if(visitor&&i>4)return;
      const card = cell(cards,'div','','wa-card');
      card.setAttribute('style','--wa-accent:'+['#58f392','#33c8ff','#33c8ff','#33c8ff','#58f392','#ffc14e','#d2dce9','#b998ff','#b998ff'][i]);
      cell(card,'span',label);
      cell(card,'strong',formatMetric(totalRows.get('current')?.[i],i));
      cell(card,'small',formatMetric(totalRows.get('previous')?.[i],i)+(compareFullPeriod ? ' previous period' : ' yesterday'));
    });
    const pageRows = new Map();
    for (const row of pages.rows || []) {
      const path=getDimension(pages,row,'pagePath',0),period=periodName(getDimension(pages,row,'dateRange',1));
      if (!path?.startsWith('/') || path.startsWith('/m/') || (period!=='current'&&period!=='previous')) continue;
      const key = pagePath(path);
      const rowData = pageRows.get(key) || {views:0,previous:0,users:0};
      const [views,users] = row.metricValues.map(x=>Number(x.value));
      if (period === 'current') { rowData.views += views; rowData.users += users; }
      else if (period === 'previous') rowData.previous += views;
      pageRows.set(key,rowData);
    }
    const actionRows = new Map();
    for (const row of actions.rows || []) {
      const [path,event,domain] = row.dimensionValues.map(x=>x.value);
      if (!path.startsWith('/') || path.startsWith('/m/')) continue;
      const page = pagePath(path);
      const key = page+'|'+event+(event === 'click' ? '|'+domain : '');
      const current = actionRows.get(key) || {path:page,label:actionLabels[event] || ('Outbound link · '+domain),count:0};
      current.count += Number(row.metricValues[0].value);
      actionRows.set(key,current);
    }
    const clickTotals = new Map();
    const actionTable = get('actions');
    for (const action of [...actionRows.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))) {
      const row = cell(actionTable,'tr','');
      cell(row,'td',labelForPage(action.path));
      cell(row,'td',action.label);
      cell(row,'td',number.format(action.count));
      clickTotals.set(action.path,(clickTotals.get(action.path)||0)+action.count);
    }
    const pageTable = get('pages');
    for (const [path,data] of [...pageRows].sort((a,b)=>b[1].views-a[1].views||a[0].localeCompare(b[0]))) {
      const row = cell(pageTable,'tr','');
      const title = cell(row,'td',labelForPage(path));
      cell(title,'span',path).className='wa-path';
      for (const value of [data.views,data.previous,data.users]) cell(row,'td',number.format(value));
      cell(row,'td',clickTotals.has(path)?number.format(clickTotals.get(path)):'—');
      cell(row,'td',clickTotals.has(path)&&data.views?(100*clickTotals.get(path)/data.views).toFixed(1):'—');
    }
    const sourceTable = get('sources');
    if(!pageRows.size)cell(cell(pageTable,'tr',''),'td',unavailable.includes('pages')?'Page report unavailable from Google Analytics.':'No pages reported for this period.').colSpan=6;
    if(!actionRows.size)cell(cell(actionTable,'tr',''),'td',unavailable.includes('actions')?'Action report unavailable from Google Analytics.':'No measured actions reported for this period.').colSpan=3;
    const sourceRows = [...(sources.rows || [])].sort((a,b)=>Number(b.metricValues[0].value)-Number(a.metricValues[0].value));
    for (const source of sourceRows) {
      const row = cell(sourceTable,'tr','');
      cell(row,'td',source.dimensionValues[0].value);
      cell(row,'td',number.format(Number(source.metricValues[0].value)));
    }
    if (!sourceRows.length) cell(cell(sourceTable,'tr',''),'td',unavailable.includes('sources')?'Traffic source report unavailable from Google Analytics.':'No traffic sources reported.').colSpan=2;
  }

  window.BSSCWebsiteAnalytics = {render};
})();
