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
 const sizes=[1920,1440,1280,1181,1180,768,390,320];
 for(const width of sizes){
   await page.setViewportSize({width,height:width>=768?950:844});await page.goto('http://127.0.0.1:8765/admin.html');await page.locator('.nav-ready').waitFor();
   const metrics=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,nav:document.querySelector('.mn-inner').scrollWidth,header:document.querySelector('.mn-inner').clientWidth,photo:document.querySelector('.account-image').getBoundingClientRect().toJSON(),copy:document.querySelector('.account-main').getBoundingClientRect().toJSON()}));
   assert(metrics.page<=width+1,JSON.stringify({width,...metrics}));
   assert(metrics.nav<=metrics.header+1,JSON.stringify({width,...metrics}));
   if(width>980)assert(metrics.copy.x<metrics.photo.x);else assert(metrics.photo.y<metrics.copy.y);
   if(width>1180){await page.locator('.mn-account summary').click();assert(await page.locator('.mn-account[open] a[href="admin.html"]').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.mn-account').getAttribute('open'),null)}
   else{await page.locator('.mn-toggle').click();await page.locator('.mn-account summary').click();assert(await page.locator('.mn-account[open] a[href="members.html"]').isVisible());await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(await page.locator('.mn-toggle').getAttribute('aria-expanded'),'false')}
   assert.equal(await page.locator('.account-action').getAttribute('href'),'/management/?reauth=1');
   if(width===1920||width===390)await page.screenshot({path:'visual-results/admin-'+width+'.png',fullPage:true});
   console.log('PASS',width, 'no horizontal overflow; menu and administration handoff');
 }
 await page.setViewportSize({width:1920,height:950});await page.goto('http://127.0.0.1:8765/index.html');
 for(const route of ['admin.html','members.html']){
   await page.locator('.mn-account summary').click();
   const [portalTab]=await Promise.all([ctx.waitForEvent('page'),page.locator('.mn-account a[href="'+route+'"]').click()]);
   await portalTab.waitForURL(route==='members.html'?memberUrl:'http://127.0.0.1:8765/'+route);
   assert.equal(page.url(),'http://127.0.0.1:8765/index.html');
   assert.equal(await portalTab.evaluate(()=>window.opener===null),true);
   if(route==='admin.html')assert.notEqual(await portalTab.locator('.account-action').getAttribute('target'),'_blank');
   else await portalTab.getByRole('heading',{name:'Member login'}).waitFor();
   await portalTab.close();
   if(await page.locator('.mn-account').getAttribute('open')!==null)await page.keyboard.press('Escape');
 }
 for(const width of [1920,390,320]){
   await page.setViewportSize({width,height:900});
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
 for(const file of require('node:fs').readdirSync('docs').filter(file=>file.endsWith('.html')&&file!=='members.html')){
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
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
