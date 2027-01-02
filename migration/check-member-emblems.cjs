const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin=process.env.BSSC_TEST_ORIGIN||'http://127.0.0.1:8765';
const year=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date()));
const roster=[
 {firstName:'Officer',lastName:'Charter',currentOffice:'President',charterRecognition:'Charter Member',membershipType:'Full',memberSince:'2005-01-01'},
 {firstName:'Lifetime',lastName:'Rider',membershipType:'Lifer'},
 {firstName:'Founding',lastName:'Rider',membershipType:'Charter Member'},
 {firstName:'Ordinary',lastName:'Rider',membershipType:'General'},
 {firstName:'Past',lastName:'Officer',pastService:[{role:'President',year:2017}],membershipType:'General',memberSince:'2010-04-02'},
 {firstName:'Road',lastName:'Leader',currentOffice:'Director; Road Captain',membershipType:'Lifer'},
 {firstName:'Sergeant',lastName:'Rider',currentOffice:'Sgt-at-Arms',membershipType:'Full'}
];
const profile={...roster[0],year,status:'Active',roadName:'IRON RIDER',memberSince:'2005-01-01',completedMembershipYears:21,dues:'Paid'};
const fixture={sparkReadOnly:true,role:'member',profile,attendance:[],clubEvents:{events:[]},training:null,announcements:[],communications:[]};
const authModule=`const user={uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
async function decoded(locator){
 const count=await locator.count();assert.ok(count,'Expected at least one emblem');
 for(let n=0;n<count;n++){
  const img=locator.nth(n);await img.waitFor({state:'visible'});await img.scrollIntoViewIfNeeded();
  await img.evaluate(async i=>{
   if(!i.complete){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Image load timed out: '+i.src)),10000);i.addEventListener('load',()=>{clearTimeout(timer);resolve()},{once:true});i.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('Image failed: '+i.src))},{once:true});});}
   if(!i.naturalWidth)throw new Error('Image not decoded: '+i.src);
   await i.decode();
  });
 }
}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page horizontally overflows');}
async function run(browser,label,opts,limited=false){
 const ctx=await browser.newContext(opts);
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 await ctx.route('https://script.google.com/**',r=>{const request=r.request().postDataJSON();assert.equal(request.idToken,'synthetic-token');let data=fixture;
 if(request.operation==='memberDirectory')data={year,members:limited?roster.map(({firstName,lastName})=>({firstName,lastName})):roster};
 else if(request.operation==='session'&&limited)data={...fixture,prospectAccess:true,profile:{...profile,membershipType:'Prospect',currentOffice:'',charterRecognition:''}};
 else if(request.operation==='memberRelayDirectory')data={contact:{allow:false}};
 else if(request.operation==='financialHistory'||request.operation==='duesHistory')data={financialHistory:{currency:'USD',payments:[],donations:[],merchandise:[]}};
 else if(request.operation!=='session')data={};
 return r.fulfill({json:{ok:true,data:{...data,sparkReadOnly:true}},headers:{'access-control-allow-origin':'*'}});
 });
 await ctx.route('https://boneshakersocialclub.org/**',r=>r.abort());
 await ctx.route('https://bsscvb-maker.github.io/**',r=>r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/member-login/#dashboard');await page.locator('.cockpit-v3').waitFor();
 await page.evaluate(()=>location.hash='directory');
 await page.getByRole('heading',{name:'Member Directory',exact:true}).waitFor();
 await page.locator('.member-directory-grid').first().waitFor();
 assert.equal(await page.locator('#member-directory-sort').count(),0,'No sorting dropdown');
 assert.equal(await page.locator('.member-directory-grid .member-bft-logo').count(),0,'No Bikes for Tykes logos on directory cards');
 const cards=page.locator('.member-directory-grid .member-card-body');assert.equal(await cards.count(),roster.length);
 assert.ok(await cards.evaluateAll(items=>items.every(body=>{
  const id=body.querySelector('.member-card-identity').getBoundingClientRect(), logos=body.querySelector('.member-card-logos').getBoundingClientRect(), crest=body.querySelector('.member-card-logos > img').getBoundingClientRect(), box=body.getBoundingClientRect();
  return crest.width>=40 && crest.right<=box.right+1 && crest.left>=id.right-1 && Math.abs(logos.top-id.top)<=2 && crest.top<=id.top+2;
 })), 'Each crest sits at upper right, separate from identity');
 if(!limited){
  const sections=await page.locator('.member-directory-section > h2').allTextContents();
  const hierarchy=['Board of Directors','Charter Members','Past Presidents','Lifers','Members','Prospects'];
  assert.deepEqual(sections,[...sections].sort((a,b)=>hierarchy.indexOf(a)-hierarchy.indexOf(b)));
  await page.locator('#directory-search').fill('Lifetime Rider');assert.equal(await page.locator('[data-member-card]').count(),1);
  await page.locator('#directory-search').fill('');assert.equal(await page.locator('[data-member-card]').count(),roster.length);
 }

 if(limited){
 assert.equal(await page.locator('.member-role-crest,.member-recognition-crest,.member-card-tenure,.member-past-service').count(),0);assert.equal(await page.locator('[data-member-card]').count(),0);await fits(page);
 }else{
 const card=n=>page.getByRole('button',{name:'View '+n+' profile'});
 assert.equal(await card('Officer Charter').locator('.member-card-tenure').innerText(),'Member since 2005');
 assert.match(await card('Past Officer').locator('.member-past-service').innerText(),/Past President · 2017/);
 assert.equal(await card('Ordinary Rider').locator('.member-card-tenure').count(),0);

 for(const [name,badge] of [['Officer Charter','President'],['Lifetime Rider','Lifer'],['Founding Rider','Charter-Member'],['Road Leader','Road-Captain'],['Sergeant Rider','Sergeant-at-Arms']]){
 assert.match(await card(name).locator('.member-role-crest').getAttribute('src'),new RegExp('BSSC-'+badge+'\\.webp'));
 }
 assert.equal(await card('Ordinary Rider').locator('.member-role-crest').count(),0);
 assert.equal(await card('Past Officer').locator('.member-role-crest').count(),0);
 await decoded(card('Officer Charter').locator('img[alt="Charter Member emblem"]'));
 await decoded(card('Road Leader').locator('img[alt="Lifer emblem"]'));
 await decoded(page.locator('.member-directory-grid .member-role-crest'));await fits(page);
 await card('Officer Charter').click();await page.getByRole('heading',{name:'Officer Charter'}).waitFor();await decoded(page.locator('.member-profile-banner img[alt="President emblem"]'));await decoded(page.locator('.member-profile-banner img[alt="Charter Member emblem"]'));await fits(page);
 await page.evaluate(()=>location.hash='profile');await page.getByRole('heading',{name:'My Profile',exact:true}).waitFor();await decoded(page.locator('.profile-member-identity img[alt="President emblem"]'));await decoded(page.locator('.profile-member-identity img[alt="Charter Member emblem"]'));await decoded(page.locator('.profile-card-preview .credential-emblem img[alt="President emblem"]'));await fits(page);
 await page.getByRole('button',{name:'Enlarge membership card'}).click();await decoded(page.locator('#mx-card-dialog .credential-emblem img[alt="President emblem"]'));await page.keyboard.press('Escape');
 await page.evaluate(()=>location.hash='recognition');await page.getByRole('heading',{name:'Member Recognition',exact:true}).waitFor();await decoded(page.locator('.member-earned-emblems img'));assert.equal(await page.locator('.member-earned-emblems img').count(),2);await fits(page);
 await page.evaluate(()=>location.hash='leadership');await page.locator('.leader-grid').first().waitFor();await decoded(page.locator('.leader-role-crest'));await fits(page);
 }
 assert.deepEqual(errors,[]);
 // Public pages use existing published role labels only, not private roster calls.
 for(const [path,sel,total] of [['leadership.html','.public-role-emblem',11],['history.html','.legacy-recognition-emblems img',2]]){
 await page.goto(origin+'/'+path);assert.equal(await page.locator(sel).count(),total);await decoded(page.locator(sel));await fits(page);
 if(path==='leadership.html'){
   const badges=await page.locator(sel).evaluateAll(images=>images.map(i=>i.src.split('/').pop()).sort());
   assert.deepEqual(badges,['Director','Director','Director','Good-Will-Ambassador','President','Sergeant-at-Arms','Road-Captain','Secretary','Tail-Gunner','Treasurer','Vice-President'].map(role=>'BSSC-'+role+'.webp').sort());
   for(const name of ['David Reed','Toni Biffle','Austin Reiter','To be announced'])assert(await page.getByRole('heading',{name,exact:true}).first().isVisible(),name);
 }
 }
 await ctx.close();console.log('PASS',label);
}
(async()=>{const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 await run(browser,'desktop',{viewport:{width:1440,height:900}});await run(browser,'mobile',{...devices['iPhone 13'],defaultBrowserType:undefined});await run(browser,'prospect mobile',{viewport:{width:375,height:812},isMobile:true,hasTouch:true},true);
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
