const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/BikeNightsStageStatus.gs','utf8');
const identity={email:'owner@example.invalid',isAdmin:true,permissions:{}};
const state={identity,access:'owner',messages:[],reads:0};
const ctx=vm.createContext({PORTAL_WEB_ADMIN:identity.email,portalControlRequest_:(q,e)=>{assert.equal(q.action,'portalAccess');return state.identity},DriveApp:{getFileById:()=>{state.reads++;return {}}},orEvtStageFileAccess_:()=>state.access,console:{log:s=>state.messages.push(s)}});
vm.runInContext(src,ctx);
const plain=x=>JSON.parse(JSON.stringify(x));
test('Matches reviewed candidate role contract for 96 role/grant/access combinations',async()=>{
 const {bikeRights}=await import('../../docs/management/bike-night-cutover.mjs');
 const levels=['none','read','write','owner'];
 const variants=[{}, {bikenights:'read'},{bikenights:'write'},{bikenights:'none'},{bikenights:'write','bikenights/raw':'none'},{bikenights:'read','bikenights/dashboard':'none'},{unrelated:'write'},{bikenights:'write','bikenights/raw':'read'}];
 for(const [email,admin] of [['owner@example.invalid',true],['president@boneshakerssocialclub.com',false],['other@example.invalid',false]])for(const permissions of variants)for(const direct of levels){const i={email,isAdmin:admin,permissions};assert.deepEqual(plain(ctx.orBikeStageRights_(i,direct)),bikeRights(i,direct));}
});
test('Owner status and self-test reflect Sheets only',()=>{assert.equal(ctx.orBikeStageStatus_(identity.email).source,'sheets');ctx.oneRoadBikeStageSelfTest();assert.match(state.messages[0],/ONEROAD_BIKE_STAGE_PASS/);});
test('Reject mismatched identity and no book or scoped access',()=>{assert.throws(()=>ctx.orBikeStageStatus_('wrong@example.invalid'),/mismatch/);state.identity={email:'blocked@example.invalid',isAdmin:false,permissions:{}};state.access='none';assert.throws(()=>ctx.orBikeStageStatus_(state.identity.email),/denied/);});
