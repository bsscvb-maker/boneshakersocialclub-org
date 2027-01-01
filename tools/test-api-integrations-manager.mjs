import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src=fs.readFileSync(new URL('../docs/management/admin-workspace.mjs',import.meta.url),'utf8');
const start=src.indexOf('const apiProviders=['), end=src.indexOf('async function apiManager(',start);
assert.ok(start>0 && end>start);
const context={ Date, Map, Set, Number, JSON, esc:x=>String(x).replace(/[&<>"']/g,' '),date:x=>String(x),exStatus:(label,tone)=>'STATUS:'+label+':'+tone,exGauge:(value,label)=>'GAUGE:'+value+':'+label,exCard:(label,html)=>label+html,exButton:()=>'',exExternal:()=>'' };
vm.createContext(context);
vm.runInContext(src.slice(start,end)+'\nthis.render=drawApiManager; this.result=apiResult; this.parse=parsePrivateEvidence; this.privateRead=apiPrivateEvidence;',context);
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

const privateRows=[['provider','status','checkedAt','source','dataJson'],
['search-console','error',now,'Search Console API',JSON.stringify({reason:'HTTP 403 API_DISABLED'})],
['calendar','ok',now,'Google Calendar API',JSON.stringify({next31Count:1,recurringGeneralMeetingVerified:true,verifiedOccurrences:17,bikeNightOccurrences:7,nextMeetingDate:'2027-01-05',calendarTimeZone:'America/New_York',fullySynced:false})],
['gmail','ok',now,'Gmail API',JSON.stringify({bounceCount:0,windowDays:7})],
['drive','ok',now,'Google Drive API',JSON.stringify({verifiedConfigBackup:true,sha256Verified:true,backupSizeBytes:54406,clubDataBackup:false,migrationBackupsVerified:10,ownerOnlyMigrationBackups:6,nonPublicMigrationBackups:10,migrationBackupDate:'2026-12-25'})],
['dmarc-dns','ok',now,'DMARC aggregate report',JSON.stringify({reportMessages:0,windowDays:30,parsedReports:0})],
['vdot','pending','','VDOT SmarterRoads'],['facebook','pending','','Facebook professional insights'],['pagespeed-lab','ok',now,'Google Lighthouse CLI',JSON.stringify({performance:98,accessibility:95,seo:45,runId:'52034374978',auditUrl:'https://boneshakerssocialclub.org/'})]];
const p=context.parse({values:privateRows});
context.render(target,{collectedAt:now,byId:new Map(rows.map(x=>[x.id,x]))},false,p);
assert.match(target.innerHTML,/STATUS:API disabled:red/);
assert.match(target.innerHTML,/HTTP 403 API_DISABLED/);
assert.match(target.innerHTML,/STATUS:Bounce check verified:green/);
assert.match(target.innerHTML,/STATUS:Meeting sync verified:amber/);
assert.match(target.innerHTML,/7 Bike Nights verified/);
assert.match(target.innerHTML,/STATUS:Configuration backup verified:amber/);
assert.match(target.innerHTML,/10 dated source migration backups found; 10 non-public, 6 owner-only/);
assert.match(target.innerHTML,/No DMARC record returned/);
assert.match(target.innerHTML,/0 matching DMARC report messages/);
assert.match(target.innerHTML,/GAUGE:5:Private pending · 1 held/);
assert.match(target.innerHTML,/STATUS:Rate limited:amber/);
assert.match(target.innerHTML,/Separate Google Lighthouse mobile lab audit \(not the PageSpeed API\): Performance 98 \/ 100 · Accessibility 95 \/ 100 · SEO 45 \/ 100/);
assert.match(target.innerHTML,/actions\/runs\/52034374978/);
const badLab=structuredClone(privateRows);badLab[8][4]=JSON.stringify({performance:101,accessibility:95,seo:45,runId:'52034374978',auditUrl:'https://boneshakerssocialclub.org/'});const badLabResult=context.parse({values:badLab});assert.equal(badLabResult.get('pagespeed-lab').status,'invalid');assert.equal(badLabResult.get('gmail').data.bounceCount,0);
const oldSchema=context.parse({values:privateRows.slice(0,8)});assert.equal(oldSchema.get('gmail').data.bounceCount,0);assert.equal(oldSchema.has('pagespeed-lab'),false);
const oldLab=structuredClone(privateRows);oldLab[8][2]='2025-01-01T00:00:00.000Z';context.render(target,{collectedAt:now,byId:new Map(rows.map(x=>[x.id,x]))},false,context.parse({values:oldLab}));assert.match(target.innerHTML,/Separate Google Lighthouse mobile lab audit \(not the PageSpeed API\): stale result/);
const malformed=structuredClone(privateRows);malformed[3][4]='{"bounceCount":-1,"windowDays":7}';
const isolated=context.parse({values:malformed});
assert.equal(isolated.get('gmail').status,'invalid');
assert.equal(isolated.get('gmail').data,undefined);
assert.equal(isolated.get('calendar').data.next31Count,1);
assert.equal(isolated.get('drive').status,'ok');
const wrong=structuredClone(privateRows);wrong[4][3]='Other';
assert.throws(()=>context.parse({values:wrong}),/Invalid private evidence source/);
const stale=structuredClone(privateRows);stale[3][2]='2025-01-01T00:00:00.000Z';
context.render(target,null,false,context.parse({values:stale}));assert.match(target.innerHTML,/STATUS:Private result stale:amber/);
let fetches=0;context.owner=()=>false;context.fetch=async()=>{fetches++;throw Error('should not fetch')};
await assert.rejects(context.privateRead(),/Owner required/);assert.equal(fetches,0);
context.owner=()=>true;context.getToken=()=> 'test-token';context.AbortSignal=AbortSignal;
context.fetch=async(url,options)=>{fetches++;assert.match(url,/^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/[^/]+\/values\/Evidence%21A1%3AE9/);assert.equal(options.headers.Authorization,'Bearer test-token');assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');return {ok:true,json:async()=>({values:privateRows})}};
assert.equal((await context.privateRead()).get('gmail').data.bounceCount,0);
context.fetch=async()=>{context.owner=()=>false;return {ok:true,json:async()=>({values:privateRows})}};
await assert.rejects(context.privateRead(),/Private evidence unavailable/);
console.log('Private owner-only evidence: bounds, source validation, stale state, owner guard, fixed range, no-cache, session revocation and per-provider evidence passed.');

// Verify both cached navigation imports resolve to the same versioned release bridge.
// Compare the exact resolved file with the tested canonical source; never bypass a mismatch.
const portalIndex=fs.readFileSync(new URL('../docs/management/index.html',import.meta.url),'utf8');
const mapMatch=portalIndex.match(/<script type="importmap" id="bssc-admin-evidence-release-map">([^<]+)<\/script>/);
assert.ok(mapMatch,'Missing owner-only manager release map');
const releaseMap=JSON.parse(mapMatch[1]);
const specifiers=['./admin-workspace.mjs?v=20261226-api-integrations4','./admin-workspace.mjs?v=20261226-api-private-evidence1'];
const targetPath=releaseMap.imports[specifiers[0]];
assert.equal(releaseMap.imports[specifiers[1]],targetPath);
assert.match(targetPath,/^\.\/admin-workspace-evidence-release-lighthouse1\.mjs(?:\?v=[A-Za-z0-9._-]+)?$/);
const releaseURL=new URL(targetPath,new URL('../docs/management/',import.meta.url));
releaseURL.search='';
assert.equal(fs.readFileSync(releaseURL,'utf8'),src);
console.log('Release cache bridge: both observed import specifiers resolve to the exact tested owner-only manager.');
