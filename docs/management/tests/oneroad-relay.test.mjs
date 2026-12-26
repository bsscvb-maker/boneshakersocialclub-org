import test from 'node:test';
import assert from 'node:assert/strict';
import {parseUsageRelay,relayMetricFresh,RELAY_HEADERS,RELAY_REFRESH,METRICS,actualLevel,assess} from '../oneroad.mjs';
const now=Date.parse('2026-12-25T23:00:00Z');
const row=['oneroad-relay-v1','cloud-monitoring','bssc-members-portal','2026-12-25','2026-12-25T22:58:00Z','2026-12-25T22:53:00Z',12345,2345,67,'','','2026-12-25T22:05:00Z','2026-12-25T22:05:00Z','2026-12-25T20:02:00Z'];
const snapshot=(r=row)=>parseUsageRelay([RELAY_HEADERS,r],now);
test('actual relay renders provider counts, missing stays missing and polling is five minutes',()=>{
 const s=snapshot(); assert.equal(RELAY_REFRESH,300000); assert.equal(s.values.reads,12345);assert.equal(s.values.writes,2345);assert.equal(s.values.deletes,67);assert.equal(s.values.storage,null);assert.equal(s.values.egress,null);
 assert.deepEqual(METRICS.map(m=>relayMetricFresh(s,m,now)),[true,true,true,false,false]);
 assert.equal(assess(s,{reads:1,writes:0,deletes:0,storage:0,egress:0},now).status,'blocked');
});
test('rejects future, negative, wrong resource, wrong day and unsupported egress',()=>{
 for(const [i,value] of [[2,'other-project'],[3,'2026-12-24'],[4,'2026-12-26T01:00:00Z'],[6,-1],[10,0],[11,'2026-12-25T23:00:00Z']]){
  const bad=row.slice();bad[i]=value;assert.throws(()=>snapshot(bad));
 }
 const stale=snapshot();assert.equal(relayMetricFresh(stale,METRICS[0],now+10*60000),false);
});
test('actual thresholds warn at 80 percent, reach limit at 100 percent',()=>{
 assert.equal(actualLevel(39999,50000),'green');assert.equal(actualLevel(40000,50000),'yellow');assert.equal(actualLevel(45000,50000),'yellow');
 assert.equal(actualLevel(20000,20000),'red');
});
