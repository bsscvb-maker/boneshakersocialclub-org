import {mountMigrationTracker,parseMigrationTracker} from './migration-status.mjs?v=20261227-evidence2';
import { BUDGET_METRICS, budgetDay, parseLedger, budgetForDay, budgetRemaining, budgetState, reserveBeforeRun, REHEARSAL_RESERVATION, GIB, MAX_FREE_USAGE, ACTUAL_CAUTION_RATIO } from './oneroad-budget.mjs?v=20261226-spark-full21';
// BSSC OneRoad: read-only monitoring and migration planning. No cloud data writes or stored monitoring credentials.
export const METRICS = Object.freeze([
  {id:'reads',label:'Document reads',limit:50000,period:'daily',unit:'',integer:true},
  {id:'writes',label:'Document writes',limit:20000,period:'daily',unit:'',integer:true},
  {id:'deletes',label:'Document deletes',limit:20000,period:'daily',unit:'',integer:true},
  {id:'storage',label:'Database storage',limit:1,period:'persistent',unit:' GiB',integer:false},
  {id:'egress',label:'Outbound data transfer',limit:10,period:'monthly',unit:' GiB',integer:false}
]);
export const CAUTION = .80, HOLD = 1, ACTUAL_CAUTION = ACTUAL_CAUTION_RATIO, ACTUAL_HOLD = MAX_FREE_USAGE, MAX_AGE_MS = 15*60*1000;
const moneyless = new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
const fmt = (v,m) => moneyless.format(v)+m.unit;
const percentFmt = new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const compactPercent = ratio => ratio===null?'—':ratio>9.99?'999+%':percentFmt.format(ratio*100)+'%';
const pacific = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
function periodKey(date,period) {
  const p=Object.fromEntries(pacific.formatToParts(date).map(({type,value})=>[type,value]));
  return period==='daily'?p.year+'-'+p.month+'-'+p.day:period==='monthly'?p.year+'-'+p.month:'persistent';
}
export function parseMetric(value,metric) {
  if (typeof value==='string' && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return null;
  if (typeof value!=='string' && typeof value!=='number') return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0&&(!metric.integer||Number.isSafeInteger(n))?n:null;
}
export function level(value,limit,caution=CAUTION,hold=HOLD) {
  if (!Number.isFinite(value)||value<0) return 'unknown';
  const ratio=value/limit;
  return ratio>=hold-1e-12?'red':ratio>=caution-1e-12?'yellow':'green';
}
export function actualLevel(value,limit){return level(value,limit,ACTUAL_CAUTION,ACTUAL_HOLD);}
export const RELAY_REFRESH=5*60*1000;
// Calls only the loopback bridge installed on the Windows collector PC.
export const WINDOWS_REFRESH_URL='http://127.0.0.1:48763';
export const WINDOWS_REFRESH_POLL_MS=15000;
export const WINDOWS_REFRESH_TIMEOUT_MS=270000;
export async function requestWindowsCollector({fetcher=fetch,signal}={}){
  const headers={'X-BSSC-OneRoad-Refresh':'1'};
  const options={mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal};
  const challenge=await fetcher(WINDOWS_REFRESH_URL+'/challenge',{...options,method:'GET',headers});
  if(!challenge.ok)throw Error('Local refresh bridge unavailable');
  const data=await challenge.json();
  if(typeof data?.nonce!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(data.nonce))throw Error('Invalid local refresh challenge');
  const response=await fetcher(WINDOWS_REFRESH_URL+'/refresh',{...options,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({nonce:data.nonce})});
  if(!response.ok)throw Error('Local refresh request not confirmed');
  const result=await response.json();
  if(!['started','running','recent','unavailable'].includes(result?.status))throw Error('Invalid local refresh result');
  return result.status;
}
// A successful journal read is not proof of a collection. Require a new provider
// snapshot from the current Pacific quota day, with actual operation readings.
export function windowsRefreshOutcome(sample,requestedAt,now=Date.now(),baselineAt=null,state='started'){
  if(!Number.isFinite(requestedAt)||!Number.isFinite(now)||now<requestedAt)return 'waiting';
  const overlap=Number.isFinite(baselineAt)?(state==='running'?240000:state==='recent'?60000:0):0;
  const minimum=Math.floor(requestedAt/1000)*1000-overlap;
  if(sample?.source==='cloud-monitoring'&&sample.at>=minimum&&(!Number.isFinite(baselineAt)||sample.at>baselineAt)){
    const fresh=DAILY_METRICS.filter(m=>relayMetricFresh(sample,m,now));
    if(fresh.length===DAILY_METRICS.length)return 'verified';
    if(fresh.length>0)return 'partial';
  }
  return now-requestedAt>=WINDOWS_REFRESH_TIMEOUT_MS?'timeout':'waiting';
}
export const RELAY_HEADERS=Object.freeze(['schema','source','project','quota_day','checked_at','through_at','reads','writes','deletes','storage_bytes','egress_bytes','reads_latest','writes_latest','deletes_latest','storage_latest']);
export function parseUsageRelay(rows,now=Date.now()){
  if(!Array.isArray(rows)||rows.length!==2||JSON.stringify(rows[0])!==JSON.stringify(RELAY_HEADERS)||!Array.isArray(rows[1]))throw Error('Invalid private relay schema');
  const a=rows[1],at=Date.parse(a[4]),through=Date.parse(a[5]);
  if(a[0]!=='oneroad-relay-v1'||a[1]!=='cloud-monitoring'||a[2]!=='bssc-members-portal'||!Number.isFinite(at)||!Number.isFinite(through)||at>now+60000||through>=at||at-through>10*60000||a[3]!==periodKey(new Date(at),'daily'))throw Error('Invalid provider snapshot');
  const values={},observedAt={};
  for(const [i,id] of ['reads','writes','deletes','storage','egress'].entries()){
    const raw=a[6+i],n=raw===''||raw==null?null:raw;
    if(n!==null&&(!Number.isSafeInteger(n)||n<0))throw Error('Invalid provider total');
    const observed=Date.parse(a[11+i]);
    if(id==='egress'&&n!==null)throw Error('Unsupported transfer metric');
    if(n!==null&&(!Number.isFinite(observed)||observed>through))throw Error('Unverified provider observation');
    if(n!==null&&i<3&&periodKey(new Date(observed),'daily')!==a[3])throw Error('Provider observation outside quota day');
    values[id]=n===null?null:i>=3?n/1073741824:n;
    observedAt[id]=Number.isFinite(observed)?observed:null;
  }
  return {at,through,day:a[3],values,observedAt,source:'cloud-monitoring'};
}
export const MANUAL_HEADERS=Object.freeze(['metric','bytes','observed_at_utc','recorded_at_utc','source','evidence_reference']);
export const MANUAL_MAX_AGE=Object.freeze({storage:24*60*60000,egress:60*60000});
const manualSources=['Firebase console','Google Cloud console'];
const validIso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v));
export function parseManualSnapshots(rows,now=Date.now()){
  if(!Array.isArray(rows)||rows.length!==3||JSON.stringify(rows[0])!==JSON.stringify(MANUAL_HEADERS)||rows[1]?.[0]!=='storage'||rows[2]?.[0]!=='egress')throw Error('Invalid manual snapshot schema');
  const result={};
  for(const row of rows.slice(1)){
    const [id,bytes,observed,recorded,source,evidence]=row;
    if(row.slice(1).every(v=>v==null||v===''))continue;
    if(!Number.isSafeInteger(bytes)||bytes<0||!validIso(observed)||!validIso(recorded)||Date.parse(observed)>Date.parse(recorded)||Date.parse(recorded)>now||!manualSources.includes(source)||typeof evidence!=='string'||!evidence.trim()||evidence.length>500)throw Error('Invalid verified manual snapshot');
    result[id]={value:bytes/GIB,at:Date.parse(observed),recordedAt:Date.parse(recorded),source:'Admin-verified '+source+' snapshot',evidence};
  }
  return result;
}
export function manualReadingFresh(reading,id,now=Date.now()){
  return !!reading&&Object.hasOwn(MANUAL_MAX_AGE,id)&&Number.isFinite(reading.at)&&now>=reading.at&&now-reading.at<=MANUAL_MAX_AGE[id]&&(id!=='egress'||periodKey(new Date(reading.at),'monthly')===periodKey(new Date(now),'monthly'));
}
export function selectVerifiedReading(provider,manual,id,now=Date.now()){
  const observed=manual?{...manual,stale:!manualReadingFresh(manual,id,now)}:null;
  if(provider&&!provider.stale&&(!observed||observed.stale||provider.at>=observed.at))return provider;
  return [observed,provider].filter(Boolean).sort((a,b)=>Number(a.stale)-Number(b.stale)||b.at-a.at)[0]??{value:null,at:null,source:'',stale:false};
}
export function relayMetricFresh(sample,m,now=Date.now()){
  return !!sample&&sample.source==='cloud-monitoring'&&sample.through<=now&&now-sample.through<=MAX_AGE_MS&&metricFresh(sample,m,now)&&now>=sample.at&&(m.id!=='storage'||(Number.isFinite(sample.observedAt.storage)&&now-sample.observedAt.storage<=MANUAL_MAX_AGE.storage));
}
export function metricFresh(snapshot,m,now=Date.now()) {
  return Boolean(snapshot && m && Number.isFinite(snapshot.at) && now>=snapshot.at && now-snapshot.at<=MAX_AGE_MS &&
    parseMetric(snapshot.values?.[m.id],m)!==null && periodKey(new Date(snapshot.at),m.period)===periodKey(new Date(now),m.period));
}
export function snapshotFresh(snapshot,now=Date.now()) {
  return METRICS.every(m=>metricFresh(snapshot,m,now));
}
export function assess(snapshot,plan,now=Date.now()) {
  const fresh=snapshotFresh(snapshot,now);
  const rows=METRICS.map(metric=>{
    const used=parseMetric(snapshot?.values?.[metric.id],metric);
    const added=parseMetric(plan?.[metric.id],metric);
    const projected=fresh&&used!==null&&added!==null?used+added:null;
    return {metric,used,added,projected,level:fresh?actualLevel(used,metric.limit):'unknown',projectedLevel:actualLevel(projected,metric.limit)};
  });
  if(!snapshot) return {status:'blocked',reason:'No observed usage. Batch estimate unavailable; Spark enforces its own free limits.',rows};
  if(!fresh) return {status:'blocked',reason:'Some usage readings are missing or stale; this estimate is incomplete. No custom migration cap applies.',rows};
  if(rows.some(r=>r.added===null)) return {status:'blocked',reason:'Enter an estimate for all five metrics; use an explicit zero if no usage is expected.',rows};
  if(rows.some(r=>r.projectedLevel==='red')) return {status:'hold',reason:'Projected usage reaches the full Spark allowance. Firebase may reject further operations.',rows};
  if(!rows.some(r=>r.added>0)) return {status:'blocked',reason:'Enter a positive batch estimate to assess the transfer.',rows};
  if(rows.some(r=>r.projectedLevel==='yellow')) return {status:'caution',reason:'Projected usage reaches 80% of the free allowance. Informational warning only.',rows};
  return {status:'low',reason:'Within estimated free-plan headroom. Actual usage can differ; Spark enforces its own limits.',rows};
}
// Usage is cumulative within a Pacific quota day; keep the latest observed sample,
// not a sum of samples. A missing day is not a zero-usage day.
export const DAILY_METRICS = METRICS.filter(m=>m.period==='daily');
export const HISTORY_KEY = 'bssc-oneroad-manual-daily-history-v1';
export function dailyEntry(sample) {
  if(!sample||typeof sample.at!=='number'||!Number.isFinite(sample.at)||!Number.isFinite(new Date(sample.at).getTime()))return null;
  const values={};
  for(const m of DAILY_METRICS){const v=parseMetric(sample.values?.[m.id],m);if(v===null)return null;values[m.id]=v;}
  // Storage is persistent and transfer is monthly. Preserve optional observed values without treating them as daily counters.
  for(const m of METRICS.filter(m=>m.period!=='daily')){const v=parseMetric(sample.values?.[m.id],m);if(v!==null)values[m.id]=v;}
  return {day:periodKey(new Date(sample.at),'daily'),at:sample.at,values,source:'manual'};
}
export function normalizeDailyHistory(entries) {
  const byDay=new Map();
  for(const raw of Array.isArray(entries)?entries:[]){
    const clean=dailyEntry(raw);
    if(!clean||raw.day!==clean.day||raw.source!=='manual')continue;
    if(!byDay.has(clean.day)||byDay.get(clean.day).at<=clean.at)byDay.set(clean.day,clean);
  }
  return [...byDay.values()].sort((a,b)=>b.day.localeCompare(a.day));
}
export function recordDailyHistory(entries,sample) {
  const next=dailyEntry(sample);
  return normalizeDailyHistory([...normalizeDailyHistory(entries),...(next?[next]:[])]);
}
export const HISTORY_BACKUP_PROJECT='bssc-members-portal';
export const HISTORY_BACKUP_MAX_BYTES=2_000_000;
export function exportHistory(entries){return JSON.stringify({schemaVersion:1,project:HISTORY_BACKUP_PROJECT,entries:normalizeDailyHistory(entries)},null,2);}
export function importHistory(raw,existing=[],now=Date.now()){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).byteLength>HISTORY_BACKUP_MAX_BYTES)throw Error('Invalid or oversized backup');
  const backup=JSON.parse(raw);
  if(backup?.schemaVersion!==1||backup.project!==HISTORY_BACKUP_PROJECT||!Array.isArray(backup.entries)||backup.entries.length>50000)throw Error('Not a OneRoad history backup');
  for(const e of backup.entries){const clean=dailyEntry(e);if(!clean||e.source!=='manual'||clean.day!==e.day||e.at>now||METRICS.some(m=>e.values?.[m.id]!=null&&parseMetric(e.values[m.id],m)===null))throw Error('Invalid history entry');}
  return normalizeDailyHistory([...normalizeDailyHistory(existing),...backup.entries]);
}
export function peakDaily(entry) {
  const clean=dailyEntry(entry);
  if(!clean)return null;
  return DAILY_METRICS.map(m=>({metric:m,used:clean.values[m.id],ratio:clean.values[m.id]/m.limit}))
    .reduce((a,b)=>a.ratio>=b.ratio?a:b);
}

// Cloud Monitoring is an observational estimate, not the billing/quota authority.
// Only Google-issued, read-only tokens from the verified web administrator are used.
export const MONITOR_PROJECT = 'bssc-members-portal';
// Native Console reads do not require enabling billing. Keep the direct API opt-in disabled.
export const NATIVE_MONITOR_URL = 'https://console.cloud.google.com/monitoring/dashboards/builder/ae134ed8-20ad-4d26-a954-42cf15918dbc;customDuration=today?project=bssc-members-portal';
export const FIREBASE_USAGE_URL='https://console.firebase.google.com/project/bssc-members-portal/usage';
export const DIRECT_MONITORING_ENABLED = false;
export const MONITOR_DATABASE = '(default)';
export const MONITOR_SCOPE = 'https://www.googleapis.com/auth/monitoring.read';
const EMAIL_SCOPE = 'https://www.googleapis.com/auth/userinfo.email';
export const MONITOR_METRICS = Object.freeze({
  reads:'document/read_ops_count',writes:'document/write_ops_count',
  deletes:'document/delete_ops_count',storage:'storage/data_and_index_storage_bytes'
});
const MONITOR_RESOURCE='firestore.googleapis.com/Database';
const MONITOR_LAG=5*60*1000;
const MONITOR_REFRESH=5*60*1000;
const DAY_MS=86400000;
const isoDay=ms=>new Date(ms).toISOString().slice(0,10);
export function quotaDayBounds(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Invalid quota day');
  const utc=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(utc)||isoDay(utc)!==day)throw Error('Invalid quota day');
  function midnight(key,center){
    let lo=center-DAY_MS,hi=center+DAY_MS;
    while(hi-lo>1){const middle=Math.floor((lo+hi)/2);if(periodKey(new Date(middle),'daily')>=key)hi=middle;else lo=middle;}
    return hi;
  }
  return {start:midnight(day,utc),end:midnight(isoDay(utc+DAY_MS),utc+DAY_MS)};
}
export function recentQuotaDays(now=Date.now(),count=30){
  const today=periodKey(new Date(now),'daily'),utc=Date.parse(today+'T00:00:00Z');
  return Array.from({length:count},(_,i)=>isoDay(utc-(i+1)*DAY_MS));
}
export function monitorUrl(id,start,end,pageToken=''){
  if(!Object.hasOwn(MONITOR_METRICS,id)||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Invalid monitoring query');
  const metric='firestore.googleapis.com/'+MONITOR_METRICS[id];
  const q=new URLSearchParams({
    filter:'project = "'+MONITOR_PROJECT+'" AND metric.type = "'+metric+'" AND resource.type = "'+MONITOR_RESOURCE+'" AND resource.labels.database_id = "'+MONITOR_DATABASE+'" AND resource.labels.location = "us-east4"',
    'interval.startTime':new Date(start).toISOString(),'interval.endTime':new Date(end).toISOString(),view:'FULL',pageSize:'10000'
  });
  if(pageToken)q.set('pageToken',pageToken);
  return 'https://monitoring.googleapis.com/v3/projects/'+MONITOR_PROJECT+'/timeSeries?'+q;
}
export function summarizeMonitorSeries(id,series,start,end){
  if(!Object.hasOwn(MONITOR_METRICS,id)||!Array.isArray(series))throw Error('Invalid monitoring series');
  const points=new Map();
  for(const item of series){
    if(item?.metric?.type!=='firestore.googleapis.com/'+MONITOR_METRICS[id]||item?.resource?.type!==MONITOR_RESOURCE||item?.resource?.labels?.database_id!==MONITOR_DATABASE||item?.resource?.labels?.location!=='us-east4')throw Error('Unexpected monitoring resource');
    const labels=Object.entries(item.metric.labels??{}).sort((a,b)=>a[0].localeCompare(b[0]));
    for(const p of item.points??[]){
      const at=Date.parse(p?.interval?.endTime),from=Date.parse(p?.interval?.startTime);
      const raw=p?.value?.int64Value;
      const v=typeof raw==='string'&&/^\d+$/.test(raw)?Number(raw):NaN;
      if(!Number.isFinite(at)||!Number.isSafeInteger(v))throw Error('Invalid monitoring point');
      if(at<=start||at>end)continue;
      if(id!=='storage'&&(!Number.isFinite(from)||from<start||from>=at))throw Error('Incomplete quota-day interval');
      const key=JSON.stringify([labels,from,at]);
      if(points.has(key)&&points.get(key).v!==v)throw Error('Conflicting metric sample');
      points.set(key,{at,v});
    }
  }
  if(!points.size)return {value:null,observedAt:null};
  const values=[...points.values()],observedAt=values.reduce((max,x)=>Math.max(max,x.at),-Infinity);
  if(id==='storage'){
    const latest=values.filter(x=>x.at===observedAt);
    if(latest.length!==1)throw Error('Ambiguous storage reading');
    return {value:latest[0].v/1073741824,observedAt};
  }
  const value=values.reduce((total,x)=>total+x.v,0);
  if(!Number.isSafeInteger(value))throw Error('Metric total overflow');
  return {value,observedAt};
}
// Only allowlisted Google error reasons are carried into the UI; never expose
// response bodies, account identifiers, access tokens, or arbitrary API text.
const MONITOR_ACCESS_HINTS=Object.freeze({
  SERVICE_DISABLED:'The Cloud Monitoring API is not enabled for the requesting Google Cloud project.',
  ACCESS_TOKEN_SCOPE_INSUFFICIENT:'The Google authorization did not include the required read-only Monitoring scope.',
  IAM_PERMISSION_DENIED:'The signed-in account does not have the required Monitoring read permission.',
  USER_PROJECT_DENIED:'The requesting project is not permitted to use the Monitoring API.',
  CONSUMER_INVALID:'Google could not accept the requesting Cloud project.',
  BILLING_DISABLED:'Google requires billing for this monitoring connection. OneRoad will not enable billing; use verified console readings instead.',
  BILLING_NOT_ENABLED:'Google requires billing for this monitoring connection. OneRoad will not enable billing; use verified console readings instead.'
});
async function monitorRequestError(response){
  const status=Number(response.status);let reason=null;
  try{
    const payload=await response.json();
    for(const detail of payload?.error?.details??[]){
      if(detail?.['@type']==='type.googleapis.com/google.rpc.ErrorInfo'&&Object.hasOwn(MONITOR_ACCESS_HINTS,detail.reason)){reason=detail.reason;break;}
    }
    // Some billing-required responses omit ErrorInfo. Match only the known phrase; never display the provider body.
    if(status===403&&typeof payload?.error?.message==='string'&&/\b(?:requires billing to be enabled|billing (?:is |has )?not enabled|billing is disabled)\b/i.test(payload.error.message))reason='BILLING_DISABLED';
  }catch{}
  const e=Error('Monitoring request failed');e.status=status;e.reason=reason;return e;
}
export function monitorAccessMessage(error){
  if(![401,403].includes(error?.status))return 'Monitoring unavailable. Do not transfer data until readings are verified.';
  const hint=Object.hasOwn(MONITOR_ACCESS_HINTS,error.reason)?MONITOR_ACCESS_HINTS[error.reason]:
    error.status===401?'Reconnect the club Google account.':'Check Cloud Monitoring API enablement and read-only access for the club account.';
  return 'Monitoring access unavailable (HTTP '+error.status+'). '+hint+' Do not transfer data.';
}
async function readMonitoringMetric(id,start,end,token,signal,fetcher=fetch){
  if(end<=start)return {value:null,observedAt:null};
  let page='',n=0;const series=[];
  do{
    if(++n>10)throw Error('Monitoring response exceeded safe page limit');
    const r=await fetcher(monitorUrl(id,start,end,page),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal,redirect:'error'});
    if(!r.ok)throw await monitorRequestError(r);
    const data=await r.json();
    if(data.executionErrors?.length||data.unreachable?.length)throw Error('Incomplete monitoring response');
    if(data.timeSeries!==undefined&&!Array.isArray(data.timeSeries))throw Error('Invalid monitoring response');
    series.push(...(data.timeSeries??[]));
    page=data.nextPageToken??'';
    if(typeof page!=='string')throw Error('Invalid monitoring page token');
  }while(page);
  return summarizeMonitorSeries(id,series,start,end);
}
export async function readMonitoredDay(day,{token,signal,now=Date.now(),fetcher=fetch}){
  const {start,end}=quotaDayBounds(day),cutoff=Math.min(end,now-MONITOR_LAG);
  if(start>now)throw Error('Future quota day');
  const results=await Promise.allSettled(DAILY_METRICS.map(m=>readMonitoringMetric(m.id,start,cutoff,token,signal,fetcher)));
  const accessFailure=results.find(r=>r.status==='rejected'&&[401,403].includes(r.reason?.status));
  if(accessFailure)throw Object.assign(accessFailure.reason,{message:monitorAccessMessage(accessFailure.reason)});
  if(signal?.aborted)throw Error('Monitoring cancelled');
  const values={},observedAt={},errors=[];
  DAILY_METRICS.forEach((m,i)=>{
    const r=results[i];values[m.id]=r.status==='fulfilled'?r.value.value:null;
    observedAt[m.id]=r.status==='fulfilled'?r.value.observedAt:null;
    if(r.status==='rejected')errors.push(m.id);
  });
  return {day,cutoff,completeDay:cutoff===end,values,observedAt,errors,source:'monitoring'};
}
export async function readMonitoredCurrent({token,signal,now=Date.now(),fetcher=fetch}){
  const day=periodKey(new Date(now),'daily'),cutoff=now-MONITOR_LAG;
  const dayResult=await readMonitoredDay(day,{token,signal,now,fetcher});
  let storage={value:null,observedAt:null};
  try{storage=await readMonitoringMetric('storage',now-20*60*1000,cutoff,token,signal,fetcher);}
  catch(e){if([401,403].includes(e.status))throw Object.assign(e,{message:monitorAccessMessage(e)});dayResult.errors.push('storage');}
  if(signal?.aborted)throw Error('Monitoring cancelled');
  return {...dayResult,values:{...dayResult.values,storage:storage.value,egress:null},
    observedAt:{...dayResult.observedAt,storage:storage.observedAt,egress:null},checkedAt:now};
}
export function monitoredValue(sample,id,now=Date.now()){
  const metric=METRICS.find(m=>m.id===id),at=sample?.observedAt?.[id];
  if(!metric||!Number.isFinite(at)||at>now||now-at>MAX_AGE_MS||
     (metric.period==='daily'&&sample.day!==periodKey(new Date(now),'daily')))return null;
  return parseMetric(sample.values?.[id],metric);
}
function loginMonitoring(config,callback,errorCallback){
  const oauth=globalThis.google?.accounts?.oauth2;
  if(!oauth||!config?.clientId||!config?.email||!config.authorized())return errorCallback('Monitoring sign-in is unavailable.');
  const client=oauth.initTokenClient({client_id:config.clientId,scope:MONITOR_SCOPE+' '+EMAIL_SCOPE,
    include_granted_scopes:false,login_hint:config.email,prompt:'select_account',
    callback:async response=>{
      if(!config.authorized())return errorCallback('Portal session ended.');
      if(response.error||!response.access_token||!oauth.hasGrantedAllScopes(response,MONITOR_SCOPE,EMAIL_SCOPE))return errorCallback('Monitoring permission was not granted.');
      try{
        const r=await fetch('https://www.googleapis.com/oauth2/v2/userinfo',{headers:{Authorization:'Bearer '+response.access_token},cache:'no-store',redirect:'error'});
        const info=await r.json();
        if(!r.ok||info.verified_email!==true||String(info.email).toLowerCase()!==config.email.toLowerCase()||!config.authorized())throw Error('Wrong account');
        const seconds=Number(response.expires_in);
        if(!Number.isFinite(seconds)||seconds<=60)throw Error('Invalid token lifetime');
        callback({token:response.access_token,expiresAt:Date.now()+seconds*1000});
      }catch{return errorCallback('Sign in with the verified club Web Administrator account.');}
    },error_callback:()=>errorCallback('Monitoring sign-in was cancelled or blocked.')});
  client.requestAccessToken();
}

let dailyHistory=[];
function loadDailyHistory(){
  try{const raw=localStorage.getItem(HISTORY_KEY);if(raw!==null)dailyHistory=normalizeDailyHistory([...dailyHistory,...JSON.parse(raw)]);}catch{}
  return dailyHistory;
}
function saveDailyHistory(sample){
  dailyHistory=recordDailyHistory(loadDailyHistory(),sample);
  try{localStorage.setItem(HISTORY_KEY,JSON.stringify(dailyHistory));return true;}catch{return false;}
}
const countFmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const budgetFmt=(v,m)=>v===null?'Unknown':m.bytes?(v>=GIB?moneyless.format(v/GIB)+' GiB':moneyless.format(v/1048576)+' MiB')+' ('+countFmt.format(v)+' bytes)':countFmt.format(v);
export function actualRemaining(value,metric){const n=parseMetric(value,metric);return n===null?null:Math.max(0,metric.limit-n);}
function node(tag,cls,txt) {const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
function add(parent,tag,cls,txt){const n=node(tag,cls,txt);parent.append(n);return n;}
const NS='http://www.w3.org/2000/svg';
function svgNode(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
const point=(radius,angle)=>[120+radius*Math.sin(angle*Math.PI/180),120-radius*Math.cos(angle*Math.PI/180)];
function arc(radius,start,end){
 const [x1,y1]=point(radius,start),[x2,y2]=point(radius,end);
 return 'M '+x1.toFixed(2)+' '+y1.toFixed(2)+' A '+radius+' '+radius+' 0 '+(end-start>180?1:0)+' 1 '+x2.toFixed(2)+' '+y2.toFixed(2);
}
export function needleAngle(ratio){return Number.isFinite(ratio)&&ratio>=0?-135+Math.min(1,ratio)*270:null;}
// Presentation only: reuse the official, already-transparent club artwork.
const cockpitLogoURL=new URL('./assets/club-skull.webp',import.meta.url).href;
let cockpitDialId=0;
function gauge(parent,label,value,limit,valueText,dialLabel='QUOTA USED',actual=false,stale=false,missingZeroPlaceholder=false){
 const ratio=Number.isFinite(value)&&value>=0&&limit>0?value/limit:null;
 const state=ratio===null||stale?'unknown':actual?actualLevel(value,limit):level(value,limit);
 const placeholder=ratio===null&&missingZeroPlaceholder&&!stale;
 const displayRatio=placeholder?0:ratio;
 const wrap=add(parent,'div','or-meter '+state);
 wrap.setAttribute('aria-label',label+(placeholder?' usage unknown; 0% and 100% left are placeholders only':ratio===null?' usage unknown':' usage'));
 if(placeholder)wrap.title='No verified reading. 0% used and 100% left are display placeholders only.';
 if(ratio!==null){wrap.setAttribute('role','meter');wrap.setAttribute('aria-valuemin','0');wrap.setAttribute('aria-valuemax',String(limit));wrap.setAttribute('aria-valuenow',String(Math.min(value,limit)));wrap.setAttribute('aria-valuetext',valueText);}
 const id='or-cockpit-'+(++cockpitDialId), svg=svgNode('svg',{viewBox:'0 0 240 240',class:'or-dial','aria-hidden':'true'});
 const defs=svgNode('defs');
 const gradient=(suffix,colors,attrs={})=>{
  const g=svgNode('linearGradient',{id:id+suffix,x1:'0%',y1:'0%',x2:'0%',y2:'100%',...attrs});
  for(const [offset,color] of colors)g.append(svgNode('stop',{offset,'stop-color':color}));
  defs.append(g);return 'url(#'+id+suffix+')';
 };
 const metal=gradient('-metal',[['0%','#a4a6ab'],['12%','#f9faff'],['32%','#7e8188'],['54%','#272b31'],['72%','#c1c3c8'],['100%','#44484d']]);
 const digits=gradient('-digits',[['0%','#ffffff'],['44%','#e6e8ed'],['100%','#a4a7af']]);
 const face=gradient('-face',[['0%','#131519'],['100%','#050607']]);
 const pattern=svgNode('pattern',{id:id+'-texture',width:6,height:6,patternUnits:'userSpaceOnUse'});
 pattern.append(svgNode('path',{d:'M3 0 L6 1.5 V4.5 L3 6 L0 4.5 V1.5 Z',fill:'none',stroke:'#91959c','stroke-opacity':'.085','stroke-width':'.55'}));defs.append(pattern);
 svg.append(defs,
  svgNode('circle',{cx:120,cy:120,r:116,fill:'#08090b',stroke:'#292e35','stroke-width':2}),
  svgNode('circle',{cx:120,cy:120,r:111,fill:'none',stroke:metal,'stroke-width':5}),
  svgNode('circle',{cx:120,cy:120,r:105,fill:face,stroke:'#50535b','stroke-width':1}),
  svgNode('circle',{cx:120,cy:120,r:95,fill:'url(#'+id+'-texture)',stroke:'#34383e','stroke-width':.8}),
  svgNode('path',{d:arc(100,-135,135),fill:'none',stroke:'#373b42','stroke-width':13}),
  svgNode('path',{d:arc(90,-135,135),fill:'none',stroke:'#1c2026','stroke-width':1}));
 const fraction=ratio===null?0:Math.min(1,ratio);
 for(let i=0;i<50;i++){
  const start=-135+i*270/50+1.1,end=-135+(i+1)*270/50-1.1;
  const active=fraction>0&&i/50<fraction;
  svg.append(svgNode('path',{d:arc(100,start,end),fill:'none',class:'or-cockpit-segment'+(active?' active':''),'data-segment':i}));
 }
 // Numeric ticks remain visible; threshold positions stay tied to the existing policy.
 for(let i=0;i<=5;i++){
  const angle=-135+i*270/5,pos=point(79,angle);
  svg.append(svgNode('text',{x:pos[0],y:pos[1]+3,class:'or-cockpit-scale'},String(20*i)));
 }
 for(const [threshold,cls] of [[actual?ACTUAL_CAUTION:CAUTION,'caution'],[actual?ACTUAL_HOLD:HOLD,'hold']]){
  const angle=-135+270*threshold,p1=point(107,angle),p2=point(116,angle);
  svg.append(svgNode('line',{x1:p1[0],y1:p1[1],x2:p2[0],y2:p2[1],class:'or-cockpit-threshold '+cls}));
 }
 svg.append(svgNode('image',{x:85,y:44,width:70,height:70,href:cockpitLogoURL,preserveAspectRatio:'xMidYMid meet',class:'or-cockpit-logo'}),
  svgNode('text',{x:120,y:148,class:'or-cockpit-percent',fill:digits,'font-size':compactPercent(displayRatio).length>5?30:37},compactPercent(displayRatio)),
  svgNode('text',{x:120,y:164,class:'or-cockpit-label'},ratio===null?'NO READING':dialLabel),
  svgNode('path',{d:'M72 187 H168 L178 198 L168 209 H72 L62 198 Z',class:'or-cockpit-plaque'}),
  svgNode('text',{x:120,y:202,class:'or-cockpit-state'},placeholder?'100% LEFT':ratio===null?'UNKNOWN':stale?'NOT CURRENT':compactPercent(Math.max(0,1-ratio))+' LEFT'));
 wrap.append(svg);
 return wrap;
}
const CSS = '.oneroad{grid-column:1/-1;min-width:0;color:#f5f5f5;background:#080809;border:1px solid #414146;border-radius:16px;padding:clamp(14px,3vw,26px);font:inherit;line-height:1.5}.oneroad *{box-sizing:border-box}.oneroad h2,.oneroad h3,.oneroad p{margin:0;color:inherit}.oneroad h2{font-size:1.4rem}.oneroad h3{font-size:1.05rem}.oneroad .or-muted{color:#b8b8c1;font-size:.9rem}.oneroad .or-heading{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:start}.oneroad .or-sub{margin-top:4px}.oneroad .or-section{margin-top:25px}.oneroad .or-panel{background:#17171b;border:1px solid #34343b;border-radius:12px;padding:16px;min-width:0}.oneroad .or-notice{margin-top:14px;padding:12px 14px;border-left:4px solid #e9af43;background:#232018;border-radius:6px;color:#f5e1b1;font-weight:650}.oneroad .or-notice.green{border-color:#36b979;background:#10261b;color:#bbefd2}.oneroad .or-notice.red{border-color:#ef676c;background:#301719;color:#ffc6c8}.oneroad .or-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin-top:12px}.oneroad .or-meter{display:flex;justify-content:center;margin:8px auto;width:min(100%,230px)}.oneroad .or-dial{display:block;width:100%;height:auto;overflow:visible}.oneroad .or-rim{fill:#09090b;stroke:#72747b;stroke-width:3}.oneroad .or-face{fill:#131316;stroke:#28282e;stroke-width:2}.oneroad .or-tick{stroke:#84848b;stroke-width:1.2}.oneroad .or-tick.major{stroke:#f6f6f6;stroke-width:2.4}.oneroad .or-zone{stroke-width:8;stroke-linecap:butt}.oneroad .or-zone.green{stroke:#45c885}.oneroad .or-zone.yellow{stroke:#f5c14e}.oneroad .or-zone.red{stroke:#f06c70}.oneroad .or-scale{fill:#e9e9ed;font-size:12px;font-weight:800;text-anchor:middle}.oneroad .or-needle{fill:#f5f5f7;stroke:#bd1838;stroke-width:1.5;filter:drop-shadow(0 0 3px #0008)}.oneroad .or-needle circle{fill:#bd1838;stroke:#fafafa;stroke-width:2}.oneroad .or-lcd{fill:#070708;stroke:#55555c;stroke-width:1}.oneroad .or-percent{fill:#fbfbfc;font-size:24px;font-weight:800;font-variant-numeric:tabular-nums;text-anchor:middle}.oneroad .or-dial-label{fill:#bcbcc7;font-size:8px;font-weight:700;letter-spacing:1px;text-anchor:middle}.oneroad .or-history-layout{display:grid;grid-template-columns:minmax(155px,240px) minmax(0,1fr);gap:16px;align-items:center}.oneroad .or-history-controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.oneroad .or-history-controls select{max-width:100%;min-width:140px;background:#0b0b0e;border:1px solid #777781;border-radius:7px;padding:10px;color:white;font:inherit}.oneroad .or-history-readout{display:grid;gap:8px}.oneroad .or-history-metric{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #34343b}.oneroad .or-history-metric:last-child{border:0}.oneroad .or-history-metric strong{font-variant-numeric:tabular-nums}.oneroad .or-history .or-panel{margin-top:12px}@media(max-width:520px){.oneroad .or-history-layout{grid-template-columns:1fr}.oneroad .or-history-layout>.or-meter{max-width:205px}}.oneroad .or-value{font-size:1.32rem;font-weight:800;font-variant-numeric:tabular-nums}.oneroad .or-status{font-size:.82rem;font-weight:750;border-radius:6px;padding:4px 8px;display:inline-block;white-space:nowrap}.oneroad .or-status.verified,.oneroad .or-status.green{background:#153b28;color:#a3e9c1}.oneroad .or-status.copied{background:#163951;color:#a9dfff}.oneroad .or-status.underway,.oneroad .or-status.yellow{background:#3e3217;color:#ffe0a1}.oneroad .or-status.pending,.oneroad .or-status.red{background:#492126;color:#ffc4c6}.oneroad .or-status.unknown{background:#34343a;color:#e6e6ec}.oneroad .or-stages{display:grid;gap:8px;margin-top:12px}.oneroad .or-stage{display:grid;grid-template-columns:112px 1fr;gap:12px;align-items:start;padding:12px;background:#17171b;border:1px solid #34343b;border-radius:10px}.oneroad fieldset{min-width:0;border:1px solid #414146;border-radius:10px;padding:12px;margin:12px 0}.oneroad label{display:grid;gap:5px;font-size:.88rem;font-weight:700}.oneroad input{width:100%;min-width:0;background:#0b0b0e;border:1px solid #777781;border-radius:7px;padding:10px;color:white;font:inherit}.oneroad button{font:inherit;cursor:pointer;min-height:44px;border-radius:8px;border:1px solid #9b3349;color:white;background:#a91d36;padding:8px 14px;font-weight:750}.oneroad button.or-secondary{background:#28282f;border-color:#6c6c76}.oneroad input:focus-visible,.oneroad button:focus-visible,.oneroad a:focus-visible{outline:3px solid #e8b64d;outline-offset:2px}.oneroad .or-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:end}.oneroad [hidden]{display:none!important}.oneroad select{background:#0b0b0e;border:1px solid #777781;border-radius:7px;padding:10px;color:#fff;font:inherit;max-width:100%}.oneroad a{color:#f2b4be;text-decoration:underline}.oneroad .or-native-link{display:inline-flex;align-items:center;min-height:44px;padding:10px 15px;border-radius:8px;background:#a91d36;border:1px solid #9b3349;color:#fff;text-decoration:none;font-weight:750}.oneroad .or-native-link:hover{background:#bd2440}.oneroad .or-row{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}.oneroad .or-description{margin-top:6px}.oneroad .or-legend{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.oneroad .or-section>p{margin-top:5px}@media(max-width:520px){.oneroad .or-stage{grid-template-columns:1fr;gap:6px}.oneroad .or-panel{padding:12px}}@media(prefers-reduced-motion:reduce){.oneroad .or-needle{transition:none}}';
const DASHBOARD_CSS = '.oneroad button.or-kpi-button{display:block;text-align:left;padding:12px;min-width:0;width:100%;min-height:86px;background:#101014;border:1px solid #34343b;border-radius:10px;color:#f5f5f5;position:relative}.oneroad button.or-kpi-button:not(:disabled):hover,.oneroad button.or-kpi-button[aria-pressed=true]{border-color:#e4ad42;background:#252119}.oneroad button.or-kpi-button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #e4ad42}.oneroad button.or-kpi-button:disabled{cursor:default;opacity:.7}.oneroad button.or-kpi-button .or-status{white-space:normal}.oneroad .or-milestone-drilldown{margin:0 0 12px}.oneroad .or-milestone-drilldown .or-stages{max-height:min(48vh,480px);overflow:auto;overscroll-behavior:contain;padding:2px 5px 2px 0}.oneroad .or-task-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px}.oneroad .or-task-actions button,.oneroad .or-task-link{font-size:.83rem;min-height:38px}.oneroad .or-task-link{display:inline-flex;align-items:center;text-decoration:none;border:1px solid #666670;background:#25252b;padding:6px 10px;border-radius:7px;color:#f5f5f5;font-weight:700}.oneroad .or-task-link:hover{border-color:#e4ad42}.oneroad .or-section{margin-top:20px}.oneroad .or-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:12px 0}.oneroad .or-kpi{padding:12px;background:#101014;border:1px solid #34343b;border-radius:10px;min-width:0}.oneroad .or-kpi strong{font-size:1.5rem;display:block;font-variant-numeric:tabular-nums}.oneroad .or-kpi .or-muted{font-size:.78rem}.oneroad .or-next-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px}.oneroad .or-next{padding:12px;border:1px solid #45454e;border-radius:9px;background:#111115;display:grid;gap:5px;align-content:start}.oneroad .or-next h3{font-size:1rem}.oneroad .or-next button{justify-self:start;margin-top:3px}.oneroad .or-details{margin-top:12px;border:1px solid #414146;border-radius:9px;background:#111114;padding:10px 12px}.oneroad .or-details>summary{cursor:pointer;font-weight:750;list-style-position:inside;padding:4px 0}.oneroad .or-details>summary:focus-visible{outline:3px solid #e8b64d}.oneroad .or-module-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:10px;border-bottom:1px solid #34343b;padding:9px 0}.oneroad .or-module-row:last-child{border-bottom:0}.oneroad .or-current-gauges{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}.oneroad .or-current-gauges .or-panel{padding:12px}.oneroad .or-current-gauges .or-value{font-size:1rem;overflow-wrap:anywhere}.oneroad .or-current-gauges h3{font-size:.95rem}.oneroad .or-current-gauges .or-muted{font-size:.8rem}.oneroad .or-current-gauges .or-meter{width:min(100%,210px)}.oneroad .or-compact-status{margin-top:8px;font-size:.86rem}.oneroad .or-dashboard-tools{margin:12px 0}.oneroad .or-dashboard-tools .or-actions{margin-top:8px}.oneroad .or-stage h3{font-size:.95rem}.oneroad .or-stage p{font-size:.86rem}@media(max-width:760px){.oneroad .or-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:440px){.oneroad .or-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.oneroad .or-module-row{grid-template-columns:minmax(0,1fr) auto}.oneroad .or-module-row .or-status{grid-column:1/-1;justify-self:start}.oneroad .or-current-gauges{grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr))}}';
// OneRoad cockpit skin only. Existing semantic status classes, tools and layouts remain intact.
const COCKPIT_CSS=`
.oneroad{background:radial-gradient(ellipse at top,#202226 0,#0a0b0d 38%,#070809 78%);border-color:#555a62;box-shadow:inset 0 1px #777b8530}
.oneroad .or-heading{align-items:center;border-bottom:1px solid #565a60;padding-bottom:14px}
.oneroad .or-cockpit-brand{display:flex;align-items:center;gap:12px;min-width:0}
.oneroad .or-cockpit-brand img{width:64px;height:64px;object-fit:contain;flex:none}
.oneroad .or-cockpit-brand h2{font-size:clamp(1.2rem,3vw,2rem);font-weight:900;letter-spacing:.025em;line-height:1.1;color:#f1f2f4}
.oneroad .or-cockpit-brand h2 span{color:#ff3849}
.oneroad .or-cockpit-brand p{font-size:.8rem;color:#b8bdc7;letter-spacing:.06em;margin-top:3px;text-transform:uppercase}
.oneroad .or-panel,.oneroad .or-next,.oneroad .or-kpi,.oneroad button.or-kpi-button{background:linear-gradient(155deg,#202227,#101215 55%,#0b0c0e);border-color:#50535b;box-shadow:inset 0 1px #bfc2cc12}
.oneroad .or-current-gauges .or-panel{border-top:2px solid #a82637;box-shadow:inset 0 1px #ffffff14,0 5px 12px #0006}
.oneroad .or-current-gauges .or-panel h3{font-weight:800;color:#f2f3f5}
.oneroad .or-current-gauges .or-meter{width:min(100%,230px)}
.oneroad .or-cockpit-segment{stroke:#666c75;stroke-width:9;stroke-linecap:butt}
.oneroad .or-cockpit-segment.active{stroke:#ff3648;filter:drop-shadow(0 0 2px #ff2038)}
.oneroad .or-meter.green .or-cockpit-segment.active{stroke:#45c885;filter:drop-shadow(0 0 2px #36b979)}
.oneroad .or-meter.green .or-cockpit-plaque{stroke:#45c885}
.oneroad .or-meter.unknown .or-cockpit-segment.active{stroke:#90949d;filter:none}
.oneroad .or-meter.yellow .or-cockpit-segment.active{stroke:#ffc34f;filter:drop-shadow(0 0 2px #d98920)}
.oneroad .or-meter.red .or-cockpit-segment.active{stroke:#ff6673;filter:drop-shadow(0 0 3px #ff2239)}
.oneroad .or-cockpit-scale{font-size:8px;fill:#bac0c9;text-anchor:middle;font-weight:700;font-variant-numeric:tabular-nums}
.oneroad .or-cockpit-threshold{stroke-width:2.2;stroke-linecap:round}
.oneroad .or-cockpit-threshold.caution{stroke:#eab64e}
.oneroad .or-cockpit-threshold.hold{stroke:#ff6673}
.oneroad .or-cockpit-percent{font-weight:900;text-anchor:middle;letter-spacing:-.04em;font-variant-numeric:tabular-nums;paint-order:stroke;stroke:#08090a;stroke-width:.7}
.oneroad .or-cockpit-label{fill:#d5d9df;text-anchor:middle;font-size:9px;font-weight:800;letter-spacing:1.1px}
.oneroad .or-cockpit-plaque{fill:#08090b;stroke:#a42b3a;stroke-width:1.4}
.oneroad .or-cockpit-state{fill:#dcdfe5;text-anchor:middle;font-size:9px;font-weight:800;letter-spacing:1.1px}
.oneroad .or-meter.yellow .or-cockpit-plaque{stroke:#eab64e}
.oneroad .or-meter.yellow .or-cockpit-state{fill:#ffd88d}
.oneroad .or-meter.red .or-cockpit-plaque{stroke:#ff5465}
.oneroad .or-meter.red .or-cockpit-state{fill:#ff9ba5}
.oneroad .or-meter.unknown .or-cockpit-plaque{stroke:#777d88}
.oneroad .or-meter.unknown .or-cockpit-state{fill:#b5bbc5}
.oneroad .or-current-gauges{grid-template-columns:repeat(5,minmax(0,1fr));align-items:stretch;gap:8px}
.oneroad .or-current-gauges .or-panel{min-width:0;padding:10px}
.oneroad .or-gauge-heading{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:4px;min-height:44px}
.oneroad .or-gauge-heading h3{line-height:1.2;overflow-wrap:anywhere}
.oneroad .or-gauge-heading .or-status{justify-self:end;font-size:.68rem;padding:3px 5px;white-space:nowrap}
.oneroad .or-gauge-actual{border-bottom:1px solid #414146;min-height:54px;padding:0 0 6px;margin-bottom:6px}
.oneroad .or-current-gauges .or-value,.oneroad .or-current-gauges .or-muted{overflow-wrap:anywhere}
.oneroad .or-quota-actions{gap:6px;margin:6px 0}.oneroad .or-quota-actions .or-actions{margin:0}
.oneroad .or-usage-toggle{min-height:36px;font-size:.8rem;padding:6px 10px}
.oneroad .or-collapsed-tools:not([open]){position:absolute;width:1px;height:1px;padding:0;margin:0;border:0;overflow:hidden;clip-path:inset(50%)}
.oneroad .or-collapsed-tools[open]{position:static}
@media(max-width:900px){.oneroad .or-current-gauges{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:440px){.oneroad .or-current-gauges{grid-template-columns:repeat(2,minmax(0,1fr))}.oneroad .or-gauge-heading{min-height:52px}.oneroad .or-cockpit-brand img{width:48px;height:48px}.oneroad .or-current-gauges .or-panel{padding:10px}}
`;
const metricDisplayName=m=>({reads:'Reads',writes:'Writes',deletes:'Deletes',storage:'Storage',egress:'Data Transfer'}[m.id]??m.label);
const statusLabel={verified:'Verified',underway:'In progress',pending:'Pending',unknown:'Not connected',green:'Green',yellow:'Caution',red:'Limit'};

/* Coarse, conservative planning bands based on source inventory (2026-12-25).
   No private spreadsheet rows, identifiers, precise source counts, or credentials are embedded.
   These are estimates for copy + validation, not actual quota, permission, or migration commands. */
const MODULE_FORECASTS=[
 {
  "key": "admin",
  "label": "Administration",
  "reads": 600,
  "writes": 200,
  "deletes": 0,
  "storage": 2097152,
  "egress": 6291456,
  "note": "Operations & access records; keep admin entry visible."
 },
 {
  "key": "bikenights",
  "label": "Bike Nights",
  "reads": 750,
  "writes": 250,
  "deletes": 0,
  "storage": 2097152,
  "egress": 8388608,
  "note": "Source rows and bounded comparison; no second copy once verified."
 },
 {
  "key": "volunteers",
  "label": "Events & Volunteers",
  "reads": 150,
  "writes": 50,
  "deletes": 0,
  "storage": 1048576,
  "egress": 4194304,
  "note": "Events, assignments and checklist; no second copy once verified."
 },
 {
  "key": "bft",
  "label": "Bikes for Tykes",
  "reads": 4500,
  "writes": 1500,
  "deletes": 0,
  "storage": 12582912,
  "egress": 37748736,
  "note": "Ticket, donation, result and event-operations records."
 },
 {
  "key": "records",
  "label": "Club Records",
  "reads": 1950,
  "writes": 650,
  "deletes": 0,
  "storage": 8388608,
  "egress": 25165824,
  "note": "Agendas, minutes, decisions, actions and board service; document links retained."
 },
 {
  "key": "finance",
  "label": "Finance",
  "reads": 12000,
  "writes": 4000,
  "deletes": 0,
  "storage": 33554432,
  "egress": 134217728,
  "note": "Transactions, budget, reconciliation and requests; derived reports may overlap."
 },
 {
  "key": "marketplace",
  "label": "Marketplace",
  "reads": 900,
  "writes": 300,
  "deletes": 0,
  "storage": 4194304,
  "egress": 12582912,
  "note": "Orders, fulfillment, payments and history; derived tabs may overlap."
 },
 {
  "key": "merchandiseCatalog",
  "label": "Merchandise Catalog",
  "reads": 9000,
  "writes": 3000,
  "deletes": 0,
  "storage": 25165824,
  "egress": 75497472,
  "note": "Catalog item metadata and pricing; images/PDF stay in existing hosting."
 },
 {
  "key": "shipments",
  "label": "Shipments",
  "reads": 150,
  "writes": 50,
  "deletes": 0,
  "storage": 1048576,
  "egress": 4194304,
  "note": "Shipment records; tracking remains external."
 },
 {
  "key": "membership",
  "label": "Membership / Members Only",
  "reads": 19500,
  "writes": 6500,
  "deletes": 0,
  "storage": 67108864,
  "egress": 201326592,
  "note": "Roster years, waivers, dues, LMS and member-related metadata; photos stay outside Firestore."
 },
 {
  "key": "sponsors",
  "label": "Sponsorships",
  "reads": 600,
  "writes": 200,
  "deletes": 0,
  "storage": 2097152,
  "egress": 6291456,
  "note": "Sponsor, contribution, outreach and request records."
 },
 {
  "key": "storage",
  "label": "Storage Inventory",
  "reads": 450,
  "writes": 150,
  "deletes": 0,
  "storage": 2097152,
  "egress": 6291456,
  "note": "Inventory source rows."
 },
 {
  "key": "tracker",
  "label": "Task Tracker",
  "reads": 1200,
  "writes": 400,
  "deletes": 0,
  "storage": 4194304,
  "egress": 12582912,
  "note": "Task database and intake; duplicated records may reduce usage."
 },
 {
  "key": "websiteAnalytics",
  "label": "Website Analytics",
  "reads": 0,
  "writes": 0,
  "deletes": 0,
  "storage": 0,
  "egress": 0,
  "note": "External analytics integration; no known Firestore copy. Scope check."
 },
 {
  "key": "public",
  "label": "Public website",
  "reads": 300,
  "writes": 100,
  "deletes": 0,
  "storage": 1048576,
  "egress": 4194304,
  "note": "Provisional configuration/metadata only; static pages and media stay hosted."
 }
];
const MODULE_METRICS=['reads','writes','deletes','storage','egress'];
const TRACKER_NAMES={membership:['Membership / Members Only','Membership'],public:['Public website']};
// Only explicit, completed full-copy milestones count; a pilot, backup or preview alone does not.
const COPY_MILESTONES={
  bikenights:['Copy and reconcile records'],
  volunteers:['Copy and reconcile event data'],
  bft:['Verify all copied records and preserve workbook configuration'],
  records:['Copy and reconcile all remaining metadata records'],
  finance:['Copy and reconcile 2025/2026 transactions'],
  marketplace:['Copy and reconcile orders, activity and vendor payment'],
  shipments:['Copy and reconcile immutable shipment history'],
  membership:['Copy and reconcile membership history'],
  sponsors:['Copy and reconcile independent sponsor records'],
  storage:['Copy item metadata and preserve photo references'],
  tracker:['Copy and reconcile task and intake records']
};
// These module-specific final milestones record verified production migrations (not merely a copy).
const FINAL_MODULE_MIGRATIONS=new Set(['bft','records','shipments','sponsors']);
let hideVerifiedCutovers=true,showCompletedModules=false,retiredStyle=null;
function clearRetiredNavigation(){retiredStyle?.remove();retiredStyle=null;}
export function moduleForecasts(trackerRows){
  return MODULE_FORECASTS.map(base=>{
    const names=TRACKER_NAMES[base.key]||[base.label];
    const rows=(trackerRows||[]).filter(r=>names.includes(r.module));
    const allComplete=rows.length>0&&rows.every(r=>r.status==='Complete');
    const finalModule=rows.some(r=>r.status==='Complete'&&r.milestone==='Module migration');
    const cutover=base.key!=='admin'&&base.key!=='websiteAnalytics'&&base.key!=='public'&&base.key!=='merchandiseCatalog'&&allComplete&&(rows.some(r=>/cutover/i.test(r.id+' '+r.milestone)&&r.status==='Complete')||(FINAL_MODULE_MIGRATIONS.has(base.key)&&finalModule));
    // The catalog's verified final milestone explicitly retains its GitHub Pages publishing source.
    const noCopyRequired=base.key==='merchandiseCatalog'&&allComplete&&finalModule;
    const operational=cutover||noCopyRequired;
    const pilotCopy=rows.some(r=>['bike-copy','events-copy'].includes(r.id)&&r.status==='Complete');
    const copy=pilotCopy||rows.some(r=>r.status==='Complete'&&(COPY_MILESTONES[base.key]||[]).some(title=>r.milestone===title||r.milestone===r.module+' — '+title));
    const migrationStage=operational?'operational':copy?'copied':'pending';
    const result={...base,cutover,noCopyRequired,operational,copy,migrationStage,trackerKnown:trackerRows!==null,stage:noCopyRequired?'Operational · no Firebase copy required':cutover?(base.key==='sponsors'?'Operational · payment compatibility bridge retained':'Fully migrated / operational'):copy?'Data copied & verified':rows.some(r=>r.status==='Hold')?'On hold':rows.some(r=>r.status==='Action required')?'Action required':rows.some(r=>r.status==='In progress')?'In progress':rows.length?'Not cut over':'Scope check'};
    if(operational)for(const id of MODULE_METRICS)result[id]=0;
    else if(pilotCopy){Object.assign(result,{reads:base.key==='bikenights'?300:50,writes:0,deletes:0,storage:0,egress:(base.key==='bikenights'?16:2)*1048576});}
    return result;
  });
}
export function migrationHeadroom(reserved,actual={}){
  if(!reserved)return null;
  return Object.fromEntries(BUDGET_METRICS.map(m=>{
    // Provider actuals take precedence. Reservations are only a planning estimate.
    const measured=actual[m.id];
    return [m.id,Math.max(0,m.freeLimit-(Number.isFinite(measured)?measured:reserved[m.id]))];
  }));
}
export function forecastDays(rows,headroom){
  if(!headroom)return {days:null,block:'Journal unavailable'};
  const total=Object.fromEntries(MODULE_METRICS.map(id=>[id,rows.reduce((n,r)=>n+r[id],0)]));
  if(total.storage>headroom.storage)return {days:null,block:'Storage headroom insufficient; review data scope'};
  if(total.egress>headroom.egress)return {days:null,block:'Monthly transfer headroom insufficient; review scope or wait for reset'};
  const days=Math.max(...BUDGET_METRICS.filter(m=>m.period==='daily').map(m=>{
    const quota=m.freeLimit;
    return total[m.id]===0?0:total[m.id]<=headroom[m.id]?1:1+Math.ceil((total[m.id]-headroom[m.id])/quota);
  }));
  return {days,block:''};
}
function syncRetiredNavigation(rows,authorized){
  const keys=authorized&&hideVerifiedCutovers&&rows?moduleForecasts(rows).filter(r=>r.cutover).map(r=>r.key):[];
  if(!keys.length){clearRetiredNavigation();return;}
  const css=keys.map(k=>'.sidebar [data-module="'+k+'"], .mobile-more-sheet [data-mobile-module="'+k+'"]').join(',')+'{display:none!important}';
  if(retiredStyle?.textContent===css)return;
  clearRetiredNavigation();retiredStyle=document.createElement('style');retiredStyle.textContent=css;document.head.append(retiredStyle);
}
function forecastNumber(n,m){return m.bytes?moneyless.format(n/1048576)+' MiB':countFmt.format(n);}
function makeBudgetTable(host){
  add(host,'h2','','Module migration budget');
  add(host,'p','or-muted or-description','Estimated remaining work · percentage of estimated full Spark headroom. No deletes planned; existing documents and media links stay intact.');
  const info=add(host,'p','or-muted or-compact-status','Loading live tracker and allowance…');info.setAttribute('role','status');
  const reservationSummary=add(host,'div','or-panel or-section');add(reservationSummary,'h3','','Migration reservations (planning only)');const reservations=add(reservationSummary,'div','or-grid or-current-gauges');
  const controls=add(host,'div','or-actions');
  const reveal=add(controls,'button','or-secondary','Show completed modules');reveal.type='button';reveal.setAttribute('aria-pressed','false');
  const stages=add(controls,'div','or-actions');stages.setAttribute('aria-label','Module migration stages');
  add(host,'p','or-muted','Blue = verified copy milestone; green = verified operational completion (including catalog scope complete without a Firebase copy). Remaining estimates include unfinished work even when copied modules are hidden.');
  const wrap=add(host,'div');wrap.style.overflowX='auto';wrap.style.marginTop='10px';
  const table=add(wrap,'table','or-budget-table');table.style.cssText='border-collapse:collapse;width:100%;min-width:850px;text-align:left;font-variant-numeric:tabular-nums;font-size:.86rem';
  const header=add(table,'thead');const hr=add(header,'tr');
  for(const label of ['Module','Reads','Writes','Deletes','Storage','Transfer','Readiness']){const th=add(hr,'th','',label);th.setAttribute('scope','col');th.style.cssText='padding:9px 7px;border-bottom:1px solid #555;white-space:nowrap';}
  const body=add(table,'tbody'),foot=add(table,'tfoot');
  const notes=add(host,'details','or-details');add(notes,'summary','','Estimate assumptions');add(notes,'p','or-muted or-description','Source inventory: active Google Sheets / module tabs and catalog metadata, inspected December 25, 2026. Rounded planning bands; one document per source record, extra write allowance, approximately three reads per planned write, conservative storage/index and transfer overhead. Derived tables may overlap; media and document binaries are not budgeted for a Firestore move. Public site and analytics scope require confirmation. Re-estimate before each batch; actual provider usage must be verified. Days are quota-day lower bounds, excluding approval, workflow testing and cutover.');
  const noteList=add(notes,'div','or-stages');for(const r of MODULE_FORECASTS){const p=add(noteList,'p','or-muted');add(p,'strong','',r.label+': ');p.append(document.createTextNode(r.note));}
  return {info,body,foot,reveal,reservations,stages};
}
function updateBudgetTable(ui,trackerRows,reserved,actual,authorized){
  if(!ui)return;
  const rows=moduleForecasts(trackerRows),headroom=migrationHeadroom(reserved,actual),verified=BUDGET_METRICS.every(m=>Number.isFinite(actual[m.id]));
  const totals=Object.fromEntries(MODULE_METRICS.map(id=>[id,rows.reduce((n,r)=>n+r[id],0)]));
  const result=forecastDays(rows,headroom);
  const count=rows.filter(r=>r.operational).length;
  const copied=rows.filter(r=>r.migrationStage==='copied').length;
  const pending=rows.length-count-copied;
  ui.info.textContent=(result.days===null?'Quota-day estimate unavailable: '+result.block:result.days+' quota day'+(result.days===1?'':'s')+' minimum for estimated data operations')+' · '+count+'/'+rows.length+' operational ('+compactPercent(count/rows.length)+') · '+(!trackerRows?'tracker unverified · ':'')+(verified?'actual readings current':'actual Firebase usage not verified');
  ui.reveal.textContent=(showCompletedModules?'Hide':'Show')+' completed modules ('+(copied+count)+')';
  ui.reveal.disabled=!trackerRows||copied+count===0;
  ui.reveal.setAttribute('aria-pressed',String(showCompletedModules));
  ui.reveal.title=trackerRows?'Toggle verified copies and operational modules in this table':'Migration tracker unavailable';
  ui.stages.replaceChildren();
  for(const [label,color,n] of [['Pending','yellow',pending],['Data copied & verified','copied',copied],['Fully operational','verified',count]])add(ui.stages,'span','or-status '+color,label+': '+(trackerRows?n:'—'));
  ui.body.replaceChildren();ui.foot.replaceChildren();ui.reservations.replaceChildren();
  for(const m of BUDGET_METRICS){const value=reserved?.[m.id]??null;const box=add(ui.reservations,'div','or-panel');add(box,'h3','',metricDisplayName(m));add(box,'div','or-value',budgetFmt(value,m));add(box,'p','or-muted',value===null?'Journal unavailable':compactPercent(value/m.limit)+' of reserved allowance · '+budgetFmt(budgetRemaining(value,m.limit),m)+' left');}
  function metricCell(tr,r,m){
    const td=add(tr,'td');td.style.cssText='padding:8px 7px;border-bottom:1px solid #34343b;white-space:nowrap;vertical-align:top';
    add(td,'strong','',forecastNumber(r[m.id],m));
    const v=headroom?.[m.id];const percent=v===undefined?'—':r[m.id]===0?'0%':v===0?'No room':compactPercent(r[m.id]/v);
    add(td,'div','or-muted',percent);
  }
  for(const r of rows){
    if(!showCompletedModules&&r.migrationStage!=='pending')continue;
    const tr=add(ui.body,'tr');const label=add(tr,'td');label.style.cssText='padding:8px 7px;border-bottom:1px solid #34343b;vertical-align:top;min-width:150px';
    add(label,'strong','',r.label);const stageLine=add(label,'div');add(stageLine,'span','or-status '+(r.operational?'verified':r.copy?'copied':r.stage==='On hold'||r.stage==='Action required'?'red':'yellow'),r.stage);
    for(const m of BUDGET_METRICS)metricCell(tr,r,m);
    const status=add(tr,'td');status.style.cssText='padding:8px 7px;border-bottom:1px solid #34343b;vertical-align:top';
    const total=MODULE_METRICS.reduce((n,id)=>n+r[id],0);
    let txt='Verify actual',color='yellow';
    if(r.operational){txt=r.noCopyRequired?'Scope verified · catalog stays hosted':'Cutover verified';color='verified';}
    else if(total===0){txt='Scope check';color='unknown';}
    else if(!trackerRows||!headroom){txt='Verify tracker / quota';color='unknown';}
    else if(r.stage==='On hold'){txt='Hold';color='red';}
    else if(BUDGET_METRICS.some(m=>r[m.id]>headroom[m.id]&&m.period!=='daily')){txt='Wait / review scope';color='red';}
    else if(BUDGET_METRICS.some(m=>r[m.id]>0&&headroom[m.id]===0)){txt='Wait for quota';color='red';}
    else if(BUDGET_METRICS.some(m=>r[m.id]>headroom[m.id])){txt='Split into batches';color='yellow';}
    else if(r.copy){txt='Verify cutover';color='yellow';}
    else if(verified){txt='Fits · verify batch';color='verified';}
    add(status,'span','or-status '+color,txt);
  }
  const tr=add(ui.foot,'tr');const label=add(tr,'th','','Remaining estimate');label.style.cssText='padding:9px 7px;text-align:left';for(const m of BUDGET_METRICS)metricCell(tr,totals,m);add(tr,'td','or-muted','Planning only');
  clearRetiredNavigation(); // The unified portal must retain access to live operational modules.
}

let snapshot=null;
let closeMonitoring=()=>{};
let plan=Object.fromEntries(METRICS.map(m=>[m.id,'']));
export function clearSession(){closeMonitoring();clearRetiredNavigation();snapshot=null;plan=Object.fromEntries(METRICS.map(m=>[m.id,'']));}
// Collapsible, read-only project roadmap. Keep this dated planning snapshot in sync with
// the approved master implementation roadmap. It does not change the live tracker.
function renderProjectRoadmap(root) {
  const roadmap=add(root,'details','or-project-roadmap or-section');
  const summary=add(roadmap,'summary');
  const css=add(roadmap,'style');
  css.textContent=`
    .oneroad .or-project-roadmap{margin-top:14px}
    .oneroad .or-project-roadmap>summary{display:inline-flex;align-items:center;gap:9px;cursor:pointer;list-style:none;background:#a82637;border:1px solid #db5a68;color:#fff;padding:10px 15px;border-radius:9px;font-weight:750;max-width:100%}
    .oneroad .or-project-roadmap>summary::-webkit-details-marker{display:none}
    .oneroad .or-project-roadmap>summary:focus-visible{outline:3px solid #f5cf70;outline-offset:3px}
    .oneroad .or-project-roadmap>summary::after{content:'▾';margin-left:7px}
    .oneroad .or-project-roadmap[open]>summary::after{content:'▴'}
    .oneroad .or-project-roadmap[open] .or-roadmap-closed,.oneroad .or-project-roadmap:not([open]) .or-roadmap-open{display:none}
    .oneroad .or-roadmap-content{margin-top:15px;padding:16px;border:1px solid #50535b;border-radius:12px;background:#14161a}
    .oneroad .or-roadmap-path{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:16px 0}
    .oneroad .or-roadmap-step{font-size:.83rem;border:1px solid #454950;border-radius:8px;padding:6px 10px;font-weight:750}
    .oneroad .or-roadmap-lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .oneroad .or-roadmap-lane{min-width:0;border:1px solid #454950;border-top:4px solid var(--roadmap-accent);background:#101215;border-radius:10px;padding:14px}
    .oneroad .or-roadmap-lane h3{color:var(--roadmap-accent);font-size:1.06rem;margin-bottom:4px}
    .oneroad .or-roadmap-done{--roadmap-accent:#78dba7}
    .oneroad .or-roadmap-active{--roadmap-accent:#f5cf70}
    .oneroad .or-roadmap-pending{--roadmap-accent:#ff8a90}
    .oneroad .or-roadmap-step{color:var(--roadmap-accent)}
    .oneroad .or-roadmap-item{display:flex;gap:9px;align-items:flex-start;border-top:1px solid #393c42;padding:12px 0}
    .oneroad .or-roadmap-item:first-of-type{margin-top:12px}
    .oneroad .or-roadmap-item:last-child{padding-bottom:0}
    .oneroad .or-roadmap-item strong{display:block;font-size:.92rem;line-height:1.4;margin-bottom:4px}
    .oneroad .or-roadmap-item p{color:#c0c4cc;font-size:.79rem;line-height:1.5;overflow-wrap:anywhere}
    .oneroad .or-roadmap-mark{flex:none;width:22px;height:22px;border:1px solid var(--roadmap-accent);border-radius:50%;text-align:center;line-height:20px;color:var(--roadmap-accent);font-size:14px}
    .oneroad .or-roadmap-foot{margin-top:14px;color:#b8b8c1;font-size:.76rem}
    @media(max-width:820px){.oneroad .or-roadmap-lanes{grid-template-columns:1fr}.oneroad .or-roadmap-lane.or-roadmap-active{order:-1}}
  `;
  add(summary,'span','or-roadmap-closed','Roadmap to Completion');
  add(summary,'span','or-roadmap-open','Hide Roadmap');
  const content=add(roadmap,'div','or-roadmap-content');
  add(content,'h2','','OneRoad project flow');
  add(content,'p','or-muted','Planning snapshot · December 28, 2026. The existing migration tracker below measures the original milestones; this broader roadmap includes final cleanup, so its completion is separate.');
  const path=add(content,'div','or-roadmap-path');
  const stages=[['done','✓ Review & prepare'],['active','◐ Finish migration'],['pending','○ Replace & retire'],['pending','○ Final acceptance']];
  stages.forEach(([status,label],i)=>{if(i){const arrow=add(path,'span','or-muted','→');arrow.setAttribute('aria-hidden','true');}add(path,'span','or-roadmap-step or-roadmap-'+status,label);});
  const lanes=add(content,'div','or-roadmap-lanes');
  const groups=[
    ['done','Completed','Verified work or completed preparation (not necessarily live cutover).','✓',[
      ['Original migration progress','Most original milestones are recorded as complete. See the separate live tracker below for evidence and actual progress.'],
      ['Repository consolidation','Canonical OneRoad repository and unified portal identified.'],
      ['Automation inventory and review','Review decisions documented; remaining live runners are not yet retired.'],
      ['Obsolete intake triggers','Redundant detached triggers retired; working canonical intake preserved.'],
      ['Waiver reconciliation','Current roster evidence reconciled; replacement delivery remains separate.'],
      ['Mailbox coordinator preparation','Synthetic checks completed; production authorization and verification still required.'],
      ['Native journal and evidence preparation','Staged adapter tests completed; no production authority change implied.'],
      ['Election polling cleanup','Redundant polling retired; remaining seasonal reporting needs verification.']
    ]],
    ['active','Work on now','Current sequence and deadline protections.','◐',[
      ['Finish the original tracker','Confirm exact usage and monitoring evidence; unknown measurements are not zero.'],
      ['Native usage journal','Verify private permissions, quota, reader/writer parity and rollback, then activate.'],
      ['Integration evidence','After journal acceptance, verify the native evidence path and provider records.'],
      ['Protect year-end operations','Verify board meeting workflows, annual membership and leadership transition; preserve contingency and rollback.']
    ]],
    ['pending','Still to do','Queued or awaiting prerequisites.','○',[
      ['Complete native core workflows','Verify board records, membership, attendance, training, finance, records, requests, sponsorships and supporting paths.'],
      ['Consolidate mailbox schedules','Preserve current delivery until the replacement has authorized access and verified parity.'],
      ['Finish automation replacements','Combine duplicate jobs, maintain required immediate notices, verify seasonal scheduling and payment workflows.'],
      ['Launch BSSC OneRoad Daily Digest','Deliver clear, role-appropriate daily editions; verify accuracy, access and no duplicates.'],
      ['Retire Google runtime dependencies','Replace active legacy callers only after parity and rollback; archive source history safely.'],
      ['Performance verification','Measure desktop and mobile navigation across the three portals and avoid unnecessary usage.'],
      ['Domain and SEO transition','Preserve email and verify redirects, DNS and domain ownership with separate approval gates.'],
      ['Member and public experience','Finish approved public and member enhancements after the migration is stable.'],
      ['Final acceptance and sign-off','Review role permissions, historical processes, links, retired scripts, delivery and usage; preserve history and free-tier operation.']
    ]]
  ];
  for(const [status,label,description,mark,items] of groups){
    const lane=add(lanes,'section','or-roadmap-lane or-roadmap-'+status);
    add(lane,'h3','',label);
    add(lane,'p','or-muted',description);
    for(const [name,detail] of items){
      const item=add(lane,'article','or-roadmap-item');
      add(item,'span','or-roadmap-mark',mark).setAttribute('aria-hidden','true');
      const text=add(item,'div');add(text,'strong','',name);add(text,'p','',detail);
    }
  }
  add(content,'p','or-roadmap-foot','Work groups summarize the approved project sequence, not individual migration milestones. This view adds no Firebase reads, writes, external requests or paid services.');
}

export function render(host,options={}) {
  closeMonitoring();
  host.replaceChildren();
  const root=add(host,'section','oneroad');root.setAttribute('aria-label','BSSC OneRoad service dashboard');
  const style=add(root,'style');style.textContent=CSS+DASHBOARD_CSS+COCKPIT_CSS;
  const top=add(root,'div','or-heading');
  const brand=add(top,'div','or-cockpit-brand');
  const clubLogo=add(brand,'img');clubLogo.src=cockpitLogoURL;clubLogo.alt='Boneshakers Social Club';clubLogo.width=64;clubLogo.height=64;
  const wordmark=add(brand,'div');const title=add(wordmark,'h2','','BSSC ');add(title,'span','','ONE');title.append(document.createTextNode('ROAD'));
  add(wordmark,'p','','Service status and Firebase usage');
  add(top,'span','or-status verified','Spark plan · $0/month');
  let closeTracker=()=>{},trackerRows=null,budgetUI=null;
  const trackerAllowed=()=>root.isConnected&&options.tracker?.authorized?.()===true;
  if(!trackerAllowed())clearRetiredNavigation();
  if(trackerAllowed()){renderProjectRoadmap(root);const liveTracker=add(root,'section','or-section or-panel');closeTracker=mountMigrationTracker(liveTracker,{...options.tracker,read:async()=>{try{const raw=await options.tracker.read();if(trackerAllowed()){trackerRows=parseMigrationTracker(raw);refreshModuleBudget();}return raw;}catch(e){trackerRows=null;clearRetiredNavigation();refreshModuleBudget();throw e;}}});}
  const quota=add(root,'section','or-section');
  const quotaHead=add(quota,'div','or-row');add(quotaHead,'h2','','Actual Firebase usage');add(quotaHead,'span','or-status verified','Spark free limits · no custom cap');
  const status=add(quota,'div','or-notice red','Usage readings loading.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const quotaActions=add(quota,'div','or-row or-quota-actions');
  const actualActions=add(quotaActions,'div','or-actions');
  const forceButton=add(actualActions,'button','or-secondary','↻ Force Refresh');forceButton.type='button';
  forceButton.title='Start the existing OneRoad Windows collector and wait for a new provider reading.';
  const forceNote=add(quota,'p','or-muted or-compact-status','Run on the Windows PC that hosts the existing OneRoad collector.');forceNote.setAttribute('role','status');forceNote.setAttribute('aria-live','polite');
  const toolsButton=add(actualActions,'button','or-secondary or-usage-toggle','Usage tools');toolsButton.type='button';toolsButton.setAttribute('aria-controls','oneroad-usage-tools');toolsButton.setAttribute('aria-expanded','false');
  const gaugeTools=add(quota,'details','or-details or-dashboard-tools or-collapsed-tools');gaugeTools.id='oneroad-usage-tools';const toolsSummary=add(gaugeTools,'summary','','Usage controls');
  toolsButton.onclick=()=>{gaugeTools.open=!gaugeTools.open;if(gaugeTools.open)toolsSummary.focus();};
  gaugeTools.addEventListener('toggle',()=>toolsButton.setAttribute('aria-expanded',String(gaugeTools.open)));
  const nativeActions=add(gaugeTools,'div','or-actions');
  const recordButton=add(nativeActions,'button','or-usage-toggle','Record Firebase usage');recordButton.type='button';
  const nativeLink=add(nativeActions,'a','or-native-link','Google usage gauges');
  nativeLink.href=NATIVE_MONITOR_URL;nativeLink.target='_blank';nativeLink.rel='noopener noreferrer';
  const usageLink=add(nativeActions,'a','or-native-link','Firebase usage & billing');usageLink.href=FIREBASE_USAGE_URL;usageLink.target='_blank';usageLink.rel='noopener noreferrer';
  add(gaugeTools,'p','or-muted or-description','The private Monitoring relay is refreshed by the Windows collector; this portal polls it every five minutes while authorized. Direct browser Monitoring is disabled because Google requires billing for its quota project. Record verified console readings as a fallback. Missing and stale readings stay unknown; a missing Deletes or Data Transfer dial displays 0% / 100% left as a visual placeholder only. They do not block the live modules. Daily operations reset around midnight Pacific.');
  let displayMode='migration',ledgerState=null,ledgerLoading=false,ledgerTimer=null,ledgerError='';
  const ledgerConfig=options.ledger;
  const modeRow=add(gaugeTools,'div','or-actions');
  const meterLabel=add(modeRow,'label','','Tools');const modeSelect=add(meterLabel,'select');modeSelect.setAttribute('aria-label','Gauge mode');
  for(const [value,label] of [['migration','Migration overview'],['actual','Record usage & assess batch'],['rehearsal','Test gauges']]){const opt=add(modeSelect,'option','',label);opt.value=value;}modeSelect.value=displayMode;
  const refreshBudget=add(modeRow,'button','or-secondary','Refresh meter');refreshBudget.type='button';
  const testBudget=add(modeRow,'button','or-secondary','Run gauge rehearsal');testBudget.type='button';testBudget.hidden=true;
  const ledgerNote=add(gaugeTools,'p','or-muted or-compact-status','Loading journal…');ledgerNote.setAttribute('role','status');
  const cards=add(quota,'div','or-grid or-current-gauges');
  const stamp=add(quota,'p','or-muted or-compact-status','Usage unknown.');
  const relayNote=add(gaugeTools,'p','or-muted or-compact-status','Checking private Monitoring relay…');relayNote.setAttribute('role','status');
  quota.append(gaugeTools);
  const monitorConfig=DIRECT_MONITORING_ENABLED?options.monitoring:null;
  let monitorSession=null,monitorCurrent=null,monitorHistory=null,monitorTimer=null,monitorController=null,historyController=null,monitorGeneration=0;
  let monitorNote=null,monitorButton=null;
  let relaySnapshot=null,manualSnapshots={},relayBusy=false,relayError='',manualError='',relayLastAttempt=0,relayClosed=false,relayGeneration=0;
  const relayConfig=options.usageRelay;
  const relayAuthorized=()=>!relayClosed&&root.isConnected&&relayConfig?.authorized?.()===true;
  const collectorWindows=/(Windows|Win32|Win64)/i.test(navigator.userAgentData?.platform||navigator.platform||navigator.userAgent||'');
  let windowsRefreshTimer=null,windowsRefreshRequestedAt=null,windowsRefreshBaselineAt=null,windowsRefreshState=null,windowsRefreshController=null;
  function finishWindowsRefresh(message){
    clearInterval(windowsRefreshTimer);windowsRefreshTimer=null;windowsRefreshRequestedAt=null;windowsRefreshBaselineAt=null;windowsRefreshState=null;
    windowsRefreshController?.abort();windowsRefreshController=null;
    forceButton.disabled=!relayAuthorized()||!collectorWindows;
    forceButton.textContent='↻ Force Refresh';forceNote.textContent=message;
  }
  function checkWindowsRefresh(){
    if(windowsRefreshRequestedAt===null)return;
    if(!relayAuthorized()){finishWindowsRefresh('Session ended. Sign in again to check the collector.');return;}
    if(!windowsRefreshState)return;
    const outcome=windowsRefreshOutcome(relaySnapshot,windowsRefreshRequestedAt,Date.now(),windowsRefreshBaselineAt,windowsRefreshState);
    if(outcome==='verified')finishWindowsRefresh('New provider snapshot verified at '+new Date(relaySnapshot.at).toLocaleTimeString()+'. Missing storage or transfer remains unknown.');
    else if(outcome==='partial'){
      const missing=DAILY_METRICS.filter(m=>!relayMetricFresh(relaySnapshot,m)).map(m=>metricDisplayName(m)).join(', ');
      finishWindowsRefresh('New partial provider snapshot verified at '+new Date(relaySnapshot.at).toLocaleTimeString()+'. No provider observation for '+missing+'; shown as unknown, not zero.');
    }
    else if(outcome==='timeout')finishWindowsRefresh('No new verified provider snapshot. Check the existing Windows scheduled task and collector log; use Force Refresh again after recovery.');
  }
  forceButton.disabled=!relayAuthorized()||!collectorWindows;
  if(!collectorWindows)forceNote.textContent='Force Refresh is available on the Windows collector PC. Automatic journal refresh still works here.';
  forceButton.onclick=async()=>{
    if(!relayAuthorized()||!collectorWindows||windowsRefreshRequestedAt!==null)return;
    windowsRefreshBaselineAt=relaySnapshot?.at??null;windowsRefreshRequestedAt=Date.now();
    forceButton.disabled=true;forceButton.textContent='Requesting collector…';
    forceNote.textContent='Connecting to the Windows refresh bridge. If Chrome requests local network access, allow it for the BSSC portal only.';
    const controller=new AbortController();windowsRefreshController=controller;
    const timeout=setTimeout(()=>controller.abort(),20000);
    try{
      const state=await requestWindowsCollector({signal:controller.signal});
      if(!relayAuthorized()||windowsRefreshController!==controller)return;
      if(state==='unavailable'){finishWindowsRefresh('Windows bridge reached, but the existing scheduled task is unavailable. Check Task Scheduler.');return;}
      windowsRefreshState=state;forceButton.textContent='Waiting for collector…';
      forceNote.textContent=state==='started'?'Windows accepted the start request. Waiting for a new verified provider snapshot.':state==='running'?'Windows collector is already running. Waiting for a new verified provider snapshot.':'Collector ran recently; checking its latest journal row.';
      if(state!=='recent')windowsRefreshTimer=setInterval(()=>{checkWindowsRefresh();if(windowsRefreshRequestedAt!==null)void refreshRelay();},WINDOWS_REFRESH_POLL_MS);
      await refreshRelay();
      if(!relayAuthorized()||windowsRefreshRequestedAt===null)return;
      checkWindowsRefresh();
      if(windowsRefreshRequestedAt===null)return;
      if(state==='recent'){finishWindowsRefresh('Collector ran recently. No new snapshot yet; if still stale, try Force Refresh again in a minute.');return;}
    }catch{
      if(relayAuthorized()&&windowsRefreshController===controller)finishWindowsRefresh('Local refresh could not be confirmed. Check the Windows bridge, collector task and browser local network permission before retrying.');
    }finally{clearTimeout(timeout);}
  };
  function stopRelay(){relayClosed=true;relayGeneration++;relaySnapshot=null;manualSnapshots={};clearInterval(windowsRefreshTimer);windowsRefreshTimer=null;windowsRefreshRequestedAt=null;windowsRefreshBaselineAt=null;windowsRefreshState=null;windowsRefreshController?.abort();windowsRefreshController=null;}
  async function refreshRelay(){
    if(!relayAuthorized()||relayBusy)return;
    relayBusy=true;relayLastAttempt=Date.now();const generation=relayGeneration;
    relayNote.textContent='Reading private Monitoring snapshot…';
    try{
      const data=await relayConfig.read();if(!relayAuthorized()||generation!==relayGeneration)return;
      try{relaySnapshot=parseUsageRelay(data);relayError='';}catch{relayError='Private relay snapshot is invalid; verify the journal.';}
    }
    catch{if(relayAuthorized()&&generation===relayGeneration)relayError='Private relay request failed; retrying while authorized.';}
    finally{if(relayAuthorized()&&generation===relayGeneration){try{manualSnapshots=parseManualSnapshots(await options.manualUsage.read());manualError='';}catch{manualSnapshots={};manualError='Manual snapshot journal unavailable or invalid.';}}relayBusy=false;if(relayAuthorized()&&generation===relayGeneration)redraw();}
  }
  function pollRelay(){
    if(!relayAuthorized()){relaySnapshot=null;manualSnapshots={};relayLastAttempt=0;return;}
    if(!relayLastAttempt||Date.now()-relayLastAttempt>=(relayError?60000:RELAY_REFRESH))void refreshRelay();
  }
  const authorized=()=>root.isConnected&&monitorConfig?.authorized?.()===true;
  function stopMonitor(){
    monitorGeneration++;monitorSession=null;monitorCurrent=null;monitorHistory=null;clearInterval(ledgerTimer);ledgerTimer=null;
    monitorController?.abort();historyController?.abort();monitorController=null;historyController=null;clearInterval(monitorTimer);monitorTimer=null;
  }
  let closeBikePreview=()=>{},closeEventsPreview=()=>{};
  closeMonitoring=()=>{closeTracker();closeBikePreview();closeEventsPreview();stopMonitor();stopRelay();};
  if(monitorConfig){
    const actions=add(gaugeTools,'div','or-actions');monitorButton=add(actions,'button','or-secondary','Connect Firebase monitoring');monitorButton.type='button';
    monitorNote=add(gaugeTools,'p','or-muted or-description','Read-only usage refresh every five minutes; no record operations.');
    monitorNote.setAttribute('role','status');
    monitorButton.onclick=()=>{
      if(monitorSession){stopMonitor();monitorButton.textContent='Connect Firebase monitoring';monitorNote.textContent='Disconnected.';renderHistory();redraw();return;}
      if(!authorized())return;
      monitorButton.disabled=true;monitorNote.textContent='Waiting for Google permission…';
      const generation=++monitorGeneration;
      const fail=message=>{if(generation!==monitorGeneration||!authorized())return;stopMonitor();monitorButton.disabled=false;monitorNote.textContent=message;monitorButton.textContent='Connect Firebase monitoring';renderHistory();redraw();};
      try{loginMonitoring(monitorConfig,session=>{
        if(generation!==monitorGeneration||!authorized())return;
        monitorSession=session;monitorButton.disabled=false;monitorButton.textContent='Disconnect monitoring';monitorNote.textContent='Connected; checking Firebase usage…';
        renderHistory();redraw();void refreshMonitor();monitorTimer=setInterval(()=>void refreshMonitor(),MONITOR_REFRESH);
      },fail);}catch{fail('Monitoring sign-in could not start.');}
    };
  }
  function stopOnAccessFailure(error){
    if(![401,403].includes(error?.status))return false;
    stopMonitor();monitorButton.disabled=false;monitorButton.textContent='Connect Firebase monitoring';
    monitorNote.textContent=monitorAccessMessage(error)+' Automatic retries stopped. Manual history is available below.';
    renderHistory();redraw();return true;
  }
  async function refreshMonitor(){
    if(!authorized()||!monitorSession||Date.now()>=monitorSession.expiresAt-60000){stopMonitor();if(root.isConnected&&monitorButton){monitorButton.disabled=false;monitorButton.textContent='Connect Firebase monitoring';monitorNote.textContent='Monitoring session ended. Reconnect to refresh.';renderHistory();redraw();}return;}
    if(monitorController)return;
    const generation=monitorGeneration,controller=new AbortController();monitorController=controller;
    const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const result=await readMonitoredCurrent({token:monitorSession.token,signal:controller.signal});
      if(generation!==monitorGeneration||!authorized())return;
      monitorCurrent=result;
      monitorNote.textContent=monitorCurrent.errors.length?'Some Monitoring requests failed. Missing readings stay unknown.':'Last checked '+new Date(monitorCurrent.checkedAt).toLocaleTimeString()+' • delayed monitoring estimates, not billed totals. Outbound transfer requires a separate reading.';
      redraw();
    }catch(error){
      if(generation!==monitorGeneration||!authorized())return;
      if(stopOnAccessFailure(error))return;
      monitorCurrent=null;monitorNote.textContent=monitorAccessMessage(error);redraw();
    }finally{clearTimeout(timeout);if(monitorController===controller)monitorController=null;}
  }
  async function loadMonitorHistory(day){
    if(!monitorSession||!authorized()||!day)return;
    historyController?.abort();const controller=new AbortController();historyController=controller;const generation=monitorGeneration;
    monitorHistory=null;renderHistory();const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const result=await readMonitoredDay(day,{token:monitorSession.token,signal:controller.signal});
      if(generation!==monitorGeneration||historyController!==controller||!authorized())return;
      monitorHistory=result;renderHistory();
    }catch(error){
      if(generation!==monitorGeneration||historyController!==controller||!authorized())return;
      if(stopOnAccessFailure(error))return;
      monitorHistory={day,error:true,values:{}};renderHistory();
    }finally{clearTimeout(timeout);if(historyController===controller)historyController=null;}
  }
  const history=add(gaugeTools,'section','or-section or-history');history.hidden=true;add(history,'h3','','Actual Firebase usage history');
  const historyHint=add(history,'p','or-muted','Choose a date.');
  const pastLink=add(history,'a','','View earlier days in Google’s automatic gauges');pastLink.href=NATIVE_MONITOR_URL;pastLink.target='_blank';pastLink.rel='noopener noreferrer';
  add(gaugeTools,'p','or-muted or-description','Migration history is saved permanently in the private journal. Actual Firebase history is separate; manual readings are local unless backed up.');
  const backupActions=add(history,'div','or-actions');
  const backupBtn=add(backupActions,'button','or-secondary','Download history backup');backupBtn.type='button';
  const restoreBtn=add(backupActions,'button','or-secondary','Restore history backup');restoreBtn.type='button';
  const restoreFile=add(backupActions,'input');restoreFile.type='file';restoreFile.accept='.json,application/json';restoreFile.hidden=true;restoreFile.style.display='none';restoreFile.setAttribute('aria-label','Choose OneRoad history backup');
  const backupNote=add(history,'p','or-muted or-description','Keep the downloaded file in a private club folder. Restoring merges days; it never authorizes a transfer.');backupNote.setAttribute('role','status');
  backupBtn.onclick=()=>{try{const blob=new Blob([exportHistory(loadDailyHistory())],{type:'application/json'});const url=URL.createObjectURL(blob);const a=node('a');a.href=url;a.download='BSSC-OneRoad-Usage-History-'+periodKey(new Date(),'daily')+'.json';root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);backupNote.textContent='History backup downloaded. Store it in a private club folder.';}catch{backupNote.textContent='Backup could not be downloaded.';}};
  restoreBtn.onclick=()=>restoreFile.click();
  restoreFile.onchange=async()=>{const f=restoreFile.files?.[0];if(!f)return;try{if(f.size>HISTORY_BACKUP_MAX_BYTES)throw Error('Oversized');const next=importHistory(await f.text(),loadDailyHistory());if(!root.isConnected)return;localStorage.setItem(HISTORY_KEY,JSON.stringify(next));dailyHistory=next;renderHistory();backupNote.textContent='History restored. Existing days were merged; current gauges and migration authorization are unchanged.';}catch{backupNote.textContent='Unable to restore. Use a valid OneRoad backup; existing history is unchanged.';}finally{restoreFile.value='';}};
  const historyPanel=add(history,'div','or-panel');
  let selectedHistoryDay='';
  function renderHistory(){
    history.hidden=displayMode!=='actual';historyPanel.replaceChildren();
    if(history.hidden)return;
    const entries=loadDailyHistory();
    if(monitorSession){
      historyHint.textContent='Choose one of the last 30 completed quota days. Counts come from Google Cloud Monitoring, not final billing; missing readings stay unknown. The permanent daily archive is not active.';
      const controls=add(historyPanel,'div','or-history-controls');const label=add(controls,'label','','History Date');
      const select=add(label,'select');select.setAttribute('aria-label','Historical quota day');
      const days=recentQuotaDays();if(!days.includes(selectedHistoryDay))selectedHistoryDay=days[0];
      for(const day of days){const opt=add(select,'option','',day);opt.value=day;}select.value=selectedHistoryDay;
      select.onchange=()=>{selectedHistoryDay=select.value;void loadMonitorHistory(selectedHistoryDay);};
      const result=monitorHistory?.day===selectedHistoryDay?monitorHistory:null;
      const layout=add(historyPanel,'div','or-history-layout');
      const complete=result&&!result.error&&result.completeDay&&DAILY_METRICS.every(m=>parseMetric(result.values?.[m.id],m)!==null);
      const peak=complete?DAILY_METRICS.map(m=>({metric:m,ratio:result.values[m.id]/m.limit})).reduce((a,b)=>a.ratio>=b.ratio?a:b):null;
      gauge(layout,'Highest recorded daily quota',peak?100*peak.ratio:null,100,peak?percentFmt.format(100*peak.ratio)+'% of '+peak.metric.label.toLowerCase():'Unknown','QUOTA USED',true);
      const readout=add(layout,'div','or-history-readout');
      add(readout,'h3','',peak?'Highest daily usage: '+peak.metric.label:result?.error?'Usage unavailable':result?'Incomplete usage data':'Loading usage…');
      add(readout,'p','or-muted',result&&!result.completeDay&&!result.error?'This day is still settling. Counts may be incomplete.':'Pacific quota day • measured operations, not a certified billing total.');
      for(const m of DAILY_METRICS){const line=add(readout,'div','or-history-metric');add(line,'span','',m.label);const v=parseMetric(result?.values?.[m.id],m);add(line,'strong','',(v===null?'—':fmt(v,m))+' / '+fmt(m.limit,m));}
      if(!result&&!historyController)void loadMonitorHistory(selectedHistoryDay);
      return;
    }
    historyHint.textContent='Select a recorded day to see its highest daily quota, measured operations, and any recorded storage and transfer readings. Manual readings stay on this browser; permanent automatic history is not connected.';
    const controls=add(historyPanel,'div','or-history-controls');
    const label=add(controls,'label','','History Date');const select=add(label,'select');select.setAttribute('aria-label','Recorded quota day');
    if(!entries.length){const opt=add(select,'option','','No recorded days');opt.value='';select.disabled=true;}
    else for(const e of entries){const peak=peakDaily(e);const opt=add(select,'option','',e.day+' — '+compactPercent(peak.ratio));opt.value=e.day;}
    if(!entries.some(e=>e.day===selectedHistoryDay))selectedHistoryDay=entries[0]?.day??'';
    select.value=selectedHistoryDay;
    select.onchange=()=>{selectedHistoryDay=select.value;renderHistory();};
    const e=entries.find(e=>e.day===selectedHistoryDay),peak=peakDaily(e);
    const layout=add(historyPanel,'div','or-history-layout');
    gauge(layout,'Highest recorded daily quota',peak?100*peak.ratio:null,100,peak?percentFmt.format(100*peak.ratio)+'% of '+peak.metric.label.toLowerCase():'Unknown','QUOTA USED',true);
    const readout=add(layout,'div','or-history-readout');
    add(readout,'h3','',peak?'Highest daily usage: '+peak.metric.label:'No daily history yet');
    add(readout,'p','or-muted',e?'Last manual reading: '+new Date(e.at).toLocaleString()+' · not a final daily total. History day follows Pacific time.':'A day appears here after a valid usage reading is recorded. Missing days are not zero.');
    for(const m of METRICS){const line=add(readout,'div','or-history-metric');add(line,'span','',metricDisplayName(m)+(m.period==='daily'?'':m.period==='monthly'?' (month to date)':' (at reading)'));const v=parseMetric(e?.values?.[m.id],m);add(line,'strong','',(v===null?'—':fmt(v,m))+' / '+fmt(m.limit,m));}
  }
  renderHistory();
  const manualPanel=add(gaugeTools,'section','or-panel or-section');
  add(manualPanel,'h3','','Verified storage and transfer snapshots');
  add(manualPanel,'p','or-muted or-description','Only enter exact provider-reported bytes with an actual measurement timestamp and a private evidence reference. Storage expires after 24 hours; outbound transfer expires after one hour or a Pacific month reset. Never enter estimates, limits, or reserved amounts.');
  const manualNote=add(manualPanel,'p','or-muted','');manualNote.setAttribute('role','status');
  const manualLink=add(manualPanel,'a','','Open private snapshot journal');manualLink.href=options.manualUsage?.link||FIREBASE_USAGE_URL;manualLink.target='_blank';manualLink.rel='noopener noreferrer';
  for(const m of METRICS.filter(m=>!m.integer)){
    const entry=add(manualPanel,'form','or-section');add(entry,'h4','',m.label);
    const grid=add(entry,'div','or-grid');
    const field=(label,type)=>{const l=add(grid,'label','',label),i=add(l,'input');i.type=type;i.required=true;return i;};
    const bytes=field('Exact bytes','number');bytes.min='0';bytes.step='1';
    const observed=field('Measurement date and time (your local timezone)','datetime-local');
    const label=add(grid,'label','','Source');const source=add(label,'select');
    for(const name of manualSources){const opt=add(source,'option','',name);opt.value=name;}
    const evidence=field('Evidence reference (private screenshot/file name or link)','text');evidence.maxLength=500;
    const checkLabel=add(entry,'label','');const confirm=add(checkLabel,'input');confirm.type='checkbox';confirm.required=true;checkLabel.append(document.createTextNode(' I checked the actual provider reading, correct project and timestamp; this is not an estimate or limit.'));
    const save=add(entry,'button','','Save verified snapshot');save.type='submit';
    entry.onsubmit=async e=>{
      e.preventDefault();if(!relayAuthorized()||!options.manualUsage?.authorized?.()||!confirm.checked)return;
      const n=bytes.value.trim()===''?NaN:Number(bytes.value),at=new Date(observed.value).getTime(),now=Date.now();
      if(!Number.isSafeInteger(n)||n<0||!Number.isFinite(at)||at>now||!evidence.value.trim()){manualNote.textContent='Enter exact bytes, a non-future measurement time and evidence.';return;}
      if(!manualReadingFresh({at},m.id,now)){manualNote.textContent='That measurement is stale or from a prior month; obtain a fresh verified reading.';return;}
      save.disabled=true;
      try{await options.manualUsage.write([m.id,n,new Date(at).toISOString(),new Date(now).toISOString(),source.value,evidence.value.trim()]);if(!relayAuthorized())return;manualSnapshots=parseManualSnapshots(await options.manualUsage.read());manualError='';manualNote.textContent='Verified snapshot saved in the shared private journal.';entry.reset();redraw();}
      catch{if(relayAuthorized()){manualNote.textContent='Save could not be confirmed; check the private journal before retrying.';}}
      finally{save.disabled=false;}
    };
  }
  const form=add(gaugeTools,'form','or-panel or-section');
  add(form,'h3','','Manual usage and batch estimate');
  add(form,'p','or-muted or-description','Open Firebase usage, expand each quota row, and enter the reported totals (not rounded estimates). Record storage and transfer separately in the verified snapshot panel. Daily readings become stale after 15 minutes and are stored only on this browser.');
  const obs=add(form,'fieldset'),obsLegend=add(obs,'legend','','Observed usage (actual console values)');const obsGrid=add(obs,'div','or-grid');const inputs={};
  const planned=add(form,'fieldset');add(planned,'legend','','Estimated additional use (next batch)');const plannedGrid=add(planned,'div','or-grid');const plannedInputs={};
  function input(grid,m,value,prefix){const label=add(grid,'label','',prefix+m.label+m.unit);const i=add(label,'input');i.type='number';i.min='0';i.step=m.integer?'1':'any';i.inputMode=m.integer?'numeric':'decimal';i.placeholder='Not entered';i.value=value??'';return i;}
  for(const m of METRICS){if(m.integer)inputs[m.id]=input(obsGrid,m,snapshot?.values?.[m.id],'');plannedInputs[m.id]=input(plannedGrid,m,plan[m.id],'');}
  const historyActions=add(obs,'div','or-actions');
  const saveDay=add(historyActions,'button','','Save Firebase usage');saveDay.type='button';
  const saveDayNote=add(obs,'p','or-muted or-description','Save verified reads, writes and deletes. Use the verified snapshot panel for storage and monthly transfer. The current dials update; missing values remain unknown.');
  saveDayNote.setAttribute('role','status');
  saveDay.onclick=()=>{
    const values=Object.fromEntries(METRICS.map(m=>[m.id,parseMetric(inputs[m.id]?.value,m)]));
    if(DAILY_METRICS.some(m=>values[m.id]===null)){saveDayNote.textContent='Enter actual measured reads, writes and deletes. Unknown is not zero.';return;}
    const sample={at:Date.now(),values};snapshot=sample;const persisted=saveDailyHistory(sample);
    selectedHistoryDay=periodKey(new Date(sample.at),'daily');renderHistory();redraw();
    saveDayNote.textContent=persisted?'Daily gauge reading saved on this browser.':'Daily reading is temporary: browser storage is unavailable.';
  };
  const tools=add(form,'div','or-actions');const calculate=add(tools,'button','','Assess estimated batch');calculate.type='submit';
  const clear=add(tools,'button','or-secondary','Clear snapshot');clear.type='button';
  const link=add(tools,'a','','Open Firebase console');link.href='https://console.firebase.google.com/';link.target='_blank';link.rel='noopener noreferrer';
  function recordedReading(m){
    // Only actual console samples, never reservation entries. Keep last known values
    // visible with a stale indicator, including across reloads and quota resets.
    return [snapshot,...loadDailyHistory()].filter(s=>s&&Number.isFinite(s.at)&&s.at<=Date.now()&&parseMetric(s.values?.[m.id],m)!==null).sort((a,b)=>b.at-a.at)[0]??null;
  }
  function actualReading(m){
    const shown=displayReading(m);return shown.stale?null:shown.value;
  }
  function displayReading(m){
    const monitored=monitorSession?monitoredValue(monitorCurrent,m.id):null;
    if(monitored!==null)return {value:monitored,at:monitorCurrent.observedAt[m.id],source:'Google Monitoring',stale:false};
    if(!m.integer){
      const value=parseMetric(relayAuthorized()?relaySnapshot?.values?.[m.id]:null,m);
      const provider=value===null?null:{value,at:relaySnapshot.observedAt[m.id],source:'Cloud Monitoring',stale:!relayMetricFresh(relaySnapshot,m)};
      return selectVerifiedReading(provider,relayAuthorized()?manualSnapshots[m.id]:null,m.id);
    }
    const observed=recordedReading(m),recorded=observed?{value:parseMetric(observed.values[m.id],m),at:observed.at,source:'Firebase console',stale:!metricFresh(observed,m)}:null;
    const value=parseMetric(relayAuthorized()?relaySnapshot?.values?.[m.id]:null,m),relayed=value===null?null:{value,at:relaySnapshot.at,source:'Cloud Monitoring · through '+new Date(relaySnapshot.through).toLocaleTimeString(),stale:!relayMetricFresh(relaySnapshot,m)};
    const candidates=[relayed,recorded].filter(Boolean).sort((a,b)=>Number(a.stale)-Number(b.stale)||b.at-a.at);
    return candidates[0]??{value:null,at:null,source:'',stale:false};
  }
  function renderGaugeCards(results,outcome=null){
    cards.replaceChildren();
    const rehearsal=displayMode==='rehearsal';
    for(const m of BUDGET_METRICS){
      const metric=METRICS.find(x=>x.id===m.id),name=metricDisplayName(m);
      const shown=rehearsal?null:displayReading(metric),reading=shown?.value??null;
      const value=results?.values[m.id]??null;
      const state=rehearsal?budgetState(value,m.limit):reading===null||shown.stale?'unknown':actualLevel(reading,metric.limit);
      const card=add(cards,'article','or-panel');const h=add(card,'div','or-row or-gauge-heading');add(h,'h3','',name);
      const badge=add(h,'span','or-status '+state,shown?.stale?'Stale':state==='unknown'?'Unknown':state==='green'?'OK':statusLabel[state]);
      badge.title=rehearsal?'Rehearsal reservation only.':'Reported Firebase usage against the full Spark quota. Not transfer authorization.';
      if(rehearsal){
        gauge(card,name+' rehearsal budget',value,m.limit,budgetFmt(value,m)+' test reserved','TEST RESERVED');
        add(card,'div','or-value','Test reserved: '+budgetFmt(value,m));
      }else{
        const zeroPlaceholder=reading===null&&['deletes','egress'].includes(m.id);
        gauge(card,name+' reported Firebase usage',reading,metric.limit,reading===null?'Unknown':fmt(reading,metric),shown.stale?'LAST READING':'ACTUAL USED',true,shown.stale,zeroPlaceholder);
        add(card,'div','or-value',reading===null?'Actual: unavailable':(shown.stale?'Last reported: ':'Actual: ')+fmt(reading,metric));
        add(card,'p','or-muted',reading===null?(zeroPlaceholder?'No verified reading · dial is a placeholder':'No verified reading'):shown.source+' · measured '+new Date(shown.at).toLocaleString()+(shown.stale?' · stale':'')+(shown.evidence?' · evidence: '+shown.evidence:''));
        add(card,'div','or-muted','Free limit: '+fmt(metric.limit,metric)+' / '+(m.period==='persistent'?'stored':m.period==='monthly'?'month':'day'));
        const projected=outcome?.rows.find(r=>r.metric.id===m.id)?.projected;
        if(outcome)add(card,'div','or-muted',projected==null?'After batch: unknown':'After batch: '+fmt(projected,metric)+' ('+compactPercent(projected/metric.limit)+')');
      }
    }
  }
  function refreshModuleBudget(){
    if(!budgetUI||!root.isConnected)return;
    const reserved=ledgerState?budgetForDay(ledgerState.events,budgetDay(),'migration').values:null;
    const actual=Object.fromEntries(METRICS.map(m=>{const value=actualReading(m);return [m.id,value===null?null:m.integer?value:Math.ceil(value*GIB)];}));
    updateBudgetTable(budgetUI,trackerAllowed()?trackerRows:null,reserved,actual,trackerAllowed());
  }
  function redraw(){
    refreshModuleBudget();
    checkWindowsRefresh();
    forceButton.disabled=windowsRefreshRequestedAt!==null||!relayAuthorized()||!collectorWindows;
    relayNote.textContent=relaySnapshot?'Private Monitoring relay · last checked '+new Date(relaySnapshot.at).toLocaleString()+' · provider through '+new Date(relaySnapshot.through).toLocaleTimeString()+(relayError?' · '+relayError:'')+(Date.now()-relaySnapshot.through>MAX_AGE_MS?' · STALE — use Force Refresh on the Windows collector PC.':' · refresh target: five minutes during an active session'):(relayBusy?'Reading private Monitoring snapshot…':!relayAuthorized()?'Waiting for authorized OneRoad session.':relayError||'No private Monitoring snapshot yet.')+' Direct billing-required API route remains disabled.';
    relayNote.hidden=displayMode==='rehearsal';
    manualPanel.hidden=displayMode==='rehearsal'||!relayAuthorized();if(manualError)manualNote.textContent=manualError;
    form.hidden=displayMode!=='actual';testBudget.hidden=displayMode!=='rehearsal';refreshBudget.hidden=false;
    const connected=ledgerState!==null,results=connected?budgetForDay(ledgerState.events,budgetDay(),displayMode==='rehearsal'?'rehearsal':'migration'):null;
    const peak=results?Math.max(...BUDGET_METRICS.map(m=>results.values[m.id]/m.limit)):null;
    const measured=METRICS.map(m=>actualReading(m));
    const measuredLevels=measured.map((v,i)=>v===null?'unknown':actualLevel(v,METRICS[i].limit));
    status.hidden=false;
    ledgerNote.textContent=ledgerLoading?'Refreshing…':connected?'Journal connected · '+new Date(ledgerState.checkedAt).toLocaleTimeString():ledgerError||'Loading journal…';
    if(displayMode!=='actual'){
      status.className='or-notice '+(displayMode==='rehearsal'&&peak>=1?'red':!connected||peak>=.8?'':'green');
      status.textContent=!connected?'Planning journal unavailable; live modules are unaffected.':displayMode==='rehearsal'?(peak>=1?'TEST — full allowance reached.':'TEST — no Firebase operations.'):'';
      if(displayMode==='migration'&&measuredLevels.includes('red')){status.className='or-notice red';status.textContent='Spark allowance reached; Firebase may reject operations.';}
      else if(displayMode==='migration'&&measuredLevels.includes('yellow')){status.className='or-notice';status.textContent='Usage is at least 80% of the free allowance (informational).';}
      if(displayMode==='migration'&&measured.some(v=>v===null)&&!status.className.includes(' red')){status.className='or-notice';status.textContent='Some Firebase readings are unavailable or stale. No custom cap applies.';}
      status.hidden=displayMode==='migration'&&connected&&!status.textContent;
      stamp.textContent=displayMode==='rehearsal'?'Rehearsal only; no Firebase operations.':measured.every(v=>v!==null)?'Reported usage recorded; Spark enforces its own free limits.':'Some actual readings are unavailable or stale. They do not block the live modules.';
      renderGaugeCards(results);
      return;
    }
    const effective={at:Date.now(),values:Object.fromEntries(METRICS.map(m=>[m.id,actualReading(m)]))};
    const outcome=assess(effective,plan);
    const fresh=snapshotFresh(effective);
    status.className='or-notice '+(outcome.status==='low'?'green':outcome.status==='caution'?'':'red');
    status.textContent=outcome.reason;
    if(!monitorSession&&snapshot){const known=METRICS.filter(m=>metricFresh(snapshot,m)).map(m=>actualLevel(parseMetric(snapshot.values[m.id],m),m.limit));
      if(known.includes('red')){status.className='or-notice red';status.textContent='A recorded reading reached the full Spark allowance.';}
      else if(!fresh&&known.includes('yellow')){status.className='or-notice red';status.textContent='A recorded reading reached 80%; other readings are unavailable. Informational only.';}
    }
    if(monitorSession){
      const monitored=METRICS.map(m=>monitoredValue(monitorCurrent,m.id));
      if(monitored.some((v,i)=>v!==null&&actualLevel(v,METRICS[i].limit)==='red')){status.className='or-notice red';status.textContent='Measured usage reached the full Spark allowance.';}
      else if(monitored.some((v,i)=>v!==null&&actualLevel(v,METRICS[i].limit)==='yellow')&&outcome.status!=='hold'){status.className='or-notice red';status.textContent='Monitored usage reached 80% of free quota (informational).';}
      else if(monitored.some(v=>v===null)&&outcome.status!=='hold'){status.className='or-notice red';status.textContent='Monitoring has missing or delayed readings.';}
    }
    stamp.textContent=monitorSession?'Actual readings: Google Cloud Monitoring estimates. Batch assessment uses separately verified manual readings.':fresh?'Reported provider and verified manual readings; verify live quotas before migrating.':'Some readings missing or stale. Check the verified snapshot panel before assessing.';
    if(!connected){status.className='or-notice red';status.textContent='Migration planning journal unavailable.';}
    renderGaugeCards(results,outcome);
  }
  form.onsubmit=e=>{e.preventDefault();for(const m of METRICS)plan[m.id]=plannedInputs[m.id].value;const values=Object.fromEntries(DAILY_METRICS.map(m=>[m.id,parseMetric(inputs[m.id].value,m)]));
    if(DAILY_METRICS.every(m=>values[m.id]!==null)){snapshot={at:Date.now(),values};saveDailyHistory(snapshot);selectedHistoryDay=periodKey(new Date(snapshot.at),'daily');renderHistory();}
    redraw();
  };
  clear.onclick=()=>{clearSession();render(host,options);};
  async function refreshLedger(){
    if(ledgerLoading||!root.isConnected||!ledgerConfig?.authorized?.()){if(!ledgerConfig?.authorized?.()){ledgerState=null;ledgerError='Club sign-in required to connect the private journal.';redraw();renderHistory();}return;}
    ledgerLoading=true;
    try{const rows=await ledgerConfig.read();if(!root.isConnected||!ledgerConfig.authorized())return;ledgerState={events:parseLedger(rows),checkedAt:Date.now()};ledgerError='';}
    catch{ledgerState=null;ledgerError='Private planning journal could not be read; live modules are unaffected.';}
    finally{ledgerLoading=false;if(root.isConnected){redraw();renderHistory();}}
  }
  recordButton.onclick=()=>{displayMode='actual';modeSelect.value=displayMode;gaugeTools.open=true;selectedHistoryDay='';redraw();renderHistory();form.scrollIntoView({block:'nearest'});inputs.reads.focus();};
  modeSelect.onchange=()=>{displayMode=modeSelect.value;selectedHistoryDay='';redraw();renderHistory();void refreshLedger();};
  refreshBudget.onclick=()=>{void refreshLedger();void refreshRelay();};
  testBudget.onclick=async()=>{
    if(displayMode!=='rehearsal'||!ledgerConfig?.authorized?.()||!navigator.locks||!crypto.randomUUID){ledgerNote.textContent='Rehearsal requires the signed-in administrator and browser lock support.';return;}
    testBudget.disabled=true;
    try{await reserveBeforeRun({read:ledgerConfig.read,append:ledgerConfig.appendTest,exclusive:fn=>navigator.locks.request('bssc-oneroad-rehearsal-journal',fn),mode:'rehearsal',id:crypto.randomUUID(),values:REHEARSAL_RESERVATION,run:async()=>true});await refreshLedger();}
    catch(e){await refreshLedger();if(root.isConnected)ledgerNote.textContent=e?.message?.startsWith('HOLD:')?'Rehearsal reached the full Spark allowance. No test was recorded.':'Rehearsal could not be verified; no Firebase operation ran.';}
    finally{testBudget.disabled=false;}
  };
  redraw();pollRelay();void refreshLedger();ledgerTimer=setInterval(()=>{if(!root.isConnected||!ledgerConfig?.authorized?.()){clearInterval(ledgerTimer);ledgerTimer=null;ledgerState=null;if(root.isConnected){redraw();renderHistory();}return;}void refreshLedger();},60000);
  // Refresh freshness while the page remains visible; never poll a paid service.
  const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);stopMonitor();stopRelay();return;}pollRelay();if(monitorSession&&!authorized()){stopMonitor();if(monitorButton){monitorButton.textContent='Connect Firebase monitoring';monitorNote.textContent='Monitoring disconnected.';}renderHistory();}redraw();},30000);
  add(gaugeTools,'p','or-muted or-description','Membership uses Firebase for the 2027 roster, renewals and application intake. Finance transactions and pending Tally payments use Firebase.');
  if(!options.tracker?.authorized?.()){const notice=add(root,'section','or-section');add(notice,'p','or-notice red','Private migration tracker unavailable. Sign in as the club administrator to view current status.');}
  if(trackerAllowed()){const budgetPanel=add(root,'section','or-section or-panel');budgetUI=makeBudgetTable(budgetPanel);budgetUI.reveal.onclick=()=>{showCompletedModules=!showCompletedModules;refreshModuleBudget();};refreshModuleBudget();}
  const sources=add(gaugeTools,'p','or-muted or-section');const doc=add(sources,'a','','Firestore limits reference');doc.href='https://firebase.google.com/docs/firestore/quotas';doc.target='_blank';doc.rel='noopener noreferrer';
}
