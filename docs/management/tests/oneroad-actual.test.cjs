const {test}=require('node:test');
const assert=require('node:assert/strict');
test('actual usage safety uses the full Spark quota and does not weaken reservation thresholds',async()=>{
 const m=await import('../oneroad.mjs');
 assert.equal(m.actualLevel(19999,50000),'green');
 assert.equal(m.actualLevel(20000,50000),'yellow');
 assert.equal(m.actualLevel(25000,50000),'red');
 assert.equal(m.level(15000,25000),'yellow');
 const at=Date.UTC(2026,11,25,20);
 const values={reads:24999,writes:100,deletes:0,storage:.1,egress:.1};
 assert.equal(m.assess({at,values},{reads:1,writes:0,deletes:0,storage:0,egress:0},at).status,'hold');
 assert.equal(m.migrationHeadroom({reads:0,writes:0,deletes:0,storage:0,egress:0},{reads:25000}).reads,0);
});
test('recorded console readings remain distinct from reservations, expire, and preserve missing values',async()=>{
 const m=await import('../oneroad.mjs');
 const at=Date.UTC(2026,11,25,20),values={reads:11000,writes:4100,deletes:75,storage:null,egress:null};
 const history=m.recordDailyHistory([],{at,values});
 assert.equal(history.length,1);
 assert.equal(history[0].source,'manual');
 assert.equal(history[0].values.reads,11000);
 assert.equal(Object.hasOwn(history[0].values,'storage'),false);
 assert.equal(m.metricFresh(history[0],m.METRICS[0],at+14*60000),true);
 assert.equal(m.metricFresh(history[0],m.METRICS[0],at+16*60000),false);
 assert.equal(m.snapshotFresh(history[0],at),false);
});
