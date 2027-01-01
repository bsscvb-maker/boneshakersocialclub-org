import {roadmap} from './oneroad-roadmap-snapshot.mjs?v=20270101-launch34';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const sheet='https://docs.google.com/spreadsheets/d/1HZT325e_xrNZTg4bJPdyeps1SE_bgfK1MojsCrlB4Es/edit';
const sources=[['Overview',978893785],['Timeline',1712026120],['Work Plan',1291658841],['Module Requirements',558281199],['Decisions',493710890],['Read Budget',987654321]];
const link=(name,gid)=>'<a class="or2-link" href="'+sheet+'#gid='+gid+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' <span aria-hidden="true">↗</span></a>';
const stateClass=s=>s==='Implemented'?'implemented':s==='In progress'?'active':s==='Needs clarification'?'review':'planned';
const pill=s=>'<span class="or2-pill '+stateClass(s)+'">'+esc(s)+'</span>';
export const summarize=()=>roadmap.work.reduce((s,row)=>{s.total++;s[row[4]]=(s[row[4]]||0)+1;return s},{total:0});
export function filterTasks(status='all',search=''){
 const q=String(search).trim().toLowerCase();
 return roadmap.work.filter(row=>(status==='all'||(status==='remaining'?row[4]!=='Implemented':row[4]===status))&&(!q||row.join(' ').toLowerCase().includes(q)));
}
const css=`
.or2-board .or2-slice{display:grid;gap:7px;min-width:0;text-align:left;padding:14px;background:#192430;color:#eef5fb;border:1px solid #455766;border-radius:12px;font:600 14px system-ui;cursor:pointer}
.or2-slice b{font-size:21px}.or2-slice progress{width:100%;height:9px;accent-color:#64dfad}.or2-slice:hover,.or2-slice:focus-visible{border-color:#efc975}

.or2-board{--or2-bg:#0b1015;--or2-panel:#161c24;--or2-line:#36404d;--or2-ink:#eef2f8;--or2-muted:#b7c2d0;--or2-red:#d8324d;--or2-gold:#efc673;color:var(--or2-ink);font-family:inherit;font-size:14px;min-width:0}
.or2-board *{box-sizing:border-box}
.or2-board h2,.or2-board h3,.or2-board h4,.or2-board p{margin:0;color:inherit}
.or2-board button,.or2-board input,.or2-board select,.or2-board a{font:inherit}
.or2-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:center;padding:clamp(18px,3vw,30px);border:1px solid #53515c;border-top:3px solid var(--or2-red);border-radius:17px;background:radial-gradient(ellipse at 95% -50%,#67313e 0,transparent 62%),repeating-linear-gradient(135deg,#ffffff04 0 1px,transparent 1px 6px),linear-gradient(120deg,#252831,#10161e 62%);box-shadow:inset 0 1px #ffffff12,0 9px 26px #0004}
.or2-hero h3{font-size:clamp(27px,4.5vw,40px)!important;letter-spacing:-.04em;line-height:1.1}
.or2-hero p{margin-top:9px!important;color:var(--or2-muted)!important;max-width:65ch;line-height:1.55}
.or2-eyebrow{font-size:11px;color:#f3b5be;letter-spacing:.13em;font-weight:800;margin-bottom:8px}
.or2-gate{border:1px solid #827047;border-radius:11px;background:#171c23;padding:14px 17px;min-width:174px}
.or2-gate strong{display:block;color:var(--or2-gold);font-size:20px;line-height:1.25}.or2-gate small{color:var(--or2-muted);display:block;line-height:1.4;margin-top:5px}
.or2-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:12px 0 17px}
.or2-link{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:8px 13px;border:1px solid #465261;border-radius:8px;color:#e6edf7!important;background:#1c2530;text-decoration:none!important;font-weight:650}
.or2-link:hover,.or2-link:focus-visible{border-color:var(--or2-gold);background:#29313e}
.or2-link span{color:var(--or2-gold)}.or2-primary{border-color:#d24c60;background:#781b2d}
.or2-note{font-size:12px;color:var(--or2-muted)!important;line-height:1.55;margin:10px 0!important}
.or2-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:16px 0}
.or2-metric{padding:14px;border-radius:12px;border:1px solid var(--or2-line);background:linear-gradient(160deg,#202833,#131921);min-width:0}
.or2-metric strong{display:block;font-size:clamp(23px,3.4vw,34px);font-variant-numeric:tabular-nums;line-height:1.15;margin-bottom:5px;color:#e8eef8}.or2-metric:nth-child(2) strong{color:#96e3b2}.or2-metric:nth-child(3) strong{color:var(--or2-gold)}
.or2-metric small{display:block;color:var(--or2-muted);font-size:12px;line-height:1.4}
.or2-section{margin:20px 0;border:1px solid var(--or2-line);border-radius:15px;background:linear-gradient(125deg,#171f29,#10151c);padding:clamp(12px,2vw,20px);min-width:0}
.or2-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:12px}.or2-heading h3{font-size:20px!important;line-height:1.25}.or2-heading p{font-size:12px;color:var(--or2-muted)!important;margin:4px 0!important;line-height:1.5}
.or2-gauges-slot{min-width:0}
.or2-timeline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.or2-phase{min-width:0;border:1px solid #414a58;border-radius:12px;background:#111820;overflow:hidden}
.or2-phase[data-phase="04"]{grid-column:1/-1}
.or2-phase-head{display:flex;align-items:center;gap:10px;border-bottom:1px solid #35404b;padding:11px 14px;background:linear-gradient(115deg,#252c36,#1b222b)}
.or2-phase-num{display:grid;place-items:center;min-width:30px;height:30px;border-radius:8px;background:#3f2930;color:#ffb9c5;font-size:12px;font-weight:850}
.or2-phase-head h4{font-size:15px!important}
.or2-events{padding:3px 12px 10px}
.or2-event{position:relative;display:grid;gap:5px;padding:12px 0 12px 15px;border-left:1px solid #495465;margin-left:4px}
.or2-event:before{content:'';position:absolute;top:17px;left:-4px;width:7px;height:7px;border-radius:50%;background:#879bb2;box-shadow:0 0 0 3px #111820}
.or2-event[data-state="Implemented"]:before{background:#86d7a3}.or2-event[data-state="In progress"]:before{background:#efc673}
.or2-event-top{display:flex;align-items:center;justify-content:space-between;gap:7px;flex-wrap:wrap}
.or2-event time,.or2-id{font-size:11px;font-weight:700;color:#acbdcf;font-variant-numeric:tabular-nums}
.or2-event strong{font-size:14px;line-height:1.35}.or2-event p{font-size:12px;line-height:1.45;color:var(--or2-muted)!important;overflow-wrap:anywhere}
.or2-pill{display:inline-flex;width:max-content;max-width:100%;white-space:normal;border:1px solid currentColor;border-radius:20px;padding:3px 8px;font-size:10px;font-weight:800;letter-spacing:.02em;line-height:1.15;color:#bac6d5;background:#222b37}
.or2-pill.implemented{color:#a0e6b8;background:#173328}.or2-pill.active{color:#ffda8c;background:#382c18}.or2-pill.review{color:#ffb3bd;background:#3a202a}
.or2-phase[data-phase="04"] .or2-events{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px}
.or2-module-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.or2-module{min-width:0;overflow:hidden;border:1px solid #424e5d;background:#131b24;border-radius:10px}
.or2-module summary{display:flex;align-items:flex-start;gap:9px;list-style:none;min-height:81px;padding:15px;cursor:pointer}.or2-module summary::-webkit-details-marker{display:none}.or2-module summary:after{content:'+';color:var(--or2-gold);font-size:22px;margin-left:auto;line-height:1}
.or2-module[open] summary:after{content:'−'}.or2-module summary:focus-visible,.or2-board button:focus-visible,.or2-board a:focus-visible{outline:2px solid var(--or2-gold);outline-offset:2px}
.or2-module summary strong{display:block;line-height:1.3;margin-bottom:6px;font-size:14px}.or2-module summary small{display:block;color:var(--or2-muted);line-height:1.45;font-size:12px}
.or2-module-index{min-width:26px;text-align:center;color:var(--or2-gold);background:#31343d;border-radius:6px;padding:4px;font-weight:800;font-size:11px}
.or2-module dl{margin:0;padding:0 14px 14px;border-top:1px solid #35404b}.or2-module dt{color:#ebc77b;font-size:11px;font-weight:800;margin-top:9px}.or2-module dd{color:var(--or2-muted);margin:3px 0 8px;line-height:1.5;font-size:12px}
.or2-controls{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.or2-controls input,.or2-controls select{min-height:42px;padding:9px 12px;background:#0e141d;border:1px solid #4c5869;border-radius:8px;color:#eef2f8}.or2-controls input{flex:1;min-width:180px}.or2-controls select{min-width:150px}
.or2-tasks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.or2-task{min-width:0;background:#121a23;border:1px solid #3b4654;border-radius:10px;padding:12px;display:grid;gap:7px}.or2-task-top{display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap}.or2-task strong{font-size:14px;line-height:1.35}.or2-task p{font-size:12px;line-height:1.45;color:var(--or2-muted)!important}.or2-task details{font-size:12px;color:#d2dae6;line-height:1.45}.or2-task summary{cursor:pointer;color:#dfc17c;min-height:28px;line-height:28px}.or2-task .or2-id{color:#a5bad0}
.or2-decisions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.or2-decision{padding:12px;border:1px solid #3b4654;border-radius:9px;background:#121a23}.or2-decision strong{font-size:13px}.or2-decision p{font-size:12px;line-height:1.45;color:var(--or2-muted)!important;margin-top:5px!important}
.or2-checks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.or2-check{padding:12px;background:#131b24;border:1px solid #35414e;border-radius:9px}.or2-check strong{display:block;margin-bottom:5px;color:#f0d38f}.or2-check p{font-size:12px;line-height:1.4;color:var(--or2-muted)!important}
@media(max-width:1080px){.or2-module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){.or2-hero{grid-template-columns:1fr;gap:13px}.or2-gate{min-width:0}.or2-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.or2-timeline,.or2-phase[data-phase="04"] .or2-events,.or2-tasks,.or2-decisions,.or2-checks{grid-template-columns:1fr}.or2-link{min-height:44px}.or2-module summary{min-height:76px}.or2-section{margin:12px 0}}
@media(max-width:460px){.or2-module-grid{grid-template-columns:1fr}.or2-controls input,.or2-controls select{min-width:0;width:100%}.or2-controls{display:grid}.or2-metric{padding:11px}.or2-toolbar{gap:5px}.or2-link{flex:1 1 44%;justify-content:center}}
`;
const taskCard=row=>'<article class="or2-task"><div class="or2-task-top"><span class="or2-id">'+esc(row[0])+' • '+esc(row[1])+'</span>'+pill(row[4])+'</div><strong>'+esc(row[2])+'</strong><p>'+esc(row[3])+'</p>'+(row[5]?'<details><summary>Evidence and next action</summary><p>'+esc(row[5])+'</p></details>':'')+'</article>';
const taskList=(status,search)=>filterTasks(status,search).map(taskCard).join('')||'<p class="or2-note" role="status">No matching work items.</p>';
const phaseMarkup=()=>{
 const phases=new Map();
 for(const row of roadmap.timeline){if(!phases.has(row[0]))phases.set(row[0],[]);phases.get(row[0]).push(row)}
 return [...phases].map(([phase,rows])=>{const [num,name]=phase.split(' · ');return '<section class="or2-phase" data-phase="'+esc(num)+'"><div class="or2-phase-head"><span class="or2-phase-num">'+esc(num)+'</span><h4>'+esc(name)+'</h4></div><div class="or2-events">'+rows.map(row=>'<article class="or2-event" data-state="'+esc(row[4])+'"><div class="or2-event-top"><time>'+esc(row[1])+'</time>'+pill(row[4])+'</div><strong>'+esc(row[2])+'</strong><span class="or2-id">'+esc(row[3])+'</span><p>'+esc(row[5])+'</p></article>').join('')+'</div></section>'}).join('');
};
const moduleMarkup=()=>roadmap.requirements.map(row=>'<details class="or2-module"><summary><span class="or2-module-index">'+esc(row[0]==='Global'?'CC':row[0])+'</span><span><strong>'+esc(row[1])+'</strong><small>'+esc(row[2])+'</small></span></summary><dl>'+[['First open',row[3]],['On demand',row[4]],['Caching',row[5]],['Acceptance',row[6]],['Requirement status',row[7]]].map(([label,value])=>'<dt>'+label+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl></details>').join('');
const metric=(value,label)=>'<div class="or2-metric"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>';
const checks=[['Desktop','Full-width dashboards, keyboard access, route persistence.'],['iPhone · Safari','Readable gauges and cards, tap targets, portrait / landscape, refresh and same-section restoration.'],['Android · Chrome','Responsive layout, touch navigation, orientation changes, refresh and duplicate-read checks.']];
function readiness(c){
 const done=c.Implemented||0, pct=(done*100/c.total).toFixed(1);
 const groups=[['FND','Foundation'],['MOD','Modules'],['ADM','Administration'],['REL','Release']];
 const tiles=groups.map(([key,label])=>{
   const tasks=roadmap.work.filter(r=>r[0].startsWith(key+'-')), n=tasks.filter(r=>r[4]==='Implemented').length;
   return '<button type="button" class="or2-slice" data-scope="'+key+'" aria-label="Review '+label+' tasks">'+label+'<b>'+n+' / '+tasks.length+'</b><progress aria-label="'+label+'" value="'+n+'" max="'+tasks.length+'"></progress></button>';
 }).join('');
 return '<section aria-label="Launch readiness"><div class="or2-hero"><div><div class="or2-eyebrow">ONEROAD 2.0 · '+esc(roadmap.asOf)+'</div><h3>Launch Readiness</h3><p>'+done+' of '+c.total+' tasks verified · '+(c.total-done)+' remaining</p><progress style="width:100%;accent-color:#64dfad" aria-label="Verified tasks" max="'+c.total+'" value="'+done+'"></progress></div><div class="or2-gate"><strong style="font-size:36px">'+pct+'%</strong><small>'+(done===c.total?'Review launch approval':'Launch on hold')+'</small></div></div><div class="or2-metrics">'+tiles+'</div><p class="or2-note">Each verified task counts once. Select a group to review its evidence. Partial work earns no points. Keep 1.0 available until retirement is approved.</p><button type="button" class="or2-link" data-remaining>Review remaining tasks</button></section>';
}
export function roadmapMarkup(){
 const count=summarize();
 return '<style>'+css+'</style><div class="or2-board">'+readiness(count)+'<nav class="or2-toolbar" aria-label="Google working roadmap">'+sources.map(([name,gid])=>link(name,gid)).join('')+'</nav><p class="or2-note">Google Sheets is the working source of truth. This reviewed snapshot is dated '+esc(roadmap.asOf)+'. Changes to the sheet do not automatically publish to the portal.</p><div class="or2-metrics">'+metric(roadmap.requirements.length,'Workstreams')+metric(count.Implemented||0,'Verified')+metric(count['In progress']||0,'In progress')+metric(count.total,'Tracked work items')+'</div><section class="or2-section" aria-label="Firebase usage"><div class="or2-heading"><div><h3>Firebase usage</h3><p>Existing usage gauges · daily working target below 5,000 document reads</p></div></div><div data-road-gauges class="or2-gauges-slot" role="region" aria-label="Firebase usage gauges">Loading existing gauges…</div></section><section class="or2-section"><div class="or2-heading"><div><h3>Project timeline</h3><p>Completed foundation work and the approved order of the remaining milestones.</p></div>'+link('Edit timeline',1712026120)+'</div><div class="or2-timeline">'+phaseMarkup()+'</div></section><section class="or2-section"><div class="or2-heading"><div><h3>Module requirements</h3><p>Open any card for its loading behavior and acceptance criteria.</p></div>'+link('Edit requirements',558281199)+'</div><div class="or2-module-grid">'+moduleMarkup()+'</div></section><section class="or2-section"><div class="or2-heading"><div><h3>Release gates</h3><p>Actual-device tests and measured read verification are still pending. No production module release until all gates pass.</p></div>'+pill('Planned')+'</div><div class="or2-checks">'+checks.map(([title,body])=>'<div class="or2-check"><strong>'+esc(title)+'</strong><p>'+esc(body)+'</p></div>').join('')+'</div></section><section class="or2-section"><div class="or2-heading"><div><h3>Work plan</h3><p data-or2-count>'+count.total+' work items</p></div>'+link('Edit work plan',1291658841)+'</div><div class="or2-controls"><input type="search" data-or2-search placeholder="Search task, module or ID…" aria-label="Search work plan"><select data-or2-status aria-label="Filter work plan by status"><option value="all">All statuses</option><option value="remaining">Remaining</option>'+['Implemented','In progress','Planned','Needs clarification'].filter(s=>count[s]).map(s=>'<option>'+esc(s)+'</option>').join('')+'</select></div><div class="or2-tasks" data-or2-tasks>'+taskList('all','')+'</div></section><section class="or2-section"><div class="or2-heading"><div><h3>Design decisions</h3><p>Approved planning rules and launch conditions.</p></div>'+link('Edit decisions',493710890)+'</div><div class="or2-decisions">'+roadmap.decisions.map(([key,direction,scope])=>'<article class="or2-decision"><strong>'+esc(key)+'</strong><p>'+esc(direction)+'</p>'+(scope?'<p>'+esc(scope)+'</p>':'')+'</article>').join('')+'</div></section></div>';
}
export function renderRoadmap(target){
 target.innerHTML=roadmapMarkup();
 const search=target.querySelector('[data-or2-search]'),status=target.querySelector('[data-or2-status]'),items=target.querySelector('[data-or2-tasks]'),count=target.querySelector('[data-or2-count]');
 const update=()=>{const selected=filterTasks(status.value,search.value);items.innerHTML=selected.map(taskCard).join('')||'<p class="or2-note" role="status">No matching work items.</p>';count.textContent=selected.length+' of '+roadmap.work.length+' work items'};
 search.addEventListener('input',update);status.addEventListener('change',update);
 for(const button of target.querySelectorAll?.('[data-scope],[data-remaining]')||[]){
  button.addEventListener('click',()=>{search.value=button.dataset.scope?button.dataset.scope+'-':'';status.value=button.dataset.scope?'all':'remaining';update();search.focus();search.scrollIntoView({block:'center'});});
 }
 return target.querySelector('[data-road-gauges]');
}
