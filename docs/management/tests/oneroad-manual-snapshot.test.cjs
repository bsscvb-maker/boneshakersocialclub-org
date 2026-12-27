const {test}=require('node:test');
const assert=require('node:assert/strict');
const now=Date.parse('2026-12-25T22:00:00Z');
const iso=n=>new Date(n).toISOString();
test('shared snapshots require exact bytes, source, evidence and nonfuture timestamp; empty is unknown',async()=>{
 const m=await import('../oneroad.mjs');
 const blank=[m.MANUAL_HEADERS,['storage'],['egress']];
 assert.deepEqual(m.parseManualSnapshots(blank,now),{});
 const row=['storage',536870912,iso(now-60000),iso(now),'Firebase console','verified-test-fixture'];
 const data=m.parseManualSnapshots([m.MANUAL_HEADERS,row,['egress']],now);
 assert.equal(data.storage.value,.5); assert.equal(m.actualLevel(data.storage.value,1),'green'); assert.equal(m.actualLevel(.9,1),'yellow');
 for(const bad of [[...row.slice(0,1),0.1,...row.slice(2)],[...row.slice(0,2),iso(now+1),...row.slice(3)],[...row.slice(0,5),''],[...row.slice(0,4),'estimate',row[5]]])assert.throws(()=>m.parseManualSnapshots([m.MANUAL_HEADERS,bad,['egress']],now));
});
test('manual storage 24h, transfer 1h and Pacific month reset; fresh newer provider replaces manual',async()=>{
 const m=await import('../oneroad.mjs');
 const sample={value:.3,at:now-60000,source:'Admin-verified Firebase console snapshot'};
 assert.equal(m.manualReadingFresh(sample,'storage',now+23*3600000),true);
 assert.equal(m.manualReadingFresh(sample,'storage',now+24*3600000),false);
 assert.equal(m.manualReadingFresh(sample,'egress',now+3600000),false);
 assert.equal(m.manualReadingFresh({at:Date.parse('2027-01-01T07:59:00Z')},'egress',Date.parse('2027-01-01T08:01:00Z')),false);
 const provider={value:.4,at:now,stale:false,source:'Cloud Monitoring'};
 assert.equal(m.selectVerifiedReading(provider,sample,'storage',now).source,'Cloud Monitoring');
 assert.equal(m.selectVerifiedReading({...provider,stale:true},sample,'storage',now).source,sample.source);
 assert.equal(m.selectVerifiedReading(null,null,'egress',now).value,null);
 assert.equal(m.selectVerifiedReading(null,sample,'storage',now+25*3600000).stale,true);
 assert.equal(m.actualLevel(5,10),'green'); assert.equal(m.actualLevel(8,10),'yellow'); assert.equal(m.actualLevel(9,10),'yellow');
});
test('relay storage uses daily observation freshness but operation checks stay unchanged; unsupported transfer rejected',async()=>{
 const m=await import('../oneroad.mjs');
 const row=['oneroad-relay-v1','cloud-monitoring','bssc-members-portal','2026-12-25',iso(now-60000),iso(now-360000),100,100,1,12345,null,iso(now-400000),iso(now-400000),iso(now-400000),iso(now-20*3600000)];
 const sample=m.parseUsageRelay([m.RELAY_HEADERS,row],now);
 assert.equal(m.relayMetricFresh(sample,m.METRICS[3],now),true);
 assert.equal(m.relayMetricFresh(sample,m.METRICS[0],now+16*60000),false);
 row[10]=10;assert.throws(()=>m.parseUsageRelay([m.RELAY_HEADERS,row],now));
});
