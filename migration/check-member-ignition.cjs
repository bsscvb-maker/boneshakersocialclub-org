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
 a.currentUser={uid:'test-user',email,emailVerified:false,getIdToken:async()=> 'synthetic-token'};queueMicrotask(()=>callback(a.currentUser));return {user:a.currentUser};
}
export async function createUserWithEmailAndPassword(a,email,password){if(email==='blocked@example.invalid')throw Object.assign(Error('Signup disabled'),{code:'auth/admin-restricted-operation'});a.currentUser={uid:'setup-'+email,email,emailVerified:false};queueMicrotask(()=>callback(a.currentUser));return {user:a.currentUser};}
export async function sendEmailVerification(user){if(user.email==='failure@example.invalid')throw Object.assign(Error('Offline'),{code:'auth/network-request-failed'});window.__verificationRequests=(window.__verificationRequests||0)+1;}
export async function sendPasswordResetEmail(a,email){
 if(email==='missing@example.invalid')throw Object.assign(Error('Missing'),{code:'auth/user-not-found'});
 if(email==='offline@example.invalid')throw Object.assign(Error('Network'),{code:'auth/network-request-failed'});
 if(email==='configuration@example.invalid')throw Object.assign(Error('Configuration'),{code:'auth/internal-error'});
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
 const openOptions=async()=>{if(!await page.locator('.login-options').evaluate(e=>e.open))await page.getByText('Login options & help',{exact:true}).click();};
 assert.equal(await page.locator('.login-options').evaluate(e=>e.open),false);await openOptions();
 await page.getByRole('button',{name:'Forgot username?'}).click();
 await page.getByRole('heading',{name:'Forgot username?'}).waitFor();
 assert.equal(await page.getByRole('link',{name:'contact the club'}).getAttribute('href'),'/contact.html');
 await page.getByRole('button',{name:'Back to sign in'}).click();
 await page.locator('#member-email').fill('test@example.invalid');
 await openOptions();await page.getByRole('button',{name:'Forgot password?'}).click();
 assert.equal(await page.locator('#reset-email').inputValue(),'test@example.invalid');
 await page.locator('#reset-email').fill('missing@example.invalid');
 await page.getByRole('button',{name:'Send reset link'}).click();
 await page.getByText('Request processed. If an eligible account exists for this email, a reset link may arrive shortly. Check your inbox and spam or junk folder. If you have not created an account, use Set up member access.').waitFor();
 assert.equal(await page.locator('#password-reset').isHidden(),true);
 await page.getByRole('button',{name:'Set up member access'}).click();
 assert.equal(await page.locator('#setup-email').inputValue(),'missing@example.invalid');
 await page.getByRole('button',{name:'Back to sign in'}).click();
 await openOptions();await page.getByRole('button',{name:'Forgot password?'}).click();
 await page.getByRole('button',{name:'Send reset link'}).click();
 await page.getByText('Please wait one minute before requesting another reset link.').waitFor();
 await page.getByRole('button',{name:'Back to sign in'}).click();
 await page.reload();await stage.waitFor();
 await page.locator('#member-email').fill('configuration@example.invalid');
 await openOptions();await page.getByRole('button',{name:'Forgot password?'}).click();
 await page.getByRole('button',{name:'Send reset link'}).click();
 await page.getByText('Unable to process your reset request. Try again later or contact club leadership.').waitFor();
 assert.equal(await page.locator('#password-reset').isVisible(),true);
 await page.reload();await stage.waitFor();
 await page.locator('#member-email').fill('test@example.invalid');
 await openOptions();await page.getByRole('button',{name:'Forgot password?'}).click();
 await page.getByRole('button',{name:'Send reset link'}).click();
 await page.getByText('Request processed. If an eligible account exists for this email, a reset link may arrive shortly. Check your inbox and spam or junk folder. If you have not created an account, use Set up member access.').waitFor();
 await page.getByRole('button',{name:'Back to sign in'}).click();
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
 await page.locator('.signin.igniting').waitFor();assert.equal(await page.locator('.login-fields').isHidden(),true);assert.equal(await page.locator('#member-motion').count(),0);assert.ok(await stage.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.right<=innerWidth&&r.bottom<=innerHeight+1;}));
 if(blockVideo){await page.locator('.ignition-stage[data-state="turn"]').waitFor();await page.locator('.ignition-stage[data-state="on"]').waitFor();}
 else await page.waitForFunction(()=>document.querySelector('.ignition-stage')?.dataset.state==='on',{},{timeout:12000});
 await page.getByRole('heading',{name:'Verify your email'}).waitFor({timeout:15000});assert.equal(await page.locator('.app-shell').count(),0);
 await page.clock.install();
 await page.clock.fastForward(14*60*1000);
 await page.getByRole('heading',{name:'Verify your email'}).waitFor();
 await page.keyboard.press('Shift');
 await page.clock.fastForward(14*60*1000);
 await page.getByRole('heading',{name:'Verify your email'}).waitFor();
 await page.clock.fastForward(60*1000);
 await page.getByText('You were signed out after 15 minutes of inactivity. Please sign in again.').waitFor();
 await openOptions();await page.getByRole('button',{name:'Set up member access'}).click();
 await page.locator('#setup-email').fill('blocked@example.invalid');
 await page.locator('#setup-password').fill('test-setup-password');
 await page.locator('#setup-confirm').fill('test-setup-password');
 await page.getByRole('button',{name:'Create account'}).click();
 await page.getByText('Account creation is currently unavailable. Contact club leadership for assistance.').waitFor();
 await page.locator('#setup-email').fill('setup@example.invalid');
 await page.locator('#setup-password').fill('test-setup-password');
 await page.locator('#setup-confirm').fill('not-matching');
 await page.getByRole('button',{name:'Create account'}).click();
 await page.getByText('Passwords do not match.').waitFor();
 await page.locator('#setup-confirm').fill('test-setup-password');
 await page.getByRole('button',{name:'Create account'}).click();
 await page.getByText('Account created. Verify your roster email, then check access. 2027 active member access is now available.').waitFor();
 await page.getByText('Verification email requested successfully. Check your inbox and spam or junk folder, follow the link, then select Check access again.').waitFor();
 assert.equal(await page.evaluate(()=>window.__verificationRequests),1);
 await page.getByRole('button',{name:'Send / resend verification email'}).click();
 await page.getByText('Please wait one minute before sending another verification email. Check your inbox and spam or junk folder.').waitFor();
 assert.equal(await page.evaluate(()=>window.__verificationRequests),1);
 await page.clock.fastForward(60001);
 await page.getByRole('button',{name:'Send / resend verification email'}).click();
 await page.getByText('Verification email requested successfully. Check your inbox and spam or junk folder, follow the link, then select Check access again.').waitFor();
 assert.equal(await page.evaluate(()=>window.__verificationRequests),2);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await page.getByRole('heading',{name:'Member login'}).waitFor();
 await openOptions();await page.getByRole('button',{name:'Set up member access'}).click();
 await page.locator('#setup-email').fill('failure@example.invalid');
 await page.locator('#setup-password').fill('test-setup-password');
 await page.locator('#setup-confirm').fill('test-setup-password');
 await page.getByRole('button',{name:'Create account'}).click();
 await page.getByText('Unable to connect to send the verification email. Check your internet connection and try again.').waitFor();
 assert.equal(await page.getByRole('button',{name:'Send / resend verification email'}).isEnabled(),true);
 assert.equal(await page.locator('.app-shell').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS '+label);
 await context.close();
}
async function testShared(browser,options){const context=await browser.newContext(options);let operations=[];await context.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('firebase-app.js')?appMock:authMock}));await context.route('https://script.google.com/**',r=>{const x=r.request().postDataJSON();operations.push(x.operation);assert.equal(x.idToken,'synthetic-token');if(x.operation==='activateShared')assert.equal(x.newPassword,'synthetic-new-password');return r.fulfill({json:{ok:true,data:x.operation==='session'?{sparkReadOnly:true,activationRequired:true}:{sparkReadOnly:true,activated:true}},headers:{'access-control-allow-origin':'*'}});});const page=await context.newPage();await page.goto(testUrl);await page.getByText('Login options & help',{exact:true}).click();await page.getByRole('button',{name:'Share an email address with another member?'}).click();assert.equal(await page.locator('#member-email').getAttribute('type'),'text');assert.equal(await page.locator('#shared-login-help').isVisible(),true);await page.getByRole('button',{name:'Use regular email login'}).click();assert.equal(await page.locator('#member-email').getAttribute('type'),'email');await page.getByRole('button',{name:'Share an email address with another member?'}).click();await page.locator('#member-email').fill('synthetic-person');await page.locator('#member-password').fill('test-success');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Activate your personal member login'}).waitFor();assert.equal(await page.locator('.app-shell').count(),0);await page.locator('#shared-activation input[name=newPassword]').fill('synthetic-new-password');await page.locator('#shared-activation input[name=confirmation]').fill('synthetic-new-password');await page.getByRole('button',{name:'Activate account'}).click();await page.getByRole('heading',{name:'Member login'}).waitFor();assert.deepEqual(operations,['session','activateShared']);await context.close();console.log('PASS shared email username and first-time activation');}
(async()=>{
 const engine=process.env.IGNITION_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
 await run(browser,'desktop actual video', {viewport:{width:1440,height:900}});
 await run(browser,'iPhone layout + blocked autoplay fallback', {...devices['iPhone 13'], defaultBrowserType:undefined},true);
 await run(browser,'desktop reduced motion + portal animations On', {viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await run(browser,'iPhone layout + reduced motion always on', {...devices['iPhone 13'], defaultBrowserType:undefined,reducedMotion:'reduce'});await testShared(browser,{viewport:{width:1440,height:900},reducedMotion:'reduce'});await testShared(browser,{...devices['iPhone 13'],defaultBrowserType:undefined,reducedMotion:'reduce'});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
