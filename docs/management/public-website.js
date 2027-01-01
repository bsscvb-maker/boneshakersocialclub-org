/* BoneShakers public website content. Update values and events here once for all connected pages. */
(function(){
"use strict";
var d={lifetime:"$444,761.85",bicycles:"2,100+",average:"123+",since:"2005",bikeCost:"$150",buildDate:"December 5, 2026",ytd:"$53,939.65",asOf:"December 20, 2026"};
var annual=window.BSSCAnnual||{dateISO:function(){var p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(function(x){return [x.type,x.value];}));return p.year+"-"+p.month+"-"+p.day;},year:function(){return Number(this.dateISO().slice(0,4));},givingForYear:function(data){if(!data||!Number.isFinite(data.lifetime)||data.lifetime<0)return null;var y=this.year(),report=Number.isInteger(data.year)?data.year:2026;return {lifetime:data.lifetime,ytd:report===y&&Number.isFinite(data.ytd)&&data.ytd>=0&&data.ytd<=data.lifetime?data.ytd:null,year:y};}};
var currentYear=annual.year();
if(currentYear!==2026)d.ytd="Not yet reported";
var events=[
{date:"2026-10-17",title:"YMCA Greenbrier Trunk or Treat",time:"Time: see event details",place:"Greenbrier Family YMCA · 1033 Greenbrier Parkway, Chesapeake"},
{date:"2026-10-20",title:"BoneShakers Bike Night",time:"7–9 PM",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2026-10-24",title:"CVMA VA 27-14 Chili Cook Off",time:"11:45 AM–4 PM",place:"Meet-up: Wawa · 720 Woodlake Drive, Chesapeake"},
{date:"2026-10-30",title:"Plan Bee Academy Trunk or Treat",time:"Time: see event details",place:"Plan Bee Academy · 4500 Peek Trail, Chesapeake"},
{date:"2026-11-03",title:"General Meeting",time:"6:30–8:30 PM",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2026-11-11",title:"Veterans Day Parade",time:"Time and staging: see event details",place:"See the event calendar"},
{date:"2026-11-28",title:"PACH Stuff the Ambulance",time:"Time: see event details",place:"See the event calendar"},
{date:"2026-12-01",title:"General Meeting",time:"6:30–8:30 PM",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2026-12-05",title:"Bikes for Tykes Build",time:"Time and location: see event details",place:"See the event calendar"},
{date:"2026-12-05",title:"VB Holiday Parade",time:"3–8 PM",place:"See the event calendar"},
{date:"2027-01-05",title:"General Meeting",time:"6:30 PM · confirm details on calendar",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-02-02",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-03-02",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-04-06",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-04-20",title:"BoneShakers Bike Night",time:"7–9 PM",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-05-04",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-06-01",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-07-06",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-08-03",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-09-07",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-10-05",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-11-02",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"},
{date:"2027-12-07",title:"General Meeting",time:"6:30 PM · regular schedule, subject to change",place:"AJ Gators · 1993 Sandbridge Road, Virginia Beach"}
];
document.querySelectorAll("[data-bssc-counter]").forEach(function(el){var v=d[el.dataset.bsscCounter];if(v)el.dataset.bsscTarget=v.replace(/[^0-9]/g,"");});
document.querySelectorAll("[data-bssc-metric]").forEach(function(el){var v=d[el.dataset.bsscMetric];if(v)el.textContent=v;if(el.dataset.bsscMetric==="ytd")el.dataset.bsscGivingYear=String(currentYear);});
/* Use the same public finance data as the homepage, keeping verified fallbacks offline. */
(function(){
// Home owns its own giving counters; pages without shared metrics need no request.
if(!document.querySelector('[data-bssc-metric="lifetime"],[data-bssc-metric="ytd"]'))return;
var money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}),givingRefreshInFlight=false;
function refreshGiving(){
if(document.hidden||givingRefreshInFlight)return;
givingRefreshInFlight=true;
fetch("/management/public-giving-totals.json",{cache:"no-store",credentials:"omit"}).then(function(response){if(!response.ok)throw Error("Giving data unavailable");return response.json();}).then(function(data){
data=annual.givingForYear(data);if(!data)return;
["lifetime","ytd"].forEach(function(key){
var value=data[key]===null?"Not yet reported":money.format(data[key]);d[key]=value;
document.querySelectorAll('[data-bssc-metric="'+key+'"]').forEach(function(el){el.dataset.bsscGivingFinal=value;if(key==="ytd")el.dataset.bsscGivingYear=String(data.year);if(el.dataset.bsscCountState!=="running")el.textContent=value;});
});
}).catch(function(){/* Retain the most recent verified value. */}).finally(function(){givingRefreshInFlight=false;});
}
refreshGiving();setInterval(refreshGiving,300000);
document.addEventListener("visibilitychange",function(){if(!document.hidden)refreshGiving();});
})();
var today=annual.dateISO();
document.querySelectorAll("[data-bssc-events]").forEach(function(el){
var n=Number(el.dataset.bsscEvents)||3;
var list=events.filter(function(e){return e.date>=today;}).slice(0,n);
if(!list.length){el.innerHTML='<p>Visit our event calendar for the latest rides and opportunities.</p>';return;}
el.innerHTML=list.map(function(e){var dt=new Date(e.date+"T12:00:00");var link=/bike night/i.test(e.title)?'<a class="btn secondary" target="_top" href="/bike-night.html">Bike Night details</a>':location.pathname==="/events.html"?"":'<a class="btn secondary" target="_top" href="/events.html">Event details</a>';return '<article class="tile"><p class="event-date">'+dt.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})+'</p><h3>'+e.title+'</h3><p>'+e.time+'</p><p class="muted">'+e.place+'</p>'+link+'</article>';}).join("");
// Weather reuses these rendered public events; no extra event data retrieval.
import("/assets/js/event-weather.mjs?v=20261227-event1").then(function(weather){Array.from(el.querySelectorAll("article.tile")).forEach(function(card,i){weather.mountEventWeather(card,list[i],card.querySelector("a"));});}).catch(function(){/* Calendar remains usable if weather cannot load. */});
});

var style=document.createElement("style");
style.textContent='.bssc-partners{padding:32px 0;max-width:1180px;margin:0 auto;text-align:center;font-family:Verdana,sans-serif}.bssc-partner-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px}.bssc-partner-card{display:flex;flex-direction:column;align-items:center;gap:12px;border:1px solid #444;border-radius:16px;padding:16px;text-decoration:none;color:#fff;background:#111;font-size:15px;font-weight:bold}.bssc-partner-card img{width:160px;height:130px;object-fit:contain}.bssc-partner-crop{width:160px;height:130px;display:block;background-repeat:no-repeat}.bssc-partner-card:focus-visible{outline:3px solid #ffaaa4;outline-offset:3px}.bssc-ymca-mark{display:block;flex:none;width:min(100%,112px);height:130px;background:url(/management/assets/sponsor-logos/ymca.webp) left center/243px 85px no-repeat}.bssc-partner-card img[alt="Beach Towing"]{transform:scale(1.1)}';
document.head.appendChild(style);
var poster="https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/Boneshakers%20Motorcycle%20Riders%20Poster.png";
var partners=[
{name:"Brothers Flooring",href:"https://flooringcontractorportsmouthva.com/",crop:"background-size:617% 1181%;background-position:23.3% 95.3%"},
{name:"Boujiee Dogs",href:"https://www.facebook.com/profile.php?id=100089664885554",img:"https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/boujiee-dogs-cocktails-sponsor-logo-transparen.png"},
{name:"Elevation 27",href:"https://www.elevation27.com/",img:"https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Elevation27.png"},
{name:"Princess Anne Courthouse Volunteer Rescue Squad",href:"https://pachvrs.org/",img:"/management/assets/pachvrs-logo.webp"},
{name:"Beach Towing",href:"https://www.beachtowing757.com/",img:"/management/assets/beach-towing-transparent.webp"},
{name:"YMCA",href:"https://www.ymcashr.org/",ymcaMark:true}
];
document.querySelectorAll("[data-bssc-partners]").forEach(function(el){
el.classList.add("bssc-partners");
el.innerHTML='<h2>Bikes for Tykes Partners</h2><p>We proudly recognize these partners for sharing their time, talents, services, and resources to help put local children on two wheels.</p><div class="bssc-partner-grid">'+partners.map(function(p){return '<a class="bssc-partner-card" href="'+p.href+'" target="_blank" rel="noopener noreferrer">'+(p.ymcaMark?'<span class="bssc-ymca-mark" role="img" aria-label="YMCA"></span>':p.img?'<img loading="lazy" src="'+p.img+'" alt="'+p.name+'">':'<span class="bssc-partner-crop" role="img" aria-label="'+p.name+'" style="background-image:url('+poster+');'+p.crop+'"></span>')+'<span>'+p.name+'</span></a>';}).join("")+'</div>';
});
})();

/* Keep the native motto and navigation visible without fixing the large logo. */
(function(){
try {
var w=parent,doc=w.document;if(!doc.querySelector('[data-aid="HEADER_SECTION"]'))return;
function pin(){
var banner=doc.querySelector('[data-aid="BANNER_RENDERED"]'),nav=doc.querySelector('[data-aid="HEADER_NAV_RENDERED"]');
if(!banner||!nav)return;
var bar=nav.closest('nav[data-ux="Block"]');if(!bar)return;var group=bar.parentElement;
if(!doc.getElementById('bssc-fixed-navigation-style')){
var css=doc.createElement('style');css.id='bssc-fixed-navigation-style';css.textContent='.bssc-fixed-motto{position:fixed!important;top:0!important;left:0!important;width:100%!important;z-index:10001!important;background:#000!important}.bssc-fixed-menu{position:fixed!important;top:var(--bssc-motto-height,64px)!important;left:0!important;width:100%!important;z-index:10000!important;background:#000!important;box-shadow:0 3px 16px #0008}.bssc-fixed-menu>nav{background:#000!important}html{scroll-padding-top:calc(var(--bssc-header-height,144px) + 20px)!important}';
doc.head.appendChild(css);
}
banner.classList.add('bssc-fixed-motto');group.classList.add('bssc-fixed-menu');
var spacer=doc.getElementById('bssc-navigation-space');if(!spacer){spacer=doc.createElement('div');spacer.id='bssc-navigation-space';spacer.setAttribute('aria-hidden','true');banner.before(spacer)}
function size(){var bh=banner.getBoundingClientRect().height,nh=group.getBoundingClientRect().height;doc.documentElement.style.setProperty('--bssc-motto-height',bh+'px');doc.documentElement.style.setProperty('--bssc-header-height',(bh+nh)+'px');spacer.style.height=(bh+nh)+'px'}
size();if(!group.dataset.bsscPinned){group.dataset.bsscPinned='true';new w.ResizeObserver(size).observe(banner);w.addEventListener('resize',size)}
}
pin();
if(!doc.documentElement.dataset.bsscStickyWatch){doc.documentElement.dataset.bsscStickyWatch='true';var scheduled;new w.MutationObserver(function(){if(scheduled)return;scheduled=w.setTimeout(function(){scheduled=null;pin()},150)}).observe(doc.body,{childList:true,subtree:true})}
}catch(e){}
})();

/* Club backgrounds: black surfaces, with existing artwork, controls and status stamps retained. */
(function(){
function blackNativeSurfaces(doc){
if(doc.getElementById('bssc-black-native'))return;
var s=doc.createElement('style');s.id='bssc-black-native';s.textContent='html,body,section[data-ux="Section"],footer[data-ux="Footer"],header[data-ux="Header"],nav[data-ux="Block"]{background-color:#000!important;background-image:none!important}';doc.head.appendChild(s);
}
function blackSurfaces(doc){
if(doc.getElementById('bssc-black-surfaces'))return;
var s=doc.createElement('style');s.id='bssc-black-surfaces';
s.textContent='.bssc-black-surface{background-color:#000!important}.bssc-black-gradient{background-image:none!important}';
doc.head.appendChild(s);
var view=doc.defaultView;
var surfaces=Array.from(doc.querySelectorAll('html,body,main,section,article,aside,header,footer,nav,div,form,fieldset,dialog,table,thead,tbody,tr,td,th')).filter(function(el){
return !el.closest('button,[role="button"],[class*="stamp"],[class*="badge"],[class*="icon"],[class*="btn"],[class*="payment"]');
});
// Read computed styles together, then apply classes together to avoid layout thrashing.
var gradients=surfaces.filter(function(el){var bg=view.getComputedStyle(el).backgroundImage;return bg.indexOf('gradient(')!==-1&&bg.indexOf('url(')===-1;});
surfaces.forEach(function(el){el.classList.add('bssc-black-surface');});
gradients.forEach(function(el){el.classList.add('bssc-black-gradient');});
}
blackSurfaces(document);
try{if(/(^|\.)(boneshakerssocialclub\.com|boneshakersocialclub\.godaddysites\.com)$/.test(parent.location.hostname))blackNativeSurfaces(parent.document);}catch(e){}
})();

/* Keep the current GoDaddy header in flow, including after mobile navigation remounts. */
(function(){try{
var d=parent.document,w=parent;
if(d.querySelector('[data-aid="HEADER_SECTION"]'))return;
// The native .org header has no GoDaddy remounts. Do not observe its whole body.
if(w===window&&/(^|\.)boneshakerssocialclub\.org$/i.test(w.location.hostname)&&!d.querySelector('nav[data-ux="Block"][data-nav-measure]'))return;
var st=d.getElementById('bssc-header-offset-fix');
if(!st){st=d.createElement('style');st.id='bssc-header-offset-fix';d.head.appendChild(st);}
st.textContent='nav[data-ux="Block"][data-nav-measure]{position:fixed!important;top:0!important;left:0!important;width:100%!important;background:#000!important;background-image:none!important;backdrop-filter:none!important;z-index:10000!important}html{scroll-padding-top:calc(var(--bssc-header-height,147px) + 20px)}';
function size(){
var n=d.querySelector('nav[data-ux="Block"][data-nav-measure]');if(!n)return;
var h=Math.ceil(n.getBoundingClientRect().height);if(!h)return;
if(n.parentElement.style.minHeight!==h+'px')n.parentElement.style.minHeight=h+'px';
d.documentElement.style.setProperty('--bssc-header-height',h+'px');
if(!n.dataset.bsscHeaderMeasured){n.dataset.bsscHeaderMeasured='true';new w.ResizeObserver(size).observe(n);}
}
size();
if(!d.documentElement.dataset.bsscHeaderRemountWatch){
d.documentElement.dataset.bsscHeaderRemountWatch='true';
var pending=false;
new w.MutationObserver(function(){if(pending)return;pending=true;w.requestAnimationFrame(function(){pending=false;size();});}).observe(d.body,{childList:true,subtree:true});
w.addEventListener('resize',size);
}
}catch(e){}})();

/* Count approved public giving totals when visitors reach them. */
(function(){
document.querySelectorAll('[data-bssc-metric="lifetime"]').forEach(function(el){
if(el.dataset.bsscCountup)return;el.dataset.bsscCountup='true';
var finalText=el.textContent,target=Number(finalText.replace(/[^0-9.]/g,'')),from=Math.min(432000,target);
if(!Number.isFinite(target)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
function run(){var start=null;el.dataset.bsscCountState="running";function tick(now){if(start===null)start=now;var t=Math.min(1,(now-start)/5200),eased=1-Math.pow(1-t,4),latest=el.dataset.bsscGivingFinal||finalText,latestTarget=Number(latest.replace(/[^0-9.]/g,""));el.textContent=(from+(latestTarget-from)*eased).toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2});if(t<1)requestAnimationFrame(tick);else{el.textContent=latest;el.dataset.bsscCountState="complete";}}requestAnimationFrame(tick);}
if('IntersectionObserver'in window){var io=new IntersectionObserver(function(entries){if(entries.some(function(e){return e.isIntersecting})){io.disconnect();run()}},{threshold:.4});io.observe(el);}else run();
});
})();

(function(){try{var d=parent.document;if(!d.getElementById('bssc-compact-spacing')){var s=d.createElement('style');s.id='bssc-compact-spacing';s.textContent='nav[data-nav-measure] > [data-ux="Container"] > [data-ux="Container"]{padding-top:4px!important;padding-bottom:4px!important}section[data-aid="HTML_SECTION_RENDERED"]{padding-top:16px!important}';d.head.appendChild(s)}}catch(e){}})();

(function(){try{var d=parent.document,s=d.getElementById('bssc-compact-spacing-v2');if(!s){s=d.createElement('style');s.id='bssc-compact-spacing-v2';d.head.appendChild(s)}s.textContent='nav[data-nav-measure] > [data-ux="Container"] > [data-ux="Container"]{padding-top:4px!important;padding-bottom:4px!important}img[data-aid="NAV_LOGO_IMAGE_RENDERED"]{width:128px!important;height:128px!important;max-height:128px!important;object-fit:contain!important}section[data-aid="HTML_SECTION_RENDERED"]{padding-top:0!important}@media(max-width:767px){img[data-aid="NAV_LOGO_IMAGE_RENDERED"]{width:88px!important;height:88px!important;max-height:88px!important}}';}catch(e){}})();

(function(){try{var d=parent.document,s=d.getElementById('bssc-no-double-header-gap');if(!s){s=d.createElement('style');s.id='bssc-no-double-header-gap';d.head.appendChild(s)}s.textContent='body section[data-aid="HTML_SECTION_RENDERED"]{padding-top:0!important}body section[data-aid="HTML_SECTION_RENDERED"]::before{content:none!important;display:none!important;height:0!important}';}catch(e){}})();

/* Mobile presentation only: preserve wording, links, artwork and counter behavior. */
(function(){
var s=document.createElement('style');s.id='bssc-mobile-layout-20261016';
s.textContent='@media(max-width:600px){nav[aria-label="Explore our story"] .nav-inner{display:flex!important;flex-wrap:wrap!important;overflow:visible!important;gap:8px!important;width:100%!important;min-width:0!important}nav[aria-label="Explore our story"],nav[aria-label="Section navigation"]{display:flex!important;flex-wrap:wrap!important;overflow:visible!important;height:auto!important;gap:8px!important}nav[aria-label="Explore our story"] a,nav[aria-label="Section navigation"]>a{flex:1 1 125px!important;min-width:0!important;min-height:44px!important;white-space:normal!important;text-align:center!important;justify-content:center!important}.bft-home-feature .goal .stamp{max-width:calc(100% - 32px)!important;min-width:0!important;box-sizing:border-box!important;font-size:19px!important;padding:8px 10px!important;overflow-wrap:normal!important}.bft-home-feature .goal .stamp small{font-size:8px!important;letter-spacing:1px!important}.bft-home-feature .goal{overflow:hidden!important}}@media(max-width:480px){section[aria-labelledby="impact-title"] .stats{grid-template-columns:minmax(0,1fr)!important}section[aria-labelledby="impact-title"] .stat{min-width:0!important}section[aria-labelledby="impact-title"] .num{overflow-wrap:anywhere!important}}';
document.head.appendChild(s);
})();

/* Keep Contact after Support in the desktop menu; member resources remain under More. */
(function(){try{
var d=parent.document;
var s=d.createElement('style');s.id='bssc-contact-main-navigation';
s.textContent='@media(min-width:1024px){nav[data-nav-measure]>[data-ux="Container"]>[data-ux="Container"]{padding-left:24px!important;padding-right:24px!important}nav[data-nav-measure]>[data-ux="Container"]>[data-ux="Container"]>[data-ux="Block"]:first-child{flex:0 0 144px!important}nav[data-nav-measure]>[data-ux="Container"]>[data-ux="Container"]>[data-ux="Block"]:nth-child(2){flex:1 1 auto!important;min-width:0!important}[data-aid="NAV_RENDERED"]>ul>li{padding-left:10px!important;padding-right:10px!important}[data-aid="NAV_RENDERED"]>ul>li:first-child{padding-left:0!important}[data-aid="NAV_RENDERED"]>ul>li:nth-child(-n+8),[data-aid="NAV_RENDERED"]>ul>li:last-child{display:inline-block!important;visibility:visible!important}[data-aid="NAV_RENDERED"]>ul>li:nth-child(n+9):not(:last-child){display:none!important}[data-aid="NAV_RENDERED"]>ul>li:last-child>ul>li:nth-child(-n+8){display:none!important}[data-aid="NAV_RENDERED"]>ul>li:last-child>ul>li:nth-child(n+9){display:block!important}}';
d.head.appendChild(s);
}catch(e){}})();

/* Send only action names and the public page path after Analytics consent. */
(function () {
  "use strict";
  const origin = "https://boneshakerssocialclub.com";
  let host;
  try {
    host = window.parent.location.origin === origin ? window.parent : window;
    if (host.location.origin !== origin) return;
  } catch { return; }
  const currentPath = host.location.pathname.replace(/\/$/, "") || "/";
  const targetPages = new Set(["/request-funding", "/request-event-support", "/club-event-request"]);
  function track(event) {
    const consent = Array.from(host.dataLayer || []).reverse().find(entry =>
      entry?.[0] === "consent" && typeof entry[2]?.analytics_storage === "string");
    if (consent?.[2].analytics_storage !== "granted" || typeof host.gtag !== "function") return;
    host.gtag("event", event, {send_to:"G-DQ98X9H2ET", page_location:origin+currentPath});
  }
  function onClick(event) {
    const control = event.target.closest?.("a[href], [data-open-product]");
    if (!control) return;
    if (currentPath === "/marketplace" && control.matches("#catalog [data-open-product]")) {
      track("bssc_marketplace_item_open");
      return;
    }
    if (!control.href) return;
    const url = new URL(control.href, origin);
    if (url.origin === origin && targetPages.has(url.pathname)) track("bssc_support_link_open");
    if (url.origin === origin && url.pathname === "/event-calendar" && !control.closest("nav")) track("bssc_event_open");
    if (currentPath === "/event-calendar" && url.hostname === "www.google.com" && url.pathname === "/calendar/render") track("bssc_calendar_add");
    if (currentPath === "/bikes-for-tykes" && /^(www\.)?paypal\.com$/.test(url.hostname) && url.pathname.startsWith("/donate")) track("bssc_donate_click");
  }
  if (!document.documentElement.hasAttribute("data-bssc-action-tracking")) {
    document.documentElement.setAttribute("data-bssc-action-tracking", "");
    document.addEventListener("click", onClick, true);
    if (currentPath === "/request-funding") {
      const form = document.getElementById("bssc-fund-request");
      form?.addEventListener("input", () => track("bssc_support_request_start"), {once:true});
    }
  }
  if (host !== window && !host.document.documentElement.hasAttribute("data-bssc-action-tracking")) {
    host.document.documentElement.setAttribute("data-bssc-action-tracking", "");
    host.document.addEventListener("click", onClick, true);
  }
})();

/* Ride Partners: use club-owned originals for the three legacy external logo URLs.
   Keep the GoDaddy card links, fallback text, and existing object-fit styles intact. */
(function(){
  var base="/management/assets/sponsor-logos/";
  var logos={
    "Fusion Cycles":{old:"https://www.fusioncyclesinc.com/portals/fusioncyclesinc/Fusion%20Cycles%20new%20logo1.png?ver=rrmPfP1BisOqPDaliMRHuA%3d%3d",file:"fusion-cycles.png"},
    "Sunrise Cycles":{old:"https://www.sunrisecycle.com/portals/sunrisecycle/Skins/sunrisecycle-EightyFour//images/logo.png",file:"sunrise-cycles.png"},
    "Commitment Issues":{old:"https://www.commitmentissuesband.com/logo1200-transparent.png",file:"commitment-issues.jpg"}
  };
  document.querySelectorAll(".rp-donor-card img").forEach(function(img){
    var logo=logos[img.alt];
    if(!logo||img.getAttribute("src")!==logo.old)return;
    var fallback=img.parentElement.querySelector(".rp-logo-fallback");
    function showLogo(){img.hidden=false;if(fallback)fallback.hidden=true;}
    img.removeAttribute("srcset");
    img.addEventListener("load",showLogo);
    img.src=base+logo.file;
    showLogo();
  });
})();
