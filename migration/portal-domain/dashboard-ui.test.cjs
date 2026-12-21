// Synthetic browser regression. Never sends a real password or retrieves a club roster.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const docs=path.resolve(__dirname,'../../docs');
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const snapshot={role:'member',profile:{firstName:'Example',lastName:'Rider',year:2026,membershipType:'Regular',classification:'Rider',yearsOfMembership:'4',codeOfConduct:'Yes',waiver:'Signed',dues:'Paid'},renewal:{year:2027,status:'Paid',deadline:'2026-11-03'},contactDetails:{roadName:'Demo',email:'example@example.invalid',phone:'555-0100',memberSince:'2022',city:'Example',state:'VA',zip:'00000'},attendanceSummary:{year:2026,count:4,matchedEventCount:3,tier:'Example tier',events:[{title:'General meeting',date:'2026-12-01'},{title:'Bike night',date:'2026-11-15'},{title:'Volunteer event',date:'2026-02-15'}]},resources:[],announcements:[]};
const sendJSON=(route,value)=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,GET,OPTIONS','access-control-allow-headers':'content-type'},body:JSON.stringify(value)});
async function noOverflow(page){
  const dims=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));
  assert.ok(dims.content<=dims.viewport+1,JSON.stringify(dims));
}
test('responsive member sign-in and attendance-first dashboard, synthetic credentials only',async()=>{
  const server=http.createServer(async(req,res)=>{
    try{
      let pathname=new URL(req.url,'http://localhost').pathname;
      if(pathname==='/member-login'||pathname==='/members')pathname+='/';
      if(pathname.endsWith('/'))pathname+='index.html';
      const filename=path.resolve(docs,'.'+pathname);
      if(!filename.startsWith(docs+path.sep))throw Error('bad path');
      const body=await fs.readFile(filename);
      res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream'});
      res.end(body);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox'],headless:true});
    for(const width of [1440,768,390,320]){
      const page=await browser.newPage({viewport:{width,height:900}});
      let authCalls=0,relayCalls=0,profileCalls=0,errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/api/member/config',route=>sendJSON(route,{mode:'pilot',apiKey:'synthetic_public_key_00001'}));
      await page.route('https://identitytoolkit.googleapis.com/**',async route=>{
        if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type'}});
        authCalls++;assert.deepEqual(route.request().postDataJSON(),{email:'example@example.invalid',password:'example-password',returnSecureToken:true});
        await sendJSON(route,{idToken:'synthetic.test.signature',expiresIn:'3600'});
      });
      await page.route('**/api/member/session',async route=>{
        relayCalls++;assert.deepEqual(route.request().postDataJSON(),{idToken:'synthetic.test.signature'});
        await sendJSON(route,{...snapshot,profileRequestsEnabled:width>320,editableFields:['city','phone']});
      });
      await page.route('**/api/member/profile',async route=>{
        profileCalls++;assert.deepEqual(route.request().postDataJSON(),{idToken:'synthetic.test.signature',changes:{city:'Fictional changed city'}});
        await sendJSON(route,{id:'synthetic-request',status:'Pending review'});
      });
      await page.route('https://boneshakerssocialclub.org/**',async route=>{
        const pathname=new URL(route.request().url()).pathname;
        const filename=path.resolve(docs,'.'+pathname);
        if(!filename.startsWith(docs+path.sep))return route.abort();
        try{await route.fulfill({status:200,contentType:mime[path.extname(filename)],body:await fs.readFile(filename)});}catch{await route.abort();}
      });
      await page.goto(origin+'/member-login');
      await page.getByRole('button',{name:'Sign in',exact:true}).waitFor({state:'visible'});
      await page.waitForFunction(()=>!document.querySelector('#sign-in').disabled);
      await page.getByRole('img',{name:'BoneShakers Social Club'}).waitFor();
      await page.getByRole('img',{name:'Bikes for Tykes'}).waitFor();
      await noOverflow(page);
      const card=await page.locator('.login-card').boundingBox();
      assert.ok(card.width<=561&&card.width>=Math.min(width-40,550));
      if(process.env.SCREEN_DIR&&[1440,390].includes(width))await page.screenshot({path:process.env.SCREEN_DIR+'/login-'+width+'.png',fullPage:true});
      await page.getByLabel('Email address').fill('example@example.invalid');
      await page.getByLabel('Password',{exact:true}).fill('example-password');
      await page.getByRole('button',{name:'Show password'}).click();
      assert.equal(await page.locator('#password').getAttribute('type'),'text');
      await page.getByRole('button',{name:'Hide password'}).click();
      assert.equal(await page.locator('#password').getAttribute('type'),'password');
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
      await page.getByRole('heading',{name:'My attendance',exact:true}).waitFor();
      assert.equal(new URL(page.url()).pathname,'/members');
      assert.equal(authCalls,1);assert.equal(relayCalls,1);
      assert.equal(await page.locator('.mh-attendance-number').textContent(),'4');
      assert.equal(await page.locator('.mh-month').count(),12);
      assert.equal(await page.locator('.mh-mini-card').count(),1);
      assert.equal(await page.getByRole('button',{name:'Dashboard menu'}).isVisible(),width<=900);
      assert.equal(await page.getByRole('heading',{name:'Digital membership card',exact:true}).count(),1);
      await noOverflow(page);
      if(process.env.SCREEN_DIR&&[1440,390].includes(width))await page.screenshot({path:process.env.SCREEN_DIR+'/dashboard-'+width+'.png',fullPage:true});
      const toolbar=page.getByRole('navigation',{name:'Page navigation'});
      const back=toolbar.getByRole('button',{name:'Back',exact:true}),forward=toolbar.getByRole('button',{name:'Forward',exact:true}),home=toolbar.getByRole('button',{name:'Home',exact:true}),refresh=toolbar.getByRole('button',{name:'Refresh',exact:true});
      assert.equal(await back.isDisabled(),true);assert.equal(await forward.isDisabled(),true);assert.equal(await home.isDisabled(),true);
      await page.getByRole('button',{name:'View full attendance history'}).click();
      await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      await back.click();await page.getByRole('heading',{name:'My attendance',exact:true}).waitFor();
      await forward.click();await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      await page.evaluate(()=>history.back());await page.getByRole('heading',{name:'My attendance',exact:true}).waitFor();
      await page.evaluate(()=>history.forward());await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      await refresh.click();await page.waitForFunction(()=>!document.querySelector('[data-travel=refresh]').disabled);
      assert.equal(relayCalls,2);await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      assert.equal(await page.evaluate(()=>JSON.stringify(history.state).includes('synthetic.test.signature')),false);
      await home.click();await page.getByRole('heading',{name:'My attendance',exact:true}).waitFor();
      await back.click();await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      await forward.click();await page.getByRole('heading',{name:'My attendance',exact:true}).waitFor();
      await back.click();await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      
      await page.getByRole('heading',{name:'Recorded events'}).waitFor();
      assert.equal(await page.locator('.mh-event').count(),3);
      if(width<=900){await page.getByRole('button',{name:'Dashboard menu'}).click();await page.getByRole('button',{name:'Close dashboard menu',exact:true}).waitFor();}
      await page.getByRole('button',{name:'Membership Card',exact:true}).click();
      await page.getByRole('heading',{name:'Digital Membership Card',exact:true}).waitFor();
      await page.getByRole('button',{name:'View my profile'}).click();
      await page.getByRole('heading',{name:'My Profile',exact:true}).waitFor();
      const submitRequest=page.getByRole('button',{name:'Submit changes for approval'});
      if(width>320){
        assert.equal(await submitRequest.isDisabled(),false);
        assert.equal(await page.getByLabel('Roster email').getAttribute('readonly'),'');
        await page.locator('input[name=city]').fill('Fictional changed city');
        await submitRequest.click();
        await page.getByText('Your request has been submitted for web administrator review. Your official profile has not changed.').waitFor();
        assert.equal(profileCalls,1);
        assert.equal(await page.locator('input[name=city]').inputValue(),'Example');
        assert.equal(await submitRequest.isDisabled(),true);
      }else{
        assert.equal(await submitRequest.isDisabled(),true);
        assert.equal(profileCalls,0);
      }
      await page.getByRole('button',{name:'Sign out'}).click();
      await page.getByRole('heading',{name:'Welcome, BoneShaker.'}).waitFor();
      assert.equal(await page.locator('#password').inputValue(),'');
      assert.equal(await page.locator('#member-dashboard').textContent(),'');
      assert.equal(new URL(page.url()).pathname,'/member-login');
      await page.evaluate(()=>new Promise(resolve=>{window.addEventListener('popstate',resolve,{once:true});history.back();}));
      await page.getByRole('heading',{name:'Welcome, BoneShaker.'}).waitFor();
      assert.equal(await page.locator('#member-dashboard').textContent(),'');
      assert.equal(new URL(page.url()).pathname,'/member-login');
      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const width of [1440,390,320]){
      const page=await browser.newPage({viewport:{width,height:900}});
      await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      await page.goto(origin+'/index.html');
      const controls=page.getByRole('group',{name:'Page navigation'});await controls.waitFor();
      const goBack=controls.getByRole('button',{name:'Back',exact:true}),goForward=controls.getByRole('button',{name:'Forward',exact:true}),goHome=controls.getByRole('button',{name:'Home',exact:true}),refreshPublic=controls.getByRole('button',{name:'Refresh',exact:true});
      await noOverflow(page);
      if(width<=1180)await page.getByRole('button',{name:'Open menu'}).click();
      await page.locator('#bssc-migration-nav .mn-links > a[href="contact.html"]').click();
      await page.waitForURL('**/contact.html');await controls.waitFor();await noOverflow(page);
      await goBack.click();await page.waitForURL('**/index.html');await controls.waitFor();
      await goForward.click();await page.waitForURL('**/contact.html');await controls.waitFor();
      await refreshPublic.click();await page.waitForLoadState('domcontentloaded');await controls.waitFor();
      assert.equal(new URL(page.url()).pathname,'/contact.html');
      await goHome.click();await page.waitForURL('**/index.html');await controls.waitFor();
      await page.close();
    }
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
