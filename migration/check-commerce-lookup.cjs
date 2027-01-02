// Local-only fixtures. Exercise the actual search markup and client without a live account.
module.exports=async function checkCommerce(browser){
 const fs=require('node:fs'),assert=require('node:assert/strict');
 for(const width of [1440,390,360]){
  const page=await browser.newPage({viewport:{width,height:850}});
  await page.route('**/*',r=>r.abort());
  for(const ship of [false,true]){
   const html=fs.readFileSync('docs/management/'+(ship?'shipments':'index')+'.html','utf8');
   const start=html.indexOf('<section class="commerce-lookup"');
   assert(start>0);
   const panel=html.slice(start,html.indexOf('</section>',start)+10);
   await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">'+panel);
   await page.addScriptTag({path:'docs/management/commerce-lookup.js'});
   await page.evaluate(ship=>{
    window.testMode='first';window.requests=[];
    window.mountCommerceLookup(document.querySelector('.commerce-lookup'),{ship,session:()=>1,request:async q=>{
     window.requests.push(q);
     if(window.testMode==='denied')throw Error('Access denied');
     const row=ship?['PKG00001','Package','UPS','Current','City','']:['01/01/2026','A','A Rider','<b>Shirt</b>','$5','Paid'];
     if(q.revision==='r1'&&window.testMode==='first')return {lookup10:true,revision:'r1',unchanged:true};
     if(window.testMode==='new')return {lookup10:true,revision:'r2',rows:[row,row]};
     return {lookup10:true,revision:'r1',rows:[row]};
    }});
   },ship);
   if(!ship){await page.selectOption('select','personYear');await page.fill('[name=year]','2026')}
   await page.fill('[name=selection]',ship?'PKG00001':'A Rider');
   const go=async text=>{await page.click('[type=submit]');await page.waitForFunction(t=>document.querySelector('[role=status]').textContent.includes(t),text,{timeout:3000})};
   await go('1 match');await go('1 match');
   const q=await page.evaluate(()=>window.requests[1]);assert.equal(q.kind,ship?'shipment':'personYear');assert.equal(q.revision,'r1');
   if(!ship){assert.equal(q.year,'2026');assert.equal(await page.locator('dl b').count(),0);}
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.evaluate(()=>window.testMode='new');await go('2 matches');assert.equal(await page.locator('dl').count(),2);
   await page.evaluate(()=>window.testMode='denied');await go('unavailable');assert.equal(await page.locator('dl').count(),0);
  }
  await page.close();console.log('PASS Commerce search, updates, repeat and revoked access '+width);
 }
};
