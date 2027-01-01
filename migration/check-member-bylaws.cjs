const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const origin=process.env.BSSC_TEST_ORIGIN||'http://127.0.0.1:8765';
const year=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date()));
// This existing repository copy is only read as a local fixture; no PDF bytes are logged or exported.
const officialPdf=fs.readFileSync('docs/management/assets/governance/bylaws.pdf');
const documentHash=crypto.createHash('sha256').update(officialPdf).digest('hex');
const fixture={sparkReadOnly:true,role:'member',auditEnabled:false,profile:{firstName:'Synthetic',lastName:'Member',year,status:'Active',roadName:'PREVIEW',membershipType:'Full',memberSince:'2020-01-01',completedMembershipYears:6,dues:'Paid'},attendance:[],clubEvents:{events:[]},announcements:[],communications:[]};
const authModule=`const user={uid:'synthetic-bylaw-reader',email:'synthetic@example.invalid',emailVerified:true,getIdToken:async()=> 'synthetic-token'};const auth={currentUser:user};export const getAuth=()=>auth;export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(a,cb)=>queueMicrotask(()=>cb(user));`;
async function run(browser,label,options){
 const ctx=await browser.newContext(options);
 // No network calls can reach production, except these intentionally intercepted mocks.
 await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await ctx.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?'export const initializeApp=x=>x;':authModule}));
 let documentRequests=0,mode='deny',sessionRequests=0;
 await ctx.route('https://script.google.com/**',r=>{
  const body=r.request().postDataJSON();assert.equal(body.idToken,'synthetic-token');
  const headers={'access-control-allow-origin':'*'};
  if(body.operation==='session'){sessionRequests++;return r.fulfill({json:{ok:true,data:fixture},headers});}
  assert.equal(body.operation,'memberBylaws','No member write or audit operations belong in this isolated test');
  documentRequests++;
  if(mode==='deny')return r.fulfill({json:{ok:false},headers});
  if(mode==='invalid')return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,document:{mimeType:'application/pdf',base64:Buffer.from('not a PDF').toString('base64')}}},headers});
  return r.fulfill({json:{ok:true,data:{sparkReadOnly:true,document:{mimeType:'application/pdf',base64:officialPdf.toString('base64')}}},headers});
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{const x=m.text();if(/^Bylaw PDF (?:worker|compatibility) attempt failed: [A-Za-z]+$/.test(x))console.log(label+': '+x);});
 try{
  await page.goto(origin+'/member-login/');
  await page.locator('.cockpit-v3').waitFor();
  assert.ok(sessionRequests>0);
  if(options.viewport?.width<=760){await page.getByRole('button',{name:'Menu',exact:true}).click();await page.keyboard.press('Escape');}
  await page.evaluate(()=>location.hash='documents/bylaws');
  await page.locator('#bylaws-viewer').getByText('The protected document request could not be completed.',{exact:false}).waitFor();
  assert.equal(documentRequests,1);assert.equal(await page.locator('#bylaws-viewer .bylaws-article').count(),0);
  mode='invalid';
  await page.locator('#show-bylaws').click();
  await page.locator('#bylaws-viewer').getByText('The protected service did not return a valid PDF.',{exact:false}).waitFor();
  assert.equal(documentRequests,2);assert.equal(await page.locator('#bylaws-viewer .bylaws-article').count(),0);
  mode='valid';
  await page.locator('#show-bylaws').click();
  const search=page.getByRole('searchbox',{name:'Search bylaws'}),article=page.locator('#bylaws-viewer .bylaws-article');
  try{await search.waitFor({timeout:30000});}catch(error){
   // Diagnose library behavior separately with the local fixture only.
   const diagnostic=await page.evaluate(async b64=>{
    let stage='import',task;
    try{
     const lib=await import('/assets/vendor/pdfjs/pdf.min.mjs?v=5.6.205');
     lib.GlobalWorkerOptions.workerSrc='/assets/vendor/pdfjs/pdf.worker.min.mjs?v=5.6.205';
     stage='getDocument';
     task=lib.getDocument({data:Uint8Array.from(atob(b64),x=>x.charCodeAt(0)),useSystemFonts:true,useWasm:false,isEvalSupported:false,stopAtErrors:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false});
     stage='document promise';const pdf=await task.promise;
     for(let n=1;n<=pdf.numPages;n++){stage='getPage '+n;const p=await pdf.getPage(n);stage='getTextContent '+n;await p.getTextContent();stage='cleanup '+n;p.cleanup();}
     return {stage:'success'};
    }catch(e){
     const m=String(e?.message||'');
     // Restrict logged diagnostics to engine-generated errors and vendor source positions.
     const detail=/^(?:undefined is not (?:an object|a function)|null is not an object|Can(?:not|'t) (?:read|find|access|convert)|.* is not a function|.* is not a constructor|.* is not defined)/i.test(m)&&m.length<250&&/^[A-Za-z0-9 _.$'":(),?=\[\]<>-]+$/.test(m)?m:'omitted';
     const frames=[...String(e?.stack||'').matchAll(/(pdf(?:\.worker)?\.min\.mjs)(?:\?v=[0-9.]+)?:(\d+):(\d+)/g)].slice(0,5).map(x=>x.slice(1));
     return {stage,name:e?.name,detail,frames};
    }finally{if(task)try{await task.destroy()}catch{}}
   },officialPdf.toString('base64'));
   console.log(label+': isolated PDF diagnostics '+JSON.stringify(diagnostic));
   const safeStatus=await page.locator('#bylaws-viewer').evaluate(e=>{const m=e.textContent.match(/^(The (?:PDF|protected|bylaws reader)[^.]*(?:\.|$))/);return m?m[0]:'Reader did not reach searchable state';});
   throw new Error(label+': '+safeStatus);
  }
  const n=await article.count();
  assert.ok(n>1,'Existing PDF should produce multiple indexed sections');
  assert.equal(documentRequests,3,'Retry must request a new authorized document after a malformed PDF');
  assert.equal(await page.locator('#bylaws-viewer select option').count(),12,'All eleven articles of the untouched management PDF fixture must be indexed');
  await search.fill('6.4');assert.equal(await article.count(),1,'Numbered section lookup');
  await search.fill('Article VI Section 4');assert.equal(await article.count(),1,'Roman article lookup also works for numbered PDFs');await search.fill('');
  assert.ok(await page.locator('#bylaws-viewer .bylaws-article').first().evaluate(e=>e.textContent.trim().length>10),'The reader must display extracted PDF content');
  assert.equal(await page.locator('#bylaws-viewer iframe').count(),0);
  assert.equal(await page.locator('#bylaws-viewer a[download]').count(),0);
  assert.ok(await page.locator('#bylaws-viewer').evaluate(e=>e.style.getPropertyValue('--member-mark').startsWith('url(')),'Private watermark retained');
  await search.fill('zzqsyntheticnomatch');
  assert.ok(await page.getByText('No matches. Clear the search or select All articles.',{exact:true}).isVisible());
  await search.fill('');
  assert.equal(await article.count(),n);
  assert.equal(documentRequests,3,'Search must not perform extra protected reads');
  await page.locator('#bylaws-viewer nav button').first().click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Document reader fits viewport');
  await page.evaluate(()=>location.hash='dashboard');
  await page.locator('.cockpit-v3').waitFor();
  await page.evaluate(()=>location.hash='documents/bylaws');
  await search.waitFor({timeout:30000});
  assert.equal(documentRequests,3,'Successful private document is cached only in the authorized session');
  assert.deepEqual(errors,[],'No browser runtime errors');
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync('docs/management/assets/governance/bylaws.pdf')).digest('hex'),documentHash,'Official PDF fixture unchanged');
  console.log('PASS '+label+': protected denial, malformed PDF retry, existing PDF indexing, local search, watermark, mobile/desktop fit, read-only session cache');
 }finally{await ctx.close();}
}
(async()=>{
 const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 await run(browser,'desktop',{viewport:{width:1440,height:900}});
 await run(browser,'iPhone',{...devices['iPhone 13'],defaultBrowserType:undefined});
 await run(browser,'320px phone',{viewport:{width:320,height:700},isMobile:true,hasTouch:true});
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
