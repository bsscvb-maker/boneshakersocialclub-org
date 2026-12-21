const {chromium}=require('playwright');
const assert=require('node:assert/strict');
require('node:fs').mkdirSync('visual-results',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext();
 await ctx.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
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
   assert.equal(await page.locator('.account-action').getAttribute('href'),'https://bsscvb-maker.github.io/bsscportal/');
   if(width===1920||width===390)await page.screenshot({path:'visual-results/admin-'+width+'.png',fullPage:true});
   console.log('PASS',width, 'no horizontal overflow; menu and administration handoff');
 }
 await page.setViewportSize({width:1920,height:950});await page.goto('http://127.0.0.1:8765/members.html');assert((await page.locator('.account-action').getAttribute('href')).startsWith('https://script.google.com/'));await page.screenshot({path:'visual-results/members-1920.png',fullPage:true});
 await page.goto('http://127.0.0.1:8765/index.html');await page.screenshot({path:'visual-results/home-1920.png'});
 console.log('PASS member handoff and homepage screenshot');
 for(const file of require('node:fs').readdirSync('docs').filter(file=>file.endsWith('.html'))){
   for(const width of [1920,390]){
     await page.setViewportSize({width,height:900});
     await page.goto('http://127.0.0.1:8765/'+file);
     await page.locator('.nav-ready').waitFor();
     const nav=await page.locator('.mn-inner').evaluate(node=>({scroll:node.scrollWidth,client:node.clientWidth}));
     assert(nav.scroll<=nav.client+1, file+' header overflows at '+width);
   }
 }
 console.log('PASS shared masthead on all 23 pages at desktop and mobile widths');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
