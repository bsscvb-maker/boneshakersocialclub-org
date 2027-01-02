const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const source=fs.readFileSync('index.html','utf8');
const annual=source.slice(source.indexOf("    let membershipYear ="),source.indexOf('    async function loadMembershipSheet(sheetName,force=false)'));
const context=vm.createContext({});vm.runInContext(annual,context);
const run=code=>vm.runInContext(code,context);test('fresh membership entry uses the current 2027 summary',()=>{assert.match(source,/let currentMembershipSheet = 'Dashboard 2027';/);assert.equal(run('membershipYear'),'2027');assert.equal(run("annualMembershipSource('Membership Dashboard',membershipYear)"),'Dashboard 2027');});
test('all annual sections collapse into three groups',()=>{
 for(const name of ['2016','2017','2026','2027'])assert.equal(run('annualMembershipGroup('+JSON.stringify(name)+')'),'Membership Roster');
 assert.equal(run("annualMembershipGroup('Dashboard 2026')"),'Membership Dashboard');
 for(const name of ['2026-Attendance','2027 Attendance Dashboard','2026 Attendance Summary'])assert.equal(run('annualMembershipGroup('+JSON.stringify(name)+')'),'Membership Attendance');
 assert.equal(run("annualMembershipGroup('BOD Nominations 2027')"),null);
});
test('selected year routes every view to its own source',()=>{
 for(const year of ['2016','2017','2027']) {
  assert.equal(run("annualMembershipSource('Membership Roster','"+year+"')"),year);
  assert.equal(run("annualMembershipSource('Membership Dashboard','"+year+"')"),'Dashboard '+year);
  assert.equal(run("annualMembershipSource('Membership Attendance','"+year+"','records')"),year+'-Attendance');
  assert.equal(run("annualMembershipSource('Membership Attendance','"+year+"','dashboard')"),year+' Attendance Dashboard');
 }
});
test('virtual groups are excluded from global sheet reads and individual annual navigation',()=>{
 assert.match(source,/config.annualGroup \|\| config.attendanceDashboard/);
 assert.match(source,/filter\(name=>!annualMembershipGroup\(name\)\|\|annualGroups.includes\(name\)\)/);
 assert.match(source,/if\(!membershipSheetConfig\[source\]\)/);
});
test('all portal inline scripts parse',()=>{
 for(const m of source.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
  const attrs=m[1]||'',body=m[2].trim();if(!body)continue;
  if(/\btype\s*=\s*["']importmap["']/i.test(attrs)){
   const map=JSON.parse(body);assert.ok(map&&typeof map.imports==='object'&&!Array.isArray(map.imports));
   for(const [key,value] of Object.entries(map.imports)){
    assert.match(key,/^\.\/[^/]+$/);
    // Local module imports may use a cache-busting release version. Validate the path and query separately.
    const local=value.match(/^(\.\/[a-z0-9.-]+\.mjs)(?:\?v=[a-z0-9._-]+)?$/i);
    assert.ok(local,'mapped module must be a local .mjs file with an optional release version: '+value);
    assert.ok(fs.existsSync(local[1]),'mapped local module exists');
   }
  }else new vm.Script(body);
 }
});
test('year persists across sections and missing attendance never reads another year',async()=>{
 const nodes={membershipStatus:{textContent:''},membershipContent:{innerHTML:''}};
 const c=vm.createContext({accessToken:'fixture-session',membershipRequestVersion:0,moduleLoadingKey:'membership',document:{querySelectorAll:()=>[],getElementById:id=>nodes[id]},membershipSheetConfig:{'2016':{},'2017':{},'2027':{},'Dashboard 2027':{},'2027 Attendance Dashboard':{}},currentMembershipSheet:'',reads:[]});
 const block=source.slice(source.indexOf("    let membershipYear ="),source.indexOf('    async function loadMembershipSheetSource('));
 vm.runInContext(block+"\nannualMembershipToolbar=()=>{};async function loadMembershipSheetSource(name){reads.push(name);}",c);
 await vm.runInContext("loadMembershipSheet('2016')",c);
 await vm.runInContext("loadMembershipSheet('Membership Attendance')",c);
 assert.match(nodes.membershipContent.innerHTML,/No attendance dashboard is available for 2016/);
 await vm.runInContext("loadMembershipSheet('Membership Roster')",c);
 assert.deepEqual(Array.from(c.reads),['2016','2016']);
});
