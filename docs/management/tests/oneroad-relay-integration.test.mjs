import assert from 'node:assert/strict';
import {render,clearSession,RELAY_HEADERS,RELAY_REFRESH} from '../oneroad.mjs';
import {LEDGER_HEADER,reserveRow} from '../oneroad-budget.mjs';
class E{
 constructor(tag){this.tag=tag;this.children=[];this.className='';this._txt='';this.style={};this.attrs={};this.isConnected=true;this.value='';}
 append(...items){this.children.push(...items)} replaceChildren(...items){this.children=items;this._txt=''}
 setAttribute(k,v){this.attrs[k]=String(v)} addEventListener(){} remove(){} focus(){} scrollIntoView(){}
 set textContent(v){this._txt=String(v);this.children=[]} get textContent(){return this._txt+this.children.map(c=>typeof c==='string'?c:c.textContent).join(' ')}
}
globalThis.document={createElement:t=>new E(t),createElementNS:(n,t)=>new E(t),createTextNode:s=>String(s)};
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
const callbacks=new Map();let id=0;globalThis.setInterval=(fn,ms)=>{callbacks.set(++id,{fn,ms});return id};globalThis.clearInterval=n=>callbacks.delete(n);
const tick=()=>{for(const c of callbacks.values())if(c.ms===30000)c.fn()};
const flush=()=>new Promise(r=>setImmediate(r));
const find=(n,p)=>typeof n==='string'?[]:(p(n)?[n]:[]).concat(n.children.flatMap(c=>find(c,p)));
let now=Date.parse('2026-12-25T23:00:00Z');Date.now=()=>now;
const iso=t=>new Date(t).toISOString();let authorized=false,calls=0,fail=false;
const snapshot=()=>[RELAY_HEADERS,['oneroad-relay-v1','cloud-monitoring','bssc-members-portal','2026-12-25',iso(now),iso(now-300000),12345+calls,2345,67,'','',iso(now-400000),iso(now-400000),iso(now-400000)]];
const host=new E('div');const options={usageRelay:{authorized:()=>authorized,read:async()=>{calls++;if(fail)throw Error('test');return snapshot()}},ledger:{authorized:()=>true,read:async()=>[LEDGER_HEADER,reserveRow('fixture',now,'migration',{reads:1,writes:1,deletes:0,storage:0,egress:0})]}};
render(host,options);await flush();assert.equal(calls,0);assert.match(host.textContent,/Waiting for authorized OneRoad session/);
authorized=true;tick();await flush();assert.equal(calls,1);assert.match(host.textContent,/Actual: 12,346/);assert.match(host.textContent,/Some Firebase readings are unavailable or stale. No custom cap applies./);assert.doesNotMatch(host.textContent,/HOLD:/);
now+=RELAY_REFRESH-30000;tick();await flush();assert.equal(calls,1);
now+=30000;tick();await flush();assert.equal(calls,2);assert.match(host.textContent,/Actual: 12,347/);
fail=true;now+=RELAY_REFRESH;tick();await flush();assert.equal(calls,3);assert.match(host.textContent,/request failed/);
fail=false;now+=60000;tick();await flush();assert.equal(calls,4);assert.match(host.textContent,/Actual: 12,349/);
authorized=false;tick();await flush();assert.doesNotMatch(host.textContent,/Actual: 12,349/);
authorized=true;tick();await flush();assert.equal(calls,5);
const button=find(host,e=>e.tag==='button'&&e._txt==='Refresh meter')[0];button.onclick();await flush();assert.equal(calls,6);
clearSession();console.log('PASS: delayed authorization, actual gauge rendering, five-minute polling, retry, sign-out, explicit refresh and missing-metric informational warning');
