const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const base = 'http://127.0.0.1:8765';
    for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
      const page = await browser.newPage({viewport});
      const unexpected = [], handoffs = [];
      const gateway = "https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbydPLdX5A9LO_7IPUmNm3mrEPqBLxGZa0gYw4qVUX_wXKK0cNRsvwk_ZvHBBm53yfGXxA/exec";
      await page.context().route('**/*', route => {
        const r=route.request(), u=r.url();
        if(u.startsWith(base+'/')&&r.method()==='GET') return route.continue();
        // Intercept the only explicit owner-only test handoff; no real backend request is made.
        if(u===gateway&&r.method()==='POST'){handoffs.push(Object.fromEntries(new URLSearchParams(r.postData())));return route.fulfill({status:200,contentType:'text/html',body:'<h1>Isolated owner test verifier</h1>'});}
        if(r.resourceType()==='image')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"/>'});
        unexpected.push({method:r.method(),type:r.resourceType()});return route.abort();
      });
      await page.goto(base+'/marketplace-preview/');
      assert.equal(await page.locator('.category-card').count(),4);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,nofollow,noarchive');
      assert.equal(await page.locator('form').count(),0);
      const data=await page.locator('#catalog-data').evaluate(e=>JSON.parse(e.textContent));
      assert.equal(data.length,24);
      assert.equal(new Set(data.map(p=>p.sku)).size,24);
      const variantCount=data.reduce((n,p)=>n+Object.values(p.sizes).reduce((m,s)=>m+s.colors.length,0),0);
      assert.equal(variantCount,284);
      assert.equal(data.filter(p=>p.orderable).length,17);
      for(const p of data){assert.match(p.image,/^\/assets\/marketplace\/products\/[a-z0-9-]+\.(?:png|jpe?g|webp|svg)$/);assert(fs.statSync(path.join(process.cwd(),'docs',p.image)).size>0,'Missing local product artwork '+p.sku);}
      const colorArtwork=data.flatMap(p=>Object.entries(p.colorImages||{}).map(([color,src])=>({sku:p.sku,color,src})));
      assert.equal(colorArtwork.length,41);assert.equal(new Set(colorArtwork.map(x=>x.src)).size,41);
      for(const item of colorArtwork){assert.match(item.src,/^\/assets\/marketplace\/products\/[a-z0-9-]+\.(?:png|jpe?g|webp|svg)$/);assert(fs.statSync(path.join(process.cwd(),'docs',item.src)).size>0,'Missing color artwork '+item.sku+' '+item.color);}
      const campaigns=await page.locator('.category-card img').evaluateAll(imgs=>imgs.map(x=>x.getAttribute('src')));assert.equal(campaigns.length,4);for(const src of campaigns){assert.match(src,/^\/assets\/marketplace\/campaign-[a-z-]+\.webp$/);assert(fs.statSync(path.join(process.cwd(),'docs',src)).size>0,'Missing local campaign artwork');}
      for(const p of data)for(const s of Object.values(p.sizes))assert.equal(s.cents>0,p.orderable);
      await page.getByRole('button',{name:'Shop All Gear',exact:true}).first().click();
      assert.equal(await page.locator('#products .product').count(),24);
      assert.equal(await page.locator('#products .add:disabled').count(),7);
      assert.equal(await page.locator('#products .unpriced').count(),7);
      const blocked=page.locator('[data-sku="visor"]');
      assert.equal(await blocked.locator('.add').isDisabled(),true);
      assert.match(await blocked.locator('.price').innerText(),/price pending/i);
      for(const item of colorArtwork){
        const product=page.locator('[data-sku="'+item.sku+'"]');
        const swatch=product.locator('.color-swatch[data-color="'+item.color+'"]');
        await swatch.click();
        assert.equal(await swatch.getAttribute('aria-pressed'),'true');
        assert.equal(await product.locator('img').getAttribute('src'),item.src);
        assert.equal(await product.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0;}),true);
      }
      assert.equal(await blocked.locator('.add').isDisabled(),true,'Unpriced visor must remain unavailable after color selection');
      const pin=page.locator('[data-sku="big-lick-pin"]');
      assert.equal(await pin.locator('.price').innerText(),'$20.00');
      await pin.locator('.add').click();
      assert.equal(await page.locator('#cart-count').innerText(),'1');
      await page.locator('#open-cart').click();
      assert.equal(await page.locator('#base-amount').innerText(),'$20.00');
      assert.equal(await page.locator('#adjust-amount').innerText(),'$0.60');
      assert.equal(await page.locator('#subtotal-amount').innerText(),'$20.60');
      assert.equal(await page.locator('#tax-amount').innerText(),'$1.24');
      assert.equal(await page.locator('#total-amount').innerText(),'$21.84');
      assert.equal(await page.getByRole('button',{name:'Checkout disabled in preview'}).isDisabled(),true);
      const [popup]=await Promise.all([page.context().waitForEvent('page'),page.getByRole('button',{name:'Owner-only checkout verification',exact:true}).click()]);
      await popup.waitForLoadState('domcontentloaded');
      assert.equal(handoffs.length,1);
      const handoff=handoffs[0];assert.deepEqual(Object.keys(handoff).sort(),['action','cart','requestId','source']);
      assert.equal(handoff.action,'open_checkout');assert.equal(handoff.source,'org');
      assert.match(handoff.requestId,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      assert.deepEqual(JSON.parse(handoff.cart),[{sku:'big-lick-pin',size:'OS',color:'',qty:1}]);
      await popup.close();
      await page.getByRole('button',{name:/Remove BSSC Lapel Pin/}).click();
      assert.equal(await page.locator('#cart-count').innerText(),'0');
      assert.equal(await page.getByRole('button',{name:'Owner-only checkout verification',exact:true}).isDisabled(),true);
      await page.locator('#close-cart').click();
      await page.locator('#category-filters').getByRole('button',{name:'Apparel',exact:true}).click();
      assert.equal(await page.locator('#products .product').count(),8);
      const tee=page.locator('[data-sku="mens-short-sleeve"]');
      await tee.getByLabel("Men's Short Sleeve T-Shirt size").selectOption("2XL");
      assert.equal(await tee.locator('.price').innerText(),'$30.00');
      await tee.getByRole("button",{name:"Red",exact:true}).click();
      await tee.getByLabel("Men's Short Sleeve T-Shirt quantity").fill("2");
      await tee.locator('.add').click();
      await tee.locator('.add').click();
      assert.equal(await page.locator('#cart-count').innerText(),'4');
      await page.locator('#open-cart').click();
      assert.equal(await page.locator('.cart-line').count(),1);
      assert.equal(await page.locator('#base-amount').innerText(),'$120.00');
      await page.locator('#clear-cart').click();
      assert.equal(await page.locator('#cart-count').innerText(),'0');
      await page.locator('#close-cart').click();
      await page.locator('#category-filters').getByRole('button',{name:'Headwear',exact:true}).click();
      assert.equal(await page.locator('#products .product').count(),4);
      await page.locator('#category-filters').getByRole('button',{name:'Drinkware & Coozies',exact:true}).click();
      assert.equal(await page.locator('#products .product').count(),3);
      await page.locator('#category-filters').getByRole('button',{name:'Accessories & Collectibles',exact:true}).click();
      assert.equal(await page.locator('#products .product').count(),9);
      await page.locator('#all-categories').click();
      assert.equal(await page.locator('#category-view').isVisible(),true);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
      assert.equal(overflow,false,'Marketplace page must fit '+viewport.width+'px');
      assert.deepEqual(unexpected,[],'Unexpected outgoing request');
      await page.close();
      console.log('PASS: '+viewport.width+'px — 24 products, 284 variants, 7 disabled, quote/tax, cart replay, filters, 41 color artworks, local artwork, isolated owner-only handoff and no real outbound submissions');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
