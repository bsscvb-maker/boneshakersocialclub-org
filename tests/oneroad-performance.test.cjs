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
 const frames=[];const c=vm.createContext({viewEpoch:1,performance:{now:()=>0},requestAnimationFrame:fn=>frames.push(fn)});
 vm.runInContext(source('member-fragment.js')+'\nthis.start=startMotoCounters;',c);
 function mock(){let duration;const chars=[{textContent:'4'},{textContent:'2'}];const meter={dataset:{value:'42',decimals:'0',width:'2',suffix:'',motoState:'complete'},querySelectorAll:()=>chars};return {chars,meter,el:{isConnected:true,style:{setProperty:(k,v)=>duration=v},querySelectorAll:()=>[meter]},duration:()=>duration}}
 const a=mock();c.start(a.el);assert.equal(a.duration(),'900ms');assert.equal(frames.length,1);assert.equal(a.meter.dataset.motoState,'running');frames.shift()(900);assert.equal(a.chars.map(x=>x.textContent).join(''),'42');assert.equal(a.meter.dataset.motoState,'complete');
 const b=mock();c.start(b.el);assert.equal(b.duration(),'0ms');assert.equal(frames.length,0);assert.equal(b.chars.map(x=>x.textContent).join(''),'42');c.viewEpoch=2;const d=mock();c.start(d.el);assert.equal(d.duration(),'900ms');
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
test('Management home overview preserves all seven ranges and marks them background reads',async()=>{
 const calls=[];let rendered;const c=vm.createContext({document:{getElementById:()=>({})},accessToken:'session-a',operationsOverviewLoading:false,operationsOverviewLoadedAt:0,FINANCE_SPREADSHEET_ID:'finance',MEMBERSHIP_SPREADSHEET_ID:'membership',BFT_SPREADSHEET_ID:'bft',MARKETPLACE_SPREADSHEET_ID:'marketplace',getSheetValues:async(...args)=>{calls.push(args);return []},renderOperationsOverview:v=>rendered=v});
 vm.runInContext(source('manager-overview.js')+'\nthis.load=loadOperationsOverview;',c);await c.load(true);assert.equal(calls.length,7);assert.ok(calls.every(x=>x[3]===false));assert.equal(calls[6][2],'UNFORMATTED_VALUE');assert.equal(rendered.length,7);assert.ok(rendered.every(x=>x.status==='fulfilled'));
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
