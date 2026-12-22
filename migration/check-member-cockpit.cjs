const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url='http://127.0.0.1:8765/member-login/';
const fixture={
 sparkReadOnly:true,role:'member',
 profile:{firstName:'Preview',lastName:'Member',roadName:'Demo',year:2026,status:'Active',membershipType:'Full',memberSince:'2019-01-01',completedMembershipYears:7,dues:'Paid'},
 attendance:[{year:2024,metrics:{eligibleEvents:8,attended:3,missed:3,unrecorded:2,recordedEvents:6,recordedPercentage:50}},{year:2025,metrics:{eligibleEvents:10,attended:6,missed:2,unrecorded:2,recordedEvents:8,recordedPercentage:75}},{year:2026,metrics:{eligibleEvents:12,attended:8,missed:2,unrecorded:2,recordedEvents:10,recordedPercentage:80,clubAverage:65}}],
 clubEvents:{events:[{date:'2027-01-01',title:'Sample ride',location:'Sample venue'},{date:'2027-01-02',title:'Sample meeting'}]},
 announcements:[],communications:[]
};
async function run(browser,label,options,missing=false){
 const ctx=await browser.newContext(options);
 const mock=missing?{...fixture,profile:{...fixture.profile,completedMembershipYears:null},attendance:[],clubEvents:null}:fixture;
 const authModule=`const user={uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 let calls=0,deny=false,hold=false,stall=false;
 await ctx.route('https://script.google.com/**',async r=>{const body=r.request().postDataJSON();assert.equal(body.operation,'session');assert.equal(body.idToken,'synthetic-token');calls++;if(stall)await new Promise(resolve=>setTimeout(resolve,12000));if(hold)await new Promise(resolve=>setTimeout(resolve,700));return r.fulfill({json:deny?{ok:false}:{ok:true,data:mock},headers:{'access-control-allow-origin':'*'}});});
 await ctx.route('https://boneshakersocialclub.org/**',r=>r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('.cockpit-v2').waitFor();
 assert.ok(calls>0);
 assert.equal(await page.locator('.flight-instrument').count(),5);
 assert.equal(await page.locator('.hud-arrow').count(),0);
 assert.equal(await page.locator('.dial-number').textContent(),missing?'N/A':'80%');
 assert.equal(await page.locator('.flight-mark.achieved').count(),missing?0:2);
 assert.equal(await page.locator('.flight-history-col').count(),missing?0:3);
 assert.equal(await page.locator('.flight-bar').count(),missing?0:3);
 assert.equal(await page.locator('.cockpit-timeline li').count(),missing?0:2);
 if(!missing){
  assert.deepEqual(await page.locator('.flight-history-col strong').allTextContents(),['50%','75%','80%']);
  assert.deepEqual(await page.locator('.flight-bar strong').allTextContents(),['8','2','2']);
  if(options.reducedMotion==='reduce')assert.equal(await page.locator('.dial-value').evaluate(el=>getComputedStyle(el).animationName),'none');
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
 if(process.env.COCKPIT_SCREENSHOTS){fs.mkdirSync(process.env.COCKPIT_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'.png',fullPage:true,animations:'disabled'});}
 await page.locator('.flight-primary button').click();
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
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
 await run(browser,'desktop',{viewport:{width:1440,height:900}});
 await run(browser,'iphone',{...devices['iPhone 13'],defaultBrowserType:undefined,reducedMotion:'reduce'});
 await run(browser,'missing-records',{viewport:{width:375,height:812}},true);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
