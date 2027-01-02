function mockBylawsPdf(){return fs.readFileSync('docs/management/assets/governance/bylaws.pdf').toString('base64');}
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('./check-member-usage-analytics.cjs');
const url='http://127.0.0.1:8765/member-login/';
const currentYear=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date()));
const fixture={
 sparkReadOnly:true,role:'member',
 profile:{firstName:'Preview',lastName:'Member',roadName:'IRON RIDER',year:currentYear,status:'Active',membershipType:'Full',memberSince:'2019-01-01',completedMembershipYears:7,dues:'Paid'},
 attendance:[{year:currentYear-1,metrics:{eligibleEvents:12,attended:6,missed:2,unrecorded:4,recordedEvents:8,recordedPercentage:75,clubAverage:55}},{year:currentYear,metrics:{eligibleEvents:54,attended:43,missed:10,unrecorded:1,recordedEvents:53,recordedPercentage:81.1,clubAverage:65}}],
 clubEvents:{events:[{date:'2027-01-01',title:'Sample ride',location:'Sample venue'},{date:'2027-01-02',title:'Sample meeting'}]},
 training:{status:'Completed',totalSections:7,passedSections:7,completedAt:'2026-11-23T13:29:16Z',issuedAt:'2026-11-23T14:00:00Z',certificateId:'BSSC-SYNTHETIC-CERT'},
 announcements:[],communications:[]
};
async function run(browser,label,options,missing=false){
 const ctx=await browser.newContext(options);
 // Local fixture only: disposable key, distinct nonces and a 1px test image.
 const {randomBytes,createCipheriv}=require('node:crypto');
 const key=randomBytes(32);
 const pixel=Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==','base64');
 await ctx.route(/\/member-login\/resources\/(vest|club-shield|vest-back)-v1\.dat(?:\?.*)?$/,r=>{
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  const bytes=Buffer.concat([iv,cipher.update(pixel),cipher.final(),cipher.getAuthTag()]);
  return r.fulfill({contentType:'text/plain',body:bytes.toString('base64')});
 });
 const mock=missing?{...fixture,profile:{...fixture.profile,status:'Inactive',roadName:'',completedMembershipYears:null},attendance:[],clubEvents:null,training:null}:fixture;
 const authModule=`const user={uid:'synthetic',email:'synthetic@example.invalid',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};let listener;export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>{listener=cb;queueMicrotask(()=>cb(a.currentUser));};export const signOut=async a=>{a.currentUser=null;queueMicrotask(()=>listener(null));};export const signInWithEmailAndPassword=async a=>{a.currentUser=user;queueMicrotask(()=>listener(user));return {user};};`;
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 let calls=0,deny=false,hold=false,stall=false,relaySends=0,preferenceSaves=0,contactShared=true;
 await ctx.route('https://script.google.com/**',async r=>{const body=r.request().postDataJSON();assert.ok(['session','financialHistory','duesHistory','patchDiagram','memberDirectory','communityImpact','memberBylaws','electionInfo','memberRelayDirectory','relayPreferences','sendMemberRelay'].includes(body.operation));assert.equal(body.idToken,'synthetic-token');if(body.operation==='memberBylaws')return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,document:{mimeType:'application/pdf',base64:mockBylawsPdf()}}},headers:{'access-control-allow-origin':'*'}});if(body.operation==='electionInfo')return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,election:{latest:{term:2027,closed:'2026-12-01',directors:['Synthetic Director','Another Director'],status:'Voting closed'},next:{nomination:'2027-11-02',election:'2027-12-07',status:'Upcoming'},ballotOpen:false}}},headers:{'access-control-allow-origin':'*'}});if(body.operation==='memberRelayDirectory'){assert.equal(body.firstName,'Preview');assert.equal(body.lastName,'Member');return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,contact:contactShared?{email:'synthetic@example.invalid'}:{}}},headers:{'access-control-allow-origin':'*'}});}if(body.operation==='relayPreferences'){if(typeof body.shareEmail==='boolean'){assert.equal(body.shareEmail,false);assert.equal(body.sharePhone,true);preferenceSaves++;}return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,preferences:{shareEmail:body.shareEmail??true,sharePhone:body.sharePhone??false}}},headers:{'access-control-allow-origin':'*'}});}if(body.operation==='sendMemberRelay'){assert.equal(body.confirmation,true);assert.equal(body.recipientId,'a'.repeat(43));assert.equal(body.subject,'Test subject');assert.equal(body.message,'Test message');relaySends++;return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,sent:true}},headers:{'access-control-allow-origin':'*'}});}if(body.operation==='patchDiagram')return r.fulfill({json:{ok:true,data:{patchDiagram:{mimeType:'application/pdf',base64:Buffer.from('%PDF-1.4\n\xFF\xD8\xFF\xD9\n%%EOF','latin1').toString('base64')}}},headers:{'access-control-allow-origin':'*'}});if(body.operation==='memberDirectory')return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,year:currentYear,members:[{firstName:'Preview',lastName:'Member',roadName:'IRON RIDER',membershipType:'General'}]}},headers:{'access-control-allow-origin':'*'}});if(body.operation==='communityImpact')return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,communityImpact:{cashOnHand:100,generalFund:50,bikesForTykes:50,lifetimeImpact:1000,year2025:500,yearRaised:500,bftRaised:123,bftCosts:12,bftNet:111,fundraisingGoal:200,asOf:'2026-12-22'}}},headers:{'access-control-allow-origin':'*'}});if(['financialHistory','duesHistory'].includes(body.operation))return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,financialHistory:{currency:'USD',payments:[],donations:[],merchandise:[]}}},headers:{'access-control-allow-origin':'*'}});calls++;if(stall)return r.abort('timedout');if(hold)await new Promise(resolve=>setTimeout(resolve,700));return r.fulfill({json:deny?{ok:false}:{ok:true,data:{...mock,clubArtV1:key.toString('base64')}},headers:{'access-control-allow-origin':'*'}});});
 await ctx.route('https://boneshakersocialclub.org/**',r=>r.abort());await ctx.route('**/forms-live/**',r=>r.fulfill({contentType:'text/html',body:'<html><body><form><label>Example field <input></label></form></body></html>'}));
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'#profile');
 await page.locator('.cockpit-v3').waitFor().catch(async e=>{console.error('Synthetic dashboard state:',await page.locator('#app').innerText(),'page errors:',errors);throw e;});
 assert.ok(calls>0);assert.equal(new URL(page.url()).hash,'#dashboard');assert.equal(await page.getByRole('button',{name:'Announcements',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Private Gallery',exact:true}).count(),0);
 const settle=async()=>{
   for(const dial of await page.locator('.moto-dial:has(.moto-needle)').all()){
     await dial.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     await page.waitForFunction(el=>el.closest('.moto-instrument').style.getPropertyValue('--moto-sweep')==='2500ms',await dial.elementHandle(),{timeout:5000});
   }
   await page.waitForFunction(()=>!document.querySelector('[data-moto-state="running"]'),null,{timeout:8000});
 };
 await page.locator('.cockpit-v3 .or-mini img').evaluate(img=>img.decode());
 if(!missing){
  // Each visible instrument animates independently. Its accessible result is immediate.

  assert.equal(await page.locator('.moto-dial.speed').getAttribute('aria-label'),'ATTENDANCE: 81.1%');

 }
 await settle();
 assert.equal(await page.locator('.moto-instrument').count(),3);
 assert.equal(await page.locator('.moto-status').textContent(),missing?'INACTIVE':'ACTIVE');
 assert.equal(await page.locator('.moto-dial.speed .dial-number').textContent(),missing?'N/A':'81.1%');
 assert.equal(await page.locator('.moto-dial.tach .dial-number').textContent(),missing?'N/A':'43');
 assert.equal(await page.locator('.moto-mark.achieved').count(),missing?0:2);
 assert.ok(await page.locator('.moto-events li').count()>=1);assert.ok((await page.locator('.moto-events').innerText()).includes('General Meeting')||await page.locator('.moto-events li').count()===3);
 assert.equal(await page.locator('.moto-needle').count(),missing?0:2);
 assert.ok(!(await page.locator('.cockpit-v3').innerText()).match(/Member Command Center|Unrecorded|Quick access|Annual recorded attendance|Mission schedule|Member systems/i));
 if(!missing){
  assert.equal(await page.locator('.moto-road').innerText(),'IRON RIDER');
  assert.deepEqual(await page.locator('.moto-attendance .moto-readouts .moto-roll').allTextContents(),['65%','53']);
  assert.deepEqual(await page.locator('.moto-participation .moto-readouts .moto-roll').allTextContents(),['43','10']);
  assert.equal(await page.locator('#dashboard-year').inputValue(),String(currentYear));
  if(options.viewport?.width>=1200){const r=await page.locator('.moto-instrument').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().x));assert.ok(r[0]<r[1]&&r[1]<r[2]);}
  assert.equal(await page.locator('.odo-digits .moto-roll').textContent(),'07');
  await page.locator('#dashboard-year').selectOption(String(currentYear-1));
  await settle();
  assert.equal(await page.locator('.moto-dial.speed .dial-number').textContent(),'75%');
  assert.deepEqual(await page.locator('.moto-attendance .moto-readouts .moto-roll').allTextContents(),['55%','8']);
  assert.deepEqual(await page.locator('.moto-participation .moto-readouts .moto-roll').allTextContents(),['6','2']);
  await page.locator('#dashboard-year').selectOption(String(currentYear));
  await settle();
  assert.equal(await page.locator('[data-moto-state="running"]').count(),0);assert.equal(await page.locator('#member-motion').count(),0);
 }else{assert.equal(await page.locator('.moto-road').count(),0);assert.match(await page.locator('.moto-unavailable').innerText(),/No verified attendance records/);}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
 if(options.viewport?.width<=760){
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await page.getByRole('dialog',{name:'Member menu'}).waitFor();
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('.main').evaluate(el=>el.inert),true);
  for(const summary of await page.locator('#member-side .member-nav-group > summary').all()){await summary.click();}
  assert.ok(await page.locator('#member-side').evaluate(el=>{const r=el.getBoundingClientRect();return Math.abs(r.top)<2&&r.height<=innerHeight+2;}),'Drawer must fit viewport');
  assert.equal(await page.locator('#member-side').evaluate(el=>getComputedStyle(el).overflowY),'auto');
  await page.getByRole('button',{name:'Close menu',exact:true}).click();
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('.main').evaluate(el=>el.inert),false);
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'false');
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await page.locator('.menu-backdrop').click({position:{x:options.viewport.width-8,y:Math.min(200,options.viewport.height-10)}});
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'false');
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  if(process.env.COCKPIT_SCREENSHOTS){fs.mkdirSync(process.env.COCKPIT_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'-menu.png',animations:'disabled'});}
  const membershipGroup=page.locator('#member-side summary').filter({hasText:'My Membership'});if(!await membershipGroup.evaluate(el=>el.parentElement.open))await membershipGroup.click();
  await page.locator('#member-side').getByRole('button',{name:'My Profile',exact:true}).click();
  await page.getByRole('heading',{name:'My Profile',exact:true}).waitFor();
  assert.equal(await page.locator('.toggle').getAttribute('aria-expanded'),'false');
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await page.getByRole('button',{name:'Dashboard',exact:true}).click();
  await page.locator('.cockpit-v3').waitFor();await settle();assert.equal(await page.locator('[data-moto-state="running"]').count(),0);
 } else {assert.equal(await page.locator('.toggle').isVisible(),false);assert.equal(await page.locator('#member-side').isVisible(),true);}

 if(process.env.COCKPIT_SCREENSHOTS){fs.mkdirSync(process.env.COCKPIT_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'.png',fullPage:true,animations:'disabled'});}
 await page.evaluate(()=>location.hash='profile');
 await page.getByRole('heading',{name:'My Profile',exact:true}).waitFor();
 const preview=page.locator('.profile-card-preview'),dialog=page.locator('#mx-card-dialog');
 const openCard=page.getByRole('button',{name:'Enlarge membership card'});
 assert.equal(await page.locator('[data-route="card"]').count(),0);
 assert.match(await preview.locator('.credential-name').innerText(),/Preview Member/);
 assert.equal(await preview.locator('.credential-road .road-patch').count(),missing?0:1);
 assert.match(await preview.locator('.credential-top .mx-status').innerText(),missing?/INACTIVE/i:/ACTIVE/i);
 assert.ok(await preview.locator('.credential-emblem img').evaluate(img=>img.complete&&img.naturalWidth>0),'Crest image decoded');
 assert.ok(await page.evaluate(()=>{const a=document.querySelector('.profile-member-identity').getBoundingClientRect(),b=document.querySelector('.profile-card-preview').getBoundingClientRect();return b.width>0&&b.right<=innerWidth+1&&document.documentElement.scrollWidth<=innerWidth+1&&(innerWidth>1000?b.left>=a.right-1:b.top>=a.bottom-1); }),'Profile card fits responsive banner');
 if(process.env.COCKPIT_SCREENSHOTS)await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'-profile-card.png',fullPage:true,animations:'disabled'});
 await preview.locator('.credential-card').click({position:{x:25,y:25},force:true});
 await dialog.waitFor();
 assert.match(await dialog.locator('.credential-name').innerText(),/Preview Member/);
 assert.equal(await dialog.locator('.credential-card').count(),1);
 assert.ok(await dialog.evaluate(e=>{const r=e.getBoundingClientRect(),p=e.querySelector('.credential-card').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&p.width>0&&p.right<=r.right+1&&p.left>=r.left-1;}),'Full-size credential fits viewport');
 assert.equal(await dialog.locator('.credential-name').innerText(),await preview.locator('.credential-name').innerText());
 if(process.env.COCKPIT_SCREENSHOTS)await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'-credential.png',animations:'disabled'});
 await dialog.locator('#mx-card-flip').click();await dialog.locator('.credential-back').waitFor();assert.match(await dialog.locator('.credential-detail-grid').innerText(),/Preview Member/);
 if(process.env.COCKPIT_SCREENSHOTS)await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'-credential-back.png',animations:'disabled'});
 await dialog.locator('#mx-card-flip').click();await dialog.locator('.credential-name').waitFor();
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await openCard.evaluate(el=>el===document.activeElement),true);
 await openCard.click();await dialog.waitFor();await page.getByRole('button',{name:'Close membership card'}).click();await dialog.waitFor({state:'hidden'});
 assert.equal(await page.locator('#profile-form').count(),1);
 await page.evaluate(()=>location.hash='card');await dialog.waitFor();assert.equal(new URL(page.url()).hash,'#profile');
 await page.getByRole('button',{name:'Close membership card'}).click();await dialog.waitFor({state:'hidden'});
 await page.evaluate(()=>location.hash='dashboard');await page.locator('.cockpit-v3').waitFor();await settle();assert.equal(await page.locator('[data-moto-state="running"]').count(),0);
 await page.locator('.moto-training-button').click();
 await page.getByRole('heading',{name:'Foundations Training',exact:true}).waitFor();
 if(!missing){const overflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
 await page.getByRole('button',{name:'Download certificate PDF'}).waitFor();assert.match(await page.locator('.official-certificate').innerText(),/BSSC-SYNTHETIC-CERT/);
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download certificate PDF'}).click();const downloaded=await downloadPromise;assert.match(downloaded.suggestedFilename(),/BSSC-Foundations-Certificate.*\.pdf/);const file=await downloaded.path();assert.equal(fs.readFileSync(file).subarray(0,5).toString(),'%PDF-');await overflow();
 await page.evaluate(()=>location.hash='documents/bylaws');await page.getByRole('searchbox',{name:'Search bylaws'}).waitFor();assert.equal(await page.locator('#bylaws-viewer select option').count(),12);await page.locator('#bylaws-viewer .bylaws-article').first().waitFor();assert.equal(await page.locator('iframe[title="Official BSSC bylaws"]').count(),0);assert.equal(await page.getByRole('link',{name:'Download bylaws PDF'}).count(),0);await overflow();
 await page.evaluate(()=>location.hash='forms');await page.locator('.member-form-grid').getByRole('button',{name:/^Guest waiver\b/i}).click();assert.equal(await page.locator('.member-form-frame').getAttribute('src'),'/forms-live/guest-waiver.html');await page.getByRole('button',{name:'Close form'}).click();assert.equal(await page.locator('.member-form-frame').count(),0);await overflow();
 await page.evaluate(()=>location.hash='voting');await page.getByRole('heading',{name:'2027 Board election results'}).waitFor();assert.match(await page.locator('#election-results').innerText(),/Synthetic Director/);assert.match(await page.locator('#election-results').innerText(),/No online ballot is open/);await overflow();
 await page.evaluate(()=>location.hash='recognition');await page.getByRole('heading',{name:'Member Recognition'}).waitFor();assert.equal(await page.locator('.recognition-grid .earned').count(),2);await overflow();
 await page.evaluate(()=>location.hash='settings');await page.getByRole('button',{name:'Save preferences',exact:true}).waitFor();await page.locator('#share-email').uncheck();await page.locator('#share-phone').check();await page.getByRole('button',{name:'Save preferences',exact:true}).click();await page.getByText('Saved.',{exact:true}).waitFor();assert.equal(preferenceSaves,1);await overflow();
 // Analytics privacy controls live only under Account & Support, not in the footer.
 assert.equal(await page.locator('#bssc-analytics-preferences').count(),0);
 if(options.viewport?.width<=760)await page.getByRole('button',{name:'Menu',exact:true}).click();
 const accountGroup=page.locator('#member-side summary').filter({hasText:'Account & Support'});
 if(!await accountGroup.evaluate(el=>el.parentElement.open))await accountGroup.click();
 await page.locator('#member-side').getByRole('button',{name:'Privacy Settings',exact:true}).click();
 await page.getByRole('heading',{name:'Privacy Settings',exact:true}).waitFor();
 const analytics=page.locator('#usage-analytics-mount');
 await analytics.getByRole('button',{name:'Allow usage analytics'}).waitFor();
 assert.equal(await page.locator('#bssc-analytics-preferences').count(),1);
 assert.match(await analytics.locator('[role=status]').innerText(),/is off/);
 await analytics.getByRole('button',{name:'Allow usage analytics'}).click();
 assert.equal(await analytics.getByRole('button',{name:'Allow usage analytics'}).getAttribute('aria-pressed'),'true');
 await overflow();
 if(process.env.COCKPIT_SCREENSHOTS)await page.screenshot({path:process.env.COCKPIT_SCREENSHOTS+'/'+label+'-privacy-settings.png',animations:'disabled'});
 await page.evaluate(()=>location.hash='dashboard');await page.locator('.cockpit-v3').waitFor();assert.equal(await page.locator('#bssc-analytics-preferences').count(),0);
 await page.evaluate(()=>location.hash='privacy-settings');await analytics.getByRole('button',{name:'Keep analytics off'}).waitFor();assert.match(await analytics.locator('[role=status]').innerText(),/allowed/);
 await analytics.getByRole('button',{name:'Keep analytics off'}).click();assert.match(await analytics.locator('[role=status]').innerText(),/is off/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('bssc-member-analytics-consent-v1')),'no');
 await page.evaluate(()=>location.hash='dashboard');await page.locator('.cockpit-v3').waitFor();assert.equal(await page.locator('#bssc-analytics-preferences').count(),0);
 await page.evaluate(()=>location.hash='privacy-settings');await analytics.getByRole('button',{name:'Keep analytics off'}).waitFor();assert.match(await analytics.locator('[role=status]').innerText(),/is off/);await overflow();
 await page.evaluate(()=>location.hash='standards');await page.locator('#patch-diagram img').first().waitFor();const artwork=await page.locator('#patch-diagram img').evaluateAll(items=>items.map(i=>i.src.startsWith('blob:')&&i.complete&&i.naturalWidth>0));assert.deepEqual(artwork,[true,true,true]);assert.equal(await page.locator('iframe.patch-document').count(),0);assert.equal(await page.getByRole('link',{name:'Download PDF'}).count(),0);
 await page.evaluate(()=>location.hash='directory');await page.getByRole('searchbox',{name:'Search members'}).waitFor();assert.match(await page.locator('#directory-results').innerText(),/IRON RIDER/);await page.getByRole('button',{name:'View Preview Member profile'}).click();await page.getByRole('button',{name:'Open email draft'}).waitFor();assert.match(await page.locator('#member-contact-body').innerText(),/synthetic@example\.invalid/);await page.locator('#member-contact-form input[name=subject]').fill('Test subject');await page.locator('#member-contact-form textarea').fill('Test message');contactShared=false;await page.getByRole('button',{name:'Open email draft'}).click();await page.getByText('This member has not shared their contact information.',{exact:true}).waitFor();assert.equal(relaySends,0);await overflow();
 await page.evaluate(()=>location.hash='impact');await page.getByRole('heading',{name:'Cash on hand'}).waitFor();assert.match(await page.locator('#community-impact-results').innerText(),/\$100\.00/);}
 await page.evaluate(()=>location.hash='attendance');
 await page.getByRole('heading',{name:'My Attendance',exact:true}).waitFor();
 if(!missing&&label==='desktop'){
  const signInFrom=async hash=>{if(hash)await page.evaluate(value=>location.hash=value,hash);await page.locator('#member-email').fill('synthetic@example.invalid');await page.locator('#member-password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.cockpit-v3').waitFor({timeout:30000});assert.equal(new URL(page.url()).hash,'#dashboard');};
  await page.locator('#logout').click();await page.getByRole('heading',{name:'Member login'}).waitFor();assert.equal(new URL(page.url()).hash,'');await signInFrom('profile');
  await page.evaluate(()=>location.hash='attendance');await page.getByRole('heading',{name:'My Attendance',exact:true}).waitFor();await page.evaluate(()=>sessionStorage.setItem('bssc-member-idle-v1',JSON.stringify({uid:'synthetic',time:Date.now()-61*60*1000})));await page.reload();await page.getByText('You were signed out after 60 minutes of inactivity. Please sign in again.',{exact:true}).waitFor();assert.equal(new URL(page.url()).hash,'');// The expired session has already cleared the URL. Reauthenticate from that login screen.
  await signInFrom();
  await page.evaluate(()=>location.hash='attendance');await page.getByRole('heading',{name:'My Attendance',exact:true}).waitFor();console.log('PASS fresh authenticated visit, sign-out, inactivity timeout, and re-login all land on Dashboard');
 }
 if(!missing){
  // Tab focus alone must not force a read. Advance past the policy interval for each access check.
  const baseline=await page.evaluate(()=>Date.now());
  await page.clock.setFixedTime(new Date(baseline+61000));
  hold=true;const before=calls;
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(150);
  assert.equal(await page.getByRole('heading',{name:'My Attendance',exact:true}).count(),1);
  await page.waitForTimeout(850);assert.ok(calls>before);
  if(label==='desktop'){stall=true;hold=false;}else{deny=true;hold=false;}
  await page.clock.setFixedTime(new Date(baseline+122000));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await page.getByRole('heading',{name:'Membership check'}).waitFor({timeout:15000});
  assert.equal(await page.locator('.app-shell').count(),0);
 }
 assert.deepEqual(errors,[]);
 await ctx.close();console.log('PASS '+label);
}
(async()=>{
 const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 await run(browser,'desktop',{viewport:{width:1440,height:900}});
 await run(browser,'iphone',{...devices['iPhone 13'],defaultBrowserType:undefined});
 await run(browser,'desktop-reduced-default-on',{viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await run(browser,'small-phone-reduced-always-on',{viewport:{width:320,height:700},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await run(browser,'missing-records',{viewport:{width:375,height:812}},true);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});