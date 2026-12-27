import test from 'node:test';
import assert from 'node:assert/strict';
import {rideRating, fetchWeather, readCache, CACHE_KEY, TTL} from '../docs/assets/js/ride-weather.mjs';
import {readFileSync} from 'node:fs';
const now = Date.parse('2026-12-27T22:00:00Z');
const day = {
  startTime:'2026-12-27T12:00:00-05:00',endTime:'2026-12-27T18:00:00-05:00',
  isDaytime:true,temperature:53,temperatureUnit:'F',shortForecast:'Cloudy',probabilityOfPrecipitation:{value:12}
};
const night={...day,startTime:'2026-12-27T18:00:00-05:00',endTime:'2026-12-28T06:00:00-05:00',isDaytime:false,temperature:45};
const hour={...day,startTime:'2026-12-27T17:00:00-05:00',endTime:'2026-12-27T18:00:00-05:00',shortForecast:'Rain',windSpeed:'15 mph'};
const alerts={features:[
  {properties:{event:'Coastal Flood Advisory',headline:'Coastal flooding',severity:'Minor',expires:'2026-12-28T00:00:00Z'}},
  {properties:{event:'High Wind Warning',headline:'Gusts possible',severity:'Severe',expires:'2026-12-28T01:00:00Z'}},
  {properties:{event:'Expired warning',severity:'Severe',expires:'2026-12-27T21:00:00Z'}}
]};
function mockNws({fail=[],badEndpoint=false}={}) {
  const calls=[];
  const data={
    '/points/36.85,-75.98':{properties:{forecast:badEndpoint?'https://example.org/unsafe':'https://api.weather.gov/gridpoints/AKQ/1,2/forecast',forecastHourly:'https://api.weather.gov/gridpoints/AKQ/1,2/forecast/hourly'}},
    '/gridpoints/AKQ/1,2/forecast':{properties:{periods:[day,night]}},
    '/gridpoints/AKQ/1,2/forecast/hourly':{properties:{periods:[hour]}},
    '/stations/KNTU/observations/latest':{properties:{temperature:{value:12,unitCode:'wmoUnit:degC'},timestamp:'2026-12-27T21:56:00Z',textDescription:''}},
    '/alerts/active?point=36.85,-75.98':alerts
  };
  return {calls,fetchImpl:async(url,options)=>{
    const parsed=new URL(url),path=parsed.pathname+parsed.search;calls.push({url,options});
    if(fail.includes(path))return {ok:false,status:503};
    assert.equal(parsed.hostname,'api.weather.gov');
    assert.equal(options.credentials,'omit');
    assert.equal(options.method,undefined); // GET only.
    assert.ok(data[path],path);
    return {ok:true,json:async()=>data[path]};
  }};
}
test('weather makes only anonymous NWS GET requests; no database or authentication',async()=>{
  const {calls,fetchImpl}=mockNws();const d=await fetchWeather(fetchImpl,now);
  assert.equal(calls.length,5);
  assert.equal(d.current.temperature,53.6);
  assert.equal(d.current.condition,'Rain');assert.match(d.current.label,/hourly outlook/);
  assert.equal(d.days[0].high,53);assert.equal(d.days[0].low,45);
  assert.equal(d.hours[0].wind,'15 mph');
  assert.deepEqual(d.alerts.map(a=>a.event),['High Wind Warning','Coastal Flood Advisory']);
  assert.ok(calls.every(c=>c.url.startsWith('https://api.weather.gov/')));
});
test('a failed alert endpoint never reports no warnings',async()=>{
  const {fetchImpl}=mockNws({fail:['/alerts/active?point=36.85,-75.98']});
  const d=await fetchWeather(fetchImpl,now);assert.equal(d.alerts,null);assert.ok(d.days.length);
});
test('invalid forecast endpoint cannot send requests to another host',async()=>{
  const {calls,fetchImpl}=mockNws({badEndpoint:true});const d=await fetchWeather(fetchImpl,now);
  assert.ok(calls.every(c=>c.url.startsWith('https://api.weather.gov/')));assert.ok(d.hours.length);
});
test('browser-only cache expires and handles disabled storage',()=>{
  const value={at:now,current:null,days:[],hours:[],alerts:null};
  const fake={getItem:key=>{assert.equal(key,CACHE_KEY);return JSON.stringify(value)}};
  assert.equal(readCache(fake,now+TTL).at,now);
  assert.equal(readCache(fake,now+6*60*60*1000),null);
  assert.equal(readCache({getItem(){throw Error('disabled')}},now),null);
});
test('the two page integrations load the same widget, only the authenticated dashboard includes it',()=>{
  const home=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
  const member=readFileSync(new URL('../docs/member-login/index.html',import.meta.url),'utf8');
  for(const page of [home,member]){
    assert.equal((page.match(/<bssc-ride-weather><\/bssc-ride-weather>/g)||[]).length,1);
    assert.match(page,/src="\/assets\/js\/ride-weather\.mjs\?v=20261227-ride4"/);
  }
  assert.match(member,/\+trainingPanel\+'<\/div><bssc-ride-weather><\/bssc-ride-weather>'\+events/);
});

test('rating uses current hour and fails closed on missing or outdated data',()=>{
  const h={start:'2026-12-27T12:00Z',end:'2026-12-27T13:00Z',temperature:71,condition:'Sunny',wind:'5 mph',rain:10};
  const rate=(patch={},alerts=[],stale=false)=>rideRating({hours:[{...h,...patch}]},stale,alerts,Date.parse(h.start));
  assert.equal(rate(),'Favorable');
  assert.equal(rate({wind:'5 to 18 mph'}),'Caution');
  assert.equal(rate({rain:70}),'Poor');
  assert.equal(rate({condition:'Thunderstorms'}),'Poor');
  assert.equal(rate({},[{event:'Flood Warning'}]),'Poor');
  assert.equal(rate({},[{event:'Wind Advisory'}]),'Caution');
  for(const value of [rate({},null),rate({},[],true),rate({rain:null}),rate({end:h.start}),rate({wind:''})]) assert.equal(value,'Unavailable');
  const source=readFileSync(new URL('../docs/assets/js/ride-weather.mjs',import.meta.url),'utf8');
  assert.ok(source.includes('href="https://511.vdot.virginia.gov/"'));
});

test('weather and traffic links share one compact action row',()=>{
 const source=readFileSync(new URL('../docs/assets/js/ride-weather.mjs',import.meta.url),'utf8');
 const actions=source.match(/<nav class="weather-actions"[^>]*>(.*?)<\/nav>/s)?.[1]||'';
 assert.equal((actions.match(/<a /g)||[]).length,3);
 for(const label of ['Live Radar','Live Traffic','Full Forecast']){assert.ok(actions.includes('aria-label="'+label+'"'));assert.ok(actions.includes('title="'+label+'"'));}
 assert.equal((actions.match(/<svg /g)||[]).length,3);
 assert.doesNotMatch(actions,/↗|<\/svg>[^<]+<\/a>/);
 assert.match(source,/\.weather-actions a\{[^}]*width:44px;height:44px/);
 for(const url of ['https://radar.weather.gov/','https://511.vdot.virginia.gov/','https://forecast.weather.gov/MapClick.php'])assert.ok(actions.includes(url));
});
