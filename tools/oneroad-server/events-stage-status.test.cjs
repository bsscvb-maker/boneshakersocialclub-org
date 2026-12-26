const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'EventsStageStatus.gs'),'utf8'),admin='admin@example.test',secretary='secretary@example.test';
function fixture({identity,access='EDIT',owner='',active=admin,effective=admin}={}){
 let reads=0;const logs=[];
 const c=vm.createContext({PORTAL_WEB_ADMIN:admin,PORTAL_SECRETARY_EMAIL:secretary,
  portalControlRequest_:(r,e)=>{assert.equal(r.action,'portalAccess');return identity??{email:e,isAdmin:e===admin,permissions:e===secretary?{volunteers:'read','volunteers/events':'read'}:{}}},
  DriveApp:{getFileById:id=>{reads++;assert.equal(id,'1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM');return {getAccess:()=>access,getOwner:()=>({getEmail:()=>owner})}}},
  Session:{getActiveUser:()=>{throw Error('Unexpected extra identity scope')},getEffectiveUser:()=>{throw Error('Unexpected extra identity scope')}},console:{log:x=>logs.push(x)}});
 vm.runInContext(src,c);
 return {call:e=>{c.e=e;return JSON.parse(JSON.stringify(vm.runInContext('orEvtStageStatus_(e)',c)))},self:()=>vm.runInContext('oneRoadEventsStageSelfTest()',c),logs,reads:()=>reads};
}
test('verified administrator status remains Sheets, all three original direct write rights',()=>{
 const f=fixture(),res=f.call(admin);assert.equal(res.source,'sheets');
 assert.deepEqual(res.rights,{events:{read:true,write:true},assignments:{read:true,write:true},checklist:{read:true,write:true}});
});
test('secretary only explicit scopes and no writes, even if broker labels a scope write',()=>{
 const f=fixture({identity:{email:secretary,isAdmin:false,permissions:{volunteers:'write','volunteers/events':'write'}}});
 const res=f.call(secretary);assert.deepEqual(res.rights,{events:{read:true,write:false},assignments:{read:false,write:false},checklist:{read:false,write:false}});assert.equal(f.reads(),0);
});
test('no direct file access denies normal or admin caller, read-only file rights remain read only',()=>{
 assert.throws(()=>fixture({access:'NONE'}).call(admin),/access denied/);
 const f=fixture({access:'VIEW'}),r=f.call(admin);assert.equal(r.rights.events.read,true);assert.equal(r.rights.events.write,false);
});
test('limited portal role cannot bypass direct file grant or per-tab restriction',()=>{
 const e='limited@example.test',f=fixture({identity:{email:e,isAdmin:false,permissions:{volunteers:'write','volunteers/events':'read','volunteers/event-checklist':'none'}}});
 const r=f.call(e);assert.equal(r.rights.events.write,false);assert.equal(r.rights.assignments.write,true);assert.equal(r.rights.checklist.read,false);
});
test('mismatched broker identity and empty identity denied before workbook read',()=>{
 const f=fixture({identity:{email:'different@example.test',isAdmin:true,permissions:{}}});assert.throws(()=>f.call(admin),/identity mismatch/);assert.equal(f.reads(),0);assert.throws(()=>f.call(''),/Verified broker identity/);
});
test('editor-only self test, no Firestore operations or data writes',()=>{
 const f=fixture();f.self();assert.equal(f.logs.length,1);assert.match(f.logs[0],/ONEROAD_EVENTS_STAGE_PASS/);assert.doesNotThrow(()=>fixture({active:'other@example.test'}).self());
});
