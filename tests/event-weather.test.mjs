import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTimes,easternTimestamp,eventWindow,publicArea,fetchHourly,chooseForecast,createForecastCache,TTL} from '../docs/assets/js/event-weather.mjs';
const place='AJ Gators · 1993 Sandbridge Road, Virginia Beach';
const event={date:'2027-04-20',time:'7–9 PM',location:place};
const timestamp=(s)=>Date.parse(s);
test('event time uses actual local Eastern date and daylight savings',()=>{
  assert.deepEqual(parseTimes(event),{start:{h:19,m:0},end:{h:21,m:0}});
  assert.deepEqual(parseTimes({time:'11:45 AM–4 PM'}),{start:{h:11,m:45},end:{h:16,m:0}});
  assert.deepEqual(parseTimes({start:'183000',end:'203000'}),{start:{h:18,m:30},end:{h:20,m:30}});
  assert.deepEqual(parseTimes({time:'6:30 PM · confirm details on calendar'}).start,{h:18,m:30});
  assert.equal(easternTimestamp(event.date,{h:19,m:0}),timestamp('2027-04-20T23:00:00Z'));
  assert.equal(easternTimestamp('2027-01-05',{h:18,m:30}),timestamp('2027-01-05T23:30:00Z'));
  assert.equal(easternTimestamp('2027-03-14',{h:2,m:30}),null);
  assert.equal(easternTimestamp('2027-11-07',{h:1,m:30}),null);
  assert.equal(easternTimestamp('2027-02-30',{h:10,m:0}),null);
});
test('forecast eligibility never substitutes current weather for a distant or unknown event',()=>{
  const now=timestamp('2027-04-16T00:00:00Z');
  assert.equal(eventWindow(event,now).status,'ready');
  assert.equal(eventWindow(event,timestamp('2026-12-27T20:00:00Z')).status,'later');
  assert.equal(eventWindow({...event,time:'TBD'},now).status,'time');
  assert.equal(eventWindow({...event,location:'Private address outside mapped areas'},now).status,'location');
  assert.equal(eventWindow(event,timestamp('2027-04-21T02:00:00Z')).status,'past');
  assert.equal(publicArea(place).label,'Red Mill / Sandbridge area');
  assert.equal(publicArea('Chesapeake, Virginia').label,'Chesapeake area');
  assert.equal(publicArea('Hampton Roads'),null);
});
const point=publicArea(place).point;
const period=(s,e,temp,rain,condition='Partly Cloudy')=>({startTime:s,endTime:e,temperature:temp,temperatureUnit:'F',shortForecast:condition,probabilityOfPrecipitation:{value:rain},windSpeed:'8 mph'});
const fixture={properties:{periods:[
  period('2027-04-20T22:00:00Z','2027-04-20T23:00:00Z',72,0),
  period('2027-04-20T23:00:00Z','2027-04-21T00:00:00Z',68,20),
  period('2027-04-21T00:00:00Z','2027-04-21T01:00:00Z',64,55,'Showers'),
  period('2027-04-21T01:00:00Z','2027-04-21T02:00:00Z',59,90)
]}};
const hourlyURL='https://api.weather.gov/gridpoints/AKQ/50,60/forecast/hourly';
function mockFetch(calls){return async (url,opts)=>{
  calls.push([url,opts]);
  return {ok:true,json:async()=>url.includes('/points/')?{properties:{forecastHourly:hourlyURL}}:fixture};
};}
test('direct anonymous NWS GET only: no event metadata, IDs or Firebase endpoints',async()=>{
  const calls=[];
  const data=await fetchHourly(point,mockFetch(calls));
  assert.deepEqual(calls.map(c=>c[0]),['https://api.weather.gov/points/'+point,hourlyURL]);
  for(const [url,opts] of calls){
    assert.equal(new URL(url).origin,'https://api.weather.gov');assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.redirect,'error');assert.equal(opts.body,undefined);assert.deepEqual(opts.headers,{Accept:'application/geo+json'});
  }
  assert.equal(data.length,4);
  await assert.rejects(fetchHourly('0,0',mockFetch(calls)),/Unsupported/);
  await assert.rejects(fetchHourly(point,async()=>({ok:true,json:async()=>({properties:{forecastHourly:'https://example.com/forecast'}})})),/Invalid/);
});
test('hourly forecast matches event window, including duration and partial coverage',async()=>{
  const data=await fetchHourly(point,mockFetch([]));
  const w=eventWindow(event,timestamp('2027-04-16T00:00:00Z'));
  const f=chooseForecast(data,w);
  assert.deepEqual({min:f.min,max:f.max,rain:f.rain,partial:f.partial,first:f.first.condition},{min:64,max:68,rain:55,partial:false,first:'Partly Cloudy'});
  assert.equal(chooseForecast(data,{...w,start:w.start-7200000}),null);
  assert.equal(chooseForecast(data.slice(0,2),w).partial,true);
  assert.equal(chooseForecast(data,{...w,end:null}).rain,20);
});
test('a shared cache deduplicates requests and persists only public forecast data',async()=>{
  let now=timestamp('2027-04-16T00:00:00Z');
  const calls=[],cache=new Map();
  const storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
  const get=createForecastCache({fetchImpl:mockFetch(calls),storage,now:()=>now});
  await Promise.all([get(point),get(point),get(point)]);
  assert.equal(calls.length,2);
  await get(point);
  const second=createForecastCache({fetchImpl:mockFetch(calls),storage,now:()=>now});
  await second(point);assert.equal(calls.length,2);
  assert.deepEqual([...cache.keys()],['bssc-event-weather-v1:'+point]);
  assert.ok(![...cache.values()][0].includes('AJ Gators'));
  now+=TTL+1;await get(point);assert.equal(calls.length,4);
});
test('weather placements are present and do not extend member data reads',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.match(read('docs/index.html'),/data-bssc-events="3"/);
  assert.match(read('docs/events.html'),/data-bssc-events="16"/);
  assert.match(read('docs/management/public-website.js'),/weather\.mountEventWeather\(card,list\[i\]/);
  assert.match(read('docs/bike-night.html'),/id="bn-event-weather" data-start="190000" data-end="210000"/);
  assert.match(read('docs/bike-night.html'),/getElementById\('bn-event-weather'\)\.setAttribute\('data-date',n\.date\)/);
  const member=read('docs/member-login/index.html');
  assert.match(member,/eventWeatherTag\(e\)\+'<\/li>'/);
  assert.match(member,/eventWeatherTag\(e\)\+\(!e\.historical/);
  assert.match(member,/if\(m>=4&&m<=10\)events\.push\(\{title:'Bike Night'/);
  const helper=member.slice(member.indexOf('function eventWeatherTag('),member.indexOf('function upcomingEvents()'));
  assert.doesNotMatch(helper,/fetch\(|getDoc|setDoc|onSnapshot|firebase|firestore/i);
  assert.doesNotMatch(read('docs/assets/js/event-weather.mjs'),/firebaseio|firestore\.googleapis|firebaseapp|gstatic\.com\/firebase|import.*firebase|onSnapshot\(|getDoc\(|setDoc\(/i);
});
