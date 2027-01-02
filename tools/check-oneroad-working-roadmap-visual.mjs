import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=new URL('../docs/management/',import.meta.url);
const files=new Map(await Promise.all(['oneroad-working-roadmap.mjs','oneroad-roadmap-snapshot.mjs'].map(async s=>['/'+s,await fs.readFile(new URL(s,base),'utf8')])));
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Isolated OneRoad 2.0 fixture</title><style>body{background:#090c10;color:#eef1f6;font-family:system-ui;margin:0;padding:12px}main{width:100%;max-width:1300px;margin:auto}#adminCommandCenter{min-width:0;background:#131820;border:1px solid #343944;border-radius:14px;padding:10px;box-sizing:border-box}#adminCommandCenter h2{font-size:25px;margin:0}.mock-usage{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.mock-usage div{display:grid;place-items:center;width:110px;height:110px;border-radius:50%;border:7px solid #465767;box-sizing:border-box;text-align:center;font-size:12px;color:#b7c2d0}</style></head><body><main><div id="adminCommandCenter"><h2>BSSC ONERoad 2.0</h2><div id="root"></div></div></main><script type="module">import {renderRoadmap} from "/oneroad-working-roadmap.mjs";const gauges=renderRoadmap(document.getElementById("root"));gauges.innerHTML=\'<div class="mock-usage"><div>Reads<br>Fixture</div><div>Writes<br>Fixture</div><div>Storage<br>Fixture</div></div>\';</script></body></html>';
const browser=await chromium.launch({headless:true});
try{
 await fs.mkdir('visual-results',{recursive:true});
 for(const [name,options] of [['desktop',{viewport:{width:1440,height:1000}}],['iphone',devices['iPhone 13']],['android',devices['Pixel 7']]]){
  const context=await browser.newContext(options),page=await context.newPage(),unexpected=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='https://oneroad-fixture.test'){unexpected.push(url.origin);return route.abort()}
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture});
   if(files.has(url.pathname))return route.fulfill({contentType:'text/javascript',body:files.get(url.pathname)});
   if(url.pathname==='/favicon.ico')return route.fulfill({status:204,body:''});
   unexpected.push(url.pathname);return route.abort();
  });
  await page.goto('https://oneroad-fixture.test/');
  await page.locator('.or2-hero').waitFor();
  assert.equal(await page.locator('.or2-module').count(),10);
  assert.equal(await page.locator('.or2-event').count(),17);
  assert.equal(await page.locator('.or2-task').count(),34);
  await page.getByRole('button',{name:'Review remaining tasks'}).click();
  assert.equal(await page.locator('.or2-task').count(),26);
  await page.getByRole('button',{name:'Review Administration tasks'}).click();
  assert.equal(await page.locator('.or2-task').count(),5);
  await page.locator('[data-or2-search]').fill('');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  assert.equal(overflow,false,name+' horizontal overflow');
  await page.locator('.or2-module summary').first().click();
  assert.equal(await page.locator('.or2-module[open]').count(),1);
  assert.equal(await page.getByText('One initial Firebase load when opened',{exact:true}).isVisible(),true);
  await page.locator('[data-or2-search]').fill('iPhone');
  assert.equal(await page.locator('.or2-task').count(),1);
  await page.locator('[data-or2-status]').selectOption('Implemented');
  assert.equal(await page.locator('.or2-task').count(),0);
  await page.locator('[data-or2-status]').selectOption('all');
  await page.locator('[data-or2-search]').fill('');
  await page.locator('.or2-module summary').first().click();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:'visual-results/oneroad2-'+name+'.png',fullPage:true});
  assert.deepEqual(errors,[],name+' page errors');
  assert.deepEqual(unexpected,[],name+' unexpected external request');
  await context.close();
  console.log('PASS '+name+' viewport: isolated dashboard, module drilldown, search and status filter; zero external requests');
 }
}finally{await browser.close()}
