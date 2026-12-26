const {test}=require('node:test');
const assert=require('node:assert/strict');
test('actual usage safety uses the full Spark quota and does not weaken reservation thresholds',async()=>{
 const m=await import('../oneroad.mjs');
 assert.equal(m.actualLevel(39999,50000),'green');
 assert.equal(m.actualLevel(40000,50000),'yellow');
 assert.equal(m.actualLevel(45000,50000),'red');
 assert.equal(m.level(27000,45000),'yellow');
 const at=Date.UTC(2026,11,25,20);
 const values={reads:44999,writes:100,deletes:0,storage:.1,egress:.1};
 assert.equal(m.assess({at,values},{reads:1,writes:0,deletes:0,storage:0,egress:0},at).status,'hold');
 assert.equal(m.migrationHeadroom({reads:0,writes:0,deletes:0,storage:0,egress:0},{reads:45000}).reads,0);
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

test('owner-approved ceiling applies to every quota and preserves separate reservation guard',async()=>{
 const m=await import('../oneroad.mjs');const b=await import('../oneroad-budget.mjs');
 assert.equal(m.ACTUAL_HOLD,.9);assert.equal(m.ACTUAL_CAUTION,.8);
 assert.deepEqual(b.BUDGET_METRICS.map(x=>x.limit),[45000,18000,18000,Math.floor(.9*b.GIB),9*b.GIB]);
 assert.equal(m.actualLevel(44999,50000),'yellow');assert.equal(m.actualLevel(18000,20000),'red');assert.equal(m.actualLevel(.9,1),'red');assert.equal(m.actualLevel(9,10),'red');
 assert.equal(b.budgetState(35999,45000),'yellow');assert.equal(b.budgetState(36000,45000),'red');
 const at=Date.UTC(2026,11,25,20),plan={reads:1,writes:0,deletes:0,storage:0,egress:0};
 assert.equal(m.assess({at,values:{reads:10,writes:1,deletes:0,storage:null,egress:null}},plan,at).status,'blocked');
 assert.equal(m.assess({at,values:{reads:10,writes:1,deletes:0,storage:.9,egress:.1}},plan,at).status,'hold');
 assert.equal(m.assess({at,values:{reads:10,writes:1,deletes:0,storage:.1,egress:9}},plan,at).status,'hold');
});
