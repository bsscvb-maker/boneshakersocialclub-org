// BSSC public ride weather: direct NWS requests, no member data or database dependency.
// The same custom element is used on the public homepage and member dashboard.
const BASE = 'https://api.weather.gov';
const POINT = '36.85,-75.98'; // Fixed Virginia Beach club-area forecast, never member location.
const TZ = 'America/New_York';
export const CACHE_KEY = 'bssc-ride-weather-v2';
export const TTL = 15 * 60 * 1000;
const MAX_AGE = 6 * 60 * 60 * 1000;
const dayKey = date => new Intl.DateTimeFormat('en-CA', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(date));
const dayName = date => new Intl.DateTimeFormat('en-US', {timeZone:TZ, weekday:'short'}).format(new Date(date));
const time = date => new Intl.DateTimeFormat('en-US', {timeZone:TZ, hour:'numeric', minute:'2-digit'}).format(new Date(date));
const finite = n => typeof n === 'number' && Number.isFinite(n);
const deg = n => finite(n) ? Math.round(n) + '°' : '—';
const rain = n => finite(n) ? n + '%' : '—';
const icon = condition => /thunder/i.test(condition) ? '⛈️' : /snow|ice|sleet|freezing/i.test(condition) ? '🌨️' : /rain|shower|drizzle/i.test(condition) ? '🌧️' : /fog/i.test(condition) ? '🌫️' : /sun|clear/i.test(condition) ? (/cloud|partly|mostly sunny/i.test(condition) ? '🌤️' : '☀️') : /wind/i.test(condition) ? '💨' : '☁️';
const fmtTemp = p => finite(p?.temperature) ? (p.temperatureUnit === 'C' ? p.temperature * 9/5 + 32 : p.temperature) : null;
const severityRank = {Extreme:4, Severe:3, Moderate:2, Minor:1, Unknown:0};
const alertRank = event => /warning/i.test(event) ? 3 : /watch/i.test(event) ? 2 : /advisory/i.test(event) ? 1 : 0;
const activeAlerts = (alerts, now) => alerts.filter(a => !a.ends || Date.parse(a.ends) > now).sort((a,b) => (severityRank[b.severity]||0) - (severityRank[a.severity]||0) || alertRank(b.event) - alertRank(a.event));

export async function fetchWeather(fetchImpl = fetch, now = Date.now()) {
  async function get(url) {
    const dest = new URL(url);
    if (dest.protocol !== 'https:' || dest.hostname !== 'api.weather.gov') throw new Error('Unexpected NWS endpoint');
    const ctl = new AbortController(), timeout = setTimeout(() => ctl.abort(), 10000);
    try {
      const result = await fetchImpl(dest.href, {credentials:'omit', headers:{Accept:'application/geo+json'}, signal:ctl.signal});
      if (!result.ok) throw new Error('NWS HTTP ' + result.status);
      return await result.json();
    } finally { clearTimeout(timeout); }
  }
  const point = get(BASE + '/points/' + POINT).then(x => x.properties);
  const forecast = kind => point.then(p => get(p[kind])).then(x => Array.isArray(x.properties?.periods) ? x.properties.periods : []);
  const settled = await Promise.allSettled([
    forecast('forecast'), forecast('forecastHourly'), get(BASE + '/stations/KNTU/observations/latest'), get(BASE + '/alerts/active?point=' + POINT)
  ]);
  const [periods,hourly,observation,alertResponse] = settled.map(r => r.status === 'fulfilled' ? r.value : null);
  const hours = (hourly || []).filter(p => Date.parse(p.endTime) > now).slice(0,12).map(p => ({
    start:p.startTime, end:p.endTime, temperature:fmtTemp(p), condition:p.shortForecast || '', rain:p.probabilityOfPrecipitation?.value ?? null, wind:p.windSpeed || ''
  }));
  const groups = new Map(), today = dayKey(now);
  for (const period of periods || []) {
    if (!period.startTime || Date.parse(period.endTime) <= now) continue;
    const key = dayKey(period.startTime);
    if (!groups.has(key)) groups.set(key,{label:key===today?'Today':dayName(period.startTime), high:null, low:null, condition:period.shortForecast || '', rain:null});
    const d = groups.get(key);
    if (period.isDaytime) { d.high=fmtTemp(period); d.condition=period.shortForecast || ''; d.rain=period.probabilityOfPrecipitation?.value ?? null; }
    else { d.low=fmtTemp(period); if (d.rain===null) d.rain=period.probabilityOfPrecipitation?.value ?? null; }
  }
  const obs = observation?.properties, value = obs?.temperature?.value;
  let current=null;
  const observedAt = Date.parse(obs?.timestamp);
  if (finite(value) && Number.isFinite(observedAt) && observedAt <= now + 300000 && now-observedAt < 3*60*60*1000) {
    const description = obs.textDescription?.trim();
    current = {temperature:String(obs.temperature.unitCode).endsWith('degF')?value:value*9/5+32, condition:description || hours[0]?.condition || 'Current temperature', label:description?'Oceana observation':hours[0]?.condition?'Oceana temp · hourly outlook':'Oceana observation', timestamp:obs.timestamp};
  } else if (hours.length) {
    current = {temperature:hours[0].temperature, condition:hours[0].condition, label:'Current hour forecast', timestamp:hours[0].start};
  }
  const alerts = Array.isArray(alertResponse?.features) ? Array.from(new Map(alertResponse.features.map(f=>{
    const p=f.properties || {};
    const a={event:p.event || 'Weather alert', headline:p.headline || '', ends:p.ends || p.expires || null, severity:p.severity || 'Unknown'};
    return [a.event+'|'+a.headline,a];
  })).values()) : null;
  if (!current && !periods?.length && !hours.length && alerts===null) throw new Error('NWS unavailable');
  return {at:now,current,days:Array.from(groups.values()).slice(0,3),hours,alerts:alerts===null?null:activeAlerts(alerts,now)};
}

export function readCache(storage, now = Date.now()) {
  try {
    const d = JSON.parse(storage.getItem(CACHE_KEY) || 'null');
    return d && finite(d.at) && d.at <= now && now-d.at < MAX_AGE && Array.isArray(d.days) && Array.isArray(d.hours) && (d.alerts===null || Array.isArray(d.alerts)) ? d : null;
  } catch (_) { return null; }
}

let latest=null, pending=null, lastAttempt=0;
function snapshot() {
  const now=Date.now();
  if (latest && latest.at <= now && now-latest.at < MAX_AGE) return latest;
  try { latest=readCache(localStorage,now); } catch (_) { latest=null; }
  return latest;
}
async function refreshSnapshot() {
  const now=Date.now(), prior=snapshot();
  if (prior && now-prior.at < TTL) return prior;
  if (pending) return pending;
  if (now-lastAttempt < TTL) return prior;
  lastAttempt=now;
  pending=fetchWeather(fetch,now).then(data=>{
    latest=data;
    try { localStorage.setItem(CACHE_KEY,JSON.stringify(data)); } catch (_) {}
    return data;
  }).catch(()=>prior).finally(()=>{ pending=null; });
  return pending;
}

// Local weather estimate only. No traffic or road-surface data enters the rating.
export function rideRating(data, stale, alerts, now) {
  if (stale || !alerts) return 'Unavailable';
  const h=data?.hours?.find(x=>Date.parse(x.start)<=now && now<Date.parse(x.end));
  const conditions=[data?.current?.condition,h?.condition].join(' ');
  if (alerts.some(a=>/warning/i.test(a.event) || /severe|extreme/i.test(a.severity)) ||
      /thunder|snow|freezing|sleet|icy|\bice\b|heavy rain|dense fog|tornado|hail/i.test(conditions)) return 'Poor';
  const wind=h?.wind?.trim().match(/^(\d+)(?:\s*(?:to|-)\s*(\d+))?\s*mph$/i);
  if (!wind || !finite(h.temperature) || !finite(h.rain) || !h.condition) return 'Unavailable';
  const mph=Math.max(+wind[1],+(wind[2]||0));
  const temps=[h.temperature,data.current?.temperature].filter(finite);
  if (mph>=25 || h.rain>=60 || temps.some(t=>t<=32 || t>=100)) return 'Poor';
  if (alerts.length || mph>=15 || h.rain>=25 || temps.some(t=>t<50 || t>=90) ||
      /rain|shower|drizzle|fog|mist|smoke|gust|windy/i.test(conditions)) return 'Caution';
  return 'Favorable';
}

const template = `
<style>
:host{display:block;min-width:0;margin:16px 0;container-type:inline-size;color-scheme:dark;--rw-accent:#ffaaa4}
*{box-sizing:border-box}
.card{background:#101013;color:#f5f5f5;border:1px solid #393939;border-top:2px solid #c1352e;border-radius:13px;padding:12px 16px;font:13px/1.35 Verdana,Arial,sans-serif;min-width:0}
.header{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:9px}.weather-actions{display:flex;align-items:center;gap:6px;flex:none}.weather-actions a{box-sizing:border-box;display:inline-grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border:1px solid #42484f;border-radius:9px;background:#1b2025;color:#d4edff;text-decoration:none;transition:background .15s,border-color .15s}.weather-actions a:hover,.weather-actions a:focus-visible{background:#30373f;border-color:#ed746c;color:#fff;outline-offset:2px}.weather-actions a:focus-visible{outline:2px solid #ffa49c}.weather-action-icon{width:24px;height:24px;display:block;pointer-events:none}.weather-actions .radar-action{color:#9edfe9}.weather-actions .traffic-action{color:#c0ccda}.weather-actions .forecast-action{color:#bfcfff}@container(max-width:460px){.header{gap:6px}.header .heading{display:grid;gap:2px}.weather-actions{gap:4px}.weather-actions a{width:44px;height:44px}.weather-action-icon{width:23px;height:23px}}
.heading{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap}
h2{font-size:15px;letter-spacing:.15px;margin:0;font-weight:800}
.location{color:#bdbdbd;font-size:11px}
a{color:var(--rw-accent);font-size:11px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.overview{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.55fr);gap:14px;align-items:center;margin:10px 0}
.current{display:flex;gap:9px;align-items:center;min-width:0}
.current .icon{flex:none;font-size:29px;line-height:1}
.current strong{font-size:29px;line-height:1;letter-spacing:-.7px;white-space:nowrap}
.current-copy{min-width:0}
.condition{color:#e9e9e9;overflow-wrap:anywhere;font-size:12px;font-weight:bold}
.note{display:block;font-size:10px;color:#aaa;margin-top:3px;overflow-wrap:anywhere}
.days{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));min-width:0}
.day{text-align:center;padding:0 8px;border-left:1px solid #363636;min-width:0}
.day:first-child{border-left:0}
.day b{display:block;font-size:11px}
.day .weather-icon{font-size:18px;display:inline-block;margin-right:4px}
.range{white-space:nowrap;font-weight:700;font-size:12px}
.low{color:#aaa;font-weight:400}
.chance{display:block;color:#9cccf8;font-size:10px;white-space:nowrap;margin-top:2px}
.alert-summary{padding:6px 9px;border-radius:6px;margin:4px 0 8px;background:#38231b;border:1px solid #805241;color:#ffdecb;font-size:11px;overflow-wrap:anywhere}
.alert-summary.neutral{background:#1b1d22;border-color:#42454c;color:#c9c9c9}
[hidden]{display:none!important}
details{border-top:1px solid #373737;margin-top:8px;padding-top:7px}
summary{cursor:pointer;font-weight:700;color:#f7f7f7;font-size:11px;min-height:20px}
.hour-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin:7px 0}
.hour{padding:7px 3px;text-align:center;background:#202024;border-radius:7px;min-width:0;font-size:11px}
.hour span,.hour b,.hour small{display:block}
.hour .weather-icon{font-size:18px;margin:4px 0}
.hour small{color:#9cccf8;font-size:10px;margin-top:3px}
.hour .wind{color:#bbb;font-size:9px;overflow-wrap:anywhere}
.alert-details{padding:0 0 0 17px;color:#ffdecb;font-size:11px;margin:9px 0;overflow-wrap:anywhere}
.alert-details li{margin:4px 0}
.footer{display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap;margin-top:5px;color:#aaa;font-size:10px}
@media(max-width:720px){:host{margin:12px 0}.card{padding:10px 11px}.overview{grid-template-columns:1fr;gap:9px}.current strong{font-size:28px}.day{padding:0 4px}.hour-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container(max-width:650px){.card{padding:10px 11px}.overview{grid-template-columns:1fr;gap:9px}.day{padding:0 4px}.hour-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:350px){.heading{gap:3px}.day .weather-icon{display:block;margin:0}.current{gap:6px}.current strong{font-size:26px}}
.ride-row{display:flex;align-items:center;justify-content:space-between;gap:4px 10px;flex-wrap:wrap;font-size:12px;margin:4px 0}
.rating[data-level="Favorable"]{color:#72e6a0}
.rating[data-level="Caution"]{color:#ffd068}
.rating[data-level="Poor"]{color:#ff8585}
</style>
<section class="card" aria-label="BSSC Ride Weather">
  <div class="header"><div class="heading"><h2>BSSC Ride Weather</h2><span class="location">Virginia Beach, VA</span></div><nav class="weather-actions" aria-label="Weather and road tools"><a class="radar-action" target="_blank" rel="noopener noreferrer" href="https://radar.weather.gov/" title="Live Radar" aria-label="Live Radar"><svg class="weather-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5" stroke-opacity=".65"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M12 12l7-7"/><path d="M12 12l7-7a9.9 9.9 0 0 1 2.3 6.4Z" fill="currentColor" fill-opacity=".2" stroke="none"/><circle cx="8" cy="8" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.25" fill="currentColor" stroke="none"/></svg></a><a class="traffic-action" target="_blank" rel="noopener noreferrer" href="https://511.vdot.virginia.gov/" title="Live Traffic" aria-label="Live Traffic"><svg class="weather-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="6.5" y="1.5" width="11" height="21" rx="3"/><circle cx="12" cy="6.25" r="2.15" fill="#ff7770" stroke="none"/><circle cx="12" cy="12" r="2.15" fill="#ffca6e" stroke="none"/><circle cx="12" cy="17.75" r="2.15" fill="#72df9d" stroke="none"/></svg></a><a class="forecast-action" target="_blank" rel="noopener noreferrer" href="https://forecast.weather.gov/MapClick.php?lat=36.85&amp;lon=-75.98" title="Full Forecast" aria-label="Full Forecast"><svg class="weather-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3a4.5 4.5 0 0 0-4.4 3.6M12 .8v1.8M5.2 3.8l1.4 1.4M18 3.7l-1.4 1.4M19.5 7.5h2" stroke="#ffd079"/><path d="M6.8 15.6h11.8a3.6 3.6 0 0 0 .1-7.2 5.1 5.1 0 0 0-9.7.7 3.4 3.4 0 1 0-2.2 6.5Z"/><path d="M6 19h12M8.5 22h7"/></svg></a></nav></div>
  <div class="overview" aria-live="polite"><div class="current"><span class="icon" aria-hidden="true">☁</span><strong class="temp">—</strong><div class="current-copy"><div class="condition">Loading local weather…</div><small class="note"></small></div></div><div class="days"></div></div>
  <div class="ride-row"><span role="status" title="Weather estimate only. Check roads and alerts before riding.">Ride Conditions <b class="rating">—</b></span></div>
  <div class="alert-summary" role="status" hidden></div>
  <details><summary>Hourly forecast &amp; weather alerts</summary><div class="hour-grid"></div><ul class="alert-details" hidden></ul></details>
  <div class="footer"><span class="updated">National Weather Service</span></div>
</section>`;

function node(tag, cls, text) {
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;
  return el;
}

if (typeof customElements !== 'undefined' && !customElements.get('bssc-ride-weather')) {
  class RideWeather extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this.shadowRoot.innerHTML=template;
      this.visible=false;
      this.refresh=this.refresh.bind(this);
    }
    connectedCallback() {
      if (this.observer || this.timer) return;
      // Never request weather until a dashboard/homepage widget is near the viewport.
      if ('IntersectionObserver' in window) {
        this.observer=new IntersectionObserver(entries=>{
          this.visible=entries.some(e=>e.isIntersecting);
          if(this.visible) this.refresh();
        },{rootMargin:'160px'});
        this.observer.observe(this);
      } else {this.visible=true; this.refresh();}
      this.timer=setInterval(this.refresh,TTL);
      document.addEventListener('visibilitychange',this.refresh);
    }
    disconnectedCallback() {
      this.visible=false;
      this.observer?.disconnect(); this.observer=null;
      clearInterval(this.timer); this.timer=null;
      document.removeEventListener('visibilitychange',this.refresh);
    }
    async refresh() {
      if (!this.isConnected || !this.visible || document.hidden) return;
      const prior=snapshot();
      if(prior) this.render(prior,Date.now()-prior.at>=TTL);
      const data=await refreshSnapshot();
      if(this.isConnected) this.render(data,!data || Date.now()-data.at>=TTL);
    }
    render(data, stale) {
      const q=selector=>this.shadowRoot.querySelector(selector);
      const current=data?.current;
      q('.temp').textContent=finite(current?.temperature)?deg(current.temperature)+'F':'—';
      q('.icon').textContent=icon(current?.condition || '');
      q('.condition').textContent=current?.condition || (data?'Current conditions unavailable':'Weather temporarily unavailable');
      q('.note').textContent=current?(current.label+(current.timestamp?' · '+time(current.timestamp):'')):'';
      const days=q('.days'); days.replaceChildren();
      for(const d of data?.days || []) {
        const item=node('div','day'), range=node('div','range');
        const symbol=node('span','weather-icon',icon(d.condition));symbol.setAttribute('aria-hidden','true');
        range.append(symbol,document.createTextNode(deg(d.high)+' '),node('span','low',deg(d.low)));
        item.append(node('b',null,d.label),range,node('small','chance',rain(d.rain)+' rain'));
        days.append(item);
      }
      if(!days.children.length) days.append(node('span','note','Daily forecast unavailable'));
      const hourGrid=q('.hour-grid');hourGrid.replaceChildren();
      for(const h of (data?.hours || []).filter(x=>Date.parse(x.end)>Date.now()).slice(0,6)){
        const item=node('div','hour');
        item.append(node('b',null,time(h.start)),node('span','weather-icon',icon(h.condition)),node('b',null,deg(h.temperature)),node('small',null,rain(h.rain)+' rain'));
        if(h.wind)item.append(node('small','wind',h.wind));
        hourGrid.append(item);
      }
      if(!hourGrid.children.length) hourGrid.append(node('span','note','Hourly forecast unavailable'));
      const alert=q('.alert-summary'), list=q('.alert-details');
      list.replaceChildren();list.hidden=true;
      const alerts=Array.isArray(data?.alerts)?activeAlerts(data.alerts,Date.now()):null;
      const rating=q('.rating');
      const level=rideRating(data,stale,alerts,Date.now());
      rating.dataset.level=level;
      rating.textContent='● '+level;
      alert.hidden=false;alert.className='alert-summary neutral';
      if(stale || !alerts){
        alert.textContent=stale&&data?'Weather alerts may be outdated — check NWS before riding.':'Weather alerts unavailable — check NWS before riding.';
      } else if(!alerts.length) {
        alert.hidden=true; // Avoid unnecessary vertical space when no active alerts are reported.
      } else {
        alert.className='alert-summary';
        const labels=[...new Set(alerts.map(a=>a.event))];
        alert.textContent='⚠ '+labels[0]+(labels.length>1?' · +'+(labels.length-1)+' more':'')+' — check before riding';
        for(const a of alerts)list.append(node('li',null,a.headline || a.event));
        list.hidden=false;
      }
      q('.updated').textContent=data?(stale?'Cached weather · ':'NWS · ')+time(data.at)+(stale?' (may be outdated)':' ET'):'NWS temporarily unavailable';
    }
  }
  customElements.define('bssc-ride-weather',RideWeather);
}
