const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const origin=process.env.BSSC_TEST_ORIGIN||'http://127.0.0.1:8765';
const year=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date()));
const originals={
 'Charter-Member':'d678510df1764a3b419b44035f4119f74d74d0b34ea283ffdb79cf6f80c58cb9',
 'Director':'0a108c123e8b25ef2ea76e02edecad02521ac2a5ad2f318f34caab567918b8ef',
 'Good-Will-Ambassador':'e8f658f3a2c347a2abf91ee569208d6193f65c4f8ae7b994a892bea315c7fcbb',
 'Lifer':'edd0da3ff4dbb5f29da8d962020dc57a6b2e33b25a30da969f053df855c0464d',
 'President':'c01747e68e548f3e40e7842b744e594635b51f457f461ba42ca43f72e35517c7',
 'Road-Captain':'f3862f17b6dd84c01cab1f728b8bc40882be565ebf278407fdc5af88553b5781',
 'Secretary':'03985fd8a1ef3855cbb97cbe51adc76f74104b99e591b5196c1adc9ecb99b061',
 'Tail-Gunner':'fdd86b35439ce0af9a6cbe2a03e5742862ced2cd8db82a2ea0ae3ad3abc822aa',
 'Treasurer':'08ef3d842dee17e3303992f9ac5c530f7ccac855d62c3a38cd01401ff66dcfa5',
 'Vice-President':'2e6ed6f59bfe1662ef3f91000205e34aff06c9bcc1e1eb3ed04ed1aa9af217b9'
};
for(const [name,hash] of Object.entries(originals))assert.equal(crypto.createHash('sha256').update(fs.readFileSync('docs/assets/gauge-emblems/BSSC-'+name+'.webp')).digest('hex'),hash,'Unmodified uploaded '+name);
const general='/assets/public-media/8d4694992a84c49f04a6daa2.png';
const expected=name=>name?'/assets/'+(Object.hasOwn(originals,name)?'gauge-emblems':'leadership-badges')+'/BSSC-'+name+'.webp':general;
const fixture={sparkReadOnly:true,role:'member',profile:{firstName:'Synthetic',lastName:'Member',year,status:'Active',membershipType:'Full',currentOffice:'President',charterRecognition:'Charter Member',memberSince:'2020-01-01',completedMembershipYears:6,dues:'Paid'},attendance:[{year,metrics:{eligibleEvents:20,attended:15,missed:5,unrecorded:0,recordedEvents:20,clubAverage:70}},{year:year-1,metrics:{eligibleEvents:4,attended:2,missed:2,unrecorded:0,recordedEvents:4,clubAverage:65}}],clubEvents:{events:[]},announcements:[],communications:[]};
const authModule=`const user={uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
async function run(browser,label,options){
 const ctx=await browser.newContext(options);
 let data=structuredClone(fixture),calls=0;
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 await ctx.route('https://script.google.com/**',r=>{const request=r.request().postDataJSON();assert.equal(request.idToken,'synthetic-token');if(request.operation==='session')calls++;return r.fulfill({json:{ok:true,data:request.operation==='session'?data:{sparkReadOnly:true}},headers:{'access-control-allow-origin':'*'}});});
 await ctx.route('https://boneshakersocialclub.org/**',r=>r.abort());await ctx.route('https://bsscvb-maker.github.io/**',r=>r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/member-login/#dashboard');
 const images=page.locator('.moto-dial .moto-role-emblem');
 async function verify(badge){
  await images.first().waitFor();assert.equal(await images.count(),2);
  const want=expected(badge);
  await page.waitForFunction(want=>[...document.querySelectorAll('.moto-role-emblem')].every(i=>i.getAttribute('href')===want),want);
  assert.deepEqual(await images.evaluateAll(els=>els.map(i=>i.getAttribute('href'))),[want,want]);
  assert.ok(await images.evaluateAll(els=>els.every(i=>{
   const b=i.getBBox(),svg=i.closest('svg'),pivot=svg.querySelector('.moto-needle circle');
   return b.x+b.width/2===120&&b.y+b.height<120&&b.y>50&&(!pivot||i.compareDocumentPosition(pivot)&Node.DOCUMENT_POSITION_FOLLOWING);
  })));
  assert.equal(await page.locator('.moto-dial .moto-needle').count(),2);
  assert.equal(await page.locator('.moto-dial .moto-scale').count(),11);
  assert.equal(await page.locator('.moto-dial .moto-lcd').count(),2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const loaded=await page.evaluate(async path=>{const i=new Image();i.src=path;await i.decode();return i.naturalWidth>0&&i.naturalHeight>0},want);assert.ok(loaded);
 }
 await verify('President');
 // Phone cockpit: presentation and drawer actions only; all data remains synthetic.
 if(options.viewport?.width<=760){
  const phoneLayout=()=>page.evaluate(()=>{
   const r=q=>document.querySelector(q).getBoundingClientRect();
   const a=r('.moto-attendance'),b=r('.moto-participation'),c=r('.moto-cluster'),h=r('.top');
   const banners=[...document.querySelectorAll('.cockpit-v3 > .member-profile-banner,.cockpit-v3 > .member-benefit-banner')];
   return {header:h.height,navRight:r('.portal-navigation').right,viewport:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,gaugesAligned:Math.abs(a.top-b.top)<2,earlyGauges:a.bottom<innerHeight,belowCluster:banners.length>0&&banners.every(e=>e.getBoundingClientRect().top>=c.bottom-1),logoutCount:document.querySelectorAll('#logout').length,logoutInMenu:!!document.querySelector('.side #logout')};
  });
  const check=async()=>{const m=await phoneLayout();assert.ok(m.header<=78&&m.navRight<=m.viewport+1&&!m.overflow,JSON.stringify(m));assert.ok(m.gaugesAligned&&m.earlyGauges&&m.belowCluster,JSON.stringify(m));assert.equal(m.logoutCount,1);assert.equal(m.logoutInMenu,true);};
  await check();
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await page.getByRole('dialog',{name:'Member menu'}).waitFor();
  assert.ok(await page.locator('#logout').isVisible());
  assert.ok(await page.locator('.side .actions a').isVisible());
  assert.equal(await page.locator('.main').evaluate(el=>el.inert),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('.main').evaluate(el=>el.inert),false);
  const originalSize=page.viewportSize();
  await page.setViewportSize({width:320,height:700});await check();
  await page.setViewportSize(originalSize);await check();
  console.log('PASS phone compact header, visible gauges, action priority, menu accessibility and 320px width');
 }else{
  assert.equal(await page.locator('.top #logout').count(),1);
  assert.equal(await page.locator('.side #logout').count(),0);
  assert.equal(await page.locator('.member-benefit-banner + .moto-cluster').count(),1);
  console.log('PASS desktop account controls and original dashboard ordering');
 }
 if(process.env.COCKPIT_SCREENSHOTS){fs.mkdirSync(process.env.COCKPIT_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/gauge-emblems-'+label+'.png',fullPage:true});}
 const initialCalls=calls;await page.locator('#dashboard-year').selectOption(String(year-1));await verify('President');assert.equal(calls,initialCalls);assert.match(await page.locator('.moto-dial.speed').getAttribute('aria-label'),/50%/);
 await page.locator('#dashboard-year').selectOption(String(year));assert.match(await page.locator('.moto-dial.speed').getAttribute('aria-label'),/75%/);
 const cases=[
  ['Vice President','Full','Vice-President'],['Treasurer','Full','Treasurer'],['Secretary','Full','Secretary'],['Director','Full','Director'],['Director; Road Captain','Lifer','Road-Captain'],['Tail Gunner','Full','Tail-Gunner'],['Good Will Ambassador','Full','Good-Will-Ambassador'],['','Charter Member','Charter-Member'],['','Lifer','Lifer'],['Sgt-at-Arms','Full','Sergeant-at-Arms'],['','General',''],['President','Prospect','']
 ];
 for(const [office,type,badge] of cases){
  data={...data,prospectAccess:type==='Prospect',profile:{...fixture.profile,currentOffice:office,membershipType:type,charterRecognition:''}};
  if(office==='Vice President'){await page.locator('#portal-refresh').click();}else await page.reload();
  await verify(badge);
 }
 assert.deepEqual(errors,[]);await ctx.close();console.log('PASS '+label+' all role emblems, attendance-year independence, geometry, decoding, and unchanged instrument structure');
}
(async()=>{const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{await run(browser,'desktop',{viewport:{width:1440,height:900}});await run(browser,'mobile',{...devices['iPhone 13'],defaultBrowserType:undefined});}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
