import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src=fs.readFileSync(new URL('../docs/management/admin-workspace.mjs',import.meta.url),'utf8');
const start=src.indexOf('const apiProviders=['), end=src.indexOf('async function apiManager(',start);
assert.ok(start>0 && end>start);
const context={ Date, Map, Set, Number, JSON, esc:x=>String(x).replace(/[&<>"']/g,' '),date:x=>String(x),exStatus:(label,tone)=>'STATUS:'+label+':'+tone,exGauge:(value,label)=>'GAUGE:'+value+':'+label,exCard:(label,html)=>label+html,exButton:()=>'',exExternal:()=>'' };
vm.createContext(context);
vm.runInContext(src.slice(start,end)+'\nthis.render=drawApiManager; this.result=apiResult;',context);
const now=new Date().toISOString();
const rows=[
{id:'github',status:'ok',checkedAt:now,data:{state:'completed',conclusion:'success'}},
{id:'pagespeed',status:'error',reason:'HTTP 429',checkedAt:now},
{id:'weather',status:'ok',checkedAt:now,data:{activeAlerts:0,periods:[]}},
{id:'nhtsa',status:'ok',checkedAt:now,data:{motorcycleMakes:1722}},
{id:'dmarc-dns',status:'ok',checkedAt:now,data:{recordFound:false}}
];
const target={innerHTML:''};
context.render(target,{collectedAt:now,byId:new Map(rows.map(x=>[x.id,x]))});
assert.match(target.innerHTML,/GAUGE:3\/5:Public checks passed/);
assert.match(target.innerHTML,/GAUGE:2:Probe issues/);
assert.match(target.innerHTML,/GAUGE:6:Private pending · 1 held/);
assert.match(target.innerHTML,/STATUS:Rate limited:amber/);
assert.match(target.innerHTML,/STATUS:On hold:neutral/);
assert.match(target.innerHTML,/STATUS:Profile insights verified:amber/);
assert.match(target.innerHTML,/professional_dashboard/);
assert.match(target.innerHTML,/No DMARC record returned/);
assert.match(target.innerHTML,/STATUS:Bounce check verified/);
assert.match(target.innerHTML,/STATUS:Meeting series synced:amber/);
assert.match(target.innerHTML,/STATUS:Read-only API verified:amber/);
assert.ok(!target.innerHTML.includes('100% complete'));
assert.match(context.result('pagespeed',{status:'ok',data:{performance:87,accessibility:93,seo:100}}),/Performance 87 \/ 100 · Accessibility 93 \/ 100 · SEO 100 \/ 100/);
assert.match(context.result('pagespeed',{status:'ok',data:{performance:101,accessibility:-1,seo:null}}),/Performance Unavailable · Accessibility Unavailable · SEO Unavailable/);
context.render(target,null,true);
assert.match(target.innerHTML,/STATUS:Status unavailable:amber/);
assert.match(target.innerHTML,/STATUS:On hold:neutral/);
console.log('API Manager rendering: hold, profile-only, quota warning, private pending, public-only scores, and unavailable evidence passed.');
