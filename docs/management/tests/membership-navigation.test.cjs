const {test}=require('node:test'),assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),ctx={module:{exports:{}}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../membership-navigation.js','utf8'),ctx);const nav=ctx.module.exports;
test('all audited destinations have a single stable home independent of browser tab preferences',()=>{
 const expected={'BSSC LMS':'Training','Membership Dashboard':'Overview','Membership Roster':'Members','BOD Nominations 2027':'Leadership','Sister Patches':'Members','2026 - Non Renewal':'Renewals & dues','Dues Payments':'Renewals & dues','Membership Attendance':'Attendance','Officer List':'Leadership','Lifer':'Members','Charter':'Members','Past Presidents':'Leadership','Veterans':'Members','Honorary':'Members','Future Shakers':'Members','Year Count':'Reports','2025-A':'Attendance','Vetting_Raw':'Administration','Vetting_Raw_2027':'Administration','Waiver Audit':'Administration','Waiver_Phone_Keys_2026':'Administration','Waiver_Phone_Keys_2027':'Administration','Anniversaries_2026':'Administration','Anniversaries_2027':'Administration','2025 - Non Renewal':'Renewals & dues'};
 for(const [source,area] of Object.entries(expected))assert.equal(nav.classify(source),area,source);assert.equal(Object.keys(expected).length,25);assert.deepEqual(Array.from(nav.areas),['Overview','Members','Renewals & dues','Attendance','Training','Reports']);
});
test('historical rosters and attendance remain in the correct workspaces',()=>{for(const y of [2005,2012,2025,2026,2027]){assert.equal(nav.classify(String(y)),'Members');assert.equal(nav.classify('Dashboard '+y),'Overview');for(const suffix of ['-Attendance',' Attendance Dashboard',' Attendance Summary'])assert.equal(nav.classify(y+suffix),'Attendance');}});

// Offline tests exercise the actual portal functions with deferred synthetic reads.
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const duesScript=fs.readFileSync(__dirname+'/../dues-matching.js','utf8');
function section(source,start,end){const left=source.indexOf(start),right=source.indexOf(end,left+start.length);assert.ok(left>=0&&right>left,'Fixture function boundary');return source.slice(left,right);}
function membershipFixture(){
 const reads=[],renders=[],status={textContent:'',classList:{remove(){}}},target={innerHTML:'',insertAdjacentHTML(){}};
 const scope={accessToken:'owner-fixture',membershipRequestVersion:0,moduleLoadingKey:'membership',currentMembershipSheet:'First',membershipSheetConfig:{First:{range:'First',columns:2,group:'Synthetic'},Second:{range:'Second',columns:2,group:'Synthetic'}},MEMBERSHIP_SPREADSHEET_ID:'fixture',annualMembershipGroup:()=>null,annualMembershipToolbar(){},document:{getElementById(id){return id==='membershipStatus'?status:target;}},esc:String,window:{BSSCPortalDemand:{read(domain,key,force,work){return work();}}},getSheetValues(range){return new Promise((resolve,reject)=>reads.push({range,resolve,reject}));},renderDataTable(id,statusId,rows){renders.push(rows[0][0]);}};
 vm.createContext(scope);vm.runInContext(section(html,'    async function loadMembershipSheet(sheetName,force=false) {','    function setupMobileRosterView('),scope);
 return {scope,reads,renders,status,target};
}
test('a later membership selection wins even when the earlier request resolves last',async()=>{
 const f=membershipFixture();const old=f.scope.loadMembershipSheet('First'),next=f.scope.loadMembershipSheet('Second');
 assert.deepEqual(f.reads.map(r=>r.range),['First','Second']);f.reads[1].resolve([['newer']]);await next;f.reads[0].resolve([['obsolete']]);await old;assert.deepEqual(f.renders,['newer']);
});
test('same membership section reopened ignores obsolete data and failures',async()=>{
 const f=membershipFixture();const old=f.scope.loadMembershipSheet('First'),next=f.scope.loadMembershipSheet('First',true);f.reads[1].resolve([['fresh']]);await next;f.status.textContent='Fresh result';f.reads[0].reject(Error('obsolete failure'));await old;assert.deepEqual(f.renders,['fresh']);assert.equal(f.status.textContent,'Fresh result');
});
test('membership response cannot render after sign-out, leaving the module, or a custom section change',async()=>{
 for(const change of [scope=>{scope.accessToken='different-session';},scope=>{scope.moduleLoadingKey='finance';},scope=>{scope.currentMembershipSheet='Membership Anniversaries';}]){const f=membershipFixture();const pending=f.scope.loadMembershipSheet('First');change(f.scope);f.reads[0].resolve([['old response']]);await pending;assert.deepEqual(f.renders,[]);}
});
test('attendance skips remaining supporting queries after navigation changes',async()=>{
 let active=true,release,reads=[];const scope={};vm.createContext(scope);vm.runInContext(section(html,'    async function renderMembershipAttendanceDashboard(','    function attendanceDateKey('),scope);
 const pending=scope.renderMembershipAttendanceDashboard([],'2027',()=>active,range=>{reads.push(range);return new Promise(resolve=>{release=resolve;});});assert.equal(reads.length,1);active=false;release([[]]);await pending;assert.equal(reads.length,1);
});
test('dues display may cache prior-year data without caching live payment ledger or save-time context',async()=>{
 const fresh=[],prior=[];const scope={MEMBERSHIP_SPREADSHEET_ID:'fixture',getSheetValues:async range=>{fresh.push(range);return [[]];},duesPeople:rows=>rows};vm.createContext(scope);vm.runInContext(section(duesScript,'async function duesReadContext(','function setupDuesNamePreviews('),scope);
 await scope.duesReadContext([[]],async range=>{prior.push(range);return [[]];});assert.deepEqual(prior,["'2026'!A1:AK900"]);assert.deepEqual(fresh,["'Dues Payments'!A1:O1000","'Past Presidents'!A1:I1000"]);
 fresh.length=0;await scope.duesReadContext([[]]);assert.deepEqual(fresh,["'Dues Payments'!A1:O1000","'2026'!A1:AK900","'Past Presidents'!A1:I1000"]);
});
