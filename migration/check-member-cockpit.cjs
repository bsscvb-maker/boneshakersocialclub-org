const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url='http://127.0.0.1:8765/member-login/';
const currentYear=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date()));
const fixture={
 sparkReadOnly:true,role:'member',
 profile:{firstName:'Preview',lastName:'Member',roadName:'IRON RIDER',year:currentYear,status:'Active',membershipType:'Full',memberSince:'2019-01-01',completedMembershipYears:7,dues:'Paid'},
 attendance:[{year:currentYear-1,metrics:{eligibleEvents:12,attended:6,missed:2,unrecorded:4,recordedEvents:8,recordedPercentage:75,clubAverage:55}},{year:currentYear,metrics:{eligibleEvents:54,attended:43,missed:10,unrecorded:1,recordedEvents:53,recordedPercentage:81.1,clubAverage:65}}],
 clubEvents:{events:[{date:'2027-01-01',title:'Sample ride',location:'Sample venue'},{date:'2027-01-02',title:'Sample meeting'}]},
 training:{status:'Completed',totalSections:7,passedSections:7},
 announcements:[],communications:[]
};
async function run(browser,label,options,missing=false){
 const ctx=await browser.newContext(options);
 const mock=missing?{...fixture,profile:{...fixture.profile,status:'Inactive',roadName:'',completedMembershipYears:null},attendance:[],clubEvents:null,training:null}:fixture;
 const authModule=`const user={uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 let calls=0,deny=false,hold=false,stall=false;
 await ctx.route('https://script.google.com/**',async r=>{const body=r.request().postDataJSON();assert.equal(body.operation,'session');assert.equal(body.idToken,'synthetic-token');calls++;if(stall)await new Promise(resolve=>setTimeout(resolve,12000));if(hold)await new Promise(resolve=>setTimeout(resolve,700));return r.fulfill({json:deny?{ok:false}:{ok:true,data:mock},headers:{'access-control-allow-origin':'*'}});});
 await ctx.route('https://boneshakersocialclub.org/**',r=>r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('.cockpit-v3').waitFor();
 assert.ok(calls>0);
 assert.equal(await page.locator('.moto-instrument').count(),3);
 assert.equal(await page.locator('.moto-status').textContent(),missing?'INACTIVE':'ACTIVE');
 assert.equal(await page.locator('.moto-dial.speed .dial-number').textContent(),missing?'N/A':'81.1%');
 assert.equal(await page.locator('.moto-dial.tach .dial-number').textContent(),missing?'N/A':'43');
 assert.equal(await page.locator('.moto-mark.achieved').count(),missing?0:2);
 assert.equal(await page.locator('.moto-events li').count(),missing?0:2);
 assert.equal(await page.locator('.moto-needle').count(),missing?0:2);
 assert.ok(!(await page.locator('.cockpit-v3').innerText()).match(/Member Command Center|Unrecorded|Quick access|Annual recorded attendance|Mission schedule|Member systems/i));
 if(!missing){
  assert.equal(await page.locator('.moto-road').innerText(),'IRON RIDER');
  assert.deepEqual(await page.locator('.moto-attendance .moto-readouts strong').allTextContents(),['65%','53']);
  assert.deepEqual(await page.locator('.moto-participation .moto-readouts strong').allTextContents(),['43','10']);
  assert.equal(await page.locator('#dashboard-year').inputValue(),String(currentYear));
  if(options.viewport?.width>=1200){const r=await page.locator('.moto-instrument').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().x));assert.ok(r[0]<r[1]&&r[1]<r[2]);}
  await page.locator('#dashboard-year').selectOption(String(currentYear-1));
  assert.equal(await page.locator('.moto-dial.speed .dial-number').textContent(),'75%');
  assert.deepEqual(await page.locator('.moto-attendance .moto-readouts strong').allTextContents(),['55%','8']);
  assert.deepEqual(await page.locator('.moto-participation .moto-readouts strong').allTextContents(),['6','2']);
  await page.locator('#dashboard-year').selectOption(String(currentYear));
  if(options.reducedMotion==='reduce')assert.equal(await page.locator('.moto-needle').first().evaluate(el=>getComputedStyle(el).animationName),'none');
 }else{assert.equal(await page.locator('.moto-road').count(),0);assert.match(await page.locator('.moto-unavailable').innerText(),/No verified attendance records/);}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
 if(process.env.COCKPIT_SCREENSHOTS){fs.mkdirSync(process.env.COCKPIT_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'.png',fullPage:true,animations:'disabled'});}
 await page.locator('.moto-training-button').click();
 await page.getByRole('heading',{name:'Foundations Training',exact:true}).waitFor();
 await page.evaluate(()=>location.hash='attendance');
 await page.getByRole('heading',{name:'My Attendance',exact:true}).waitFor();
 if(!missing){
  hold=true;const before=calls;
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(150);
  assert.equal(await page.getByRole('heading',{name:'My Attendance',exact:true}).count(),1);
  await page.waitForTimeout(850);assert.ok(calls>before);
  if(label==='desktop'){stall=true;hold=false;}else{deny=true;hold=false;}
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await page.getByRole('heading',{name:'Firebase sign-in successful'}).waitFor({timeout:15000});
  assert.equal(await page.locator('.app-shell').count(),0);
 }
 assert.deepEqual(errors,[]);
 await ctx.close();console.log('PASS '+label);
}
(async()=>{
 const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 await run(browser,'desktop',{viewport:{width:1440,height:900}});
 await run(browser,'iphone',{...devices['iPhone 13'],defaultBrowserType:undefined,reducedMotion:'reduce'});
 await run(browser,'missing-records',{viewport:{width:375,height:812}},true);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
