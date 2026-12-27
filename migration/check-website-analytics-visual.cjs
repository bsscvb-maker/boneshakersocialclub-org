const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const script=path.join(__dirname,'../docs/management/website-analytics.js');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 try{
  fs.mkdirSync('visual-results',{recursive:true});
  for(const width of [1440,768,390,320]){
   const page=await browser.newPage({viewport:{width,height:920},deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Local, synthetic fixture: no Google account, credentials or production services.
   await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px system-ui,sans-serif;background:#15171b}#detail{margin:12px}.detail-body{min-width:0}.task-grid{display:grid;grid-template-columns:minmax(0,1fr)}</style></head><body class="bssc-home-refresh"><header class="topbar" style="background:white;height:40px"><button class="portal-browser-button" style="background:white">Back</button></header><main id="detail" class="active"><div class="detail-shell"><div class="detail-body"><div id="adminCommandCenter"><div class="ac-top"><h2>Website Analytics</h2></div><div id="adminCenterBody" class="task-grid"></div></div></div></div></main></body></html>');
   await page.evaluate(()=>{
    window.accessToken='synthetic-preview-token';
    const row=(d,m)=>({dimensionValues:d.map(value=>({value})),metricValues:m.map(value=>({value:String(value)}))});
    window.fetch=async(url,options)=>{
     const req=JSON.parse(options.body);const keys=req.dimensions.map(d=>d.name);
     const data=url.endsWith(':runRealtimeReport')?{rows:[row(['16625008881'],[3,12,15,0])]}:!keys.length?{dimensionHeaders:[{name:'dateRange'}],rows:[row(['current'],[142,65,73,59,41,233,1,.68,48]),row(['previous'],[94,42,49,38,22,151,0,.51,39])]}:keys[0]==='pagePath'&&keys.length===1?{dimensionHeaders:[{name:'pagePath'},{name:'dateRange'}],rows:[row(['/','current'],[96,42]),row(['/events.html','current'],[46,23]),row(['/','previous'],[94,42])]}:keys.includes('linkDomain')?{rows:[row(['/','click','example.org'],[4])]}:keys[0]==='date'?{rows:[row(['20261225'],[142])]}:{rows:[row(['(direct) / (none)'],[5])]};
     return {ok:true,json:async()=>data};
    };
   });
   await page.addScriptTag({path:script});
   await page.evaluate(()=>window.BSSCWebsiteAnalytics.render(document.querySelector('#adminCenterBody')));
   await page.locator('[data-history-status]').filter({hasText:'Processed activity loaded'}).waitFor();
   assert.equal(await page.locator('.wa-gauge').count(),4);
   assert.equal(await page.locator('#adminCommandCenter>.ac-top').isVisible(),false);
   const chrome=await page.evaluate(()=>({bar:getComputedStyle(document.querySelector('.topbar')).backgroundImage,button:getComputedStyle(document.querySelector('.portal-browser-button')).backgroundImage}));
   assert.match(chrome.bar,/linear-gradient/);assert.match(chrome.button,/linear-gradient/);
   assert.deepEqual(await page.locator('.wa-gauge-value strong').allTextContents(),['3','12','15','0']);
   assert.equal(await page.locator('.wa-card').count(),9);
   assert.equal(await page.locator('[data-totals] .wa-card strong').first().textContent(),'142');
   assert.equal(await page.getByLabel(/^Date range/).inputValue(),'7');
   assert.equal(await page.locator('[data-pages] tr').count(),2);
   const layout=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,gauges:[...document.querySelectorAll('.wa-gauge')].map(g=>({g:g.getBoundingClientRect().toJSON(),v:g.querySelector('.wa-gauge-value').getBoundingClientRect().toJSON(),c:g.querySelector('.wa-gauge-value span').getBoundingClientRect().toJSON()})),dashboard:document.querySelector('.website-analytics').getBoundingClientRect().toJSON()}));
   assert.ok(layout.document<=layout.viewport+1,'Page overflows at '+width+'px: '+layout.document);
   for(const item of layout.gauges){assert.ok(item.g.left>=layout.dashboard.left&&item.g.right<=layout.dashboard.right+1);assert.ok(item.v.bottom<=item.g.bottom+1,'Gauge display clipped at '+width);assert.ok(item.c.right<=item.g.right+1);}
   if(width>=1000)assert.ok(layout.gauges.every(g=>Math.abs(g.g.top-layout.gauges[0].g.top)<2),'Desktop gauges are not in one row');
   if(width<=390)assert.ok(layout.gauges[2].g.top>layout.gauges[0].g.top,'Mobile gauges must wrap');
   await page.locator('summary[aria-label="Website Analytics information"]').click();
   assert.equal(await page.locator('.wa-info-content').isVisible(),true);
   const info=await page.locator('.wa-info-content').boundingBox();assert.ok(info.x>=-1&&info.x+info.width<=width+1,'Information panel overflows at '+width);
   await page.locator('summary[aria-label="Website Analytics information"]').click();
   await page.getByRole('button',{name:'Refresh report'}).click();
   await page.locator('[data-history-status]').filter({hasText:'Processed activity loaded'}).waitFor();
   assert.equal(await page.locator('[data-totals] .wa-card strong').first().textContent(),'142');
   await page.screenshot({path:'visual-results/website-analytics-'+width+'.png',fullPage:true});
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: Website Analytics dark gauges and history at 1440, 768, 390 and 320px; no overflow or clipped labels; refresh and information controls work.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
