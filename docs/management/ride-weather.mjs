// Read-only NWS public waypoint lookup; no event, roster, account or device coordinates.
const ORIGIN='https://api.weather.gov';
export function publicPoint(lat,lon){
 const strict=v=>/^-?\d{1,3}(?:\.\d{1,4})?$/.test(String(v).trim());
 if(!strict(lat)||!strict(lon))return null;
 const a=Number(lat),b=Number(lon);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a < -90||a > 90||b < -180||b > 180)return null;
 return [a.toFixed(4),b.toFixed(4)].join(',');
}
export async function loadRideWeather(lat,lon,{fetcher=globalThis.fetch,timeoutMs=15000}={}){
 const point=publicPoint(lat,lon);if(!point)throw Error('Enter valid public waypoint coordinates.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 const get=async url=>{const r=await fetcher(url,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('NWS response unavailable');return r.json();};
 try{
  const points=await get(ORIGIN+'/points/'+point);
  const url=new URL(points?.properties?.forecast||'');
  if(url.origin!==ORIGIN||!/^\/gridpoints\/[A-Z]{3}\/\d+,\d+\/forecast$/.test(url.pathname)||url.search||url.hash)throw Error('Invalid NWS forecast endpoint');
  const alertUrl=new URL('/alerts/active',ORIGIN);alertUrl.searchParams.set('point',point);
  const [forecast,alerts]=await Promise.all([get(url.href),get(alertUrl.href)]);
  const periods=forecast?.properties?.periods,features=alerts?.features;
  if(!Array.isArray(periods)||!periods.length||!Array.isArray(features))throw Error('Incomplete NWS response');
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const timestamp=Date.parse(forecast?.properties?.updated||forecast?.properties?.updateTime||'');
  const periodsSafe=periods.slice(0,14).map(p=>({name:str(p.name,75),start:str(p.startTime,50),end:str(p.endTime,50),temperature:Number.isFinite(p.temperature)?p.temperature:null,unit:str(p.temperatureUnit,3),forecast:str(p.shortForecast,160),wind:str(p.windSpeed,80),windDirection:str(p.windDirection,10),rain:Number.isFinite(p.probabilityOfPrecipitation?.value)?p.probabilityOfPrecipitation.value:null}));
  if(!periodsSafe.some(p=>Number.isFinite(Date.parse(p.start))&&Number.isFinite(Date.parse(p.end))))throw Error('Invalid NWS forecast periods');
  const alertSafe=features.slice(0,20).map(f=>({event:str(f?.properties?.event,120),headline:str(f?.properties?.headline,300),severity:str(f?.properties?.severity,45),instruction:str(f?.properties?.instruction,750),expires:str(f?.properties?.expires,60)}));
  return {point,updated:Number.isFinite(timestamp)?new Date(timestamp).toISOString():null,periods:periodsSafe,alertCount:features.length,alerts:alertSafe};
 }finally{clearTimeout(timer);}
}
export function mountRideWeather(host){
 if(!host?.isConnected)return;
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const section=make('section');section.setAttribute('aria-label','Ride weather and alerts');section.style.cssText='border:1px solid #52636d;border-radius:12px;padding:16px;margin:14px 0;max-width:100%;';
 const title=make('h3','Ride weather & alerts · National Weather Service'),hint=make('p','Select a public destination or enter one public waypoint. Only coordinates are sent to NWS. Check each stop separately; a point forecast is not a full route safety assessment.');
 const row=make('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:end;';
 const choices={'Virginia Beach':'36.8529,-75.9780','Chesapeake':'36.7682,-76.2875','Norfolk':'36.8508,-76.2859','Portsmouth':'36.8354,-76.2983','Suffolk':'36.7282,-76.5836','Hampton':'37.0299,-76.3452','Newport News':'37.0871,-76.4730','Custom public waypoint':''};
 const select=make('select');select.setAttribute('aria-label','Public waypoint');for(const [name,value] of Object.entries(choices)){const o=make('option',name);o.value=value;select.append(o);}
 const lat=make('input'),lon=make('input');lat.type=lon.type='text';lat.inputMode=lon.inputMode='decimal';lat.setAttribute('aria-label','Public waypoint latitude');lon.setAttribute('aria-label','Public waypoint longitude');lat.placeholder='Latitude';lon.placeholder='Longitude';lat.style.maxWidth=lon.style.maxWidth='140px';
 const label=(text,control)=>{const l=make('label',text);l.style.cssText='display:grid;gap:4px;';l.append(control);return l;};
 const set=()=>{const q=select.value.split(',');lat.value=q[0]||'';lon.value=q[1]||'';lat.readOnly=lon.readOnly=!!select.value;};set();
 const button=make('button','Check weather and alerts');button.type='button';row.append(label('Public waypoint',select),label('Latitude',lat),label('Longitude',lon),button);
 const status=make('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const results=make('div'),link=make('a','Official NWS forecasts and alerts');link.href='https://www.weather.gov/';link.target='_blank';link.rel='noopener noreferrer';
 section.append(title,hint,row,status,results,link);host.replaceChildren(section);
 let ticket=0;const reset=()=>{ticket++;results.replaceChildren();status.textContent='';button.disabled=false;};select.onchange=()=>{set();reset();};lat.oninput=lon.oninput=reset;
 button.onclick=async()=>{const current=++ticket,point=publicPoint(lat.value,lon.value);results.replaceChildren();if(!point){status.textContent='Enter valid public waypoint coordinates.';return;}button.disabled=true;status.textContent='Checking current NWS forecast and active alerts…';
  try{const r=await loadRideWeather(lat.value,lon.value);if(!host.isConnected||current!==ticket)return;const stale=!r.updated||Date.now()-Date.parse(r.updated)>12*3600000;status.textContent='Point '+r.point+' · checked '+new Date().toLocaleString('en-US',{timeZone:'America/New_York'})+' Eastern · '+(stale?'Forecast freshness uncertain; verify directly with NWS.':'Forecast issued '+new Date(r.updated).toLocaleString('en-US',{timeZone:'America/New_York'})+' Eastern.');
   const heading=make('h4',r.alertCount? r.alertCount+' active alert(s) returned':'No active NWS alerts returned for this point at check time');results.append(heading);for(const a of r.alerts){const p=make('p',[a.event,a.severity,a.headline,a.instruction].filter(Boolean).join(' · '));results.append(p);}
   if(r.alertCount>r.alerts.length)results.append(make('p','Additional alerts exist. Review the official NWS site.'));
   results.append(make('h4','Forecast for the next several days'));const grid=make('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;';
   for(const p of r.periods){const box=make('div');box.style.cssText='padding:8px;border:1px solid #52636d;border-radius:6px;';box.append(make('strong',p.name),make('p',[p.temperature!==null?p.temperature+'°'+p.unit:'',p.forecast,p.wind&&'Wind '+p.wind+' '+p.windDirection,p.rain!==null?'Precipitation '+p.rain+'%':''].filter(Boolean).join(' · ')));grid.append(box);}results.append(grid,make('p','Forecasts cover approximately seven days. No active alert does not mean conditions are safe; check NWS and road conditions before departing.'));
  }catch{if(host.isConnected&&current===ticket)status.textContent='NWS data could not be verified. Do not treat this as clear weather; use the official NWS link.';}
  finally{if(host.isConnected&&current===ticket)button.disabled=false;}
 };
}
