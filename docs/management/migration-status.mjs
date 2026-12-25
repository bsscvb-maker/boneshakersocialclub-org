const HEADER=['Task ID','Module','Milestone','Status','Evidence / current state','Next action','Updated UTC'];
const STATES=['Complete','Action required','In progress','Not started','Planned','Hold'];
const COLORS={'Complete':'verified','Action required':'yellow','In progress':'underway','Not started':'unknown','Planned':'unknown','Hold':'red'};
export const STATUS_TILES=Object.freeze([
  {filter:'Complete',title:'Complete',color:'verified',description:'Verified milestones finished; a finished preview does not mean the live module has switched.'},
  {filter:'Action required',title:'Action needed',color:'yellow',description:'A decision, sign-in, or other specific action is needed to proceed.'},
  {filter:'In progress',title:'In progress',color:'underway',description:'Work has started; these milestones still need to be completed and verified.'},
  {filter:'Hold',title:'On hold',color:'red',description:'Work is paused until the stated blocker or safety check is resolved.'},
  {filter:'Waiting',title:'Waiting',color:'unknown',description:'Planned or not started yet; these milestones are queued for later.'}
]);
export function filterMigrationMilestones(rows,filter){
  return rows.filter(r=>filter==='All'||(filter==='Waiting'?r.status==='Planned'||r.status==='Not started':r.status===filter));
}
export function milestoneSheetLink(link,sheetRow){
  if(!link||!Number.isInteger(sheetRow)||sheetRow<5||sheetRow>101)return null;
  try{const url=new URL(link);if(url.protocol!=='https:'||url.hostname!=='docs.google.com'||!/^\/spreadsheets\/d\/[^/]+\/edit$/.test(url.pathname))return null;const params=new URLSearchParams(url.hash.slice(1));if(!/^\d+$/.test(params.get('gid')||''))return null;params.set('range',`A${sheetRow}:G${sheetRow}`);url.hash=params.toString();return url.href;}catch{return null;}
}
export function parseMigrationTracker(raw){
  if(!Array.isArray(raw)||JSON.stringify(raw[0])!==JSON.stringify(HEADER)||raw.length>98)throw Error('Tracker schema unavailable');
  const ids=new Set(),rows=[];
  for(const [index,row] of raw.slice(1).entries()){
    if(Array.isArray(row)&&row.every(v=>v===''||v==null))continue;
    if(!Array.isArray(row)||row.length!==7||row.some(v=>typeof v!=='string'||!v.trim()||v.length>1000))throw Error('Incomplete migration milestone');
    const [id,module,milestone,status,evidence,next,updated]=row;
    if(!/^[a-z0-9-]{3,80}$/.test(id)||ids.has(id)||!STATES.includes(status)||!Number.isFinite(Date.parse(updated)))throw Error('Invalid or duplicate migration milestone');
    ids.add(id);rows.push({id,module,milestone,status,evidence,next,updated,sheetRow:index+5});
  }
  if(!rows.length)throw Error('No migration milestones');
  return rows;
}
export function summarizeMigrationTracker(rows){
  const counts=Object.fromEntries(STATES.map(s=>[s,0]));
  for(const r of rows)counts[r.status]++;
  const work=rows.find(r=>r.status==='In progress'&&r.module!=='Foundation')||null;
  const action=rows.find(r=>r.status==='Action required')||work||rows.find(r=>r.status==='In progress')||rows.find(r=>r.status==='Hold')||rows.find(r=>r.status==='Not started'||r.status==='Planned')||null;
  return {total:rows.length,counts,action,work,updated:rows.reduce((a,r)=>Date.parse(r.updated)>Date.parse(a)?r.updated:a,rows[0].updated)};
}
export function summarizeModules(rows){
  const modules=new Map();
  for(const row of rows){if(!modules.has(row.module))modules.set(row.module,[]);modules.get(row.module).push(row);}
  return [...modules].map(([module,items])=>{
    const completed=items.filter(r=>r.status==='Complete').length;
    const status=completed===items.length?'Complete':['Action required','Hold','In progress','Planned','Not started'].find(status=>items.some(r=>r.status===status))||'Not started';
    return {module,completed,total:items.length,status};
  });
}
const el=(p,t,txt='',cls='')=>{const n=document.createElement(t);if(txt)n.textContent=txt;if(cls)n.className=cls;p.append(n);return n;};
const when=v=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'}).format(new Date(v))+' ET';
export function mountMigrationTracker(host,config){
  let disposed=false,loading=false,rows=[],filter='All',interval=null;
  const authorized=()=>!disposed&&host.isConnected&&config.authorized()===true;
  const heading=el(host,'div','','or-row');el(heading,'h2','Migration progress');
  const refresh=el(heading,'button','Refresh','or-secondary');refresh.type='button';refresh.setAttribute('aria-label','Refresh migration tracker');
  const summary=el(host,'div','','or-kpis');
  const details=el(host,'details','','or-details or-milestone-drilldown');details.id='oneroad-milestone-details';
  const detailHeading=el(details,'summary','Detailed milestones & evidence');
  const detailInfo=el(details,'p','','or-muted or-description');
  const actions=el(details,'div','','or-actions');
  const label=el(actions,'label','Filter');
  const select=el(label,'select');select.setAttribute('aria-label','Filter migration milestones');
  for(const s of ['All','Complete','Action required','In progress','Hold','Waiting','Not started','Planned']){const o=el(select,'option',STATUS_TILES.find(d=>d.filter===s)?.title||s);o.value=s;}
  if(config.link){const link=el(actions,'a','Open tracker sheet','or-native-link');link.href=config.link;link.target='_blank';link.rel='noopener noreferrer';}
  const list=el(details,'div','','or-stages');list.setAttribute('role','region');list.setAttribute('aria-label','Matching migration milestones');list.tabIndex=0;
  const tiles=STATUS_TILES.map(def=>{
    const button=el(summary,'button','','or-kpi or-kpi-button');button.type='button';button.setAttribute('aria-controls',details.id);button.setAttribute('aria-pressed','false');button.disabled=true;
    const count=el(button,'strong','—');el(button,'span',def.title,'or-status '+def.color);
    button.title=def.description;button.addEventListener('click',()=>{if(!authorized()||!rows.length)return;if(details.open&&filter===def.filter){details.open=false;syncSelection();return;}filter=def.filter;select.value=filter;details.open=true;renderRows();syncSelection();});
    return {def,button,count};
  });
  const next=el(host,'div','','or-next-grid');
  const status=el(host,'p','Loading tracker…','or-muted or-compact-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const modules=el(host,'details','','or-details');el(modules,'summary','Module status');
  const moduleList=el(modules,'div');
  function syncSelection(){for(const {def,button} of tiles)button.setAttribute('aria-pressed',String(details.open&&filter===def.filter));}
  function jumpTo(selector,focusSelector,expand=false){
    if(!authorized())return;
    const target=host.closest('.oneroad')?.querySelector(selector);if(!target)return;
    // A completed comparison lives in the optional diagnostics panel. Reveal its parent before focus.
    const enclosing=target.parentElement?.closest?.('details');
    if(enclosing)enclosing.open=true;
    if(expand)target.open=true;
    target.scrollIntoView({block:'start'});target.querySelector(focusSelector)?.focus({preventScroll:true});
  }
  function renderTaskActions(parent,r,includeSheet){
    const comparison=r.id==='events-preview'?'#oneroad-events-preview':r.id==='bike-live-check'?'#oneroad-bike-preview':null;
    const root=host.closest('.oneroad');
    if(comparison&&root?.querySelector(comparison)){
      const go=el(parent,'button',r.status==='Complete'?'View comparison':'Go to comparison');go.type='button';go.onclick=()=>jumpTo(comparison,'input[type=password]');
    }else if(r.id==='foundation-quota'&&root?.querySelector('#oneroad-usage-tools')){
      const go=el(parent,'button','Review usage');go.type='button';go.onclick=()=>jumpTo('#oneroad-usage-tools','summary',true);
    }else if(config.canOpenModule?.(r.module)===true){
      const go=el(parent,'button','Open live module','or-secondary');go.type='button';go.title='Open '+r.module+' (existing live source)';go.onclick=()=>{if(authorized()&&config.canOpenModule(r.module))config.openModule?.(r.module);};
    }
    if(includeSheet){const href=milestoneSheetLink(config.link,r.sheetRow);if(href){const link=el(parent,'a','Open tracker row','or-task-link');link.href=href;link.target='_blank';link.rel='noopener noreferrer';}}
  }
  function renderRows(){
    if(!authorized())return;
    const matching=filterMigrationMilestones(rows,filter),def=STATUS_TILES.find(d=>d.filter===filter);
    detailHeading.textContent=def?`${def.title} · ${matching.length} milestone${matching.length===1?'':'s'}`:filter==='All'?`Detailed milestones & evidence · ${matching.length}`:`${filter} · ${matching.length} milestone${matching.length===1?'':'s'}`;
    detailInfo.textContent=def?.description||'Review the evidence and next step for each milestone.';
    list.replaceChildren();
    for(const r of matching){
      const entry=el(list,'article','','or-stage');
      el(entry,'span',r.status,'or-status '+COLORS[r.status]);
      const body=el(entry,'div');el(body,'h3',r.module+' — '+r.milestone);el(body,'p',r.evidence,'or-muted or-description');el(body,'p','Next: '+r.next,'or-description');el(body,'p','Updated '+when(r.updated),'or-muted');
      const links=el(body,'div','','or-task-actions');renderTaskActions(links,r,true);if(!links.children.length)links.remove();
    }
    if(!list.children.length)el(list,'p','No milestones in this status.','or-muted');
  }
  function render(){
    const s=summarizeMigrationTracker(rows);next.replaceChildren();moduleList.replaceChildren();
    for(const {def,button,count} of tiles){
      const matching=filterMigrationMilestones(rows,def.filter);count.textContent=def.filter==='Complete'?`${matching.length}/${s.total}`:String(matching.length);button.disabled=false;
      button.title=`${def.title}: ${def.description} ${matching.length} milestone${matching.length===1?'':'s'}. Click to view.`;
      button.setAttribute('aria-label',`${def.title}, ${count.textContent}. View milestones`);button.setAttribute('aria-description',def.description);
    }
    syncSelection();
    const action=el(next,'div','','or-next');el(action,'span',s.action?'Next action':'All recorded milestones complete','or-muted');
    if(s.action){
      el(action,'h3',s.action.module+' — '+s.action.milestone);
      el(action,'p',s.action.next,'or-muted');
      renderTaskActions(action,s.action,false);
    }
    if(s.work&&s.work.id!==s.action?.id){
      const work=el(next,'div','','or-next');el(work,'span','Next module','or-muted');
      el(work,'h3',s.work.module);el(work,'p',s.work.milestone,'or-muted');
    }
    for(const m of summarizeModules(rows)){
      const line=el(moduleList,'div','','or-module-row');el(line,'strong',m.module);el(line,'span',m.completed+'/'+m.total+' milestones','or-muted');el(line,'span',m.status,'or-status '+COLORS[m.status]);
    }
    status.className='or-muted or-compact-status';status.textContent='Tracker updated '+when(s.updated)+' · refreshes every minute';
    if(details.open)renderRows();
  }
  function close(){if(disposed)return;disposed=true;clearInterval(interval);observer.disconnect();rows=[];host.replaceChildren();}
  const observer=new MutationObserver(()=>{if(!authorized())close();});
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  async function load(){
    if(!authorized()){close();return;}if(loading)return;
    loading=true;refresh.disabled=true;
    try{const incoming=parseMigrationTracker(await config.read());if(!authorized())return;rows=incoming;render();}
    catch{if(authorized()){status.className='or-notice red';status.textContent=rows.length?'Tracker unavailable — last verified snapshot.':'Tracker unavailable — status unknown.';}}
    finally{loading=false;if(authorized())refresh.disabled=false;}
  }
  select.onchange=()=>{filter=select.value;renderRows();syncSelection();};
  details.addEventListener('toggle',()=>{if(details.open)renderRows();else{list.replaceChildren();detailHeading.textContent='Detailed milestones & evidence';}syncSelection();});
  refresh.onclick=()=>void load();void load();
  interval=setInterval(()=>void load(),60000);
  return close;
}

