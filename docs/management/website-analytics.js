(() => {
  const property = '565139028';
  const analyticsUrl = 'https://analytics.google.com/analytics/web/?authuser=bsscvb%40boneshakerssocialclub.com#/a416966110p565139028/reports/intelligenthome';
  const sites={org:{label:'boneshakerssocialclub.org',hosts:['boneshakerssocialclub.org','www.boneshakerssocialclub.org'],streamId:'16625008881'}};
  const filterFor=site=>({andGroup:{expressions:[{filter:{fieldName:'hostName',inListFilter:{values:sites[site].hosts}}},{filter:{fieldName:'streamId',stringFilter:{matchType:'EXACT',value:sites[site].streamId}}}]}});
  const totalMetrics=['screenPageViews','totalUsers','sessions','activeUsers','newUsers','eventCount','keyEvents','engagementRate','averageSessionDuration'];
  const breakdowns=[
    {id:'daily',title:'Daily activity',dimension:'date',metric:'screenPageViews',label:'Date',value:'Page views'},
    {id:'acquisition',title:'First user acquisition',dimension:'firstUserSourceMedium',metric:'activeUsers',label:'First source / medium',value:'Active users'},
    {id:'returning',title:'New versus returning',dimension:'newVsReturning',metric:'activeUsers',label:'Visitor type',value:'Active users'},
    {id:'devices',title:'Devices',dimension:'deviceCategory',metric:'activeUsers',label:'Device',value:'Active users'},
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

  function cell(parent, tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    parent.append(element);
    return element;
  }

  function render(target) {
    target.innerHTML = `<section class="website-analytics" aria-label="Website analytics report">
      <style>
        .website-analytics{grid-column:1/-1;min-width:0;background:#fff;color:#171a20;padding:clamp(14px,2vw,25px);border:1px solid #cad0d7;border-radius:12px}
        .website-analytics h2,.website-analytics h3{margin:.35em 0}
        .website-analytics form{display:flex;flex-wrap:wrap;align-items:end;gap:14px;margin:0 0 14px}
        .website-analytics label{display:grid;gap:5px;font-weight:700}
        .website-analytics button,.website-analytics select{padding:8px 12px;border-radius:7px;border:1px solid #adb5bf;background:#fff;color:#171a20}
        .website-analytics button{background:#a70e2b;color:white;border-color:#a70e2b;font-weight:700}
        .website-analytics button:disabled{opacity:.55}
        .website-analytics .wa-sites{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px}.website-analytics .wa-sites button{background:#edf0f3;color:#23262b;border-color:#bdc4cb;padding:12px 16px;text-align:left;min-height:48px}.website-analytics .wa-sites button[aria-pressed=true]{background:#a70e2b;color:white;border-color:#a70e2b}.website-analytics .wa-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:15px 0}
        .website-analytics .wa-cards>div{padding:12px 15px;border-radius:8px;background:#f1f3f5}
        .website-analytics .wa-cards strong{display:block;font-size:1.5rem}
        .website-analytics .wa-table{overflow:auto;margin-bottom:22px}
        .website-analytics table{width:100%;border-collapse:collapse;font-size:.91rem}
        .website-analytics th,.website-analytics td{padding:9px;border-bottom:1px solid #e1e5e9;text-align:left}
        .website-analytics th{white-space:nowrap;background:#f1f3f5}
        .website-analytics .wa-path{font-size:.8rem;color:#535b66;display:block;overflow-wrap:anywhere}
      </style>
      <h3>Official public website · boneshakerssocialclub.org</h3><p>Google Analytics property 565139028 · .org stream 16625008881. The .com candidate site and private member analytics are not included.</p>
      <section aria-label="Realtime public website analytics">
        <h2>Realtime activity · last 30 minutes</h2>
        <p>Google Analytics realtime data for the dedicated .org public stream. Refreshes every minute while visible.</p>
        <button type="button" data-refresh-live>Refresh live activity</button>
        <p role="status" data-live-status>Loading live activity…</p>
        <div class="wa-cards" data-live-totals></div>
      </section>
      <h2>Historical activity</h2>
      <form><label>Date range<select><option value="7" selected>Last 7 completed days</option><option value="30">Last 30 completed days</option><option value="90">Last 90 completed days</option><option value="today">Today so far</option></select></label>
      <button type="submit">Refresh report</button><a href="${analyticsUrl}" target="_blank" rel="noopener">Open Google Analytics (full property)</a></form>
      <p>Public .org analytics began December 25, 2026. Completed-day reports include recorded history; today's activity may still be processing.</p>
      <p role="status" data-history-status>Loading official website activity…</p>
      <div data-report hidden>
        <div class="wa-cards" data-totals></div>
        <h2>Pages</h2><p>Click totals cover measured actions. A dash means no clicks were reported or configured for that page.</p>
        <div class="wa-table"><table><thead><tr><th>Page</th><th>Views</th><th>Previous views</th><th>Visitors</th><th>Measured clicks</th><th>Clicks / 100 views</th></tr></thead><tbody data-pages></tbody></table></div>
        <h2>Clicks and actions</h2><p>Destination links and the site actions configured for measurement.</p>
        <div class="wa-table"><table><thead><tr><th>Page</th><th>Action or destination</th><th>Count</th></tr></thead><tbody data-actions></tbody></table></div>
        <h2>Where visitors came from</h2>
        <div class="wa-table"><table><thead><tr><th>Source / medium</th><th>Sessions</th></tr></thead><tbody data-sources></tbody></table></div>
        ${breakdowns.map(b=>`<h2>${b.title}</h2><div class="wa-table"><table><thead><tr><th>${b.label}</th><th>${b.value}</th></tr></thead><tbody data-${b.id}></tbody></table></div>`).join('')}
        <p>Optional analytics only measures consenting visitors. Some breakdowns may be withheld by Google due to privacy thresholds or unavailable metrics. Distinct user counts across rows are not additive.</p>
      </div>
    </section>`;
    const section = target.querySelector('.website-analytics');
    const moduleStatus = document.getElementById('moduleLoading');
    if (moduleStatus) moduleStatus.hidden = true;
    const form = section.querySelector('form');
    const button = form.querySelector('button');
    const range = form.querySelector('select');
    const status = section.querySelector('[data-history-status]');
    const liveStatus=section.querySelector('[data-live-status]');
    const liveButton=section.querySelector('[data-refresh-live]');
    const liveCards=section.querySelector('[data-live-totals]');
    const output = section.querySelector('[data-report]');
    const selected='org'; let request=0, liveRequest=0, liveHasData=false, displayedRange=null, displayedSession=null, historyHasTotals=false;
    const visible=()=>document.visibilityState==='visible'&&section.getClientRects().length>0;
    const loadLive=async()=>{
      const session=accessToken,id=++liveRequest;
      if(!session){liveStatus.textContent='Sign in to the portal to load realtime activity.';return;}
      liveButton.disabled=true;
      liveStatus.textContent=liveHasData?'Refreshing live activity… Last successful figures shown below.':'Loading live activity…';
      try{
        const values=await fetchRealtime(session);
        if(!section.isConnected||accessToken!==session||id!==liveRequest)return;
        liveCards.replaceChildren();
        realtimeLabels.forEach((label,i)=>{const card=cell(liveCards,'div','');cell(card,'span',label);cell(card,'strong',Number.isFinite(values[i])?number.format(values[i]):'—');});
        liveHasData=true;
        liveStatus.textContent='Updated '+refreshedAt()+' · Google Analytics Realtime · .org stream only · Auto-refresh 1 min.';
      }catch(error){if(section.isConnected&&accessToken===session&&id===liveRequest)liveStatus.textContent='Realtime report unavailable: '+error.message+(liveHasData?' Last successful figures remain displayed.':'');}
      finally{if(id===liveRequest)liveButton.disabled=false;}
    };
    const load=async()=>{
      const site=selected,hostFilter=filterFor(site),active=++request;
      const session = accessToken;
      if (!session) { status.textContent = 'Sign in to the portal to load Analytics.'; return; }
      const requestedRange=range.value||'7';
      const keepPrevious=historyHasTotals&&displayedRange===requestedRange&&displayedSession===session&&!output.hidden;
      button.disabled = true;
      output.hidden = !keepPrevious;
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
          fetchReport(token, report([current],['sessionSourceMedium'],['sessions'],hostFilter))
        ]);
        if (!section.isConnected || accessToken !== session || active!==request) return;
        const keys=['totals','pages','actions','sources'];
        const unavailable=keys.filter((_,i)=>results[i].status==='rejected');
        if(unavailable.includes('totals')&&keepPrevious){
          status.textContent='Historical totals could not refresh: '+results[0].reason.message+' Last successful figures remain displayed. Auto-refresh 5 min while visible.';
          return;
        }
        const reports=Object.fromEntries(keys.map((key,i)=>[key,results[i].status==='fulfilled'?results[i].value:{rows:[]}]));
        fillReport(section, reports, Boolean(days),site,unavailable);
        displayedRange=requestedRange;displayedSession=session;historyHasTotals=!unavailable.includes('totals');
        for(const b of breakdowns) section.querySelector('[data-'+b.id+']').replaceChildren();
        for(const b of breakdowns) cell(cell(section.querySelector('[data-'+b.id+']'),'tr',''),'td','Loading…').colSpan=2;
        output.hidden = false;
        const currentViews=readTotals(reports.totals).get('current')?.[0];
        const historyMessage=unavailable.includes('totals')?'Historical totals unavailable from Google Analytics: '+results[0].reason.message:currentViews>0?'Processed activity loaded. Google Analytics processing can lag.':'No processed page views for this selected period yet. Visitors may decline analytics or Google may still be processing data.';
        status.textContent = 'Updated '+refreshedAt()+' · '+sites[site].label+': '+historyMessage+
          (unavailable.length?' Unavailable sections: '+unavailable.join(', ')+'.':'')+' Auto-refresh 5 min while visible.'+
          (days ? '' : ' Today’s in-progress totals are compared with all of yesterday.');
        for(let i=0;i<breakdowns.length;i+=3){
          if(!section.isConnected||accessToken!==session||active!==request)return;
          const batch=breakdowns.slice(i,i+3);
          const results=await Promise.allSettled(batch.map(b=>fetchReport(token,report([current],[b.dimension],[b.metric],hostFilter))));
          if(!section.isConnected||accessToken!==session||active!==request)return;
          results.forEach((result,j)=>fillBreakdown(section,batch[j],result));
        }
      } catch (error) {
        if (section.isConnected && accessToken === session && active===request) status.textContent = error.message+(keepPrevious?' Last successful figures remain displayed.':'');
      } finally { if(active===request)button.disabled = false; }
    };
    form.onsubmit=event=>{event.preventDefault();load();}; range.onchange=()=>load();
    liveButton.onclick=()=>loadLive();
    loadLive();load();
    const liveTimer=setInterval(()=>{if(!section.isConnected||!accessToken){clearInterval(liveTimer);return;}if(visible()&&!liveButton.disabled)loadLive();},60000);
    const historyTimer=setInterval(()=>{if(!section.isConnected||!accessToken){clearInterval(historyTimer);return;}if(visible()&&!button.disabled)load();},300000);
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
  function fillReport(section, {totals,pages,actions,sources}, compareFullPeriod,site,unavailable=[]) {
    const get = attribute => {
      const element = section.querySelector('[data-'+attribute+']');
      element.replaceChildren();
      return element;
    };
    const totalRows = readTotals(totals);
    const formatMetric=(value,i)=>{if(i===7)return Number.isFinite(value)?(value*100).toFixed(1)+'%':'—';if(i===8)return Number.isFinite(value)?Math.round(value)+' s':'—';return Number.isFinite(value)?number.format(value):'—';};
    const cards = get('totals');
    ['Page views','Visitors','Sessions','Active users','New users','Events','Key events','Engagement rate','Average session duration'].forEach((label,i)=>{
      const card = cell(cards,'div','');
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
