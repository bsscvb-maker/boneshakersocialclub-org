const {chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict');
const base='http://127.0.0.1:8765/member-login/';
async function checkAntiqueRule(){const {antiqueAgeQualified:q}=await import('../../docs/member-login/garage.mjs');assert.equal(q(1976,2026),true);assert.equal(q('2000',2026),true);assert.equal(q(2001,2026),true);assert.equal(q(2002,2026),false);assert.equal(q(2002,2027),true);assert.equal(q(2023,2026),false);for(const invalid of ['',null,undefined,76,'unknown',2000.5,3000])assert.equal(q(invalid,2026),false);}
async function run(browser,options){
 const c=await browser.newContext(options);let enabled=true,n=2,many=false;
 const photos={};
 let bikes=[{id:'bike-1',year:2023,make:'Harley-Davidson',model:'Road Glide Limited',code:'FLTRK',engine:'114',mods:'Stage II',shared:true,hasPhoto:false},{id:'bike-2',year:2000,make:'Harley-Davidson',model:'Model to confirm',code:'FLHDCUI',shared:false,hasPhoto:false}];
 const authModule=`const user={uid:'synthetic',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
 await c.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 await c.route('https://boneshakerssocialclub.org/**',r=>r.abort());
 await c.route('https://script.google.com/**',async r=>{let b=r.request().postDataJSON(),o=b.operation,g=b.garage||{},data={sparkReadOnly:true};assert.equal(b.idToken,'synthetic-token');
 if(o==='session')Object.assign(data,{garageEnabled:enabled,role:'member',profile:{firstName:'Pilot',lastName:'Rider',year:2026,status:'Active'},attendance:[]});
 else if(o==='garageMine')data.bikes=bikes;
 else if(o==='garageClub')data.bikes=[...bikes.filter(x=>x.shared).map(({mods,mileage,...x})=>({...x,owner:'Pilot Rider'})),{id:'other-rider-bike',year:1976,make:'Honda',model:'CB750',owner:'Pilot Rider',hasPhoto:true},...(many?Array.from({length:24},(_,i)=>({id:'long-list-'+i,year:2020,make:'Honda',model:'CB500 '+i,owner:'Other member',hasPhoto:false})):[])];
 else if(o==='garageDecode'){assert.equal(g.vin,'1HD1KED11PB123456');data.bike={year:2023,make:'Harley-Davidson',model:'Road Glide Limited'};}
 else if(o==='garageCatalog')data.options=['Road Glide Limited','Street Glide'];
 else if(o==='garageSave'){assert.ok(!('vin' in g.bike));const x={...g.bike,id:g.id||'bike-'+(++n),hasPhoto:!!g.photo};if(g.photo!==undefined){assert.match(g.photo,/^\/9j\//);photos[x.id]=g.photo;}else x.hasPhoto=!!photos[x.id];bikes=bikes.filter(y=>y.id!==x.id);bikes.push(x);data.bike=x;}
 else if(o==='garagePhoto')data.photo=g.id==='other-rider-bike'?Object.values(photos)[0]:photos[g.id];
 else if(o==='garageDelete'){bikes=bikes.filter(x=>x.id!==g.id);data.deleted=true;}
 else if(o==='memberDirectory')data.members=[];
 else if(o==='duesHistory'||o==='financialHistory')data.financialHistory={currency:'USD',payments:[],donations:[],merchandise:[]};
 else throw Error(o);
 return r.fulfill({json:{ok:true,data},headers:{'access-control-allow-origin':'*'}});});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('.cockpit-v3').waitFor();await p.getByRole('button',{name:'Upload motorcycle photos'}).waitFor();assert.match(await p.locator('#garage-reminder').innerText(),/2 of your 2 motorcycles/);await p.getByRole('button',{name:'Upload motorcycle photos'}).click();await p.getByRole('heading',{name:'My Garage'}).waitFor();await p.getByRole('heading',{name:'2023 Harley-Davidson Road Glide Limited'}).waitFor();assert.equal(await p.locator('.garage-card').count(),2);assert.equal(await p.locator('.garage-antique').count(),1);assert.match(await p.locator('.garage-antique').innerText(),/2000/);assert.equal(await p.locator('.garage-card').filter({hasText:'2023 Harley-Davidson Road Glide Limited'}).locator('.garage-antique').count(),0);
 const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.ok(await overflow());
 await p.getByRole('button',{name:'+ Add motorcycle'}).click();await p.getByLabel('VIN (optional)').fill('1HD1KED11PB123456');await p.getByRole('button',{name:'Decode VIN'}).click();await p.waitForFunction(()=>document.querySelector('input[name=model]').value==='Road Glide Limited');assert.equal(await p.locator('input[name=vin]').inputValue(),'');
 await p.getByRole('button',{name:'Find makes / models'}).click();await p.waitForFunction(()=>document.querySelector('#garage-model-options').children.length===2);
 await p.getByLabel('Color',{exact:true}).fill('Blue');await p.locator('input[name=photo]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQZkAAAAASUVORK5CYII=','base64')});await p.getByLabel('Share this motorcycle and photo with active club members (mileage and notes stay private)').check();assert.ok(await overflow());
 await p.getByRole('button',{name:'Save motorcycle'}).click();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3);await p.locator('.garage-card').last().locator('.garage-photo').scrollIntoViewIfNeeded();await p.locator('.garage-photo img').waitFor();assert.equal(await p.getByRole('button',{name:'View photo'}).count(),0);
 await p.evaluate(()=>location.hash='club-garage');await p.getByRole('heading',{name:'Club Garage'}).waitFor();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3);assert.ok(await overflow());
 const ownCard=p.locator('.garage-card').filter({hasText:'2023 Harley-Davidson Road Glide Limited'}).first();
 const otherCard=p.locator('.garage-card').filter({hasText:'1976 Honda CB750'});
 await otherCard.locator('.garage-photo').scrollIntoViewIfNeeded();await otherCard.locator('img').waitFor();assert.ok(await otherCard.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));
 assert.equal(await p.getByRole('button',{name:'View photo'}).count(),0);assert.equal(await ownCard.getByText('No photo',{exact:true}).count(),1);
 assert.equal(await p.locator('.garage-card').getByRole('button',{name:/Edit motorcycle|Upload photo|Replace photo|Remove/}).count(),0);
 assert.match(await otherCard.locator('.garage-antique').innerText(),/1976/);assert.equal(await otherCard.getByRole('button',{name:/Edit motorcycle|Upload photo|Replace photo|Remove/}).count(),0);
 assert.ok(await otherCard.locator('.garage-antique').evaluate(b=>{const m=b.closest('.garage-media'),r=b.getBoundingClientRect(),p=m.getBoundingClientRect();return getComputedStyle(b).position==='absolute'&&r.top>=p.top&&r.right<=p.right&&r.bottom<=p.bottom&&Math.abs(p.right-r.right-r.top+p.top)<2;}));
 assert.equal(await otherCard.locator('img').evaluate(img=>getComputedStyle(img).objectFit),'contain');
 await p.getByRole('button',{name:'Manage My Garage'}).click();await p.getByRole('heading',{name:'My Garage'}).waitFor();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3);
 await ownCard.getByRole('button',{name:'Upload photo'}).click();
 assert.equal(await p.getByLabel('Modifications / notes (private)').inputValue(),'Stage II');
 await p.getByLabel('Motorcycle photo',{exact:true}).setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQZkAAAAASUVORK5CYII=','base64')});
 await p.getByRole('button',{name:'Save motorcycle'}).click();
 await p.waitForFunction(()=>!document.querySelector('.garage-form')&&document.querySelectorAll('.garage-card').length===3);
 assert.equal(bikes.find(b=>b.id==='bike-1').mods,'Stage II');assert.equal(bikes.find(b=>b.id==='bike-1').shared,true);
 assert.equal(await p.getByRole('button',{name:'Replace photo'}).count(),2);
 await p.evaluate(()=>location.hash='club-garage');await p.getByRole('heading',{name:'Club Garage'}).waitFor();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3);
 assert.equal(await p.locator('.garage-card').getByRole('button',{name:/Edit motorcycle|Upload photo|Replace photo|Remove/}).count(),0);assert.ok(await overflow());
 for(const card of await p.locator('.garage-card').all()){await card.locator('.garage-photo').scrollIntoViewIfNeeded();await card.locator('img').waitFor();assert.ok(await card.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));}
 assert.equal(await p.getByRole('button',{name:'View photo'}).count(),0);
 await p.getByRole('searchbox').fill('not found');await p.getByText('No shared motorcycles found.').waitFor();
 await p.getByRole('button',{name:'Manage My Garage'}).click();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3);await p.getByRole('button',{name:'Edit motorcycle'}).last().click();await p.getByLabel('Share this motorcycle and photo with active club members (mileage and notes stay private)').uncheck();await p.getByRole('button',{name:'Save motorcycle'}).click();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===3&&!document.querySelector('.garage-form'));
 p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Remove',exact:true}).last().click();await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length===2);
 many=true;await p.evaluate(()=>location.hash='club-garage');await p.waitForFunction(()=>document.querySelectorAll('.garage-card').length>=24);await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight/2));await p.waitForFunction(()=>{const h=document.querySelector('.app-shell .top').getBoundingClientRect(),t=document.querySelector('.garage-toolbar').getBoundingClientRect();return window.scrollY>100&&Math.abs(h.top)<2&&Math.abs(t.top-h.bottom)<3;});assert.ok(await overflow());assert.ok(await p.getByRole('button',{name:'Manage My Garage'}).isVisible());assert.ok(await p.getByRole('searchbox').isVisible());
 const oldBikes=bikes;bikes=[];await p.evaluate(()=>location.hash='dashboard');await p.getByRole('button',{name:'Add my motorcycle'}).waitFor();assert.ok(await overflow());await p.getByRole('button',{name:'Add my motorcycle'}).click();await p.getByText('Your garage is empty. Add your first motorcycle.').waitFor();
 bikes=oldBikes.map(b=>({...b,hasPhoto:true}));await p.evaluate(()=>location.hash='dashboard');await p.locator('#garage-reminder[data-state=complete]').waitFor({state:'attached'});assert.equal(await p.locator('#garage-reminder').isVisible(),false);
 enabled=false;await p.reload();await p.locator('.cockpit-v3').waitFor();assert.equal(await p.locator('button[data-route=garage]').count(),0);assert.equal(await p.locator('#garage-reminder').count(),0);assert.deepEqual(errors,[]);
 console.log('PASS garage desktop/mobile flow',JSON.stringify(options.viewport));await c.close();
}
(async()=>{await checkAntiqueRule();const browser=await (process.env.IGNITION_ENGINE==='webkit'?webkit:chromium).launch();try{await run(browser,{viewport:{width:1440,height:900}});await run(browser,{...devices['iPhone 13']});}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
