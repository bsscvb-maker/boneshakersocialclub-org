import {classify,activationSummary,mountAudit} from './members-audit.mjs?v=20261225-admin-workspace';
import {readPortalSession} from './management-session.mjs';
const OWNER='bsscvb@boneshakerssocialclub.com';
const API='https://script.google.com/macros/s/AKfycbxC4Bi2YvRNid9UFk_nkUzVt86ZOQ-00R2mX2rCTNMdR4zqvcCkeEBxz-diog9rlHw/exec';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections=[['overview','⌂',"Todd's Command Center"],['road2','↗','BSSC ONERoad 2.0'],['road1','◷','BSSC ONERoad 1.0'],['activation','✓','Members Only sign-ins'],['profiles','▤','Profile Requests'],['activity','≡','Activity & Diagnostics'],['security','⚿','Access & Security'],['systems','▣','Systems & Connections'],['health','◈','Integration Health'],['integrations','⇄','API & Integrations Manager'],['leadership','◇','Leadership Readiness'],['club','▦','Club Admin Tools'],['analytics','▥','Website Analytics'],['visitors','◎','Visitor Intelligence'],['firebase','▥','Firebase Analytics'],['groupme','▥','GroupMe Analytics']];
const css=`
#sidebar .admin-side-nav{display:none}
#sidebar.admin-mode .admin-side-nav{display:flex;flex-direction:column;gap:4px}
#sidebar.admin-mode>nav:not(.admin-side-nav),#sidebar.admin-mode>.nav-label{display:none!important}
#sidebar.admin-mode .admin-side-nav button[data-admin-section=back]{margin-bottom:12px;border:1px solid #817477;background:#252125;color:#fff;font-size:13px}
#sidebar.admin-mode .admin-side-nav button:not([data-admin-section=back]):not([data-admin-section=overview]){display:none!important}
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

#adminWorkspace.admin-shell{background:#0e1116;border-radius:13px;padding:10px;box-sizing:border-box}
#adminCommandCenter{box-sizing:border-box;color:#eff2f6;background:linear-gradient(160deg,#1a1e25,#0d1014 70%);border:1px solid #343944;border-radius:14px;padding:clamp(10px,1.4vw,18px)}
#adminCommandCenter .ac-top h2{color:#eff2f6!important}#adminCommandCenter .ac-top p{color:#c4cbd5!important}#adminCommandCenter .ex-hero,#adminCommandCenter .ex-card{min-width:0;color:#eff2f6;border:1px solid #42464f;border-radius:14px;background:radial-gradient(ellipse at 50% 0,#272d36 0,transparent 64%),repeating-linear-gradient(135deg,#ffffff04 0 1px,transparent 1px 5px),#101216;box-shadow:inset 0 1px #ffffff10,0 5px 18px #0005;padding:16px}
#adminCommandCenter .ex-hero{border-top:2px solid #d03b50;margin-bottom:14px}#adminCommandCenter .ex-hero h3{font-size:18px}#adminCommandCenter .ex-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}#adminCommandCenter .ex-card h3{margin:0 0 8px}#adminCommandCenter .ex-card p{overflow-wrap:anywhere}#adminCommandCenter .ex-card button{min-height:44px;text-align:left}#adminCommandCenter .ex-gauges{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0 0}#adminCommandCenter .ex-gauge{min-width:0;display:flex;flex-direction:column;align-items:center;gap:9px;border:1px solid #4b505b;background:#11151b;border-radius:12px;padding:12px;color:#eef1f5;text-align:center;cursor:pointer;min-height:44px}#adminCommandCenter .ex-ring{width:clamp(72px,11vw,110px);max-width:100%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--ex-color) calc(var(--ex-pct)*1%),#353943 0);box-shadow:0 0 16px color-mix(in srgb,var(--ex-color),transparent 75%);padding:7px}#adminCommandCenter .ex-ring strong{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:radial-gradient(#252b32,#0c0f13);font-size:clamp(20px,3vw,31px);color:var(--ex-color);font-variant-numeric:tabular-nums;line-height:1}#adminCommandCenter .ex-gauge small{font-size:12px;color:#c7ccd5;line-height:1.25}#adminCommandCenter .ex-state{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;border:1px solid currentColor;padding:4px 8px;border-radius:20px;color:#c5cbd5;max-width:100%;overflow-wrap:anywhere}#adminCommandCenter .ex-state[data-tone=green]{color:#8ee1a7}#adminCommandCenter .ex-state[data-tone=amber]{color:#ffd08a}#adminCommandCenter .ex-state[data-tone=red]{color:#ff9ba8}#adminCommandCenter .ex-item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid #373c46;min-width:0}#adminCommandCenter .ex-item:last-child{border:0}#adminCommandCenter .ex-item>div{min-width:0;flex:1;overflow-wrap:anywhere}#adminCommandCenter .ex-item small{display:block;margin-top:4px;color:#b8c0ca;line-height:1.4}#adminCommandCenter .ex-link{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#adminCommandCenter .ex-link button{min-height:44px}#adminCommandCenter .ac-mobile-shell{display:none}#adminCommandCenter .ex-card [data-ex-roles]{max-height:390px;overflow:auto}
@media(max-width:760px){#adminCommandCenter .ac-mobile-shell{display:block;border:1px solid #53515b;border-radius:10px;background:#16191f;margin:0 0 14px}#adminCommandCenter .ac-mobile-shell summary{padding:13px 12px;cursor:pointer;font-weight:700;min-height:44px;list-style-position:inside}#adminCommandCenter .ac-mobile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:0 10px 10px;margin:0}#adminCommandCenter .ac-mobile button{white-space:normal;overflow-wrap:anywhere;min-height:44px;text-align:left;padding:8px;font-size:13px}#adminCommandCenter .ac-mobile button[data-admin-section=back]{grid-column:1/-1}#adminCommandCenter .ac-mobile button[aria-current=page]{background:linear-gradient(#a82435,#580e19);border-color:#df5366}#adminCommandCenter .ex-grid{grid-template-columns:1fr;gap:10px}#adminCommandCenter .ex-card,#adminCommandCenter .ex-hero{padding:12px}#adminCommandCenter .ex-gauges{gap:6px}#adminCommandCenter .ex-gauge{padding:8px 4px;gap:6px}#adminCommandCenter .ex-gauge small{font-size:11px}#adminCommandCenter .ex-ring{width:min(100%,76px);padding:5px}#adminCommandCenter .ex-ring strong{font-size:20px}#adminCommandCenter .ex-item{flex-wrap:wrap;gap:7px}#adminCommandCenter .ex-item>div{flex-basis:65%}#adminCommandCenter .ex-link button{flex:1 1 42%;font-size:13px}}
@media(max-width:350px){#adminCommandCenter .ex-gauges{grid-template-columns:1fr}#adminCommandCenter .ex-gauge{flex-direction:row;justify-content:flex-start;padding:8px 12px}#adminCommandCenter .ex-ring{width:64px;flex-shrink:0}}
#adminCommandCenter .ac-command-hero{border-top:3px solid #d03b50;background:radial-gradient(ellipse at 85% 0,#34313a 0,transparent 55%),linear-gradient(145deg,#20252e,#111419)}
#adminCommandCenter .ac-command-hero h3{font-size:20px}
#adminCommandCenter .ac-folder{min-width:0;align-self:start}
#adminCommandCenter .ac-folder-summary{list-style:none;width:100%;box-sizing:border-box}
#adminCommandCenter .ac-folder-summary::-webkit-details-marker{display:none}
#adminCommandCenter .ac-folder[open] .ac-folder-summary .ac-resource-arrow{transform:rotate(90deg)}
#adminCommandCenter .ac-folder-tools{display:grid;gap:8px;margin:8px 0 0;padding-left:8px}
#adminCommandCenter .ac-folder-tools .ac-resource-card{width:100%;min-height:76px;box-sizing:border-box;padding:12px}
#adminCommandCenter .ac-resource-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:12px 0}
#adminCommandCenter .ac-resource-card{display:grid;grid-template-columns:44px minmax(0,1fr) 14px;align-items:center;gap:12px;text-align:left;color:#eef1f5;border:1px solid #454c58;border-radius:12px;background:radial-gradient(ellipse at 20% 0,#292e38,transparent 72%),linear-gradient(145deg,#1d232c,#11151b);padding:16px;min-height:100px;min-width:0;cursor:pointer;box-shadow:inset 0 1px #ffffff0d,0 4px 12px #0004;font-family:inherit;white-space:normal;text-transform:none}
#adminCommandCenter .ac-resource-card:hover{border-color:#d15b6e;background:linear-gradient(145deg,#34262b,#191c22)}
#adminCommandCenter .ac-resource-card[data-admin-section=road2]{border-color:#d9b065}
#adminCommandCenter .ac-resource-icon{display:grid;place-items:center;width:44px;height:44px;border:1px solid #52545d;border-radius:11px;color:#eac475;background:linear-gradient(#343942,#1c2026);font-size:24px}
#adminCommandCenter .ac-resource-card strong{display:block;line-height:1.3;font-size:15px;overflow-wrap:anywhere}
#adminCommandCenter .ac-resource-card small{display:block;color:#bac2cd;font-size:12px;font-weight:400;line-height:1.4;margin-top:5px}
#adminCommandCenter .ac-resource-arrow{font-size:22px;color:#bfc6d0}
#adminCommandCenter .ac-home-mobile{display:none}
@media(max-width:1150px){#adminCommandCenter .ac-resource-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){#adminCommandCenter .ac-home-mobile{display:inline-flex}}
@media(max-width:560px){#adminCommandCenter .ac-resource-grid{grid-template-columns:1fr;gap:8px}#adminCommandCenter .ac-resource-card{min-height:82px;padding:12px}}

/* Owner overview only. Size the grid to the available workspace beside the sidebar. */
#adminCommandCenter .cc-deck{container:deck / inline-size;color:#f5f6fa}
#adminCommandCenter .cc-deck *{box-sizing:border-box}
#adminCommandCenter .cc-deck .ac-command-hero{padding:15px 18px;background:linear-gradient(110deg,#242932,#13161c);border-radius:15px;border:1px solid #424954;border-left:4px solid #cb334b}
#adminCommandCenter .cc-deck .ex-gauges{margin:0;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))}
#adminCommandCenter .cc-deck .ex-gauge{background:#10131899;border:1px solid #39404b;flex-direction:row;text-align:left;padding:9px 12px;gap:12px}
#adminCommandCenter .cc-deck .ex-ring{width:66px;flex:none;padding:4px;box-shadow:none}
#adminCommandCenter .cc-deck .ex-ring strong{font:700 15px system-ui}
#adminCommandCenter .cc-deck .ex-gauge small{font:600 14px/1.3 system-ui;color:#f0f2f5}
#adminCommandCenter .cc-deck .cc-note{margin:10px 0 0;color:#c2c9d4;font-size:13px;line-height:1.45}
#adminCommandCenter .cc-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:21px 0 14px}
#adminCommandCenter .cc-bar h3{font-size:21px;letter-spacing:-.5px}
#adminCommandCenter .cc-bar input{background:#11151c;color:#fff;border:1px solid #535b69;border-radius:9px;font:inherit;font-size:16px;padding:11px 14px;max-width:100%;width:290px}
#adminCommandCenter .cc-bar input::placeholder{color:#b4bdcc}
#adminCommandCenter .cc-deck .ac-resource-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
#adminCommandCenter .cc-deck .ac-folder{align-self:stretch;position:relative;border-radius:16px;overflow:hidden;background:linear-gradient(160deg,#222731,#12161c);border:1px solid #434a57;box-shadow:0 6px 18px #0002}
#adminCommandCenter .cc-tile{position:relative;isolation:isolate;padding:17px 17px 14px;background:radial-gradient(ellipse at right top,#a6192e42,transparent 65%);border-bottom:1px solid #414650}
#adminCommandCenter .cc-tile:before{content:"";position:absolute;inset:0;z-index:-1;background-image:linear-gradient(#fff1 1px,transparent 1px),linear-gradient(90deg,#fff1 1px,transparent 1px);background-size:14px 14px;mask-image:linear-gradient(90deg,transparent 30%,black)}
#adminCommandCenter .cc-tile svg{position:absolute;right:14px;top:12px;width:46px;height:46px;color:#ff8294;filter:drop-shadow(0 0 8px #df314566)}
#adminCommandCenter .cc-tile small{display:flex;align-items:center;gap:8px;color:#ffc1ca;letter-spacing:1.5px;font:700 11px/1.4 monospace}
#adminCommandCenter .cc-tile small:before{content:"";width:22px;height:7px;transform:skew(-25deg);background:repeating-linear-gradient(90deg,#ee455e 0 4px,transparent 4px 7px)}
#adminCommandCenter .cc-tile h4{margin:9px 37px 7px 0;font:700 20px/1.2 system-ui;color:white;letter-spacing:-.55px;overflow-wrap:anywhere}
#adminCommandCenter .cc-tile p{color:#c8cfd9;line-height:1.4;margin:0;min-height:2.8em;font-size:14px}
#adminCommandCenter .cc-deck .ac-folder-tools{padding:5px 10px 9px;gap:0;margin:0}
#adminCommandCenter .cc-deck .ac-resource-card{display:flex;align-items:center;justify-content:space-between;color:#f3f5fa;min-height:46px;border:none;border-bottom:1px solid #ffffff17;background:transparent;border-radius:0;box-shadow:none;margin:0;padding:10px 7px;font:600 14px/1.35 system-ui;transform:none;text-align:left;gap:6px}
#adminCommandCenter .cc-deck .ac-resource-card:last-child{border-bottom:none}
#adminCommandCenter .cc-deck .ac-resource-arrow{color:#ff8597;font-size:18px}
#adminCommandCenter .cc-deck button:hover{background:#98233b44;border-radius:8px}
#adminCommandCenter .cc-deck :focus-visible{outline:2px solid #ff97a6;outline-offset:1px}
#adminCommandCenter .cc-deck [hidden]{display:none!important}
@container deck (max-width:900px){#adminCommandCenter .cc-deck .ac-resource-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container deck (max-width:740px){
 #adminCommandCenter .cc-deck .ex-gauge{flex-direction:column;text-align:center;padding:8px 2px;gap:6px}
 #adminCommandCenter .cc-deck .ex-gauge small{font-size:12px}
 #adminCommandCenter .cc-deck .ex-gauges{gap:4px}
 #adminCommandCenter .cc-deck .ac-command-hero{padding:10px}
}
@container deck (max-width:570px){
 #adminCommandCenter .cc-deck .ac-resource-grid{grid-template-columns:1fr}
 #adminCommandCenter .cc-bar input{width:100%}
 #adminCommandCenter .cc-tile p{min-height:0}
 #adminCommandCenter .cc-deck .ex-ring{width:min(60px,100%)}
}

#adminCommandCenter .fq{background:linear-gradient(115deg,#202834,#11161e);border:1px solid #485361;border-top:3px solid #bf2841;border-radius:14px;margin:0 0 14px;padding:16px;color:#f5f6fa;container-type:inline-size}
#adminCommandCenter .fq-head,#adminCommandCenter .fq-controls{display:flex;align-items:center;flex-wrap:wrap;gap:10px;justify-content:space-between}
#adminCommandCenter .fq-controls{justify-content:flex-start}
#adminCommandCenter .fq a{color:#ffb9c4;text-decoration:underline}
#adminCommandCenter .fq-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0 8px}
#adminCommandCenter .fq-cell{border-radius:12px;background:#10151c;padding:12px;color:#d3dae5;border:1px solid #353f4d}
#adminCommandCenter .fq-cell strong{display:block;color:#fff;font:750 clamp(20px,4cqw,34px)/1.35 system-ui;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#adminCommandCenter .fq meter{display:block;width:100%;height:18px;accent-color:#89dfbd}
#adminCommandCenter .fq [hidden]{display:none!important}
#adminCommandCenter .fq p{font-size:13px;line-height:1.45;color:#d6dce5}
#adminCommandCenter .fq summary{cursor:pointer;color:#ffc1cb;padding:10px 0}
#adminCommandCenter .fq input{font:16px system-ui;color:#fff;background:#11161c;border:1px solid #8792a2;border-radius:6px;padding:9px;max-width:100%;box-sizing:border-box}
#adminCommandCenter .fq button{min-height:42px}
#adminCommandCenter .fq [data-fq-alert]{color:#ffcf97}
@container(max-width:420px){#adminCommandCenter .fq-grid{gap:6px}#adminCommandCenter .fq-cell{padding:8px;font-size:12px}}

`;
export function installAdminWorkspace({getGaugeOptions,isOwner,getToken,openModule,getCurrentModule,getAccessAudit,refreshSystems}){
 if(window.BSSCAdminWorkspace)return;
 const style=document.createElement('style');style.id='bssc-admin-workspace-style';style.textContent=css;document.head.append(style);
 let section='overview',filter='followup',member='',initialView='',active=false,epoch=0,cache=null,pending=null,token='',host=null,side=null,frameObserver=null,route=location.hash.startsWith('#administration/')?location.hash.split('/')[1]:new URL(location.href).searchParams.get('adminSection'),queued=false;
 if(!sections.some(s=>s[0]===route))route=null;
 const $=id=>document.getElementById(id),workspace=()=>$('adminWorkspace');
 const owner=()=>{try{return !!getToken()&&isOwner()&&readPortalSession()?.accessToken===getToken()}catch{return false}};
 const live=()=>active&&owner()&&workspace()?.classList.contains('active')&&getCurrentModule()==='admin'&&host?.isConnected;
 const buttons=()=>'<button type="button" data-admin-section="back">← Management Portal</button>'+sections.map(([k,icon,label])=>'<button type="button" data-admin-section="'+k+'" aria-current="'+(section===k?'page':'false')+'"><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+label+'</button>').join('');
 function clearHost(){if(fqTimer)clearTimeout(fqTimer);frameObserver?.disconnect();frameObserver=null;if(host)host.replaceChildren()}
 function setGroups(w){
   const groupFor=card=>{if(card.id==='membershipDataTools')return 'club';const h=card.querySelector('h2')?.textContent.trim()||'';if(/Recent Portal Activity/.test(h))return 'activity';if(/Audit & Diagnostics|Profile Change Requests|Website Analytics/.test(h))return 'legacy';if(/Access & Security/.test(h))return 'security';if(/BOD Nomination/.test(h))return 'club';return 'systems';};
   w.querySelectorAll('.admin-grid > .admin-card').forEach(card=>card.classList.toggle('admin-area-hidden',groupFor(card)!==section));
   w.querySelector('#portalAccessControls')?.classList.toggle('admin-area-hidden',section!=='security');
 }
 function release(){fqCache=null;fqPending=null;if(!active&&!host)return;active=false;epoch++;cache=null;pending=null;leadCache=null;leadPending=null;grantCache=null;grantPending=null;token='';clearHost();host?.remove();host=null;side?.remove();side=null;const w=workspace();w?.classList.remove('admin-shell');w?.querySelectorAll('.admin-area-hidden').forEach(el=>el.classList.remove('admin-area-hidden'));$('sidebar')?.classList.remove('admin-mode');const label=$('sidebar')?.querySelector('.brand-wordmark span');if(label?.textContent==='Administration')label.textContent='Management Portal';section='overview';filter='followup';member='';initialView='';}
 async function report(force=false){
   const t=getToken(),g=epoch;if(!live()||t!==token)throw Error('Authorization required');
   if(!force&&cache)return cache;if(pending)return pending;
   const request=(async()=>{const response=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({operation:'managementAuditReport',managementAccessToken:t}),redirect:'follow',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});const r=await response.json();if(!live()||g!==epoch||getToken()!==t||!response.ok||r.ok!==true||r.data?.reviewerEmail!==OWNER||!Array.isArray(r.data.roster)||!Array.isArray(r.data.events))throw Error('Private report unavailable');cache=r.data;return cache})();
   pending=request;try{return await request}finally{if(pending===request)pending=null}
 }
 const date=v=>{const d=new Date(v);return Number.isNaN(+d)?'Unknown time':d.toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET'};
 function head(title,description,refresh=false){return '<div class="ac-top"><div><h2>'+esc(title)+'</h2>'+(description?'<p class="ac-muted">'+esc(description)+'</p>':'')+'</div><div class="ac-actions">'+(section==='overview'?'<button type="button" class="ac-button ac-home-mobile" data-admin-section="back">← Management Portal</button>':'<button type="button" class="ac-button" data-admin-section="overview">⌂ Command Center</button>')+(refresh?'<button type="button" class="ac-button" data-admin-refresh>Refresh</button>':'')+'</div></div><div id="adminCenterBody"></div>'}
 function syncNav(){for(const n of document.querySelectorAll('#sidebar .admin-side-nav [data-admin-section],#adminCommandCenter .ac-mobile [data-admin-section]'))n.setAttribute('aria-current',n.dataset.adminSection===section?'page':'false')}
 function metric(value,label,tone,action){return '<button class="ac-metric" data-admin-metric="'+action+'" data-tone="'+tone+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></button>'}
 function drawReport(data,target){
   const all=data.events.map(classify),s=activationSummary(data.roster,all),remaining=s.total-s.authorized,pct=s.total?Math.round(100*s.authorized/s.total):0;
   const cutoff=new Date((data.today||new Date().toISOString().slice(0,10))+'T12:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-6);const min=Number.isNaN(+cutoff)?'':cutoff.toISOString().slice(0,10);const errors=all.filter(r=>r.severity==='Error'&&r.day>=min);
   target.innerHTML='<div class="ac-metrics">'+metric(s.total,'Active roster','neutral','all')+metric(s.authorized,'Signed in','green','verified')+metric(remaining,'No sign-in recorded','neutral','followup')+metric(errors.length,'Recorded errors · 7 days',errors.length?'red':'neutral','errors')+'</div><div class="ac-panel"><div class="ac-head"><h3>'+pct+'% of active members have signed in</h3><span class="ac-muted">'+s.authorized+' of '+s.total+'</span></div><progress class="ac-progress" max="'+Math.max(1,s.total)+'" value="'+s.authorized+'" aria-label="Verified member access"></progress><p class="ac-muted">This report shows sign-ins since tracking began. A missing sign-in does not mean access is blocked. '+(data.truncated?'Older activity may be outside the report.':'')+'</p></div><section class="ac-panel"><div class="ac-head"><h3 id="acListHeading">Member sign-ins</h3><button class="ac-button ac-primary" data-admin-copy="group">Copy GroupMe reminder</button></div><div class="ac-filters"><select id="acFilter" aria-label="Member status"><option value="followup">No sign-in recorded</option><option value="all">All active members</option><option value="verified">Signed in</option><option value="reset">Reset requested</option></select><input id="acSearch" type="search" placeholder="Find member…" aria-label="Find member"></div><p class="ac-muted" id="acCount"></p><div id="acRows" class="ac-list"></div><p class="ac-muted" role="status" id="acCopyStatus"></p></section>'+(section==='overview'&&errors.length?'<div class="ac-panel"><div class="ac-head"><h3>Recent recorded errors</h3><button class="ac-button" data-admin-metric="errors">View diagnostics</button></div>'+errors.slice(0,3).map(r=>'<div class="ac-row"><strong>'+esc(r.member)+'</strong><span>'+esc(r.summary)+'<br><small class="ac-muted">'+esc(r.next)+'</small></span><span class="ac-muted">'+esc(date(r.at))+'</span></div>').join('')+'</div>':'');
   const sel=target.querySelector('#acFilter'),search=target.querySelector('#acSearch');sel.value=filter;
   function list(){filter=sel.value;const q=search.value.toLowerCase().trim(),rows=s.members.filter(m=>(filter==='all'||filter==='followup'&&!m.authorized||filter==='verified'&&m.authorized||filter==='reset'&&m.resetRequests)&&m.name.toLowerCase().includes(q));target.querySelector('#acListHeading').textContent=filter==='followup'?'Members with no recorded sign-in':filter==='verified'?'Members who signed in':filter==='reset'?'Recorded reset requests':'All active members';target.querySelector('#acCount').textContent=rows.length+' member'+(rows.length===1?'':'s');target.querySelector('#acRows').innerHTML=rows.map(m=>'<div class="ac-row"><strong>'+esc(m.name)+'</strong><span class="ac-status '+(m.authorized?'ac-verified':'')+'">'+(m.authorized?'Signed in · '+esc(date(m.latest)):m.resetRequests?'Reset requested · delivery not confirmed':'No sign-in recorded')+'</span><div class="ac-actions">'+(!m.authorized?'<button data-admin-copy="individual" data-admin-member="'+esc(m.name)+'">Copy reminder</button>':'')+'<button data-admin-details="'+esc(m.name)+'">Activity</button></div></div>').join('')||'<p class="ac-empty">No matching members.</p>'}
   sel.onchange=list;search.oninput=list;list();
 }

 // Executive Command Center: read-only views reuse the current owner session, private audit, and existing module checks.
 const exStatus=(label,tone='neutral')=>'<span class="ex-state" data-tone="'+tone+'">'+esc(label)+'</span>';
 const exButton=(key,label)=>'<button type="button" class="ac-button" data-admin-section="'+key+'">'+esc(label)+'</button>';
 const exExternal=(key,label)=>'<button type="button" class="ac-button" data-ex-analytics="'+key+'">'+esc(label)+'</button>';
 const exItem=(label,detail,status,tone='neutral')=>'<div class="ex-item"><div><strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small></div>'+exStatus(status,tone)+'</div>';
 const exCard=(title,body)=>'<section class="ex-card"><h3>'+esc(title)+'</h3>'+body+'</section>';
 const exGauge=(value,label,pct,tone,key,metricKey='')=>'<button type="button" class="ex-gauge" '+(metricKey?'data-admin-metric="'+metricKey+'"':'data-admin-section="'+key+'"')+' aria-label="'+esc(label+': '+value)+'"><span class="ex-ring" style="--ex-color:'+({green:'#8ee1a7',amber:'#ffd08a',red:'#ff8194',neutral:'#bfc8d5'}[tone]||'#bfc8d5')+';--ex-pct:'+Math.max(0,Math.min(100,Number(pct)||0))+'"><strong>'+esc(value)+'</strong></span><small>'+esc(label)+'</small></button>';
 function recent(data){if(!data)return null;const all=data.events.map(classify),summary=activationSummary(data.roster,all);const day=new Date((data.today||new Date().toISOString().slice(0,10))+'T12:00:00Z');day.setUTCDate(day.getUTCDate()-6);const min=Number.isNaN(+day)?'':day.toISOString().slice(0,10),week=all.filter(r=>r.day>=min);return {summary,week,errors:week.filter(r=>r.severity==='Error'),security:week.filter(r=>r.kind==='Security'),warnings:week.filter(r=>r.kind==='Security'&&(r.severity==='Warning'||r.severity==='Error'))}}
 function sourceRows(){return Array.from(workspace()?.querySelectorAll('#adminSystemStatus .admin-row')||[]).map(r=>({name:r.querySelector('strong')?.textContent.trim()||'',detail:r.querySelector('small')?.textContent.trim()||'',status:r.querySelector('.admin-badge')?.textContent.trim()||'Unverified'})).filter(r=>r.name)}
 function sourceCounts(){const rows=sourceRows(),connected=rows.filter(r=>r.status==='Connected').length,unavailable=rows.filter(r=>r.status==='Unavailable').length;return {rows,connected,unavailable,other:rows.length-connected-unavailable,total:rows.length}}
 const statusTone=status=>/^(Connected|Published|Live|On|Protected|Enabled|Up)$/i.test(status)?'green':/Unavailable|Failed|Down|Degraded/i.test(status)?'red':/Checking|Setup needed|Pending/i.test(status)?'amber':'neutral';
 function monitorRows(){return Array.from(workspace()?.querySelectorAll('#adminPortalMonitoring .admin-row')||[]).map(r=>({name:r.querySelector('strong')?.textContent.trim()||'',detail:r.querySelector('small')?.textContent.trim()||'',status:r.querySelector('.admin-badge,.admin-link')?.textContent.trim()||'Unverified'})).filter(r=>r.name)}
 function updateExecutiveSources(){const slot=host?.querySelector('[data-ex-sources]');if(!slot||!live())return;const c=sourceCounts(),mon=monitorRows(),mode=slot.dataset.exSources;let html='';if(mode==='overview'){const tone=!c.total?'neutral':c.unavailable?'red':c.other?'amber':'green';html='<div class="ex-item"><div><strong>Operational connections</strong><small>'+esc(c.total?c.connected+' of '+c.total+' connected · '+c.unavailable+' unavailable · '+c.other+' other/checking':'Live source status not yet available')+'</small></div>'+exStatus(c.total?(c.unavailable?'Review':c.other?'Checking':'Connected'):'Unverified',tone)+'</div>'+c.rows.filter(r=>r.status!=='Connected').slice(0,4).map(r=>exItem(r.name,r.detail,r.status,statusTone(r.status))).join('')+'<div class="ex-link">'+exButton('health','Open integration health')+exButton('integrations','API & Integrations Manager')+'</div>'}else{html='<div class="ex-gauges">'+exGauge(c.total?c.connected+'/'+c.total:'—','Connected',c.total?100*c.connected/c.total:0,c.total?'green':'neutral','systems')+exGauge(c.total?c.unavailable:'—','Unavailable',c.total?100*c.unavailable/c.total:0,c.unavailable?'red':'neutral','systems')+exGauge(c.total?c.other:'—','Other / checking',c.total?100*c.other/c.total:0,c.other?'amber':'neutral','systems')+'</div><div class="ex-grid">'+exCard('Operational source checks',c.rows.map(r=>exItem(r.name,r.detail,r.status,statusTone(r.status))).join('')||'<p class="ac-muted">No live source results yet.</p>')+exCard('Publishing & monitoring',mon.map(r=>exItem(r.name,r.detail,r.status,statusTone(r.status))).join('')||'<p class="ac-muted">Monitoring information is unavailable.</p>')+'</div>'}if(slot.__exMarkup!==html){slot.__exMarkup=html;slot.innerHTML=html}}
 function executive(data,target,failed=false){const r=recent(data),s=r?.summary,c=sourceCounts(),follow=s?s.total-s.authorized:null;target.innerHTML='<section class="ex-hero"><div class="ac-head"><h3>Priority actions</h3>'+exStatus(failed?'Audit unavailable':data?'Audit loaded':'Loading audit',failed?'amber':data?'green':'neutral')+'</div><div class="ex-gauges">'+exGauge(s?s.authorized+'/'+s.total:'—','Verified member access',s&&s.total?s.authorized/s.total*100:0,s?'green':'neutral','activation','verified')+exGauge(follow===null?'—':follow,'Member sign-ins',s&&s.total?100*follow/s.total:0,follow?'amber':'neutral','activation','followup')+exGauge(r?r.errors.length:'—','Errors · last 7 days',r&&r.week.length?100*r.errors.length/r.week.length:0,r?.errors.length?'red':'neutral','activity','errors')+'</div><p class="ac-muted">'+esc(failed?'Private activity could not be loaded. Refresh to retry.':data?'Verified sessions and recorded errors from the private activity journal.':'Loading verified activity…')+'</p></section><div class="ex-grid">'+exCard('Action queue',exItem('Membership activation',follow===null?'Waiting for verified access evidence':follow+' roster members without a verified session',follow===null?'Unknown':'No sign-in recorded','neutral')+exItem('Recorded errors',r?r.errors.length+' unsuccessful journal events in the last 7 days':'Audit not yet available',r?(r.errors.length?'Investigate':'None recorded'):'Unknown',r?.errors.length?'red':'neutral')+'<div class="ex-link">'+exButton('activation','Member sign-ins')+exButton('activity','Activity & diagnostics')+'</div>')+exCard('Integration health','<div data-ex-sources="overview"></div>')+exCard('Security & leadership',exItem('SSO & permission audit','Review recorded security events and annual roster role changes','Review')+exItem('Leadership transition','Compare annual roster assignments and signed board acceptances','Review')+'<div class="ex-link">'+exButton('security','Access & security')+exButton('leadership','Transition readiness')+'</div>')+exCard('Analytics & administration','<div class="ex-link">'+exButton('analytics','Website Analytics')+exButton('visitors','Visitor Intelligence')+exExternal('firebase','Firebase Analytics')+exExternal('groupme','GroupMe Analytics')+exButton('profiles','Profile requests')+exButton('club','Club admin tools')+'</div><p class="ac-muted">Open the individual dashboards for their live metrics, refresh times and privacy controls.</p>')+'</div>';updateExecutiveSources()}
 function health(target){target.innerHTML='<div class="ex-hero"><h3>Automation & integration health</h3><p class="ac-muted">Live status from the portal’s existing checks. An unavailable source is a signal to investigate, not proof of data loss.</p><div data-ex-sources="health"></div><div class="ex-link">'+exButton('systems','Existing systems & connections')+exButton('activity','Investigate diagnostics')+'</div></div>'+exCard('Cloud analytics monitoring','<p class="ac-muted">The three analytics dashboards have separate cloud-based checks. External scheduled-task execution history is not exposed to this portal; verify the last run in its existing automation service. These links do not change any schedules.</p><div class="ex-link">'+exButton('analytics','Website Analytics')+exButton('visitors','Visitor Intelligence')+exExternal('firebase','Firebase Analytics')+exExternal('groupme','GroupMe Analytics')+'</div>');updateExecutiveSources()}
 const rosterBook='1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM';
 const normName=s=>{const n=String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();return ({'tracy hatfield yoda':'tracy hatfield','james hennings':'james henning'})[n]||n};
 const normRole=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/^sergeant at arms$/,'sgt at arms');
 const boardRoles=['president','vice president','secretary','treasurer','sgt at arms','director'];
 const roleLabel=r=>({'sgt at arms':'Sgt-at-Arms','vice president':'Vice President'}[r]||r.replace(/(^| )\w/g,m=>m.toUpperCase()));
 function parseRoster(rows){if(!Array.isArray(rows)||!rows.length)throw Error('Roster unavailable');const headers=rows[0].map(x=>String(x||'').trim().toLowerCase()),get=h=>headers.indexOf(h);if(['status','first name','last name','director position'].some(h=>get(h)<0))throw Error('Roster headings need review');const members=rows.slice(1).map(r=>({name:(String(r[get('first name')]||'')+' '+String(r[get('last name')]||'')).trim(),status:String(r[get('status')]||'').trim().toLowerCase(),roles:[...new Set(String(r[get('director position')]||'').split(';').map(normRole).filter(x=>x&&!['yes','no','n a','na','none'].includes(x)))]})).filter(r=>r.name);return {active:members.filter(r=>r.status==='active'),inactiveRoles:members.filter(r=>r.status!=='active'&&r.roles.length),members}}
 function transitionYear(){const now=new Date(),parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric'}).formatToParts(now),y=Number(parts.find(p=>p.type==='year').value),m=Number(parts.find(p=>p.type==='month').value);return m===12?y+1:y}
 let leadCache=null,leadPending=null;
 async function leadershipData(force=false){const targetYear=transitionYear(),g=epoch,t=getToken();if(!live()||t!==token)throw Error('Authorization required');if(!force&&leadCache?.year===targetYear&&Date.now()-leadCache.at<300000)return leadCache;if(leadPending)return leadPending;const req=(async()=>{if(typeof getSheetValues!=='function')throw Error('Existing roster reader unavailable');const results=await Promise.allSettled([getSheetValues("'"+(targetYear-1)+"'!A1:AK2000",rosterBook).then(parseRoster),getSheetValues("'"+targetYear+"'!A1:AK2000",rosterBook).then(parseRoster),getSheetValues("'Board Service Records'!A2:S2000",rosterBook)]);if(!live()||g!==epoch||getToken()!==t)throw Error('Authorization required');const unwrap=i=>results[i].status==='fulfilled'?results[i].value:null;const data={year:targetYear,at:Date.now(),prior:unwrap(0),next:unwrap(1),acceptances:Array.isArray(unwrap(2))?unwrap(2).filter(r=>String(r[2])===String(targetYear)&&/^https:\/\/drive\.google\.com\//.test(String(r[11]||''))).map(r=>({name:normName(r[3]),role:normRole(r[5])})):null};leadCache=data;return data})();leadPending=req;try{return await req}finally{if(leadPending===req)leadPending=null}}
 function assigned(roster){return roster?.active.flatMap(m=>m.roles.map(role=>({name:m.name,role,key:normName(m.name)+'|'+role})))||[]}
 function roleComparison(d){const a=assigned(d.prior),b=assigned(d.next);const old=new Set(a.map(x=>x.key)),next=new Set(b.map(x=>x.key));return {old:a,new:b,added:b.filter(x=>!old.has(x.key)),removed:a.filter(x=>!next.has(x.key)),ready:!!(d.prior&&d.next)}}
 function roleChanges(d){if(!d?.prior||!d?.next)return '<p class="ac-muted">Both annual roster sources are required for a verified comparison. No change has been assumed.</p>';const c=roleComparison(d);return '<p class="ac-muted">'+esc((d.year-1)+' → '+d.year+' · '+c.added.length+' added / '+c.removed.length+' removed role assignments. These are roster changes, not direct proof of SSO entitlement changes.')+'</p><div data-ex-roles>'+c.added.map(x=>exItem(x.name,roleLabel(x.role),'Incoming','green')).join('')+c.removed.map(x=>exItem(x.name,roleLabel(x.role),'Outgoing','amber')).join('')+(!c.added.length&&!c.removed.length?'<p class="ac-muted">No recorded annual assignment changes.</p>':'')+'</div>'}
 let grantCache=null,grantPending=null;
 async function accessGrantReport(force=false){const t=getToken(),g=epoch;if(!live()||t!==token||typeof getAccessAudit!=='function')throw Error('Configured grant source unavailable');if(!force&&grantCache&&Date.now()-grantCache.at<60000)return grantCache.value;if(grantPending)return grantPending;const req=(async()=>{const r=await getAccessAudit();if(!live()||g!==epoch||getToken()!==t||!r?.accounts||typeof r.accounts!=='object'||Array.isArray(r.accounts)||!Array.isArray(r.audit))throw Error('Configured grant source unavailable');grantCache={at:Date.now(),value:r};return r})();grantPending=req;try{return await req}finally{if(grantPending===req)grantPending=null}}
 function grantSummary(g){if(!g)return '<p class="ac-muted">The existing owner-only permission snapshot is unavailable. No configured grant has been assumed.</p>';const rows=Object.entries(g.accounts).map(([account,r])=>({account,read:Object.values(r||{}).filter(v=>v==='read').length,write:Object.values(r||{}).filter(v=>v==='write').length,deny:Object.values(r||{}).filter(v=>v==='none').length})).sort((a,b)=>a.account.localeCompare(b.account));return '<p class="ac-muted">'+esc(rows.length+' accounts with saved portal permission settings. Counts are explicitly configured module and tab entries, not a count of effective privileges. The owner’s inherent access is separate.')+'</p><div data-ex-roles>'+rows.map(r=>exItem(r.account,r.read+' read · '+r.write+' write · '+r.deny+' explicit none',r.write?'Write entries':r.read?'Read entries':'No allow entries',r.write?'amber':r.read?'green':'neutral')).join('')+'</div><p class="ac-muted">Use the existing Portal access controls below for approved changes. No permissions are modified by this audit.</p>'}
 function grantHistory(g){if(!g)return '<p class="ac-muted">The owner-only permission history is unavailable.</p>';const rows=g.audit.slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).slice(0,8);return rows.map(r=>exItem(r.action||'Recorded permission activity',[date(r.at),r.actor,r.account,r.tab,r.previous&&r.level?r.previous+' → '+r.level:r.level].filter(Boolean).join(' · '),'Recorded')).join('')||'<p class="ac-muted">No permission changes recorded in the existing snapshot.</p>'}
 function securityAudit(target,d,reportData,grants){const r=recent(reportData),c=d?roleComparison(d):null;target.innerHTML='<div class="ex-grid">'+exCard('SSO & session safeguards',exItem('Current administrator','Google OAuth session and existing owner gate verified','Verified','green')+exItem('Google access settings','Existing OAuth and session settings remain below','Review')+exItem('Identity-provider account grants','External Google entitlement lists are not supplied by the journal; saved portal permission settings are audited separately','Not verified')+'<p class="ac-muted">This is a read-only evidence audit; it cannot silently grant, revoke or test another person’s account.</p>')+exCard('Recorded security activity',exItem('Security events · 7 days',r?r.security.length+' journal events':'Private journal unavailable',r?'Recorded':'Unknown')+exItem('Security warnings / errors · 7 days',r?r.warnings.length+' recorded':'Private journal unavailable',r?(r.warnings.length?'Review':'None recorded'):'Unknown',r?.warnings.length?'amber':'neutral')+'<button type="button" class="ac-button" data-ex-security-log>Open security audit log</button>')+exCard('Configured portal grants',grantSummary(grants))+exCard('Leadership assignment changes',d?roleChanges(d):'<p class="ac-muted">Annual roster comparison unavailable.</p>')+exCard('Role exceptions',d?.next?(d.next.inactiveRoles.map(m=>exItem(m.name,m.roles.map(roleLabel).join(', '),'Non-active roster','amber')).join('')||'<p class="ac-muted">No recorded non-active members with named role assignments in the target roster.</p>'):'<p class="ac-muted">Target roster unavailable. Role exceptions cannot be verified.</p>')+'</div>'}
 function leadershipView(target,d,reportData){if(!d){target.innerHTML=exCard('Annual readiness','<p class="ac-muted">Existing annual roster or board record source unavailable. Refresh to retry. No readiness has been assumed.</p>');return}const c=roleComparison(d),board=c.new.filter(x=>boardRoles.includes(x.role)),matched=d.acceptances===null?null:board.filter(x=>d.acceptances.some(a=>a.name===normName(x.name)&&a.role===x.role));const r=recent(reportData),verified=new Set((r?.summary.members||[]).filter(m=>m.authorized).map(m=>normName(m.name))),uniqueBoard=[...new Set(board.map(x=>normName(x.name)))],access=r&&d.next?uniqueBoard.filter(n=>verified.has(n)).length:null,roleCoverage=d.next?boardRoles.filter(role=>board.some(x=>x.role===role)).length:null;target.innerHTML='<section class="ex-hero"><h3>'+esc(d.year+' leadership transition · January 1')+'</h3><p class="ac-muted">Calculated from the annual roster, private activity journal and signed board-service records. Readiness is advisory; no role changes are executed here.</p><div class="ex-gauges">'+exGauge(roleCoverage===null?'—':roleCoverage+'/6','Board role categories',roleCoverage===null?0:100*roleCoverage/6,roleCoverage===6?'green':'amber','leadership')+exGauge(matched===null||!d.next?'—':matched.length+'/'+board.length,'Signed role acceptances',matched&&board.length?100*matched.length/board.length:0,matched&&board.length&&matched.length===board.length?'green':'amber','leadership')+exGauge(access===null?'—':access+'/'+uniqueBoard.length,'Recorded portal access',access!==null&&uniqueBoard.length?100*access/uniqueBoard.length:0,access!==null&&uniqueBoard.length&&access===uniqueBoard.length?'green':'amber','activation','all')+'</div></section><div class="ex-grid">'+exCard('Annual roster changes',roleChanges(d))+exCard('Board assignment review',d.next?boardRoles.map(role=>{const entries=board.filter(x=>x.role===role);return exItem(roleLabel(role),entries.map(x=>x.name).join(', ')||'No active assignment recorded',!entries.length?'Missing':role!=='director'&&entries.length>1?'Multiple assignments':'Recorded',!entries.length||role!=='director'&&entries.length>1?'amber':'green')}).join(''):'<p class="ac-muted">Target annual roster unavailable.</p>')+exCard('Signed board acceptances',!d.next||matched===null?'<p class="ac-muted">Board roster or acceptance records unavailable.</p>':board.map(x=>exItem(x.name,roleLabel(x.role),matched.some(m=>m.key===x.key)?'Signed record':'Not matched',matched.some(m=>m.key===x.key)?'green':'amber')).join('')||'<p class="ac-muted">No named board assignments.</p>')+exCard('Transition follow-up',exItem('Recorded portal access',access===null?'Private activity or target roster unavailable':access+' of '+uniqueBoard.length+' assigned board members have a recorded verified session',access===null?'Unknown':access===uniqueBoard.length?'Recorded':'Follow up',access===null?'neutral':access===uniqueBoard.length?'green':'amber')+exItem('Actual permission updates','Roster roles are distinct from provider entitlements. Confirm configured permissions in Access & Security.','Review')+'<div class="ex-link">'+exButton('security','Access & security')+exButton('club','Board and roster tools')+'<button type="button" class="ac-button" data-ex-leadership>Open leadership records</button></div>')+'</div>'}


 // API Integrations Manager: public cloud probe evidence only. Private provider data must use the existing verified owner broker.
 const apiProviders=[
  ['github','GitHub','1 · Infrastructure','Workflow and deployment health','Public repository Actions probe; existing deployment view remains authoritative.'],
  ['search-console','Google Search Console','1 · Infrastructure','Search impressions, clicks and indexing','Read-only property and aggregate query; private collector requires the Google API to be enabled.'],
  ['pagespeed','Google PageSpeed','1 · Infrastructure','Mobile performance, accessibility and SEO','Public Google mobile audit; verified scores display when available. A separate Lighthouse cloud audit is the rate-limit fallback, not a PageSpeed API pass.'],
  ['facebook','Facebook Graph API','2 · Social media','Public page reach and engagement','BSSC uses an existing professional profile. Native insights are available; a Page API token is not authorized.'],
  ['instagram','Instagram Graph API','2 · Social media','Professional account reach and engagement','On hold at the owner’s request; preserved developer setup, no further sign-in or token authorization.'],
  ['weather','National Weather Service','3 · Ride operations','Forecasts and active weather alerts','Public Virginia Beach area probe; Events & Volunteers also has live waypoint forecasts and active weather alerts, not full-route guidance.'],
  ['vdot','VDOT SmarterRoads','3 · Ride operations','Road disruptions and work zones','BSSC registration confirmed; authenticated access to a verified VDOT dataset is still pending.'],
  ['nhtsa','NHTSA Vehicle API','4 · Club Garage','Motorcycle VIN and recall lookup','Public collector checks motorcycle makes. Club Garage separately provides VIN decoding and private weekly model-level Recall Watch; full VIN is not retained by the monitor. Confirm VIN-specific recalls with NHTSA.'],
  ['calendar','Google Calendar','5 · Administration','Meetings, rides and event synchronization','Dedicated private BSSC Club Events & Rides calendar; published general meetings and 2027 Bike Nights synced. Other event and portal data bindings pending.'],
  ['gmail','Gmail API','5 · Administration','Club communications and bounce checks','Private aggregate delivery-failure count; daily cloud connector checks. No messages sent or changed.'],
  ['drive','Google Drive','5 · Administration','Private backup and recovery','Private configuration backup and checksum; daily access checks. Club-record backup and restore not verified.'],
  ['dmarc-dns','DMARC monitoring','5 · Administration','Email authentication and delivery reporting','Public .com DMARC DNS probe only; private aggregate report binding still required.']
 ];
 const apiPublic=new Set(['github','pagespeed','weather','nhtsa','dmarc-dns']);
 const apiRepo='bsscvb-maker/boneshakersocialclub-org';
 const apiWorkflow='api-integrations-public-health.yml';
 const apiCollector='https://script.google.com/macros/s/AKfycbyZ58gF8v4scsb1NScQCumD4dlJ3P6Rr4AOGv37cO-QIJCk_u0ka4shYi3w6_SwlYeG/exec';
 let apiCache=null,apiPending=null;
 async function apiEvidence(){
  if(apiCache&&Date.now()-apiCache.at<120000)return apiCache;
  if(apiPending)return apiPending;
  const req=(async()=>{const r=await fetch(apiCollector,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000)});if(!r.ok)throw Error('Public collector unavailable');const payload=await r.json(),time=Date.parse(payload?.collectedAt||'');if(payload?.schema!==1||payload.source!=='BSSC public-only Apps Script collector'||!Number.isFinite(time)||time>Date.now()+300000||!Array.isArray(payload.checks)||payload.checks.length!==apiPublic.size)throw Error('Invalid public collector evidence');const byId=new Map();for(const c of payload.checks){if(!apiPublic.has(c?.id)||byId.has(c.id)||!['ok','error'].includes(c.status)||!Number.isFinite(Date.parse(c.checkedAt))||Date.parse(c.checkedAt)>Date.now()+300000)throw Error('Invalid public check');byId.set(c.id,c)}return {at:Date.now(),collectedAt:payload.collectedAt,byId}})();apiPending=req;try{const result=await req;apiCache=result;return result}finally{if(apiPending===req)apiPending=null}
 }
 function apiResult(id,c){if(!c||c.status!=='ok')return typeof c?.reason==='string'&&/^HTTP [1-5][0-9][0-9]$/.test(c.reason)?c.reason:'';const d=c.data||{};const num=n=>Number.isSafeInteger(n)&&n>=0?String(n):'Unavailable';const score=n=>Number.isFinite(n)&&n>=0&&n<=100?Math.round(n)+' / 100':'Unavailable';if(id==='pagespeed')return 'Mobile · Performance '+score(d.performance)+' · Accessibility '+score(d.accessibility)+' · SEO '+score(d.seo);if(id==='github')return 'Latest workflow · '+(typeof d.state==='string'?d.state.slice(0,30):'Unavailable')+' · '+(typeof d.conclusion==='string'?d.conclusion.slice(0,30):'Pending');if(id==='weather')return 'Virginia Beach area · '+num(d.activeAlerts)+' active alerts'+(Array.isArray(d.periods)?' · '+d.periods.slice(0,4).map(p=>[typeof p.name==='string'?p.name.slice(0,60):'',Number.isFinite(p.temperature)?p.temperature+' °F':'',typeof p.forecast==='string'?p.forecast.slice(0,100):''].filter(Boolean).join(' ')).join('; '):'');if(id==='nhtsa')return num(d.motorcycleMakes)+' motorcycle makes returned';if(id==='dmarc-dns')return d.recordFound?'DMARC record found · policy '+(typeof d.policy==='string'?d.policy.slice(0,24):'unavailable'):'No DMARC record returned for the club .com domain; investigate';return 'Public response received'}

 const privateSheet='1dnB7L4E5OissWh_l8A8xTvK9zcmoG6pCKs9QYQfbtCY';
 const privateSources=new Map([['search-console','Search Console API'],['calendar','Google Calendar API'],['gmail','Gmail API'],['drive','Google Drive API'],['dmarc-dns','DMARC aggregate report'],['vdot','VDOT SmarterRoads'],['facebook','Facebook professional insights']]);
 const privateNum=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const privateDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d));
 function parsePrivateEvidence(payload){
  const rows=payload?.values;if(!Array.isArray(rows)||(rows.length!==privateSources.size+1&&rows.length!==privateSources.size+2)||JSON.stringify(rows[0])!==JSON.stringify(['provider','status','checkedAt','source','dataJson']))throw Error('Invalid private evidence');
  const results=new Map();
  for(const r of rows.slice(1,privateSources.size+1)){
   if(!Array.isArray(r)||r.length<4||r.length>5)throw Error('Invalid private evidence row');
   const [id,status,checkedAt,source,raw='']=r;
   if(!privateSources.has(id)||privateSources.get(id)!==source||results.has(id)||!['pending','ok','error'].includes(status))throw Error('Invalid private evidence source');
   try{
   if(status==='pending'){if(checkedAt||raw)throw Error('Invalid pending evidence');results.set(id,{id,status});continue}
   const time=Date.parse(checkedAt);if(typeof checkedAt!=='string'||!Number.isFinite(time)||time>Date.now()+300000||typeof raw!=='string'||raw.length>2048&&!(id==='vdot'&&status==='error'&&raw.length<=8192))throw Error('Invalid private timestamp or payload');
   const d=JSON.parse(raw);if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Invalid private result');
   if(id==='vdot'&&status==='error'&&d.connected===false&&d.httpOk===0&&d.fresh===0&&d.feedCount===4){results.set(id,{id,status,checkedAt,data:{reason:'None of the four traffic feeds verified.'}});continue}
   if(status==='error'){if(typeof d.reason!=='string'||!/^(HTTP [1-5]\d\d(?: API_DISABLED)?|Access unavailable|Source unavailable|Verification failed)$/.test(d.reason))throw Error('Invalid private error');results.set(id,{id,status,checkedAt,data:{reason:d.reason}});continue}
   let data;
   if(id==='calendar'&&privateNum(d.next31Count,10000)&&d.recurringGeneralMeetingVerified===true&&privateNum(d.verifiedOccurrences,10000)&&privateDate(d.nextMeetingDate)&&d.calendarTimeZone==='America/New_York'&&typeof d.fullySynced==='boolean'&&(d.bikeNightOccurrences===undefined||privateNum(d.bikeNightOccurrences,d.verifiedOccurrences)))data={next31Count:d.next31Count,verifiedOccurrences:d.verifiedOccurrences,nextMeetingDate:d.nextMeetingDate,fullySynced:d.fullySynced,bikeNightOccurrences:d.bikeNightOccurrences||0};
   if(id==='gmail'&&privateNum(d.bounceCount,100000)&&privateNum(d.windowDays,30)&&d.windowDays>0)data={bounceCount:d.bounceCount,windowDays:d.windowDays};
   if(id==='drive'&&d.verifiedConfigBackup===true&&d.sha256Verified===true&&privateNum(d.backupSizeBytes,10000000)&&d.backupSizeBytes>0&&d.clubDataBackup===false&&(d.migrationBackupsVerified===undefined||(privateNum(d.migrationBackupsVerified,100)&&privateNum(d.ownerOnlyMigrationBackups,d.migrationBackupsVerified)&&privateNum(d.nonPublicMigrationBackups,d.migrationBackupsVerified)&&privateDate(d.migrationBackupDate))))data={backupSizeBytes:d.backupSizeBytes,migrationBackupsVerified:d.migrationBackupsVerified||0,ownerOnlyMigrationBackups:d.ownerOnlyMigrationBackups||0,nonPublicMigrationBackups:d.nonPublicMigrationBackups||0,migrationBackupDate:d.migrationBackupDate||''};
   if(id==='dmarc-dns'&&privateNum(d.reportMessages,100000)&&privateNum(d.parsedReports,d.reportMessages)&&privateNum(d.windowDays,30)&&d.windowDays>0)data={reportMessages:d.reportMessages,parsedReports:d.parsedReports,windowDays:d.windowDays};
   if(id==='search-console'&&d.http===200&&['sc-domain:boneshakerssocialclub.org','https://boneshakerssocialclub.org/'].includes(d.site)&&privateDate(d.periodStart)&&privateDate(d.periodEnd)&&d.periodStart<=d.periodEnd&&typeof d.hasRows==='boolean'&&privateNum(d.clicks)&&privateNum(d.impressions)&&d.clicks<=d.impressions&&Number.isFinite(d.ctr)&&d.ctr>=0&&d.ctr<=1&&Number.isFinite(d.position)&&d.position>=0)data={clicks:d.clicks,impressions:d.impressions,hasRows:d.hasRows,periodStart:d.periodStart,periodEnd:d.periodEnd};
   if(!data)throw Error('Unverified private metrics');
   results.set(id,{id,status,checkedAt,data});
   }catch{results.set(id,{id,status:'invalid'})}
  }
  // The separate public lab score row is optional; malformed lab evidence never hides the seven verified private rows.
  if(rows.length===privateSources.size+2){
   const r=rows[privateSources.size+1];let lab={id:'pagespeed-lab',status:'invalid'};
   try{
    if(!Array.isArray(r)||r.length<4||r.length>5||r[0]!=='pagespeed-lab'||r[3]!=='Google Lighthouse CLI'||!['pending','ok','error'].includes(r[1]))throw Error('Invalid Lighthouse source');
    const [id,status,checkedAt,source,raw='']=r;
    if(status==='pending'){if(checkedAt||raw)throw Error('Invalid pending Lighthouse row');lab={id,status}}
    else{
     const time=Date.parse(checkedAt);if(typeof checkedAt!=='string'||!Number.isFinite(time)||time>Date.now()+300000||typeof raw!=='string'||raw.length>1024)throw Error('Invalid Lighthouse timestamp');
     const d=JSON.parse(raw);
     if(status==='error'){if(d?.reason!=='Verification failed'&&d?.reason!=='Source unavailable'&&d?.reason!=='Access unavailable')throw Error('Invalid Lighthouse error');lab={id,status,checkedAt,data:{reason:d.reason}}}
     else{
      if(!d||d.auditUrl!=='https://boneshakerssocialclub.org/'||typeof d.runId!=='string'||!/^\d{6,20}$/.test(d.runId)||!['performance','accessibility','seo'].every(k=>privateNum(d[k],100)))throw Error('Invalid Lighthouse score');
      lab={id,status,checkedAt,data:{performance:d.performance,accessibility:d.accessibility,seo:d.seo,runId:d.runId}};
     }
    }
   }catch{}results.set('pagespeed-lab',lab);
  }
  return results;
 }
 function labDetail(c){
  const prefix='Separate Google Lighthouse mobile lab audit (not the PageSpeed API): ';
  if(!c||c.status==='pending')return prefix+'awaiting verified scores';
  if(c.status==='invalid')return prefix+'invalid audit evidence';
  if(Date.now()-Date.parse(c.checkedAt)>36*3600000)return prefix+'stale result; awaiting a fresh audit';
  if(c.status==='error')return prefix+'verification unavailable';
  return prefix+'Performance '+c.data.performance+' / 100 · Accessibility '+c.data.accessibility+' / 100 · SEO '+c.data.seo+' / 100 · Verified '+date(c.checkedAt);
 }
 async function apiPrivateEvidence(){
  if(!owner())throw Error('Owner required');const token=getToken();
  const r=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+privateSheet+'/values/Evidence%21A1%3AE9?valueRenderOption=UNFORMATTED_VALUE',{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000)});
  if(!r.ok||!owner()||getToken()!==token)throw Error('Private evidence unavailable');
  const payload=await r.json();if(!owner()||getToken()!==token)throw Error('Owner session changed');return parsePrivateEvidence(payload);
 }
 function privateResult(id,c){
  if(!c||c.status==='pending')return null;
  if(c.status==='invalid')return {status:'Check unavailable',tone:'amber',detail:'This report could not be validated.'};
  if(Date.now()-Date.parse(c.checkedAt)>36*3600000)return {status:'Private result stale',tone:'amber',detail:'No fresh private verification in the last 36 hours.'};
  if(c.status==='error')return {status:c.data.reason==='HTTP 403 API_DISABLED'?'API disabled':'Private check failed',tone:'red',detail:c.data.reason};
  const d=c.data;switch(id){
   case 'search-console':return {status:'Private API read verified',tone:'amber',detail:d.hasRows?d.clicks+' clicks · '+d.impressions+' impressions · '+d.periodStart+' to '+d.periodEnd:'No finalized search rows returned for '+d.periodStart+' to '+d.periodEnd+'. Automatic collection not yet verified.'};
   case 'calendar':return {status:'Meeting sync verified',tone:'amber',detail:d.next31Count+' events in next 31 days · '+d.verifiedOccurrences+' recurring occurrences verified · '+d.bikeNightOccurrences+' Bike Nights verified · Next general meeting '+d.nextMeetingDate+'. Full portal event sync not verified.'};
   case 'gmail':return {status:'Bounce check verified',tone:'green',detail:d.bounceCount+' matching delivery-failure notices · last '+d.windowDays+' days · Aggregate only; no mailbox changes.'};
   case 'drive':return {status:'Configuration backup verified',tone:'amber',detail:d.backupSizeBytes.toLocaleString('en-US')+' bytes · SHA-256 verified · private configuration snapshot. '+(d.migrationBackupsVerified?d.migrationBackupsVerified+' dated source migration backups found; '+d.nonPublicMigrationBackups+' non-public, '+d.ownerOnlyMigrationBackups+' owner-only. ': '')+'Current Firestore record backup and restore not verified.'};
   case 'dmarc-dns':return {status:'Report mailbox checked',tone:'amber',detail:d.reportMessages+' matching DMARC report messages · last '+d.windowDays+' days · '+d.parsedReports+' aggregate reports parsed.'};
  }return null;
 }
 function drawApiManager(target,evidence,error=false,privateById=null,privateError=false){
  const time=Date.parse(evidence?.collectedAt||''),stale=!!evidence&&(!Number.isFinite(time)||Date.now()-time>36*3600000||time>Date.now()+300000);
  const milestones={'search-console':['Read-only API verified','Site ownership and aggregate Search Analytics query both returned HTTP 200; no aggregate rows for the tested period. Permanent owner-only portal OAuth binding pending.'],'vdot':['Registration confirmed','Club registration emails verified; authenticated dataset access and automatic retrieval pending.'],'facebook':['Profile insights verified','Native professional dashboard verified; profile is not an eligible Page. New club portfolio and developer app are configured; no token or ownership transfer.'],'instagram':['On hold','Existing Instagram tester invitation and app setup preserved; the owner requested no further work on this integration.'],'calendar':['Meeting series synced','Private Eastern Time club calendar API read/write verified; published first-Tuesday meeting series imported and recurring instances verified across daylight-saving time. Other club events and direct portal synchronization pending.'],'gmail':['Bounce check verified','Club mailbox read-only delivery-failure query verified; daily private connector check scheduled. No messages sent or changed; direct portal data binding pending.'],'drive':['Backup destination tested','Private destination and synthetic upload/retrieval verified; daily private folder check scheduled; actual club-data backup and restore automation pending.']};
  const stamps=apiProviders.map(([id,name,phase,purpose,scope])=>{const c=evidence?.byId.get(id);let status=milestones[id]?.[0]||'Authorization required',tone=status==='On hold'?'neutral':'amber',last=milestones[id]?'Milestone verified Dec 26, 2026':'Not verified',detail=milestones[id]?.[1]||'';if(apiPublic.has(id)){status=error?'Status unavailable':!c?'Awaiting cloud run':stale?'Stale result':c.status==='ok'?(id==='dmarc-dns'&&c.data?.recordFound!==true?'DNS warning':'Public probe passed'):c.reason==='HTTP 429'?'Rate limited':'Probe failed';tone=status==='Public probe passed'?'green':status==='Probe failed'?'red':'amber';last=c?.checkedAt?date(c.checkedAt):'Not yet checked';detail=apiResult(id,c)}const pc=privateById?.get(id),pr=privateResult(id,pc);if(pr){if(id==='dmarc-dns'){detail=[detail,pr.detail].filter(Boolean).join(' · ')}else{status=pr.status;tone=pr.tone;detail=pr.detail;last=date(pc.checkedAt)}}else if(privateError&&privateSources.has(id)){detail=[detail,'Private live evidence unavailable; prior milestone only.'].filter(Boolean).join(' · ')}if(id==='pagespeed')detail=[detail,labDetail(privateById?.get('pagespeed-lab'))].filter(Boolean).join(' · ');return {id,name,phase,purpose,scope,status,tone,last,detail}});
  const passed=stamps.filter(s=>s.status==='Public probe passed').length,issues=stamps.filter(s=>['Probe failed','Rate limited','Stale result','Status unavailable','DNS warning'].includes(s.status)).length;
  const link='https://github.com/'+apiRepo+'/actions/workflows/'+apiWorkflow;const held=stamps.filter(s=>s.status==='On hold').length;const pending=stamps.filter(s=>!apiPublic.has(s.id)&&s.status!=='On hold'&&s.tone!=='green').length;
  target.innerHTML='<div class="ex-hero"><div class="ac-head"><h3>Integration readiness</h3>'+exStatus(evidence&&!stale&&!error?'Cloud evidence available':error?'Cloud evidence unavailable':'Awaiting cloud evidence',evidence&&!stale&&!error?'green':'amber')+'</div><div class="ex-gauges">'+exGauge(passed+'/5','Public checks passed',passed*20,passed===5?'green':'amber','integrations')+exGauge(issues,'Probe issues',issues*20,issues?'red':'neutral','integrations')+exGauge(String(pending),'Private pending · '+held+' held',pending/7*100,'amber','integrations')+'</div><p class="ac-muted">Daily public-data cloud collector; no PC required. A passed probe verifies an endpoint, not a completed club-data integration. Private Gmail, calendar and backup-folder health checks are scheduled in the existing 8 AM Eastern cloud task. Private evidence is read directly from the Web Administrator’s restricted Google Sheet using the current owner session; no private result is placed in public collection. The published meeting and 2027 Bike Night series and configuration backup are verified; full portal-event sync and club-record backup are still pending. Instagram is on hold. No paid services or Firebase changes.</p><p class="ac-muted">Last completed cloud run: '+esc(evidence?.collectedAt?date(evidence.collectedAt):'Not verified')+' · <a href="'+esc(apiCollector)+'" target="_blank" rel="noopener noreferrer">Public collector results</a> · <a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">GitHub checks</a> · '+(privateById?'Private evidence loaded':privateError?'Private evidence unavailable':'Awaiting private evidence')+'</p></div>'+exCard('All 12 integrations',stamps.map(s=>'<div class="ex-item"><div><strong>'+esc(s.name)+'</strong><small>'+esc(s.phase+' · '+s.purpose)+'</small><small>'+esc(s.scope)+'</small>'+(s.detail?'<small>'+esc(s.detail)+'</small>':'')+'<small>Last check: '+esc(s.last)+'</small>'+(s.id==='facebook'?'<small><a href="https://www.facebook.com/professional_dashboard/?ref=profile_action" target="_blank" rel="noopener noreferrer">Open existing Facebook professional analytics</a></small>':'')+(s.id==='pagespeed'?'<small><a href="'+esc(privateById?.get('pagespeed-lab')?.status==='ok'?'https://github.com/'+apiRepo+'/actions/runs/'+privateById.get('pagespeed-lab').data.runId:link)+'" target="_blank" rel="noopener noreferrer">View separate public Lighthouse audit in GitHub Actions</a></small>':'')+'</div>'+exStatus(s.status,s.tone)+'</div>').join(''))+exCard('Existing analytics','<p class="ac-muted">Existing analytics and private operational source checks stay in their current secure modules.</p><div class="ex-link">'+exButton('health','Integration health')+exButton('analytics','Website Analytics')+exButton('visitors','Visitor Intelligence')+exExternal('firebase','Firebase Analytics')+exExternal('groupme','GroupMe Analytics')+'</div>');
 }
 async function apiManager(target,current,force){if(!owner())return;const token=getToken();drawApiManager(target,null);const [publicResult,privateResult]=await Promise.allSettled([apiEvidence(),window.BSSCPortalDemand?.snapshot?window.BSSCPortalDemand.snapshot('apiChecks',force,apiPrivateEvidence,v=>v instanceof Map&&![...v.values()].some(r=>r.status==='invalid')).then(v=>v.data):apiPrivateEvidence()]);if(current()&&owner()&&getToken()===token)drawApiManager(target,publicResult.status==='fulfilled'?publicResult.value:null,publicResult.status==='rejected',privateResult.status==='fulfilled'?privateResult.value:null,privateResult.status==='rejected')}


 // Shared owner-only readings. One private Sheets batch while visible. No Firestore queries.
 const fqDay=at=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
 let fqCache=null,fqPending=null,fqTimer;
 function quotaPanel(node,current,full=false){
   if(!node||!current())return;
   const signed=getToken(),valid=()=>current()&&owner()&&getToken()===signed&&node.isConnected;
   const fmt=n=>n.toLocaleString('en-US'),time=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
   node.innerHTML='<section class="fq" aria-label="Firebase daily quota"><div class="fq-head"><h3>Firebase · Daily reads</h3><a href="https://console.firebase.google.com/project/bssc-members-portal/usage?authuser=bsscvb%40boneshakerssocialclub.com" target="_blank" rel="noopener noreferrer">Open Firebase quota ↗</a></div>'+
     '<div class="fq-grid"><div class="fq-cell">Reads used<strong data-used>—</strong></div><div class="fq-cell">Reads left<strong data-left>—</strong></div></div>'+
     '<meter min="0" max="50000" low="5000" high="20000" optimum="50000" aria-label="Estimated reads remaining" hidden></meter><p data-budget></p><p data-reuse></p><p data-origin role="status">Checking usage…</p><p data-fq-alert></p><p data-other></p>'+
     '<div class="fq-controls"><button class="ac-button" type="button" data-recheck>Refresh usage</button><button class="ac-button" type="button" data-link hidden>Restart Windows collector</button></div></section>';
   const get=q=>node.querySelector(q),put=(q,t)=>{get(q).textContent=t};
   const link=get('[data-link]'),retry=get('[data-recheck]');
   function paint(){
     if(!valid())return;
     const now=Date.now(),entry=fqCache?.token===signed?fqCache:null,s=entry?.sample;
     const ready=s&&s.day===fqDay(now)&&s.through<=now&&Number.isSafeInteger(s.values.reads)&&s.values.reads>=0;
     const n=ready?s.values.reads:0,left=Math.max(0,50000-n),bar=get('meter');
     put('[data-used]',ready?(s.backup?'≈ ':'')+fmt(n):'—');put('[data-left]',ready?(s.backup?'≈ ':'')+fmt(left):'—');
     bar.hidden=!ready;if(ready)bar.value=left;
     put('[data-budget]',(ready?(left/500).toFixed(1)+'% left · ':'')+'50,000 daily reads · Resets at midnight Pacific');
     put('[data-origin]',ready?(s.github?'Automatic · GitHub every 30 min · Through ':s.backup?'Shared Firebase console snapshot · Checked ':'Windows collector · Through ')+time(s.through)+' · Reported usage may lag Firebase.':entry?'No verified reading for today.':'Checking Google usage…');
     link.hidden=!(entry&&(!ready||now-s.through>(s.github?2700000:900000)||s.backup)&&/Windows|Win32|Win64/i.test(navigator.platform+' '+navigator.userAgent));
     const alerts=[];
     if(ready&&n>=50000)alerts.push('Reported daily limit reached.');
     if(ready&&s.backup&&!entry?.blocked)alerts.push('Waiting for automatic updates. This is the last confirmed console reading.');
     if(ready&&now-s.through>(s.github?2700000:900000))alerts.push('Update delayed. Check Firebase for current usage.');
     if(entry?.error)alerts.push(entry.error);
     put('[data-fq-alert]',alerts.join(' '));
     put('[data-other]',full&&ready?['writes','deletes'].filter(k=>Number.isSafeInteger(s.values[k])).map(k=>k+': '+fmt(s.values[k])).join(' · '):'');
   }
   async function read(){
     const api=await import('./oneroad.mjs?v=20261227-live52');
     if(!valid())throw Error('session');
     const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/1tgSMZmyTGbnecHP7cE-8S247BdHIU83lDp36Rzs5gB4/values:batchGet');
     url.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');
     url.searchParams.append('ranges',"'Firebase Usage Relay'!A1:O2");
     url.searchParams.append('ranges',"'Verified Usage Snapshots'!A6:F9");
     const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+signed}});
     if(!res.ok||!valid())throw Error('session');
     const data=await res.json(),now=Date.now(),day=fqDay(now);
     if(!valid()||!Array.isArray(data.valueRanges)||data.valueRanges.length!==2)throw Error('snapshot');
     let sample=null;
     try{
       const r=api.parseUsageRelay(data.valueRanges[0].values,now);
       if(r.day===day&&fqDay(r.through)===day&&r.through<=now&&Number.isSafeInteger(r.values.reads))sample=r;
     }catch{}
     const row=data.valueRanges[1]?.values?.[1],at=Date.parse(row?.[5]);
     if(Array.isArray(row)&&row[0]==='bssc-members-portal'&&row[1]===day&&Number.isSafeInteger(row[2])&&row[2]>=0&&row[3]==='Rounded'&&row[4]==='Firebase console'&&Number.isFinite(at)&&at<=now&&fqDay(at)===day&&(!sample||sample.through<at&&now-sample.through>900000)){
       sample={day,through:at,backup:true,values:{reads:row[2]}};
     }
     let blocked=false;
     const source=data.valueRanges[1]?.values?.[3];
     if(source?.[0]==='GitHub usage source'&&/^[a-zA-Z0-9_-]{20,100}$/.test(source[1])&&valid()){
       try{
         const endpoint='https://sheets.googleapis.com/v4/spreadsheets/'+source[1]+'/values/Usage!A1:F4?valueRenderOption=UNFORMATTED_VALUE';
         const resp=await fetch(endpoint,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+signed}});
         if(!resp.ok||!valid())throw Error('unavailable');
         const rows=(await resp.json()).values,r=rows?.[1];
         const failure=Date.parse(rows?.[3]?.[1]);
         blocked=rows?.[3]?.[0]==='BILLING_REQUIRED'&&Number.isFinite(failure)&&failure<=now+60000&&(!r?.[4]||failure>Date.parse(r[4]));
         const through=Date.parse(r?.[4]),observed=Date.parse(r?.[5]);
         if(valid()&&Array.isArray(r)&&r.length===6&&r[0]==='bssc-reads-v1'&&r[1]==='bssc-members-portal'&&r[2]===day&&
            Number.isSafeInteger(r[3])&&r[3]>=0&&Number.isFinite(through)&&through<=now&&fqDay(through)===day&&
            Number.isFinite(observed)&&observed<=through&&fqDay(observed)===day&&
            (!sample||through>=sample.through||(sample.backup&&now-through<=2700000))){
            sample={day,through,github:true,values:{reads:r[3]}};
         }
       }catch{/* The separately verified owner readings remain available. */}
     }
     if(blocked)return {sample,blocked:true,error:"Google blocked the GitHub reading because billing is off. Open Firebase quota for current usage."};
     return sample?{sample}:{error:'Waiting for today’s first reading. Open Firebase quota for current usage.'};
   }
   async function check(force=false){
     if(!valid())return;
     clearTimeout(fqTimer);paint();
     const recent=fqCache?.token===signed&&fqDay(fqCache.checked)===fqDay(Date.now())&&Date.now()-fqCache.checked<300000;
     if(!document.hidden&&(force||!recent)){
       retry.disabled=true;
       if(!fqPending||fqPending.token!==signed||!fqPending.valid())fqPending={token:signed,valid,promise:read()};
       const flight=fqPending;
       let result;
       try{result=await flight.promise}catch{result={error:'Usage unavailable. Open Firebase quota to check.'}}
       if(fqPending===flight)fqPending=null;
       if(!valid())return;
       const prior=fqCache?.token===signed?fqCache.sample:null;
       if(prior&&prior.day===fqDay(Date.now())&&(!result.sample||prior.through>result.sample.through&&!(prior.backup&&!result.sample.backup)))result.sample=prior;
       fqCache={token:signed,checked:Date.now(),...result};retry.disabled=false;paint();
     }
     if(valid())fqTimer=setTimeout(()=>void check(),60000);
   }
   link.onclick=()=>{
     if(!valid())return;
     put('[data-fq-alert]','Open the BSSC Firebase Refresh launcher on the collector PC, then check for a new timestamp.');
     window.location.href='bssc-firebase-refresh:launch';
   };
   retry.onclick=()=>void check(true);
   void check();
 }
 async function showAccountCheck(target,current){
   const box=target.querySelector('[data-account-summary]'),status=box.querySelector('p'),session=getToken();
   if(!owner()||!current()||!session||session!==token)return;
   const valid=()=>owner()&&current()&&getToken()===session&&session===token;
   try{
     const res=await fetch('https://sheets.googleapis.com/v4/spreadsheets/1y1i5_mQGFMd-GUziLMKaqdyIjLMbCvPtbSxsRd4AwEs/values/Sheet1!A2:F2',{headers:{Authorization:'Bearer '+session},cache:'no-store',signal:AbortSignal.timeout(12000)});
     if(!res.ok)throw Error();
     const [day,...values]=(await res.json()).values[0];
     if(!valid())return;
     const [total,email,user,missing]=values.slice(0,4).map(Number);
     if(!/^\d{4}-\d\d-\d\d$/.test(day)||!total||![total,email,user,missing].every(n=>Number.isSafeInteger(n)&&n>=0)||email+user+missing!==total)throw Error();
     const date=new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
     const title=document.createElement('strong');
     title.textContent=missing?missing+' active members without a matching account':'All '+total+' active members matched an account';
     box.insertBefore(title,status);
     status.textContent='Checked '+date+' · '+email+' by email · '+user+' by username · '+missing+' unmatched. Account matches do not confirm current access.';
     if(missing&&values[4]){const list=document.createElement('p');list.textContent=values[4];box.append(list)}
   }catch{if(valid())status.textContent='Account check unavailable. Sign-in history cannot confirm who has an account.'}
 }
 function privateCommandCenter(target){
   // Reuse the original Command Center instruments with verified in-memory evidence only.
   const r=recent(cache),s=r?.summary,follow=s?s.total-s.authorized:null;
   const actions={
     road2:'Open OneRoad 2.0',road1:'View the 1.0 archive',activation:'Check member sign-ins',profiles:'Review profile changes',security:'Review access permissions',
     activity:'Investigate recent errors',health:'Check service health',systems:'Find connected workbooks',integrations:'Check API connections',
     leadership:'Check board acceptances',club:'Open roster tools',analytics:'View website traffic',visitors:'Explore visitor activity',firebase:'View Firebase usage',groupme:'View GroupMe activity',privacy:'Set analytics privacy'
   };
   const panels=[
     ['users','Users','Who can sign in? Help members get access and correct their profiles.',['activation','profiles','security'],'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 10l2 2 4-5'],
     ['diagnostics','Diagnostics','Something went wrong? Trace errors and check which service is affected.',['activity','health'],'M2 12h5l3-8 4 16 3-8h5 M3 8V4h4M17 20h4v-4'],
     ['club','Club Administration','See who accepted a board role and manage the club roster.',['leadership','club'],'M12 2l9 4v5q0 7-9 11-9-4-9-11V6z M8 11l3 3 5-6'],
     ['oneroad','OneRoad','Continue the portal upgrade or look back at the original version.',['road2','road1'],'M3 21L9 3h6l6 18M12 4v2m0 4v3m0 4v4'],
     ['integrations','Integrations','Find where club data comes from and check external connections.',['systems','integrations'],'M8 7h8m-3-3 3 3-3 3M16 17H8l3-3m-3 3 3 3M5 5H2v14h3M19 5h3v14h-3'],
     ['analytics','Analytics','See how people use the website, portal and GroupMe.',['analytics','visitors','firebase','groupme','privacy'],'M3 3v18h18 M7 17v-4m6 4V9m6 8V5 M6 9l6-5 3 1 5-3']
   ];
   const labels=new Map(sections.map(([key,,label])=>[key,label]));
   labels.set('privacy','Privacy Settings');
   const tool=key=>'<button type="button" class="ac-resource-card" '+(key==='privacy'?'data-ex-privacy':'data-admin-section')+'="'+key+'" title="'+esc(labels.get(key))+'"><span>'+esc(actions[key])+'</span><span class="ac-resource-arrow" aria-hidden="true">→</span></button>';
   const folders=panels.map(([id,label,hint,keys,path],i)=>
     '<section class="ac-folder" data-admin-folder="'+id+'" aria-labelledby="cc-'+id+'"><div class="cc-tile"><small>0'+(i+1)+' / '+keys.length+' TOOLS</small>'+
     '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'+
     '<h4 id="cc-'+id+'"><strong>'+label+'</strong></h4><p>'+hint+'</p></div><div class="ac-folder-tools">'+keys.map(tool).join('')+'</div></section>'
   ).join('');
   target.innerHTML='<div class="cc-deck"><div data-quota-home></div><section class="ex-hero ac-command-hero" data-account-summary><h3>Who needs a Members Only account?</h3><p role="status" class="ac-muted">Checking the latest account report…</p></section><section class="ex-hero ac-command-hero" aria-label="Members Only sign-ins">'+
     '<div class="ac-head"><h3>Who has signed in to Members Only?</h3><button type="button" class="ac-button" data-admin-metric="all">View all active members</button></div>'+
     '<p class="ac-muted">Sign-ins recorded since tracking began. A missing sign-in does not mean access is blocked.</p>'+
     (s?'<div class="ex-gauges">'+
     exGauge(s.total,'Active members',0,'neutral','activation','all')+
     exGauge(s.authorized,'Signed in',s.total?s.authorized/s.total*100:0,'green','activation','verified')+
     exGauge(follow,'No sign-in recorded',s.total?100*follow/s.total:0,'neutral','activation','followup')+
     '</div>'+(cache.truncated?'<p class="ac-muted">Older sign-ins may be missing from this report.</p>':'')+
     '<button type="button" class="ac-button" data-admin-metric="errors">Portal errors in the last 7 days ('+r.errors.length+')</button>':
     '<button type="button" class="ac-button" data-load-signins>Show sign-in counts</button>')+'</section>'+
     '<div class="cc-bar"><h3>What do you need to do?</h3><input type="search" aria-label="Find an administration tool" placeholder="Find a tool or task…" autocomplete="off"></div><div role="status" class="cc-count"></div><div class="ac-resource-grid">'+folders+'</div></div>';
   const find=target.querySelector('.cc-bar input');
   find?.addEventListener('input',()=>{
     const query=find.value.trim().toLowerCase();
     let count=0;
     for(const panel of target.querySelectorAll('[data-admin-folder]')){
       const category=panel.querySelector('.cc-tile').textContent.toLowerCase().includes(query);
       let visible=0;
       for(const button of panel.querySelectorAll('.ac-resource-card')){
         button.hidden=!category&&!(button.title+' '+button.textContent).toLowerCase().includes(query);
         if(!button.hidden)visible++;
       }
       panel.hidden=!visible;
       count+=visible;
     }
     target.querySelector('.cc-count').textContent=!query?'':count?count+' matching '+(count===1?'tool':'tools'):'No tools found. Try “access”, “errors” or “roster”.';
   });
 }
 function rememberSection(){
   try{const url=new URL(location.href);url.searchParams.set('adminSection',section);history.replaceState(history.state,'',url)}catch{}
 }
 function currentSection(){return live()?section:null}
 async function refresh(){
   if(!live())return false;
   // Do not reload the portal or automatically fetch the private report on the dashboard.
   if(section==='firebase'||section==='groupme'){
     const panel=host.querySelector(section==='firebase'?'#firebaseAnalyticsAdminHost':'#groupMeAnalyticsAdminHost');
     const button=panel?.querySelector(section==='firebase'?'[data-refresh]':'.gm-header-actions button');
     if(button){button.click();return true}
   }
   if((section==='systems'||section==='health')&&typeof refreshSystems==='function'){await refreshSystems();if(live())updateExecutiveSources();return true}
   await render(true);return true;
 }
 async function render(force=false){
   if(!live())return;clearHost();const g=epoch,k=section;
   const titles={road2:['BSSC ONERoad 2.0','Development workspace · Google Sheets roadmap'],road1:['BSSC ONERoad 1.0','Archived reference'],overview:["Administration",'BoneShakers Social Club  /  Owner access'],activation:['Members Only sign-ins','See which active members have signed in since tracking began.'],profiles:['Profile Requests','Review pending roster corrections.'],activity:['Activity & Diagnostics','Detailed records when you need to investigate.'],security:['Access & Security','SSO evidence, roster role changes and existing permission controls.'],systems:['Systems & Connections','Source workbooks, status and monitoring.'],health:['Integration Health','Operational connections and cloud analytics monitoring.'],integrations:['API & Integrations Manager','Cloud service health and verified connection readiness.'],leadership:['Leadership Readiness','Annual role assignments, signed acceptances and verified access.'],club:['Club Admin Tools','Membership source records and club administration.'],analytics:['Website Analytics','Website traffic and activity.'],visitors:['Visitor Intelligence','Public website visitor classification, devices and locations.'],firebase:['Firebase Analytics','Aggregate app activity.'],groupme:['GroupMe Analytics','Club messaging activity.']};
   host.innerHTML=head(...titles[k],['overview','activation','security','leadership','integrations'].includes(k));syncNav();setGroups(workspace());const target=host.querySelector('#adminCenterBody'),current=()=>live()&&g===epoch&&section===k&&target.isConnected;
   if(k==='road1'){
     target.innerHTML='<section class="ac-panel"><h3>Version 1.0 archive</h3><p>Original migration tracker, history and Firebase usage.</p><button type="button" data-admin-section="openArchive">Open Version 1.0 ↗</button></section>';
     return;
   }
   if(k==='road2'){
     // The working plan is a reviewed static snapshot of the editable Google roadmap.
     // It never queries Firebase or Google Sheets during rendering. Existing gauge lifecycle is unchanged.
     let gauges;
     try{
       const planner=await import('./oneroad-working-roadmap.mjs?v=20261230-roadmap1');
       if(!current())return;
       gauges=planner.renderRoadmap(target);
     }catch(error){
       if(!current())return;
       target.innerHTML='<section class="ac-panel"><h3>Working roadmap</h3><p>Dashboard snapshot unavailable. <a href="https://docs.google.com/spreadsheets/d/1HZT325e_xrNZTg4bJPdyeps1SE_bgfK1MojsCrlB4Es/edit" target="_blank" rel="noopener noreferrer">Open Google roadmap ↗</a></p></section><div data-road-gauges role="region" aria-label="Firebase usage">Loading gauges…</div>';
       gauges=target.querySelector('[data-road-gauges]');
     }
     quotaPanel(gauges,current,true);
     return;
   }
   if(k==='overview'){
     privateCommandCenter(target);
     void showAccountCheck(target,current);
     quotaPanel(target.querySelector('[data-quota-home]'),current);
     const load=target.querySelector('[data-load-signins]');
     if(load)load.onclick=async()=>{
       load.disabled=true;load.textContent='Loading sign-ins…';
       try{await report();if(current())select('overview')}
       catch{if(current()){load.disabled=false;load.textContent='Sign-ins unavailable. Try again'}}
     };
     return
   }
   if(k==='firebase'||k==='groupme'){target.textContent='Opening analytics…';await new Promise(resolve=>setTimeout(resolve,0));if(!current())return;const tab=side?.querySelector(k==='firebase'?'[data-firebase-analytics-section]':'[data-groupme-analytics-section]');if(tab?.onclick){await tab.onclick(new Event('click'));if(current()&&!target.hidden)target.textContent='Analytics unavailable. Refresh to retry.'}else target.textContent='Analytics unavailable. Refresh to retry.';return}
   if(k==='health'){health(target);return}
   if(k==='integrations'){await apiManager(target,current,force);return}
   if(k==='security'||k==='leadership'){target.innerHTML='<div class="ac-panel" role="status">Loading authorized roster and audit evidence…</div>';const [d,j,a]=await Promise.allSettled([leadershipData(force),report(force),k==='security'?accessGrantReport(force):Promise.resolve(null)]);if(current()){const roster=d.status==='fulfilled'?d.value:null,journal=j.status==='fulfilled'?j.value:null;if(k==='security')securityAudit(target,roster,journal,a.status==='fulfilled'?a.value:null);else leadershipView(target,roster,journal)}return}
   if(k==='activation'){target.innerHTML='<div class="ac-panel" role="status">Loading live member activity…</div>';try{const d=await report(force);if(current())drawReport(d,target)}catch{if(current())target.innerHTML='<div class="ac-panel ac-alert" role="status">The private report is unavailable. Refresh to retry. No member status has been assumed.</div>'}return}
   if(k==='activity'){if(typeof loadSharedPortalAudit==='function')void loadSharedPortalAudit(force);target.innerHTML='<section class="ex-hero"><h3>Administrative activity &amp; change history</h3><p class="ac-muted">Search the private gateway activity journal below. Recent portal edits are listed in the existing shared workbook activity log further down; no cell contents are copied.</p></section><section class="ex-card" style="margin-bottom:14px"><h3>Recent permission activity</h3><div data-ex-grant-history role="status">Loading authorized permission history…</div></section><div class="ac-panel" data-ex-audit></div>';let first=true;void accessGrantReport().then(d=>{if(current())target.querySelector('[data-ex-grant-history]').innerHTML=grantHistory(d)}).catch(()=>{if(current())target.querySelector('[data-ex-grant-history]').innerHTML=grantHistory(null)});await mountAudit(target.querySelector('[data-ex-audit]'),()=>{const refresh=force||!first;first=false;return report(refresh)},current,{includeActivation:false,initialMember:member,initialView:initialView||'overview'});return}
   if(k==='profiles'){const f=document.createElement('iframe');f.className='ac-frame';f.title='Profile change request review';f.src='./profile-requests.html?embedded=1';target.append(f);f.onload=()=>{if(!current())return;try{const doc=f.contentDocument;const s=doc.createElement('style');s.textContent='header,main>h1,main>h1+p,#signout{display:none!important}main{margin:0 auto;padding:0 4px 20px;max-width:none}body{background:transparent}';doc.head.append(s);const resize=()=>{if(current())f.style.height=Math.max(680,doc.body.scrollHeight+20)+'px'};frameObserver=new ResizeObserver(resize);frameObserver.observe(doc.body);resize()}catch{}};return}
   if(k==='analytics'||k==='visitors'){if(window.BSSCWebsiteAnalytics?.render)window.BSSCWebsiteAnalytics.render(target,k==='visitors'?'visitor':'website');else target.textContent='Website analytics unavailable. Refresh the portal to retry.'}
 }
 function select(k,opts={}){if(!live()||!sections.some(s=>s[0]===k))return false;section=k;member=opts.member||'';initialView=opts.initialView||'';if(opts.filter)filter=opts.filter;rememberSection();void render();return true}
 function restoreSection(k){if(!sections.some(s=>s[0]===k))k='overview';if(live()){if(section!==k)select(k);return true}route=k;schedule();return true}
 function sync(){
   const w=workspace(),sidebar=$('sidebar');if(!w||!sidebar)return;
   const allowed=owner(),inAdmin=w.classList.contains('active')&&getCurrentModule()==='admin';
   if(route&&allowed&&!active&&!inAdmin){const k=route;route=null;Promise.resolve(openModule('admin')).then(()=>{if(getCurrentModule()==='admin'){route=k;sync()}}).catch(()=>{});return}
   if(!allowed||!inAdmin){release();return}
   if(active&&token!==getToken())release();
   if(!active||!host?.isConnected||!side?.isConnected){if(active)release();active=true;token=getToken();epoch++;section=route||'overview';route=null;w.classList.add('admin-shell');sidebar.classList.add('admin-mode');const label=sidebar.querySelector('.brand-wordmark span');if(label)label.textContent='Administration';side=document.createElement('nav');side.className='nav admin-side-nav';side.setAttribute('aria-label','Administration sections');side.innerHTML=buttons();sidebar.insertBefore(side,sidebar.querySelector('nav'));host=document.createElement('div');host.id='adminCommandCenter';w.prepend(host);rememberSection();render()}else if(route){const k=route;route=null;if(section!==k)select(k)}else {setGroups(w);updateExecutiveSources()}
 }
 function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;sync()})}
 document.addEventListener('click',async event=>{
   const b=event.target.closest('[data-admin-section],[data-admin-metric],[data-admin-refresh],[data-admin-details],[data-admin-copy],[data-ex-analytics],[data-ex-security-log],[data-ex-leadership],[data-ex-privacy]');if(!b||(!b.closest('#adminCommandCenter')&&!b.closest('.admin-side-nav'))||!live())return;
   event.preventDefault();
   if(b.hasAttribute('data-ex-privacy')){side?.querySelector('[data-firebase-privacy-settings]')?.click();return}
   if(b.dataset.exAnalytics){select(b.dataset.exAnalytics==='firebase'?'firebase':'groupme');return}
   if(b.hasAttribute('data-ex-security-log')){select('activity',{initialView:'security'});return}
   if(b.hasAttribute('data-ex-leadership')){if(window.BSSCMembershipNavigation?.openLeadership)await window.BSSCMembershipNavigation.openLeadership();else select('club');return}
   if(b.dataset.adminSection==='openArchive'){await openModule('oneroad');schedule();return}
   if(b.dataset.adminSection==='back'){await openModule('home');schedule();return}
   if(b.dataset.adminSection){select(b.dataset.adminSection);return}
   if(b.hasAttribute('data-admin-refresh')){await refresh();return}
   if(b.dataset.adminMetric==='errors'){select('activity',{initialView:'errors'});return}
   if(b.dataset.adminMetric){select('activation',{filter:b.dataset.adminMetric});return}
   if(b.hasAttribute('data-admin-details')){select('activity',{member:b.dataset.adminDetails});return}
   if(b.dataset.adminCopy){const status=host.querySelector('#acCopyStatus');const text=b.dataset.adminCopy==='group'?'BSSC Members: Please open our Members Only portal using the official club website and sign in. If you need to set your password, choose Forgot Password and check your inbox and spam folder. If you have trouble, message me directly in GroupMe so I can help.':('Hi '+b.dataset.adminMember+', I am checking Members Only access before January 1. Please visit the official club website, open Members Only and sign in. If needed, choose Forgot Password and check your spam folder. Let me know in GroupMe if you need help.');try{await navigator.clipboard.writeText(text);if(status?.isConnected)status.textContent='Reminder copied. Nothing was sent.'}catch{if(status?.isConnected){status.textContent='Clipboard unavailable. Select and copy this reminder: '+text}}}
 });
 new MutationObserver(schedule).observe($('detail'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 new MutationObserver(schedule).observe($('authGate'),{attributes:true,attributeFilter:['class']});
 window.addEventListener('portalviewrestored',schedule);window.addEventListener('storage',schedule);
 const previous=window.bsscSyncOneRoadNavigation;if(typeof previous==='function')window.bsscSyncOneRoadNavigation=function(...args){const r=previous.apply(this,args);schedule();return r};
 window.BSSCAdminWorkspace={select,sync:schedule,refresh,currentSection,restoreSection};schedule();
}
