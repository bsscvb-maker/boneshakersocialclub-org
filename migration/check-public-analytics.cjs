const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const tag=fs.readFileSync(path.join(__dirname,'../docs/assets/public-analytics.js'),'utf8');
const report=fs.readFileSync(path.join(__dirname,'../docs/management/website-analytics.js'),'utf8');
class El {constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this.listeners={};this.textContent='';this.isConnected=true;this.disabled=false;this.hidden=false;this.nodes=new Map();}append(...els){this.children.push(...els)}remove(){this.removed=true}setAttribute(k,v){this[k]=v}addEventListener(k,fn){this.listeners[k]=fn}replaceChildren(...els){this.children=els}getClientRects(){return [{}]}querySelector(sel){if(!this.nodes.has(sel))this.nodes.set(sel,new El());return this.nodes.get(sel)}}
function tagCase(url,preference,nav={},referrer='https://evil.example/path?name=private'){
 const head=new El(),body=new El(),footer=new El('footer');const u=new URL(url);let choice=preference;
 const document={head,body,title:'Public page',readyState:'complete',querySelector:()=>footer,createElement:t=>new El(t),referrer};
 const context={window:{},location:{protocol:u.protocol,hostname:u.hostname,pathname:u.pathname,origin:u.origin,reload:()=>{}},navigator:nav,localStorage:{getItem:()=>choice,setItem:(k,v)=>{choice=v}},document,URL,Set,Date};vm.runInNewContext(tag,context);return {context,head,body,footer,getChoice:()=>choice};
}
const none=tagCase('https://boneshakerssocialclub.org/?email=x@y.com',null);assert.equal(none.head.children.length,0);assert.equal(none.body.children.length,1);none.body.children[0].children[1].children[0].listeners.click();assert.equal(none.getChoice(),'allow');assert.equal(none.head.children.length,1);assert.equal(none.context.window.dataLayer.filter(a=>a[0]==='event').length,1);const e=none.context.window.dataLayer.find(a=>a[0]==='event');assert.equal(e[1],'page_view');assert.equal(e[2].page_location,'https://boneshakerssocialclub.org/');assert.equal(e[2].page_referrer,'https://evil.example');
for(const u of ['https://boneshakerssocialclub.com/','http://boneshakerssocialclub.org/','https://boneshakerssocialclub.org/member-login/','https://boneshakerssocialclub.org/management/','https://boneshakerssocialclub.org/guest-waiver.html','https://boneshakerssocialclub.org/forms-live/'])assert.equal(tagCase(u,'allow').head.children.length,0,u);
assert.equal(tagCase('https://boneshakerssocialclub.org/','deny').head.children.length,0);assert.equal(tagCase('https://boneshakerssocialclub.org/','allow',{globalPrivacyControl:true}).head.children.length,0);assert.equal(tagCase('https://boneshakerssocialclub.org/','allow',{doNotTrack:'1'}).head.children.length,0);assert.equal(tagCase('https://www.boneshakerssocialclub.org/events.html','allow').head.children.length,1);
const doc={visibilityState:'visible',createElement:t=>new El(t),getElementById:()=>null};const window={};const target=new El();const called=[];const timers=new Map();const cleared=[];let realtimeValues=['1','2','4','0'],realtimeStream='16625008881',realtimeError=false;
const fetch=async(url,options)=>{const req=JSON.parse(options.body);const live=url.endsWith(':runRealtimeReport');called.push({req,live});if(live&&realtimeError)return {ok:false,status:500};return {ok:true,json:async()=>live?{rows:[{dimensionValues:[{value:realtimeStream}],metricValues:realtimeValues.map(value=>({value}))}]}:{rows:[]}};};
vm.runInNewContext(report,{window,document:doc,fetch,accessToken:'synthetic',AbortSignal,Intl,Number,Map,Boolean,Math,Date,Promise,setInterval:(fn,ms)=>{timers.set(ms,fn);return ms},clearInterval:id=>cleared.push(id)});
window.BSSCWebsiteAnalytics.render(target);
const settle=()=>new Promise(r=>setImmediate(r));
(async()=>{
 await settle();await settle();
 assert.equal(called.length,14);
 for(const {req,live} of called){
  const str=JSON.stringify(req.dimensionFilter);assert.ok(str.includes('16625008881'));assert.ok(!str.includes('boneshakerssocialclub.com'));
  if(live){assert.deepEqual(req.dimensionFilter,{filter:{fieldName:'streamId',stringFilter:{matchType:'EXACT',value:'16625008881'}}});assert.deepEqual(req.dimensions,[{name:'streamId'}]);}
  else assert.ok(str.includes('boneshakerssocialclub.org'));
 }
 assert.ok(target.innerHTML.includes('Official public website'));assert.ok(target.innerHTML.includes('New versus returning'));assert.ok(target.innerHTML.includes('Realtime activity'));
 const section=target.querySelector('.website-analytics'),cardRoot=section.querySelector('[data-live-totals]'),liveStatus=section.querySelector('[data-live-status]');
 const figures=()=>cardRoot.children.map(c=>c.children[1].textContent);
 assert.deepEqual(figures(),['1','2','4','0']);assert.match(liveStatus.textContent,/Updated .*\.org stream only/);
 assert.equal(typeof timers.get(60000),'function');assert.equal(typeof timers.get(300000),'function');
 realtimeValues=['2','3','7','1'];timers.get(60000)();await settle();assert.equal(called.length,15);assert.deepEqual(figures(),['2','3','7','1']);
 timers.get(300000)();await settle();await settle();assert.equal(called.length,28);
 doc.visibilityState='hidden';timers.get(60000)();timers.get(300000)();await settle();assert.equal(called.length,28);doc.visibilityState='visible';
 realtimeStream='16373330314';timers.get(60000)();await settle();assert.match(liveStatus.textContent,/unexpected stream/);assert.deepEqual(figures(),['2','3','7','1']);
 realtimeError=true;timers.get(60000)();await settle();assert.match(liveStatus.textContent,/Realtime report unavailable/);assert.deepEqual(figures(),['2','3','7','1']);
 section.isConnected=false;timers.get(60000)();timers.get(300000)();assert.deepEqual(cleared,[60000,300000]);
 console.log('PASS: public analytics privacy, strict core and realtime stream filters, real API response rendering, both automatic refresh timers, hidden-tab and detached-section pause, and fail-closed realtime errors');
})().catch(error=>{console.error(error);process.exitCode=1});
