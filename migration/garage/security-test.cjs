const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/backend.gs','utf8'),box);
let rows=[],n=0,decoded=0;const store={rows:()=>rows,photo:r=>rows.find(x=>x.row===r).photo,write:(row,bike,photo)=>{if(row)rows=rows.map(x=>x.row===row?{row,id:bike.id,bike,photo}:x);else rows.push({row:++n,id:bike.id,bike,photo});},remove:r=>rows=rows.filter(x=>x.row!==r),uuid:()=>('sample-'+(n+1)),decode:()=>{decoded++;return {VehicleType:'MOTORCYCLE',Make:'HARLEY-DAVIDSON',Model:'Touring',ModelYear:'2023',ErrorCode:'0',EngineCylinders:'2'};},catalog:()=>['Touring']};
const members={alpha:'Pilot Rider',beta:'Other Rider'},a={uid:'alpha',activeMembers:members},b={uid:'beta',activeMembers:members};
const run=(op,data={},ctx=a)=>JSON.parse(JSON.stringify(box.garageDispatch_(op,data,ctx,store)));
const one=run('garageSave',{bike:{year:2023,make:'Harley-Davidson',model:'Road Glide Limited',code:'FLTRK',engine:'114',mods:'Stage II',mileage:'10000',shared:true,owner:'beta',vin:'NOT-STORED'},photo:'/9j/abcd'}).bike;
const two=run('garageSave',{bike:{year:2000,make:'Harley-Davidson',model:'Model to confirm',code:'FLHDCUI',primary:true,shared:true}}).bike;
// Simulate a pre-release opt-out record, not a newly accepted private save.
rows.find(x=>x.id===two.id).bike.shared=false;
assert.equal(run('garageMine').bikes.length,2);assert.equal(run('garageMine',{},b).bikes.length,0);
const club=run('garageClub',{},b).bikes;assert.equal(club.length,1);assert.equal(club[0].owner,'Pilot Rider');assert.ok(!('mileage' in club[0])&&!('mods' in club[0])&&!('vin' in club[0]));assert.equal(run('garagePhoto',{id:one.id},b).photo,'/9j/abcd');
assert.throws(()=>run('garagePhoto',{id:two.id},b));assert.throws(()=>run('garageDelete',{id:one.id},b));assert.throws(()=>run('garageSave',{id:one.id,bike:{year:2023,make:'X',model:'Y'}},b));assert.throws(()=>run('garageMine',{},null));
assert.throws(()=>run('garageSave',{bike:{year:2023,make:'X',model:'Y',shared:true},photo:'<svg>'}));assert.throws(()=>run('garageDecode',{vin:'bad'}));assert.equal(decoded,0);
assert.equal(run('garageDecode',{vin:'1HD1KED11PB123456'}).bike.year,2023);assert.equal(decoded,1);assert.ok(!JSON.stringify(rows).includes('NOT-STORED'));assert.equal(run('garageCatalog',{year:2023,make:'Harley'}).options.length,1);
assert.throws(()=>run('garageSave',{id:one.id,bike:{...one,shared:false}}));assert.equal(run('garageClub',{},b).bikes.length,1);assert.equal(run('garagePhoto',{id:one.id},b).photo,'/9j/abcd');assert.throws(()=>run('garageSave',{bike:{year:2026,make:'Test',model:'Private',shared:false}}));run('garageSave',{id:two.id,bike:{...two,shared:true}});assert.equal(run('garageClub',{},b).bikes.length,2);
run('garageSave',{id:one.id,bike:{...one,shared:true}});assert.equal(run('garageClub',{}, {...b,activeMembers:{beta:'Other Rider'}}).bikes.length,0);

// Explicit private VIN storage: owner-only, optional, validated, never in the public projection,
// never overwritten by photo-only/legacy saves. Synthetic data only.
store.privateVinEnabled=true;
const individual={...a,recallEligible:true,ownerIdentity:{shared:false}};
const shared={...a,recallEligible:false,ownerIdentity:{shared:true}};
const vin='1HD1KED11PB123456';
const privateSaved=run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:vin.toLowerCase()},individual).bike;
assert.equal(privateSaved.vin,vin);
assert.equal(run('garageMine',{},individual).bikes[0].vin,vin);
assert.equal(run('garageMine',{},individual).privateVinAvailable,true);
assert.ok(!JSON.stringify(run('garageClub',{},individual)).includes(vin));
assert.ok(!JSON.stringify(run('garageClub',{},b)).includes(vin));
assert.ok(!JSON.stringify(run('garageMine',{},shared)).includes(vin));
assert.equal(run('garageMine',{},shared).privateVinAvailable,false);
assert.throws(()=>run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:vin},b));
assert.throws(()=>run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:vin},shared));
assert.throws(()=>run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:'bad'},individual));
run('garageSave',{id:one.id,bike:{...one,shared:true}},individual);
assert.equal(run('garageMine',{},individual).bikes[0].vin,vin);
store.privateVinEnabled=false;
assert.ok(!JSON.stringify(run('garageMine',{},individual)).includes(vin));
assert.throws(()=>run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:vin},individual));
store.privateVinEnabled=true;
run('garageSave',{id:one.id,bike:{...one,shared:true},privateVin:''},individual);
assert.equal(run('garageMine',{},individual).bikes[0].vin,'');
delete store.privateVinEnabled;
console.log('PASS private VIN capability, owner-only storage/read, no public VIN, validation, retention, removal');

run('garageDelete',{id:two.id});assert.equal(run('garageMine').bikes.length,1);console.log('PASS ownership, sharing, inactive membership, VIN, photo validation, delete, two-bike fixture');
// Confirm a real owner name cannot be supplied by the requesting browser.
vm.runInContext(fs.readFileSync(__dirname+'/spark-integration.gs','utf8'),box);
box.nameKey=x=>String(x).toLowerCase();box.normalizeEmail=x=>String(x).trim().toLowerCase();box.safe_=f=>{try{return f()}catch{return null;}};
box.resolveRoster=(rows,email)=>{const p=rows.find(x=>x.email===email&&x.status==='Active');if(!p)throw Error('No active match');return p;};
box.rolloverGrant_=(rows,actor)=>{if(!rows.some(x=>x.uid===actor.uid&&x.email===actor.email&&x.enabled))throw Error('No grant');return {enabled:true};};box.verifyGrant=(a,g,p)=>({uid:a.uid,profile:p});
const roster=[{email:'a@example.invalid',status:'Active',firstName:'Pilot',lastName:'A'},{email:'b@example.invalid',status:'Active',firstName:'Pilot',lastName:'B'}],grants=[{email:'a@example.invalid',uid:'alpha',enabled:true},{email:'b@example.invalid',uid:'beta',enabled:true}];
const context=box.sparkGarageContext_({uid:'alpha',email:'a@example.invalid'},{uid:'alpha',profile:roster[0]},roster,grants,'2026');
assert.equal(context.resolveOwner({owner:'beta',ownerIdentity:{email:'b@example.invalid',shared:false}}),'Pilot B');
grants[1].enabled=false;assert.equal(context.resolveOwner({owner:'beta',ownerIdentity:{email:'b@example.invalid',shared:false}}),'');
assert.throws(()=>box.sparkGarageContext_({uid:'alpha'},{uid:'beta',profile:roster[0]},roster,grants,'2026'));
console.log('PASS current roster/grant projection, unauthorized caller rejected');

const expected=['id','record','/9j/abcd','','',''];let persisted=[],writes=0;const trace={steps:[]};assert.equal(box.garageVerifiedWrite_(expected,()=>{writes++;if(writes===2)persisted=expected.slice();},()=>persisted,trace),true);assert.equal(writes,2);assert.equal(trace.verified,true);assert.throws(()=>box.garageVerifiedWrite_(expected,()=>{},()=>['id','record','wrong'],{steps:[]}));const uncertain={steps:[]};assert.throws(()=>box.garageVerifiedWrite_(expected,()=>{throw Error('timeout');},()=>{throw Error('timeout');},uncertain));assert.equal(uncertain.code,'GARAGE_WRITE_UNCONFIRMED');console.log('PASS: read-back match, retry, mismatch, write failure and unknown persistence');

// Storage boundaries: modes are explicit server-only values; a misconfigured
// test book can never fall through to production or any other protected book.
const config={BSSC_GARAGE_ENABLED:'true',BSSC_GARAGE_BOOK:'real-only',BSSC_GARAGE_TEST_ENABLED:'true',BSSC_GARAGE_TEST_BOOK:'test-only',ROSTER_ID:'roster',GRANT_SHEET_ID:'grants',BSSC_AUDIT_BOOK:'audit'};
assert.equal(box.garageStorageId_(config),'real-only');assert.equal(box.garageStorageId_(config,'test'),'test-only');assert.throws(()=>box.garageStorageId_(config,'other'));
for(const id of ['real-only','roster','grants','audit',''])assert.throws(()=>box.garageStorageId_({...config,BSSC_GARAGE_TEST_BOOK:id},'test'));
assert.throws(()=>box.garageStorageId_({...config,BSSC_GARAGE_TEST_BOOK:'real-only'},'member'));
assert.throws(()=>box.garageStorageId_({...config,BSSC_GARAGE_TEST_ENABLED:'false'},'test'));
assert.equal(box.garageStorageId_({...config,BSSC_GARAGE_ENABLED:'false'},'test'),'test-only');
const actor={uid:'qa-uid',email:'test@example.invalid',email_verified:true};let selectedMode;
box.verifyAustinTest_=(a,operation)=>{if(a.uid!==actor.uid||a.email!==actor.email||a.email_verified!==true)throw Error('Denied');};
box.PropertiesService={getScriptProperties:()=>({getProperties:()=>config})};box.auditTrace_=()=>({steps:[]});box.garageOperation_=(op,g,ctx,trace,mode)=>{selectedMode=mode;assert.equal(ctx.uid,actor.uid);assert.deepEqual(Object.keys(ctx.activeMembers),[actor.uid]);assert.equal(ctx.activeMembers[actor.uid],'Austin Test');trace.verified=true;return {bike:{id:'fixture'}};};
assert.throws(()=>box.austinGarageOperation_({...actor,uid:'other'},'garageMine',{}));assert.throws(()=>box.austinGarageOperation_({...actor,email_verified:false},'garageMine',{}));assert.throws(()=>box.austinGarageOperation_(actor,'adminAccounts',{}));assert.equal(box.austinGarageOperation_(actor,'garageSave',{mode:'member',book:'real-only'}).persistenceVerified,true);assert.equal(selectedMode,'test');console.log('PASS permanent QA garage storage isolation, protected book collisions, verified test identity, no cross-mode access');
require('./recall-watch-test.cjs');
