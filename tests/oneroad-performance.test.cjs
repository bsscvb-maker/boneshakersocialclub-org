const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,'..','docs',file),'utf8');
const member = read('member-login/index.html');
const management = read('management/index.html');
const homepage = read('index.html');
const between=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a);assert.ok(a>=0&&b>a,'Expected source boundary: '+start);return text.slice(a,b)};
const source = name => ({
 'public-website.js':()=>read('management/public-website.js'),
 'home-inline-5.js':()=>between(homepage,'/* Count approved public giving totals when visitors reach them. */','</script>'),
 'member-fragment.js':()=>between(member,'const MOTO_SWEEP_MS','let activeMenuCleanup'),
 'manager-fragment.js':()=>between(management,'    async function startPortalSession()','    function setAuthLoading('),
 'home-refresh.js':()=>read('management/home-refresh.js'),
 'manager-overview.js':()=>between(management,'    async function loadOperationsOverview(','    async function updateSheetCell('),
 'fetch-wrapper.js':()=>between(management,' window.fetch=async function(input,options){'," document.addEventListener('click'").replace(' window.fetch=async function(input,options){','async function optimizedFetch(input,options){').replace(/};\s*$/,'}')
}[name])();
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const shared=source('public-website.js').split('/* Use the same public finance data as the homepage, keeping verified fallbacks offline. */')[1].split('var today=annual.dateISO();')[0];
function publicEnvironment(metric,hidden=false){
 let count=0;let resolve;const events={};const timers=[];
 const element={dataset:{bsscMetric:'lifetime'},textContent:'old'};
 const context=vm.createContext({Intl,d:{},annual:{givingForYear:x=>x},document:{hidden,querySelector:()=>metric?element:null,querySelectorAll:()=>metric?[element]:[],addEventListener:(event,handler)=>events[event]=handler},fetch:()=>{count++;return new Promise(r=>resolve=r);},setInterval:fn=>timers.push(fn)});
 vm.runInContext(shared,context);
 return {context,element,events,timers,count:()=>count,resolve:()=>resolve({ok:true,json:async()=>({year:2026,lifetime:20,ytd:10})})};
}
test('homepage/non-metric pages make zero shared giving reads',()=>{const e=publicEnvironment(false);assert.equal(e.count(),0);assert.equal(e.timers.length,0)});
test('shared giving pages deduplicate in-flight reads and pause hidden refresh',async()=>{const e=publicEnvironment(true);assert.equal(e.count(),1);e.timers[0]();assert.equal(e.count(),1);e.resolve();await flush();assert.equal(e.count(),1);e.context.document.hidden=true;e.timers[0]();assert.equal(e.count(),1);e.context.document.hidden=false;e.events.visibilitychange();assert.equal(e.count(),2);e.resolve();await flush()});
test('public homepage retains its own totals refresh and stops replaying counters',()=>{const s=source('home-inline-5.js');assert.equal((s.match(/fetch\('/g)||[]).length,1);assert.ok(s.includes('document.hidden || refreshing'));assert.ok(!s.includes('setTimeout(play'));assert.ok(s.includes('show(totals.lifetime, totals.ytd)'))});
test('Members Only animates on initial dashboard entry, then renders final values on return',()=>{
 const frames=[];const c=vm.createContext({viewEpoch:1,matchMedia:()=>({matches:false}),performance:{now:()=>0},requestAnimationFrame:fn=>frames.push(fn)});
 vm.runInContext(source('member-fragment.js')+'\nthis.start=startMotoCounters;',c);
 function mock(){let duration;const chars=[{textContent:'4'},{textContent:'2'}];const meter={dataset:{value:'42',decimals:'0',width:'2',suffix:'',motoState:'complete'},querySelectorAll:()=>chars};return {chars,meter,el:{isConnected:true,style:{setProperty:(k,v)=>duration=v},querySelectorAll:()=>[meter]},duration:()=>duration}}
 const a=mock();c.start(a.el);assert.equal(a.duration(),'2500ms');assert.equal(frames.length,1);assert.equal(a.meter.dataset.motoState,'running');for(const [ms,expected] of [[300,'00'],[1550,'21'],[2800,'42']]){frames.shift()(ms);assert.equal(a.chars.map(x=>x.textContent).join(''),expected);}assert.equal(a.chars.map(x=>x.textContent).join(''),'42');assert.equal(a.meter.dataset.motoState,'complete');
 const b=mock();c.start(b.el);assert.equal(b.duration(),'0ms');assert.equal(frames.length,0);assert.equal(b.chars.map(x=>x.textContent).join(''),'42');c.viewEpoch=2;const d=mock();c.start(d.el);assert.equal(d.duration(),'2500ms');
});
test('Management reveals the authenticated shell without waiting for background workbooks',async()=>{
 let hidden=false;const gate={classList:{add:x=>{if(x==='hidden')hidden=true},remove:x=>{if(x==='hidden')hidden=false},contains:()=>hidden}};const auth={textContent:''};
 const c=vm.createContext({accessToken:'session-a',document:{getElementById:k=>k==='authGate'?gate:k==='authError'?auth:{classList:{contains:()=>false}}},setAuthLoading:()=>{},requestAnimationFrame:fn=>queueMicrotask(fn),queueMicrotask,showModule:()=>{},loadAdminSystemStatus:()=>new Promise(()=>{}),loadOperationsOverview:()=>new Promise(()=>{}),loadSharedPortalAudit:()=>{throw Error('audit before background work settles')},setTimeout,URL,URLSearchParams,location:{href:'https://example.test/management/',search:''},history:{replaceState:()=>{}},console,activeSheetReads:1,sheetReadQueue:[1],sheetReadsInFlight:new Set([1])});
 vm.runInContext(source('manager-fragment.js')+'\nthis.finish=finishPortalLogin;',c);
 await c.finish();assert.equal(hidden,true);assert.equal(auth.textContent,'');
 c.accessToken='';await c.finish();assert.equal(hidden,false);assert.match(auth.textContent,/session ended/);
});
test('management artwork loads only when a tile approaches viewport',()=>{
 let observed,callback;const art={style:{},setAttribute(){}};const card={dataset:{moduleCard:'finance'},style:{setProperty(){}},querySelector:sel=>sel==='h2'?{textContent:'Finance'}:{textContent:'Open',dataset:{},setAttribute(){}},prepend(){}};
 const c=vm.createContext({document:{getElementById:()=>({querySelectorAll:()=>[card]}),body:{classList:{add(){}}},head:{append(){}},createElement:tag=>tag==='button'?art:{}},localStorage:{removeItem(){}},IntersectionObserver:class{constructor(fn){callback=fn}observe(el){observed=el}unobserve(el){assert.equal(el,art)}}});
 vm.runInContext(source('home-refresh.js'),c);assert.equal(observed,art);assert.equal(art.style.backgroundImage,undefined);callback([{target:art,isIntersecting:true}]);assert.equal(art.style.backgroundImage,'url(assets/portal-finance.webp)');
});
test('Management home overview loads current membership on refresh without legacy roster batches and renders independently',async()=>{
 const calls=[],batches=[],renders=[],rosterReads=[];let releaseFinance;
 const slowFinance=new Promise(resolve=>releaseFinance=resolve);
 const c=vm.createContext({document:{getElementById:()=>({})},accessToken:'session-a',operationsOverviewLoading:false,operationsOverviewLoadedAt:0,FINANCE_SPREADSHEET_ID:'finance',MEMBERSHIP_SPREADSHEET_ID:'membership',BFT_SPREADSHEET_ID:'bft',MARKETPLACE_SPREADSHEET_ID:'marketplace',financeAggregateReader:async()=>({read:async(_key,fallback)=>{await slowFinance;return {source:'sheets',legacy:await fallback()}}}),getSheetValues:async(...args)=>{calls.push(args);return []},getSheetRanges:async(...args)=>{batches.push(args);return [[],[]]},renderOperationsOverview:(...args)=>renders.push(args)});
 c.readCurrentRoster=async force=>{rosterReads.push(force);return [['Status','First Name','Last Name','Director Position'],['Active','A','Member','Director'],['Suspended','B','Member','']]};
 vm.runInContext(between(management,'function currentRosterSummary(','function readCurrentRoster(')+source('manager-overview.js')+'\nthis.load=loadOperationsOverview;',c);
 const running=c.load(true);await flush();
 assert.equal(batches.length,0);assert.deepEqual(rosterReads,[true]);assert.equal(renders.at(-1)[0][1].value[15][2],1);
 assert.equal(calls.length,2);assert.ok(renders.some(([r,n,f,p])=>r[1].status==='fulfilled'&&r[4].status==='fulfilled'&&r[0].status==='pending'&&p===true&&f===false));
 releaseFinance();await running;assert.equal(calls.length,4);assert.ok(calls.every(x=>x[3]===false));assert.ok(!calls.some(x=>x[0].includes('Transactions-2026')));
 const [result,native,failed,pending]=renders.at(-1);assert.equal(result.length,7);assert.ok(result.every(x=>x.status==='fulfilled'));assert.equal(failed,false);assert.equal(pending,false);
});
test('Current roster counts and on-demand behavior',()=>{require('./oneroad-2027-counts.cjs')});
test('Management never paints an outstanding response after the authenticated session has changed',async()=>{
 let resolveFinance;const renders=[];const c=vm.createContext({document:{getElementById:()=>({})},accessToken:'session-a',operationsOverviewLoading:false,operationsOverviewLoadedAt:0,FINANCE_SPREADSHEET_ID:'finance',MEMBERSHIP_SPREADSHEET_ID:'membership',BFT_SPREADSHEET_ID:'bft',MARKETPLACE_SPREADSHEET_ID:'marketplace',financeAggregateReader:async()=>({read:()=>new Promise(resolve=>resolveFinance=resolve)}),getSheetValues:async()=>[],getSheetRanges:async()=>[[],[]],renderOperationsOverview:(...args)=>renders.push(args)});
 vm.runInContext(source('manager-overview.js')+'\nthis.load=loadOperationsOverview;',c);const running=c.load(true);await flush();assert.ok(renders.length);const before=renders.length;c.accessToken='session-b';resolveFinance({source:'firebase',view:{}});await running;assert.equal(renders.length,before);
});
test('Public first-view media is prioritized and counters settle within a second',()=>{
 assert.match(homepage,/<img class="heroImg" fetchpriority="high" decoding="async"/);assert.equal((homepage.match(/loading="lazy" decoding="async" src="assets\/payment-icons\//g)||[]).length,5);assert.match(source('home-inline-5.js'),/const lifetimeDuration = 900;/);
});
test('Member Firebase app and auth modules are preloaded and started concurrently',()=>{
 assert.equal((member.match(/rel="modulepreload" href="https:\/\/www\.gstatic\.com\/firebasejs\/11\.10\.0\/firebase-(?:app|auth)\.js"/g)||[]).length,2);assert.match(member,/const \[\{initializeApp\},sdk\]=await Promise\.all\(\[import\(/);assert.match(member,/authSDK=sdk;\s*auth=authSDK\.getAuth/);
});
test('Management fetch wrapper does not duplicate or buffer response bodies',async()=>{
 let done=0;const response={clone:()=>{throw Error('Response cloned unnecessarily')}};const c=vm.createContext({begin:()=>()=>done++,original:async()=>response});
 vm.runInContext(source('fetch-wrapper.js')+'\nthis.load=optimizedFetch;',c);assert.equal(await c.load('https://example.test'),response);assert.equal(done,1);
});

test('Member login no longer prefetches private dues, directory and finance while on other pages',()=>{
 assert.ok(!member.includes('scheduleMemberWarmup('));
 assert.ok(member.includes("async function api(path,body"));
 assert.ok(member.includes("cachedDuesRead():cachedMemberRead('finance')"));
 assert.ok(member.includes("cachedMemberRead('directory')"));
 assert.ok(member.includes("api('/session',undefined,{signal})"));
});

// FND-06: exercise the exact shared production helper without a portal session.
test('shared load-on-demand cache isolates modules, refreshes explicitly and rejects stale work',async()=>{
 const start=management.indexOf('function createPortalDemand(');
 const end=management.indexOf('window.BSSCPortalDemand=createPortalDemand',start);
 assert.ok(start>=0 && end>start);
 const source=management.slice(start,end);
 assert.doesNotMatch(source,/\b(?:setInterval|setTimeout|fetch|onSnapshot|requestAnimationFrame)\s*\(/);
 const create=vm.runInNewContext('('+source.trim()+')',{structuredClone});
 let token='fixture',calls=0;
 const cache=create(()=>token);
 const pull=(domain,key='summary',refresh=false)=>cache.read(domain,key,refresh,async()=>[{n:++calls}]);
 const [a,b]=await Promise.all([pull('membership'),pull('membership')]);
 a[0].n=0;
 assert.equal(b[0].n,1);
 assert.equal((await pull('membership'))[0].n,1);
 await pull('bft');
 await pull('membership','detail');
 assert.equal(calls,3);
 cache.invalidate('membership');
 assert.equal((await pull('bft'))[0].n,2);
 assert.equal((await pull('membership'))[0].n,4);
 assert.equal((await pull('membership','summary',true))[0].n,5);
 assert.equal((await pull('membership'))[0].n,5);
 const stale=pull('membership','pending');
 cache.invalidate('membership');
 await assert.rejects(stale,/Data changed/);
 const pending=pull('bft','late');
 token='new-session';
 await assert.rejects(pending,/Session changed/);
 assert.equal((await pull('bft'))[0].n,8);
 token=null;
 await assert.rejects(pull('membership'),/Sign in/);
 assert.equal(calls,8);
});
