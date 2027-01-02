const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('docs/member-login/index.html','utf8');
function cut(a,b){let i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)}
const source=html.match(/const PAUSE_MS=[^;]+;/)[0]+cut('function ownerIdleView','function identifyIdleOwner')+cut('let directoryLockTimer','function memberActivity')+cut('function pauseDashboard','setInterval(policyRefresh')+cut('async function refresh(ignition',"window.addEventListener('hashchange'")+html.match(/function cachedMemberRead[^\n]+/)[0];
// The timed endpoint belongs to a submitted login only. A retry must reauthorize normally.
const trialLine=html.match(/const trial=operation==='session'[^\n]+/)[0];
function usesTrial(loginAttempt,operation='session'){
 return vm.runInNewContext(trialLine+';Boolean(trial)',{loginAttempt,operation,loginCheck:true,loginClock:{auth:1},URLSearchParams,location:{search:'?login-check=1&trial=owner2'}});
}
assert.equal(usesTrial(true),true);
assert.equal(usesTrial(true,'memberDirectory'),false);
assert.equal(usesTrial(null),false,'stale login timing must not route later checks through the trial');
async function run(page){
 let now=100000, denied=false, calls=[],renders=0,gates=0;
 const user={uid:'fixture',emailVerified:true},resume={};
 const ctx=vm.createContext({Date:class extends Date{static now(){return now}},route:()=>page,auth:{currentUser:user},idleUid:user.uid,authorizedUid:user.uid,ownerIdleUid:user.uid,ownerTrialUid:user.uid,ownerTrialTiming:false,session:{role:'member'},backgroundRefresh:null,loginAttempt:null,idleCheck:()=>false,lastMemberActivity:now,lastPolicyCheck:now,lastCalendarYear:null,viewEpoch:1,refreshSequence:0,financialCache:null,directoryCache:null,duesViewCache:null,impactCache:null,memberDocuments:new Map(),document:{hidden:false},root:{querySelector:s=>s.includes('dialog[open]')?null:s==='#resume-membership'?resume:{}},releasePatchUrl(){},identifyIdleOwner(){},enterMemberLanding(){},render(){renders++},identityGate(){gates++},checkMemberAuthorization:fn=>fn(),api:async path=>{calls.push(path);if(denied)throw Object.assign(Error(),{accessDenied:true});return {role:'member'}}});
 vm.runInContext(source,ctx);
 if(page==='dashboard'){for(let i=0;i<26;i++){now+=5000;ctx.policyRefresh()}assert.deepEqual(calls,[]);assert(ctx.session)}
 now=ctx.lastMemberActivity+899999;assert.equal(ctx.pauseDashboard(),false);now++;ctx.policyRefresh()
 assert.deepEqual(calls,[]);assert.equal(ctx.session,null);assert.equal(resume.pausedUid,user.uid);
 ctx.lastMemberActivity=now;await ctx.refresh();assert.equal(renders,1);
 await Promise.all([ctx.cachedMemberRead('directory'),ctx.cachedMemberRead('directory')]);
 await ctx.cachedMemberRead('directory');assert.deepEqual(calls,['/session','/member-directory']);
 now+=60000;ctx.lastMemberActivity=now;denied=true;ctx.policyRefresh();await new Promise(setImmediate);
 assert.equal(gates,1);assert.equal(ctx.session,null);assert.equal(ctx.directoryCache,null);assert.equal(ctx.authorizedUid,null);
 console.log('PASS',page,'15m idle, authorized resume, concurrent cache, active revocation');
}
(async()=>{for(let p of ['dashboard','directory','club-garage'])await run(p)})().catch(e=>{console.error(e);process.exitCode=1});

function checkDirectoryLock(){
 let now=100000,timer,route='directory',editor=false;
 const user={uid:'fixture'},resume={};
 const ctx=vm.createContext({Date:class extends Date{static now(){return now}},setTimeout:(fn,ms)=>{timer={fn,ms}},clearTimeout:()=>{timer=null},route:()=>route,auth:{currentUser:user},idleUid:user.uid,authorizedUid:user.uid,ownerIdleUid:null,ownerTrialUid:null,ownerTrialTiming:true,ownerLoginSeconds:null,session:{role:'member'},backgroundRefresh:{uid:user.uid},loginAttempt:null,idleCheck:()=>false,lastMemberActivity:now,viewEpoch:1,refreshSequence:0,memberDocuments:new Map(),root:{querySelector:s=>s.includes('dialog[open]')?editor:s==='#resume-membership'?resume:{}},releasePatchUrl(){}});
 vm.runInContext(source,ctx);
 ctx.armDirectoryLock();assert.equal(timer.ms,900000);
 now+=45000;ctx.lastMemberActivity=now;now+=855000;timer.fn();assert.equal(timer.ms,45000);
 now+=45000;editor=true;timer.fn();assert(ctx.session);
 editor=false;now+=5000;timer.fn();assert.equal(ctx.session,null);assert.equal(ctx.backgroundRefresh,null);
 assert.equal(ctx.viewEpoch,2);assert.equal(resume.pausedUid,user.uid);
 console.log('PASS independent directory timer, active search, open editor, pending authorization and stale response invalidation');
}
checkDirectoryLock();
