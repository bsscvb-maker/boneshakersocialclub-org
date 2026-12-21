const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const testUrl='http://127.0.0.1:8765/member-login/';
const appMock='export const initializeApp=x=>x;';
const authMock=`
let callback;
const auth={currentUser:null};
export const browserSessionPersistence={};
export const getAuth=()=>auth;
export const setPersistence=async()=>{};
export const onIdTokenChanged=(_,cb)=>{callback=cb;queueMicrotask(()=>cb(null));};
export async function signInWithEmailAndPassword(a,email,password){
 await new Promise(r=>setTimeout(r,100));
 if(password!=='test-success')throw Error('Invalid');
 a.currentUser={uid:'test-user',emailVerified:false};queueMicrotask(()=>callback(a.currentUser));return {user:a.currentUser};
}
export const signOut=async()=>{auth.currentUser=null;callback(null);};
`;
async function run(browser, label, options, blockVideo=false){
 const context=await browser.newContext(options);
 if(blockVideo)await context.addInitScript(()=>{HTMLMediaElement.prototype.play=function(){return Promise.reject(new DOMException('Blocked','NotAllowedError'));};});
 await context.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?appMock:authMock}));
 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(testUrl);
 const stage=page.locator('.ignition-stage'),password=page.locator('#member-password');
 await stage.waitFor();
 await page.locator('.ignition-off').evaluate(img=>img.decode());
 assert.equal(await stage.getAttribute('data-state'),'off');
 assert.equal(await page.locator('.ignition-off').evaluate(img=>img.naturalWidth>0),true);
 assert.equal(await stage.evaluate(el=>el.getBoundingClientRect().width>0&&el.getBoundingClientRect().right<=innerWidth),true);
 await page.locator('#member-email').fill('test@example.invalid');
 await password.fill('wrong');
 await page.getByRole('button',{name:'Show password'}).click();
 assert.equal(await password.getAttribute('type'),'text');
 await page.getByRole('button',{name:'Hide password'}).click();
 assert.equal(await password.getAttribute('type'),'password');
 await page.getByRole('button',{name:'Sign in'}).click();
 await page.getByText('Unable to sign in. Check your approved account details.').waitFor();
 assert.equal(await stage.getAttribute('data-state'),'off');
 await page.locator('#member-email').fill('test@example.invalid');
 await password.fill('test-success');
 await page.getByRole('button',{name:'Sign in'}).click();
 await page.getByText('Password accepted. Starting ignition…').waitFor();
 if(blockVideo){await page.locator('.ignition-stage[data-state="turn"]').waitFor();await page.locator('.ignition-stage[data-state="on"]').waitFor();}
 else await page.waitForFunction(()=>document.querySelector('.ignition-stage')?.dataset.state==='on',{},{timeout:12000});
 await page.getByRole('heading',{name:'Firebase sign-in successful'}).waitFor({timeout:15000});
 assert.deepEqual(errors,[]);
 console.log('PASS '+label);
 await context.close();
}
(async()=>{
 const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
 await run(browser,'desktop actual video', {viewport:{width:1440,height:900}});
 await run(browser,'iPhone layout + blocked autoplay fallback', {...devices['iPhone 13'], defaultBrowserType:undefined},true);
 await run(browser,'iPhone layout + reduced motion', {...devices['iPhone 13'], defaultBrowserType:undefined,reducedMotion:'reduce'});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
