const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const release=JSON.parse(require('node:fs').readFileSync('docs/member-login/portal-release.json','utf8')).version;
const memberUrl='http://127.0.0.1:8765/member-login/?release='+release;
require('node:fs').mkdirSync('visual-results',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext();
 await ctx.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
 await ctx.route('https://www.gstatic.com/firebasejs/**',route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:route.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':'export const getAuth=()=>({currentUser:null});export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(_,cb)=>queueMicrotask(()=>cb(null));'}));
 const page=await ctx.newPage();
 const brandPage=await ctx.newPage();
 for(const portal of ['management','member-login']){
   await brandPage.goto(portal==='management'?'http://127.0.0.1:8765/management/?reauth=1':memberUrl);
   const logo=brandPage.locator(portal==='management'?'#authGate .or-full':'.login-fields .or-full');
   await logo.waitFor({timeout:10000});
   await logo.locator('img').evaluate(img=>img.decode());
   for(const width of [390,1440]){
     await brandPage.setViewportSize({width,height:844});
     const box=await logo.boundingBox();
     assert(box && box.width>=180 && box.x>=0 && box.x+box.width<=width && Math.abs(box.height-box.width)<2);
     if(portal==='management')assert.equal(await logo.locator('text').textContent(),'MANAGEMENT PORTAL');
     await logo.screenshot({path:'visual-results/'+portal+'-logo-'+width+'.png'});
     console.log('PASS',portal,'OneRoad logo',width);
   }
 }
 await brandPage.close();
 const sizes=[1920,1440,1280,1181,1180,768,390,320];
 for(const width of sizes){
   await page.setViewportSize({width,height:width>=768?950:844});await page.goto('http://127.0.0.1:8765/index.html');await page.locator('.nav-ready').waitFor();
   const metrics=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,nav:document.querySelector('.mn-inner').scrollWidth,header:document.querySelector('.mn-inner').clientWidth}));
   assert(metrics.page<=width+1,JSON.stringify({width,...metrics}));
   assert(metrics.nav<=metrics.header+1,JSON.stringify({width,...metrics}));
   if(width>1180){await page.locator('.mn-account summary').click();assert(await page.locator('.mn-account[open] a[href="admin.html"]').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.mn-account').getAttribute('open'),null)}
   else{await page.locator('.mn-toggle').click();await page.locator('.mn-account summary').click();assert(await page.locator('.mn-account[open] a[href="members.html"]').isVisible());await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(await page.locator('.mn-toggle').getAttribute('aria-expanded'),'false')}
   assert.equal(await page.locator('.mn-account a[href="admin.html"]').count(),1);
   if(width===1920||width===390)await page.screenshot({path:'visual-results/navigation-'+width+'.png',fullPage:true});
   console.log('PASS',width, 'no horizontal overflow; menu and administration handoff');
 }
 await page.setViewportSize({width:1920,height:950});await page.goto('http://127.0.0.1:8765/index.html');
 for(const route of ['admin.html','members.html']){
   await page.locator('.mn-account summary').click();
   const [portalTab]=await Promise.all([ctx.waitForEvent('page'),page.locator('.mn-account a[href="'+route+'"]').click()]);
   await portalTab.waitForURL(route==='members.html'?memberUrl:'http://127.0.0.1:8765/management/?reauth=1');
   assert.equal(page.url(),'http://127.0.0.1:8765/index.html');
   assert.equal(await portalTab.evaluate(()=>window.opener===null),true);
   if(route==='admin.html')await portalTab.locator('#googleSignIn').waitFor();
   else await portalTab.getByRole('heading',{name:'Member login'}).waitFor();
   await portalTab.close();
   if(await page.locator('.mn-account').getAttribute('open')!==null)await page.keyboard.press('Escape');
 }
 for(const width of [1920,390,320]){
   await page.setViewportSize({width,height:900});
   await page.goto('http://127.0.0.1:8765/admin.html');
   await page.waitForURL('http://127.0.0.1:8765/management/?reauth=1');
   await page.locator('#googleSignIn').waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'admin login overflows');
   await page.screenshot({path:'visual-results/admin-'+width+'.png'});
   await page.goto('http://127.0.0.1:8765/members.html');
   await page.waitForURL(memberUrl);
   await page.getByRole('heading',{name:'Member login'}).waitFor();
   assert(await page.getByRole('button',{name:'Sign in'}).isEnabled());
   assert.equal(await page.locator('.login-options').evaluate(el=>el.open),false);
   await page.getByText('Login options & help',{exact:true}).click();
   assert(await page.getByRole('button',{name:'Share an email address with another member?'}).isVisible());
   assert(await page.getByRole('button',{name:'Forgot username?'}).isVisible());
   assert(await page.getByRole('button',{name:'Forgot password?'}).isVisible());
   assert(await page.locator('.ignition-stage').isVisible());
   assert.equal(await page.locator('.ignition-stage').getAttribute('data-state'),'off');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'member login overflows');
   await page.screenshot({path:'visual-results/members-'+width+'.png',fullPage:true});
 }
 await page.goto('http://127.0.0.1:8765/index.html');await page.screenshot({path:'visual-results/home-1920.png'});
 console.log('PASS member handoff and homepage screenshot');
 for(const file of require('node:fs').readdirSync('docs').filter(file=>file.endsWith('.html')&&!['members.html','admin.html'].includes(file))){
   // The Search Console proof is deliberately plain text, not a navigable public page.
   if(file==='googlec2ef5eec7bfd3789.html'){
     assert.equal(require('node:fs').readFileSync('docs/'+file,'utf8').trim(),'google-site-verification: '+file);
     console.log('PASS exact Google Search Console ownership proof');
     continue;
   }
   for(const width of [1920,390]){
     await page.setViewportSize({width,height:900});
     await page.goto('http://127.0.0.1:8765/'+file);
     await page.locator('.nav-ready').waitFor();
     const nav=await page.locator('.mn-inner').evaluate(node=>({scroll:node.scrollWidth,client:node.clientWidth}));
     assert(nav.scroll<=nav.client+1, file+' header overflows at '+width);
     const pinned=await page.evaluate(async()=>{const nav=document.querySelector('#bssc-migration-nav');const max=document.documentElement.scrollHeight-innerHeight;const root=document.scrollingElement;const prev=root.style.scrollBehavior;root.style.scrollBehavior='auto';window.scrollTo(0,Math.max(0,Math.min(max,500)));await new Promise(requestAnimationFrame);const result={position:getComputedStyle(nav).position,top:nav.getBoundingClientRect().top,scroll:scrollY};root.style.scrollBehavior=prev;return result});
     assert.equal(pinned.position,'sticky',file+' header must be sticky');assert(Math.abs(pinned.top)<=1,file+' header moved while scrolling at '+width+': '+JSON.stringify(pinned));
     if(file==='contact.html'){assert.equal(await page.locator('.contact-alternate').count(),0);assert.equal(await page.locator('a[href="forms-live/contact.html"]').count(),1);}

     assert.equal(await page.locator('.mn-links > details > summary').filter({hasText:/^More$/}).count(),0,file+' obsolete More menu');
     assert.equal(await page.locator('.mn-links > a[href="contact.html"]').count(),1,file+' direct Contact link');
     const about=page.locator('.mn-links > details').filter({has:page.locator('summary').filter({hasText:/^About$/})});
     assert.equal(await about.locator('a[href="gallery.html"]').count(),1,file+' Gallery in About');
     if(width===390)await page.locator('.mn-toggle').click();
     await about.locator('summary').click();
     assert(await about.locator('a[href="gallery.html"]').isVisible());
     const menu=await about.locator('div').evaluate(el=>({scroll:el.scrollHeight,client:el.clientHeight}));
     assert(menu.scroll<=menu.client+1,file+' About dropdown has internal overflow');
     await page.keyboard.press('Escape');
   }
 }
 console.log('PASS shared masthead on all public pages at desktop and mobile widths');
 const comparePages=['about','bike-night','bikes-for-tykes','code-of-conduct','contact','events','gallery','guest-waiver','history','impact','index','join','leadership','marketplace','request-event-support','request-funding','ride-partners','signature-rides','sponsors','volunteer'];
 for(const name of comparePages){
   await page.goto('http://127.0.0.1:8765/'+name+'.html');
   assert.equal(await page.locator('#bssc-legacy-social').count(),1,name+' social footer');
   assert.equal(await page.locator('#bssc-legacy-social a[aria-label="Facebook Social Link"]').getAttribute('href'),'https://www.facebook.com/boneshakers.sc');
   assert.equal(await page.locator('#bssc-legacy-social a[aria-label="Instagram Social Link"]').getAttribute('href'),'https://www.instagram.com/boneshakerssc/');
 }
 for(const width of [1920,390,320]){
   await page.setViewportSize({width,height:900});
   for(const name of ['join','marketplace','about','guest-waiver','request-event-support','request-funding','events']){
     await page.goto('http://127.0.0.1:8765/'+name+'.html');
     const target={join:'.bssc-join-phases',marketplace:'.bssc-market-preview',about:'.bssc-about-donation','guest-waiver':'.preview-service','request-event-support':'.preview-service','request-funding':'.preview-service',events:'#preview-events-title'}[name];
     const box=await page.locator(target).evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,scroll:el.scrollWidth,client:el.clientWidth}));
     assert(box.left>=-1&&box.right<=width+1&&box.scroll<=box.client+1,JSON.stringify({name,width,...box}));
     if(name==='join'){
       assert.equal(await page.locator('.phase-step').count(),6);
       const columns=await page.locator('.phase-steps').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
       assert.equal(columns,width>980?3:1);
       assert.equal(await page.locator('.preview-service a').getAttribute('href'),'contact.html');
     }
     if(name==='marketplace'){
       assert.equal(await page.locator('.market-category-card').count(),4);
       assert.equal(await page.locator('.market-shop-action').getAttribute('href'),'/marketplace-preview/?category=All%20Gear');
       assert.equal(await page.locator('.market-category-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),width>520?2:1);
       for(const a of await page.locator('.market-category-card').all())assert((await a.getAttribute('href')).startsWith('/marketplace-preview/?category='));
     }
     if(name==='about'){
       assert.equal(await page.locator('.mission-payments img').count(),5);
       assert.equal(await page.locator('.mission-donate').getAttribute('href'),'https://www.paypal.com/donate/?hosted_button_id=M8DNYNXEF5CSW');
     }
     if(width!==320)await page.screenshot({path:'visual-results/parity-'+name+'-'+width+'.png'});
   }
 }
 console.log('PASS 20 social footers; seven edited page layouts at 1920, 390 and 320; existing application, checkout and donation destinations');
 for(const width of [1920,390,320]){
   await page.setViewportSize({width,height:900});
   await page.goto('http://127.0.0.1:8765/bft-donation-thank-you.html');
   const card=page.locator('.thank-you');
   const rect=await card.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,scroll:el.scrollWidth,client:el.clientWidth}));
   assert(rect.left>=0&&rect.right<=width+1&&rect.scroll<=rect.client+1,JSON.stringify({width,...rect}));
   assert.equal(await card.locator('form').count(),0);
   assert.equal(await card.locator('a').first().getAttribute('href'),'forms-live/contact.html');
   assert.equal(await card.locator('a').last().getAttribute('href'),'index.html');
   assert(await card.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0));
   await page.screenshot({path:'visual-results/thank-you-'+width+'.png',fullPage:true});
 }
 console.log('PASS thank-you layout and fallback at desktop and mobile widths; no receipt submitted');

 // Weather-specific browser regression: all public locations, a fixed event clock,
 // synthetic NWS responses, and a hard block on every external network request.
 const weatherCtx=await browser.newContext();
 const weatherRequests=[];
 let weatherNow=Date.parse('2027-01-03T15:00:00Z');
 await weatherCtx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 await weatherCtx.route('https://api.weather.gov/**',r=>{
   const request=r.request(),url=new URL(request.url());weatherRequests.push(url.pathname);
   assert.equal(request.method(),'GET');assert.equal(request.headers().authorization,undefined);
   const start=Math.floor(weatherNow/3600000)*3600000;
   const periods=Array.from({length:168},(_,i)=>({startTime:new Date(start+i*3600000).toISOString(),endTime:new Date(start+(i+1)*3600000).toISOString(),temperature:65,temperatureUnit:'F',shortForecast:'Partly Cloudy',windSpeed:'8 mph',probabilityOfPrecipitation:{value:20},isDaytime:true}));
   let body;
   if(url.pathname.startsWith('/points/'))body={properties:{forecast:'https://api.weather.gov/gridpoints/AKQ/50,60/forecast',forecastHourly:'https://api.weather.gov/gridpoints/AKQ/50,60/forecast/hourly'}};
   else if(url.pathname.includes('/alerts'))body={features:[]};
   else if(url.pathname.includes('/observations/'))body={properties:{timestamp:new Date(weatherNow).toISOString(),temperature:{value:65,unitCode:'wmoUnit:degF'},textDescription:'Partly Cloudy'}};
   else body={properties:{periods}};
   return r.fulfill({json:body,headers:{'access-control-allow-origin':'*'}});
 });
 const wp=await weatherCtx.newPage();
 async function checkIconRow(widget,width){
   await widget.scrollIntoViewIfNeeded();
   const rect=await widget.evaluate(el=>{
     const sr=el.shadowRoot,actions=[...sr.querySelectorAll('.weather-actions a')];
     return {pageWidth:innerWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,buttons:actions.map(a=>{const r=a.getBoundingClientRect();return {label:a.getAttribute('aria-label'),title:a.title,href:a.href,text:a.textContent.trim(),icon:a.querySelectorAll('svg').length,x:r.x,y:r.y,w:r.width,h:r.height};})};
   });
   assert.equal(rect.buttons.length,3);
   assert.deepEqual(rect.buttons.map(b=>b.label),['Live Radar','Live Traffic','Full Forecast']);
   assert.deepEqual(rect.buttons.map(b=>b.href),['https://radar.weather.gov/','https://511.vdot.virginia.gov/','https://forecast.weather.gov/MapClick.php?lat=36.85&lon=-75.98']);
   assert(rect.left>=-1&&rect.right<=width+1,JSON.stringify(rect));
   for(const b of rect.buttons){assert(b.w>=44&&b.h>=44&&b.icon===1&&!b.text&&b.title===b.label,JSON.stringify(b));assert(b.x>=rect.left&&b.x+b.w<=rect.right+1,JSON.stringify(b));assert.equal(b.y,rect.buttons[0].y);}
   assert.equal(await wp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 }
 async function checkEventWeather(selector,expected,when){
   const widget=wp.locator(selector);
   await widget.scrollIntoViewIfNeeded();await widget.getByText(expected).waitFor();
   const bounds=await widget.evaluate(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,viewport:innerWidth,text:el.shadowRoot.querySelector('.event-weather-strip').innerText}));
   assert(bounds.left>=-1&&bounds.right<=bounds.viewport+1&&bounds.h<=100,JSON.stringify(bounds));
   assert.match(bounds.text,when);return bounds.text;
 }
 for(const width of [1920,390,320]){
   await wp.setViewportSize({width,height:900});
   weatherNow=Date.parse('2027-01-03T15:00:00Z');await wp.clock.setFixedTime(new Date(weatherNow));
   await wp.goto('http://127.0.0.1:8765/index.html');
   const widget=wp.locator('bssc-ride-weather');await checkIconRow(widget,width);
   await widget.getByText('65°F',{exact:true}).waitFor();
   await widget.screenshot({path:'visual-results/weather-home-'+width+'.png'});
   await checkEventWeather('bssc-event-weather[data-date="2027-01-05"]',/65°F/,/6:30 PM ET/);
   assert.equal(await wp.locator('[data-bssc-events] article.tile').count(),3);
   await checkEventWeather('bssc-event-weather[data-date="2027-02-02"]',/Available within 7 days/,/6:30 PM ET/);
   await wp.goto('http://127.0.0.1:8765/events.html');
   await checkEventWeather('bssc-event-weather[data-date="2027-01-05"]',/65°F/,/6:30 PM ET/);
   await checkEventWeather('bssc-event-weather[data-date="2027-04-20"]',/Available within 7 days/,/7:00 PM ET/);
   weatherNow=Date.parse('2027-04-18T15:00:00Z');await wp.clock.setFixedTime(new Date(weatherNow));
   await wp.goto('http://127.0.0.1:8765/bike-night.html');
   await checkEventWeather('#bn-event-weather',/65°F/,/7:00 PM ET/);
   assert.equal(await wp.locator('#bn-event-weather').getAttribute('data-date'),'2027-04-20');
   assert.equal(await wp.locator('#bn-event-weather').getAttribute('data-end'),'210000');
   await wp.locator('#bn-event-weather').screenshot({path:'visual-results/weather-bike-'+width+'.png'});
   console.log('PASS weather icons, event-date forecasts, and compact layouts at '+width+'px');
 }
 assert(weatherRequests.includes('/points/36.7595,-76.0091'));
 await weatherCtx.close();
 await require('./check-commerce-lookup.cjs')(browser);
 await require('./check-sponsor-entry.cjs')(browser);
 await require('./check-storage-pictures.cjs')(browser);
 for(const file of ['membership-totals11','sponsorship-summary12','oneroad-2027-counts']){
   require('node:child_process').execFileSync(process.execPath,['tests/'+file+'.cjs'],{stdio:'inherit'});
 }
 const phone={newPage:()=>browser.newPage({...require('playwright').devices['Pixel 5'],isMobile:true,hasTouch:true})};
 await require('./check-commerce-lookup.cjs')(phone);
 await require('./check-sponsor-entry.cjs')(phone);
 await require('./check-storage-pictures.cjs')(phone);
 console.log('PASS Android emulation only: Commerce, Sponsorships, Storage');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
