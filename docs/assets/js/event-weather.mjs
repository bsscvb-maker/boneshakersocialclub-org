// Event-time weather for the BSSC public site and member cards.
// Only public, fixed area coordinates leave the browser. No member info, event
// records, auth tokens, database SDKs, API keys, or event-specific queries.
const BASE='https://api.weather.gov';
const TZ='America/New_York';
export const TTL=15*60*1000, HORIZON=7*24*60*60*1000;
const AREAS=[
  [/1993\s+sandbridge|aj\s*gator.*sandbridge|sandbridge\s*(road|rd\.?)/i,'Red Mill / Sandbridge area','36.7595,-76.0091'],
  [/\bvirginia beach\b|\bv[a.]?\s*beach\b/i,'Virginia Beach area','36.8529,-75.9780'],
  [/\bchesapeake\b/i,'Chesapeake area','36.7682,-76.2875'],
  [/\bnorfolk\b/i,'Norfolk area','36.8508,-76.2859'],
  [/\bportsmouth\b/i,'Portsmouth area','36.8354,-76.2983'],
  [/\bsuffolk\b/i,'Suffolk area','36.7282,-76.5836'],
  [/\bnewport news\b/i,'Newport News area','37.0871,-76.4730'],
  [/\bhampton\b(?!\s+roads)/i,'Hampton area','37.0299,-76.3452']
];
export function publicArea(location){
  const match=AREAS.find(([re])=>re.test(String(location||'')));
  return match?{label:match[1],point:match[2]}:null;
}
const localParts=new Intl.DateTimeFormat('en-US',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const labelTime=new Intl.DateTimeFormat('en-US',{timeZone:TZ,hour:'numeric',minute:'2-digit'});
const cleanTime=t=>String(t||'').trim();
function clock(h,m,meridiem){
  h=Number(h);m=Number(m||0);
  if(meridiem){if(h<1||h>12)return null;h=h%12+(/p/i.test(meridiem)?12:0);}
  return Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&h<24&&m>=0&&m<60?{h,m}:null;
}
function structuredTime(v){
  const s=cleanTime(v), match=s.match(/^(\d{2})(?::?)(\d{2})(?::?00)?$/);
  if(match)return clock(match[1],match[2]);
  const am=s.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
  return am?clock(am[1],am[2],am[3]):null;
}
export function parseTimes(event){
  let start=structuredTime(event.start),end=structuredTime(event.end);
  const raw=cleanTime(event.time);
  const range=raw.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*([ap](?:\.?m\.?))?\s*(?:[-–—]|\bto\b)\s*(\d{1,2})(?::(\d{2}))?\s*([ap](?:\.?m\.?))/i);
  if(range){
    let am=range[3]||range[6];
    // "11–1 PM" crosses noon; "11–1 AM" crosses midnight.
    if(!range[3]&&Number(range[1])%12>Number(range[4])%12)am=/p/i.test(range[6])?'am':'pm';
    start=start||clock(range[1],range[2],am);
    end=end||clock(range[4],range[5],range[6]);
  } else {
    const single=raw.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\b/i);
    if(single)start=start||clock(single[1],single[2],single[3]);
  }
  return {start,end};
}
export function easternTimestamp(date, t){
  const m=String(date||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m||!t)return null;
  const [,ys,ms,ds]=m, y=+ys,mo=+ms,d=+ds;
  if(y<2000||mo<1||mo>12||d<1||d>31)return null;
  const matches=[4,5].map(offset=>Date.UTC(y,mo-1,d,t.h+offset,t.m)).filter(ts=>{
    const p=Object.fromEntries(localParts.formatToParts(ts).map(x=>[x.type,x.value]));
    return p.year===ys&&p.month===ms&&p.day===ds&&+p.hour===t.h&&+p.minute===t.m;
  });
  // Don't guess during ambiguous or nonexistent DST hours.
  return matches.length===1?matches[0]:null;
}
function nextDay(date){return new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);}
export function eventWindow(event,now=Date.now()){
  const times=parseTimes(event),start=easternTimestamp(event.date,times.start);
  if(start===null)return {status:'time'};
  let end=easternTimestamp(event.date,times.end);
  if(end!==null&&end<start)end=easternTimestamp(nextDay(event.date),times.end);
  if(end===start)end=null;
  if((end??start)<=now)return {status:'past'};
  const area=publicArea(event.location);
  if(!area)return {status:'location'};
  if(start-now>=HORIZON)return {status:'later',start,area};
  return {status:'ready',start:Math.max(start,now),scheduledStart:start,end,area};
}
const finite=n=>typeof n==='number'&&Number.isFinite(n);
function normalizedPeriods(result){
  return (Array.isArray(result?.properties?.periods)?result.properties.periods:[]).map(p=>({
    start:Date.parse(p.startTime),end:Date.parse(p.endTime),
    temp:finite(p.temperature)?Math.round(p.temperatureUnit==='C'?p.temperature*9/5+32:p.temperature):null,
    condition:String(p.shortForecast||'').slice(0,120),rain:finite(p.probabilityOfPrecipitation?.value)?p.probabilityOfPrecipitation.value:null,
    wind:String(p.windSpeed||'').slice(0,40)
  })).filter(p=>finite(p.start)&&finite(p.end)&&p.end>p.start).sort((a,b)=>a.start-b.start);
}
export async function fetchHourly(point,fetchImpl=fetch){
  if(!AREAS.some(a=>a[2]===point))throw Error('Unsupported forecast area');
  async function get(url){
    const dest=new URL(url);
    if(dest.origin!==BASE||dest.search||dest.hash||dest.username||dest.password||
      !(/^\/points\/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(dest.pathname)||/^\/gridpoints\/[A-Z]{3}\/\d+,\d+\/forecast\/hourly$/.test(dest.pathname)))throw Error('Unexpected weather endpoint');
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
    try{
      const response=await fetchImpl(dest.href,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/geo+json'},signal:ctl.signal});
      if(!response.ok)throw Error('Weather unavailable');
      return await response.json();
    }finally{clearTimeout(timer);}
  }
  const metadata=await get(BASE+'/points/'+point);
  const url=metadata.properties?.forecastHourly;
  if(typeof url!=='string'||!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Z]{3}\/\d+,\d+\/forecast\/hourly$/.test(url))throw Error('Invalid hourly forecast URL');
  const periods=normalizedPeriods(await get(url));
  if(!periods.length)throw Error('No hourly forecasts');
  return periods;
}
export function chooseForecast(periods,window){
  const first=periods.find(p=>p.start<=window.start&&p.end>window.start);
  if(!first)return null;
  const hours=window.end?periods.filter(p=>p.start<window.end&&p.end>window.start):[first];
  let covered=window.start;
  for(const p of hours){if(p.start>covered)break;covered=Math.max(covered,p.end);}
  const partial=!!window.end&&covered<window.end;
  const temps=hours.map(p=>p.temp).filter(finite),rain=hours.map(p=>p.rain).filter(finite);
  const min=temps.length?Math.min(...temps):null,max=temps.length?Math.max(...temps):null;
  return {first,min,max,rain:rain.length?Math.max(...rain):null,partial};
}
export function createForecastCache({fetchImpl,storage,now=Date.now}={}){
  const snapshots=new Map(),pending=new Map(),attempts=new Map();
  return async function(point){
    const current=now(),key='bssc-event-weather-v1:'+point;
    let entry=snapshots.get(point);
    if(!entry){try{entry=JSON.parse(storage?.getItem(key)||'null');}catch(_){}}
    if(entry&&finite(entry.at)&&entry.at<=current&&current-entry.at<TTL&&Array.isArray(entry.periods)&&entry.periods.length)return entry.periods;
    if(pending.has(point))return pending.get(point);
    if(attempts.has(point)&&current-attempts.get(point)<TTL)throw Error('Weather retry pending');
    attempts.set(point,current);
    const job=fetchHourly(point,fetchImpl).then(periods=>{
      const snapshot={at:current,periods};snapshots.set(point,snapshot);
      try{storage?.setItem(key,JSON.stringify(snapshot));}catch(_){}
      return periods;
    }).finally(()=>pending.delete(point));
    pending.set(point,job);
    return job;
  };
}
let lookup;
function cache(){if(!lookup){let storage;try{storage=localStorage;}catch(_){}lookup=createForecastCache({storage});}return lookup;}
function weatherIcon(c){return /thunder/i.test(c)?'⛈':/snow|ice|sleet/i.test(c)?'❄':/rain|showers|drizzle/i.test(c)?'🌧':/clear|sunny/i.test(c)?'🌤':/wind/i.test(c)?'💨':'☁';}
function forecastText(f){
  const temperature=f.min===null?'':f.min===f.max?f.min+'°F':f.min+'–'+f.max+'°F';
  const rain=f.rain===null?'':'Rain up to '+f.rain+'%';
  return [weatherIcon(f.first.condition),temperature,f.first.condition,rain,f.first.wind?'Wind '+f.first.wind:''].filter(Boolean).join(' · ');
}
const attrs=['data-date','data-start','data-end','data-time','data-location'];
const tag='bssc-event-weather';
if(typeof HTMLElement!=='undefined'&&typeof customElements!=='undefined'&&!customElements.get(tag)){
  customElements.define(tag,class extends HTMLElement{
    static get observedAttributes(){return attrs;}
    constructor(){
      super();this.attachShadow({mode:'open'}).innerHTML='<style>:host{display:block;grid-column:1/-1;min-width:0;margin:6px 0;color:#c9d9e1;font:12px/1.4 system-ui,sans-serif;text-align:left;overflow-wrap:anywhere}:host([hidden]){display:none} .event-weather-strip{border:1px solid #424950;border-radius:7px;background:#171e24;padding:6px 9px} .event-weather-main{color:#f0f4f6;font-weight:600} small{display:block;color:#adbec7;font-size:10px;margin-top:2px} a{color:#b5d9f3;white-space:nowrap;text-decoration:underline} </style><div class="event-weather-strip" role="status" aria-live="polite"><span class="event-weather-main"></span><small></small></div>';
      this.main=this.shadowRoot.querySelector('.event-weather-main');this.note=this.shadowRoot.querySelector('small');this.version=0;this.visible=false;
    }
    connectedCallback(){
      this.show('Event weather · Checking schedule…');
      // Initialize status immediately, but request forecasts only for visible cards.
      this.refresh(false);
      if(typeof IntersectionObserver==='function'){
        this.observer=new IntersectionObserver(entries=>{this.visible=entries.some(e=>e.isIntersecting);if(this.visible)this.refresh(true);},{rootMargin:'80px'});
        this.observer.observe(this);
      }else{this.visible=true;this.refresh(true);}
      this.timer=setInterval(()=>{if(this.isConnected&&!document.hidden)this.refresh(this.visible);},TTL);
    }
    disconnectedCallback(){this.version++;this.observer?.disconnect();clearInterval(this.timer);}
    attributeChangedCallback(_name,oldVal,newVal){if(oldVal!==newVal&&this.isConnected&&this.main)this.refresh(this.visible);}
    show(main,note=''){this.main.textContent=main;this.note.textContent=note;this.note.hidden=!note;}
    async refresh(allowRequest){
      const n=++this.version;
      const e=Object.fromEntries(attrs.map(a=>[a.slice(5),this.getAttribute(a)||'']));
      if(!e.date){this.hidden=true;return;}
      const w=eventWindow(e);
      this.hidden=w.status==='past';
      if(this.hidden)return;
      if(w.status==='time'){this.show('Event weather · Time not confirmed');return;}
      if(w.status==='location'){this.show('Event weather · Forecast location not mapped');return;}
      if(w.status==='later'){this.show('Event weather · Available within 7 days',labelTime.format(w.start)+' ET · '+w.area.label);return;}
      if(!allowRequest)return;
      this.show('Event weather · Loading forecast…');
      try{
        const data=await cache()(w.area.point);
        if(n!==this.version||!this.isConnected)return;
        const f=chooseForecast(data,w);
        const timing=(w.start>w.scheduledStart?'Remaining event':'At '+labelTime.format(w.scheduledStart)+' ET')+' · '+w.area.label;
        if(!f){this.show('Event weather · Hourly forecast not yet available',timing);return;}
        this.show(forecastText(f),timing+(f.partial?' · Partial event forecast':'')+' · NWS');
      }catch(_){if(n===this.version&&this.isConnected)this.show('Event weather · Temporarily unavailable','National Weather Service');}
    }
  });
}
export function mountEventWeather(card,event,before){
  const element=document.createElement(tag);
  for(const key of ['date','start','end','time','location']){
    const value=event[key]??(key==='location'?event.place:'');
    if(value)element.setAttribute('data-'+key,String(value));
  }
  card.insertBefore(element,before||null);
  return element;
}
