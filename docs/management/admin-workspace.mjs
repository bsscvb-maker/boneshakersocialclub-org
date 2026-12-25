import {classify,activationSummary,mountAudit} from './members-audit.mjs?v=20261225-admin-workspace';
import {readPortalSession} from './management-session.mjs';
const OWNER='bsscvb@boneshakerssocialclub.com';
const API='https://script.google.com/macros/s/AKfycbxC4Bi2YvRNid9UFk_nkUzVt86ZOQ-00R2mX2rCTNMdR4zqvcCkeEBxz-diog9rlHw/exec';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections=[['overview','◉','Overview'],['activation','✓','Membership Activation'],['profiles','▤','Profile Requests'],['activity','≡','Activity & Diagnostics'],['security','⚿','Access & Security'],['systems','▣','Systems & Connections'],['club','▦','Club Admin Tools'],['analytics','▥','Website Analytics']];
const css=`
#sidebar .admin-side-nav{display:none}
#sidebar.admin-mode .admin-side-nav{display:flex;flex-direction:column;gap:4px}
#sidebar.admin-mode>nav:not(.admin-side-nav),#sidebar.admin-mode>.nav-label{display:none!important}
#sidebar.admin-mode .admin-side-nav button[data-admin-section=back]{margin-bottom:12px;border:1px solid #817477;background:#252125;color:#fff;font-size:13px}
#sidebar.admin-mode .admin-side-nav button[aria-current=page]{background:#a6192e;color:white;border-color:#dc5467}
#adminWorkspace.admin-shell .admin-overview{display:none!important}
#adminWorkspace.admin-shell .admin-grid:has(>.admin-card:not(.admin-area-hidden)){margin-top:14px}
#adminWorkspace.admin-shell .admin-grid:not(:has(>.admin-card:not(.admin-area-hidden))),#adminWorkspace.admin-shell .admin-area-hidden{display:none!important}
#adminWorkspace.admin-shell #portalAccessControls.admin-area-hidden{display:none!important}
#adminCommandCenter{min-width:0;width:100%;font-size:14px}
#adminCommandCenter .ac-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}
#adminCommandCenter h2{font-size:25px;line-height:1.18;margin:0;color:inherit}
#adminCommandCenter h3{font-size:17px;margin:0}
#adminCommandCenter p{margin:7px 0}
#adminCommandCenter .ac-muted{color:#bcbec4;font-size:13px;line-height:1.45}
#adminCommandCenter .ac-button,#adminCommandCenter .ac-row button,#adminCommandCenter .ac-mobile button{border:1px solid #66616a;background:#27252a;color:#fff;border-radius:7px;padding:9px 12px;font-weight:650;cursor:pointer}
#adminCommandCenter .ac-primary{background:#a6192e;border-color:#d76073}
#adminCommandCenter .ac-button:focus-visible,#adminCommandCenter button:focus-visible{outline:2px solid #e995a0;outline-offset:2px}
#adminCommandCenter .ac-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 0}
#adminCommandCenter .ac-metric{border:1px solid #414149;border-radius:10px;background:#1a1b1f;padding:15px;text-align:left;color:#f2f2f4;cursor:pointer;min-width:0}
#adminCommandCenter .ac-metric strong{display:block;font-size:34px;line-height:1.12;margin:6px 0}
#adminCommandCenter .ac-metric[data-tone=green] strong{color:#91dda4}
#adminCommandCenter .ac-metric[data-tone=amber] strong{color:#ffcf80}
#adminCommandCenter .ac-metric[data-tone=red] strong{color:#ffa5ab}
#adminCommandCenter .ac-metric small{color:#bdbdc5;font-size:12px}
#adminCommandCenter .ac-panel{border:1px solid #414149;border-radius:10px;background:#1a1b1f;padding:16px;margin:14px 0;min-width:0;color:#f2f2f4}
#adminCommandCenter .ac-progress{height:9px;width:100%;accent-color:#61c37e;margin:9px 0 2px}
#adminCommandCenter .ac-head{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
#adminCommandCenter .ac-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}
#adminCommandCenter input,#adminCommandCenter select{background:#101115;color:#fff;border:1px solid #56565e;border-radius:6px;padding:9px;font-size:14px;max-width:100%}
#adminCommandCenter .ac-filters input{flex:1;min-width:160px}
#adminCommandCenter .ac-list{max-height:440px;overflow:auto;overscroll-behavior:contain}
#adminCommandCenter .ac-row{display:grid;grid-template-columns:minmax(125px,1fr) minmax(130px,1.2fr) auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid #37373f}
#adminCommandCenter .ac-row strong{overflow-wrap:anywhere}
#adminCommandCenter .ac-status{font-size:13px;color:#ffd38c}
#adminCommandCenter .ac-status.ac-verified{color:#a0e5ad}
#adminCommandCenter .ac-row button{font-size:12px;padding:6px 9px}
#adminCommandCenter .ac-actions{display:flex;gap:7px;flex-wrap:wrap}
#adminCommandCenter .ac-empty{padding:18px 0;color:#c3c3ca}
#adminCommandCenter .ac-mobile{display:none}
#adminCommandCenter .ac-frame{width:100%;border:0;min-height:680px;background:#090a0c;border-radius:9px}
#adminCommandCenter .ac-alert{color:#ffd38c}
#adminCommandCenter [hidden]{display:none!important}
@media(max-width:930px){#adminCommandCenter .ac-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){#adminCommandCenter .ac-mobile{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px}#adminCommandCenter .ac-mobile button[aria-current=page]{background:#a6192e;border-color:#d76073}#adminCommandCenter .ac-row{grid-template-columns:1fr;gap:6px}#adminCommandCenter .ac-metric{padding:12px}#adminCommandCenter .ac-metric strong{font-size:27px}}
`;
export function installAdminWorkspace({isOwner,getToken,openModule,getCurrentModule}){
 if(window.BSSCAdminWorkspace)return;
 const style=document.createElement('style');style.id='bssc-admin-workspace-style';style.textContent=css;document.head.append(style);
 let section='overview',filter='followup',member='',initialView='',active=false,epoch=0,cache=null,pending=null,token='',host=null,side=null,frameObserver=null,route=new URL(location.href).searchParams.get('adminSection'),queued=false;
 if(!sections.some(s=>s[0]===route))route=null;
 const $=id=>document.getElementById(id),workspace=()=>$('adminWorkspace');
 const owner=()=>{try{return !!getToken()&&isOwner()&&readPortalSession()?.accessToken===getToken()}catch{return false}};
 const live=()=>active&&owner()&&workspace()?.classList.contains('active')&&getCurrentModule()==='admin'&&host?.isConnected;
 const buttons=()=>'<button type="button" data-admin-section="back">← Management Portal</button>'+sections.map(([k,icon,label])=>'<button type="button" data-admin-section="'+k+'" aria-current="'+(section===k?'page':'false')+'"><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+label+'</button>').join('');
 function clearHost(){frameObserver?.disconnect();frameObserver=null;if(host)host.replaceChildren()}
 function setGroups(w){
   const groupFor=card=>{if(card.id==='membershipDataTools')return 'club';const h=card.querySelector('h2')?.textContent.trim()||'';if(/Audit & Diagnostics|Profile Change Requests|Website Analytics/.test(h))return 'legacy';if(/Access & Security/.test(h))return 'security';if(/BOD Nomination/.test(h))return 'club';return 'systems';};
   w.querySelectorAll('.admin-grid > .admin-card').forEach(card=>card.classList.toggle('admin-area-hidden',groupFor(card)!==section));
   w.querySelector('#portalAccessControls')?.classList.toggle('admin-area-hidden',section!=='security');
 }
 function release(){if(!active&&!host)return;active=false;epoch++;cache=null;pending=null;token='';clearHost();host?.remove();host=null;side?.remove();side=null;const w=workspace();w?.classList.remove('admin-shell');w?.querySelectorAll('.admin-area-hidden').forEach(el=>el.classList.remove('admin-area-hidden'));$('sidebar')?.classList.remove('admin-mode');const label=$('sidebar')?.querySelector('.brand-wordmark span');if(label?.textContent==='Administration')label.textContent='Management Portal';section='overview';filter='followup';member='';initialView='';}
 async function report(force=false){
   const t=getToken(),g=epoch;if(!live()||t!==token)throw Error('Authorization required');
   if(!force&&cache)return cache;if(pending)return pending;
   const request=(async()=>{const response=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({operation:'managementAuditReport',managementAccessToken:t}),redirect:'follow',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});const r=await response.json();if(!live()||g!==epoch||getToken()!==t||!response.ok||r.ok!==true||r.data?.reviewerEmail!==OWNER||!Array.isArray(r.data.roster)||!Array.isArray(r.data.events))throw Error('Private report unavailable');cache=r.data;return cache})();
   pending=request;try{return await request}finally{if(pending===request)pending=null}
 }
 const date=v=>{const d=new Date(v);return Number.isNaN(+d)?'Unknown time':d.toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET'};
 function head(title,description,refresh=false){return '<div class="ac-mobile">'+buttons()+'</div><div class="ac-top"><div><h2>'+esc(title)+'</h2>'+(description?'<p class="ac-muted">'+esc(description)+'</p>':'')+'</div>'+(refresh?'<button class="ac-button" data-admin-refresh>Refresh</button>':'')+'</div><div id="adminCenterBody"></div>'}
 function syncNav(){for(const n of document.querySelectorAll('#sidebar .admin-side-nav [data-admin-section],#adminCommandCenter .ac-mobile [data-admin-section]'))n.setAttribute('aria-current',n.dataset.adminSection===section?'page':'false')}
 function metric(value,label,tone,action){return '<button class="ac-metric" data-admin-metric="'+action+'" data-tone="'+tone+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></button>'}
 function drawReport(data,target){
   const all=data.events.map(classify),s=activationSummary(data.roster,all),remaining=s.total-s.authorized,pct=s.total?Math.round(100*s.authorized/s.total):0;
   const cutoff=new Date((data.today||new Date().toISOString().slice(0,10))+'T12:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-6);const min=Number.isNaN(+cutoff)?'':cutoff.toISOString().slice(0,10);const errors=all.filter(r=>r.severity==='Error'&&r.day>=min);
   target.innerHTML='<div class="ac-metrics">'+metric(s.total,'Active roster','neutral','all')+metric(s.authorized,'Verified access','green','verified')+metric(remaining,'Needs follow-up',remaining?'amber':'green','followup')+metric(errors.length,'Recorded errors · 7 days',errors.length?'red':'neutral','errors')+'</div><div class="ac-panel"><div class="ac-head"><h3>'+pct+'% of active members have recorded access</h3><span class="ac-muted">'+s.authorized+' of '+s.total+'</span></div><progress class="ac-progress" max="'+Math.max(1,s.total)+'" value="'+s.authorized+'" aria-label="Verified member access"></progress><p class="ac-muted">Recorded sign-ins since the journal began; not an email-delivery or account-provisioning check. '+(data.truncated?'Older activity may be outside the report.':'')+'</p></div><section class="ac-panel"><div class="ac-head"><h3 id="acListHeading">Member follow-up</h3><button class="ac-button ac-primary" data-admin-copy="group">Copy GroupMe reminder</button></div><div class="ac-filters"><select id="acFilter" aria-label="Member status"><option value="followup">Needs follow-up</option><option value="all">All active members</option><option value="verified">Verified access</option><option value="reset">Reset requested</option></select><input id="acSearch" type="search" placeholder="Find member…" aria-label="Find member"></div><p class="ac-muted" id="acCount"></p><div id="acRows" class="ac-list"></div><p class="ac-muted" role="status" id="acCopyStatus"></p></section>'+(section==='overview'&&errors.length?'<div class="ac-panel"><div class="ac-head"><h3>Recent recorded errors</h3><button class="ac-button" data-admin-metric="errors">View diagnostics</button></div>'+errors.slice(0,3).map(r=>'<div class="ac-row"><strong>'+esc(r.member)+'</strong><span>'+esc(r.summary)+'<br><small class="ac-muted">'+esc(r.next)+'</small></span><span class="ac-muted">'+esc(date(r.at))+'</span></div>').join('')+'</div>':'');
   const sel=target.querySelector('#acFilter'),search=target.querySelector('#acSearch');sel.value=filter;
   function list(){filter=sel.value;const q=search.value.toLowerCase().trim(),rows=s.members.filter(m=>(filter==='all'||filter==='followup'&&!m.authorized||filter==='verified'&&m.authorized||filter==='reset'&&m.resetRequests)&&m.name.toLowerCase().includes(q));target.querySelector('#acListHeading').textContent=filter==='followup'?'Members to follow up with':filter==='verified'?'Members with verified access':filter==='reset'?'Recorded reset requests':'All active members';target.querySelector('#acCount').textContent=rows.length+' member'+(rows.length===1?'':'s');target.querySelector('#acRows').innerHTML=rows.map(m=>'<div class="ac-row"><strong>'+esc(m.name)+'</strong><span class="ac-status '+(m.authorized?'ac-verified':'')+'">'+(m.authorized?'Verified · '+esc(date(m.latest)):m.resetRequests?'Reset requested · delivery not confirmed':'No verified session recorded')+'</span><div class="ac-actions">'+(!m.authorized?'<button data-admin-copy="individual" data-admin-member="'+esc(m.name)+'">Copy reminder</button>':'')+'<button data-admin-details="'+esc(m.name)+'">Activity</button></div></div>').join('')||'<p class="ac-empty">No matching members.</p>'}
   sel.onchange=list;search.oninput=list;list();
 }
 async function render(force=false){
   if(!live())return;clearHost();const g=epoch,k=section;
   const titles={overview:['Administration','Your priority actions and membership rollout.'],activation:['Membership Activation','Track verified access and follow up with members.'],profiles:['Profile Requests','Review pending roster corrections.'],activity:['Activity & Diagnostics','Detailed records when you need to investigate.'],security:['Access & Security','Manage existing portal permissions.'],systems:['Systems & Connections','Source workbooks, status and monitoring.'],club:['Club Admin Tools','Membership source records and club administration.'],analytics:['Website Analytics','Website traffic and activity.']};
   host.innerHTML=head(...titles[k],k==='overview'||k==='activation');syncNav();setGroups(workspace());const target=host.querySelector('#adminCenterBody'),current=()=>live()&&g===epoch&&section===k&&target.isConnected;
   if(k==='overview'||k==='activation'){target.innerHTML='<div class="ac-panel" role="status">Loading live member activity…</div>';try{const d=await report(force);if(current())drawReport(d,target)}catch{if(current())target.innerHTML='<div class="ac-panel ac-alert" role="status">The private report is unavailable. Refresh to retry. No member status has been assumed.</div>'}return}
   if(k==='activity'){target.className='ac-panel';let first=true;await mountAudit(target,()=>{const force=!first;first=false;return report(force)},current,{includeActivation:false,initialMember:member,initialView:initialView||'errors'});return}
   if(k==='profiles'){const f=document.createElement('iframe');f.className='ac-frame';f.title='Profile change request review';f.src='./profile-requests.html?embedded=1';target.append(f);f.onload=()=>{if(!current())return;try{const doc=f.contentDocument;const s=doc.createElement('style');s.textContent='header,main>h1,main>h1+p,#signout{display:none!important}main{margin:0 auto;padding:0 4px 20px;max-width:none}body{background:transparent}';doc.head.append(s);const resize=()=>{if(current())f.style.height=Math.max(680,doc.body.scrollHeight+20)+'px'};frameObserver=new ResizeObserver(resize);frameObserver.observe(doc.body);resize()}catch{}};return}
   if(k==='analytics'){if(window.BSSCWebsiteAnalytics?.render)window.BSSCWebsiteAnalytics.render(target);else target.textContent='Website analytics unavailable. Refresh the portal to retry.'}
 }
 function select(k,opts={}){if(!live()||!sections.some(s=>s[0]===k))return;section=k;member=opts.member||'';initialView=opts.initialView||'';if(opts.filter)filter=opts.filter;render()}
 function sync(){
   const w=workspace(),sidebar=$('sidebar');if(!w||!sidebar)return;
   const allowed=owner();
   if(route&&allowed&&!active){const k=route;route=null;Promise.resolve(openModule('admin')).then(()=>{sync();if(live())select(k)}).catch(()=>{});return}
   if(!allowed||!w.classList.contains('active')||getCurrentModule()!=='admin'){release();return}
   if(active&&token!==getToken())release();
   if(!active||!host?.isConnected||!side?.isConnected){if(active)release();active=true;token=getToken();epoch++;w.classList.add('admin-shell');sidebar.classList.add('admin-mode');const label=sidebar.querySelector('.brand-wordmark span');if(label)label.textContent='Administration';side=document.createElement('nav');side.className='nav admin-side-nav';side.setAttribute('aria-label','Administration sections');side.innerHTML=buttons();sidebar.insertBefore(side,sidebar.querySelector('nav'));host=document.createElement('div');host.id='adminCommandCenter';w.prepend(host);render()}else setGroups(w);
 }
 function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;sync()})}
 document.addEventListener('click',async event=>{
   const b=event.target.closest('[data-admin-section],[data-admin-metric],[data-admin-refresh],[data-admin-details],[data-admin-copy]');if(!b||(!b.closest('#adminCommandCenter')&&!b.closest('.admin-side-nav'))||!live())return;
   event.preventDefault();
   if(b.dataset.adminSection==='back'){await openModule('home');schedule();return}
   if(b.dataset.adminSection){select(b.dataset.adminSection);return}
   if(b.hasAttribute('data-admin-refresh')){render(true);return}
   if(b.dataset.adminMetric==='errors'){select('activity',{initialView:'errors'});return}
   if(b.dataset.adminMetric){select('activation',{filter:b.dataset.adminMetric});return}
   if(b.hasAttribute('data-admin-details')){select('activity',{member:b.dataset.adminDetails});return}
   if(b.dataset.adminCopy){const status=host.querySelector('#acCopyStatus');const text=b.dataset.adminCopy==='group'?'BSSC Members: Please open our Members Only portal using the official club website and sign in. If you need to set your password, choose Forgot Password and check your inbox and spam folder. If you have trouble, message me directly in GroupMe so I can help.':('Hi '+b.dataset.adminMember+', I am checking Members Only access before January 1. Please visit the official club website, open Members Only and sign in. If needed, choose Forgot Password and check your spam folder. Let me know in GroupMe if you need help.');try{await navigator.clipboard.writeText(text);if(status?.isConnected)status.textContent='Reminder copied. Nothing was sent.'}catch{if(status?.isConnected){status.textContent='Clipboard unavailable. Select and copy this reminder: '+text}}}
 });
 new MutationObserver(schedule).observe($('detail'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 new MutationObserver(schedule).observe($('authGate'),{attributes:true,attributeFilter:['class']});
 window.addEventListener('portalviewrestored',schedule);window.addEventListener('storage',schedule);
 const previous=window.bsscSyncOneRoadNavigation;if(typeof previous==='function')window.bsscSyncOneRoadNavigation=function(...args){const r=previous.apply(this,args);schedule();return r};
 window.BSSCAdminWorkspace={select,sync:schedule};schedule();
}
