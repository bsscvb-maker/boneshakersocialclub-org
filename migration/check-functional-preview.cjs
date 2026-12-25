/* Public preview functional regression.
 * This is a hermetic browser test. All non-local requests are aborted unless
 * explicitly intercepted and fulfilled by a synthetic Apps Script response.
 * It never sends a form, email, payment, or credential to an external service.
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://127.0.0.1:8765';
const fixtureDate = new Date('2026-12-20T16:00:00Z');
const person = 'Preview Test';
const email = 'preview-test@example.invalid';
const phone = '2025550100';
const html = name => fs.readFileSync('docs/forms-live/' + name + '.html', 'utf8');
const endpoint = name => {
  const matches = [...new Set(html(name).match(/https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/g))];
  assert.equal(matches.length, 1, name + ' must have exactly one existing endpoint');
  return matches[0];
};
const eventually = async (fn, message) => {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return;
    await new Promise(resolve => setTimeout(resolve, 35));
  }
  throw new Error(message);
};
(async () => {
  const browser = await chromium.launch({headless:true, args:['--no-sandbox']});
  const context = await browser.newContext({viewport:{width:1280,height:900}, acceptDownloads:true, serviceWorkers:'block', timezoneId:'America/New_York'});
  const requests = [], unexpected = [], errors = [];
  let mock = null;
  await context.route('**/*', async route => {
    const req = route.request(), url = req.url();
    if (url.startsWith(base + '/')) {
      if (req.method() === 'GET' || req.method() === 'HEAD') return route.continue();
      unexpected.push({url, method:req.method()}); return route.abort();
    }
    if(url.startsWith('https://www.gstatic.com/firebasejs/'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:url.includes('firebase-app.js')?'export const initializeApp=x=>x;':'export const getAuth=()=>({currentUser:null});export const browserSessionPersistence={};export const setPersistence=async()=>{};export const onIdTokenChanged=(_,cb)=>queueMicrotask(()=>cb(null));'});
    // No external connection, even when an endpoint is requested.
    if (req.method() === 'POST' && mock && url === mock.url) {
      const m = mock;
      requests.push({name:m.name, data:req.postData(), contentType:req.headers()['content-type'] || ''});
      if (m.wait) await m.wait;
      return route.fulfill({status:m.status || 200, contentType:m.contentType,
        headers:{'Access-Control-Allow-Origin':'*'}, body:m.body});
    }
    if (req.method() !== 'GET' && req.method() !== 'HEAD') unexpected.push({url, method:req.method()});
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.dismiss());
  const visit = async path => { await page.goto(base + '/' + path); await page.waitForLoadState('domcontentloaded'); };
  const formPage = async name => {
    await visit('forms-live/' + name + '.html');
    assert.equal(await page.locator('form').count(), 1);
    assert((await page.locator('meta[name="robots"]').getAttribute('content')).includes('noindex'));
  };
  const fill = async (selector,value) => page.locator(selector).fill(value);
  const select = async (selector,value) => page.locator(selector).selectOption(value);
  const check = async selector => page.locator(selector).check();
  const button = () => page.locator('form button[type="submit"]');
  const submitEvent = () => page.locator('form').evaluate(f => f.requestSubmit());
  const mockResponse = (name,body,{contentType='application/json',status=200,hold=false}={}) => {
    let release;
    const wait = hold ? new Promise(resolve => {release=resolve;}) : null;
    mock={name,url:endpoint(name),body:typeof body==='string'?body:JSON.stringify(body),contentType,status,wait};
    return {before:requests.length,release};
  };
  const verifyRequest = async (marker, name) => {
    await eventually(() => requests.length > marker.before, name + ': no intercepted request');
    assert.equal(requests.length, marker.before+1, name + ': unexpected duplicate');
    const r=requests[marker.before];
    assert.equal(r.name,name);
    assert(r.data.includes('example.invalid') || decodeURIComponent(r.data).includes('example.invalid'), name + ': missing test email');
    return r;
  };
  const noDuplicate = async marker => {
    await submitEvent();
    await new Promise(resolve => setTimeout(resolve, 120));
    assert.equal(requests.length,marker.before+1,'duplicate submission dispatched');
  };
  const clearPopups = async () => {
    for (const p of context.pages()) if (p!==page) await p.close();
  };
  try {
    // Navigation and key local interactions. No external link is followed.
    await visit('index.html');
    await page.locator('#bssc-migration-nav summary').filter({hasText:/^About$/}).click();
    await page.locator('#bssc-migration-nav details[open] a[href="about.html"]').click();
    await page.waitForURL(base+'/about.html');
    assert.equal(await page.locator('.mission-donate').getAttribute('href'),'https://www.paypal.com/donate/?hosted_button_id=M8DNYNXEF5CSW');
    await page.setViewportSize({width:390,height:844});
    await page.locator('.mn-toggle').click();
    await page.locator('#bssc-migration-nav summary').filter({hasText:/^Events$/}).click();
    await page.locator('#bssc-migration-nav details[open] a[href="signature-rides.html"]').click();
    await page.waitForURL(base+'/signature-rides.html');
    assert.equal(await page.locator('.months .month').count(),12);
    assert.equal(await page.locator('.months .month').first().locator('.current-tag').textContent(),'Current month');
    const ride=page.locator('.item-btn').first();
    await ride.click(); assert.equal(await ride.getAttribute('aria-expanded'),'true');
    assert.equal(await ride.locator('..').locator('.desc').getAttribute('hidden'),null);
    await ride.click(); assert.equal(await ride.getAttribute('aria-expanded'),'false');
    await visit('history.html');
    await fill('#bsscSearch','No matching president fixture');
    assert((await page.locator('#bsscCount').textContent()).trim().startsWith('0 of'));
    await fill('#bsscSearch','');
    await select('#bsscFilter','recent');
    const view=page.locator('.bssc-card:visible .bssc-btn').first();
    await view.click();
    assert.equal(await page.locator('#bsscModal').getAttribute('aria-hidden'),'false');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#bsscModal').getAttribute('aria-hidden'),'true');
    await visit('volunteer.html');
    await page.locator('.volunteer-trigger').first().click();
    assert.equal(await page.locator('#volunteer-modal').getAttribute('aria-hidden'),'false');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#volunteer-modal').getAttribute('aria-hidden'),'true');
    await page.locator('.volunteer-trigger').first().click();
    await page.locator('#volunteer-modal a[href="forms-live/volunteer.html"]').click();
    await page.waitForURL(base+'/forms-live/volunteer.html');
    await visit('impact.html');
    const downloadPromise=page.waitForEvent('download');
    await page.locator('#download').click();
    const download=await downloadPromise;
    assert.equal(download.suggestedFilename(),'BSSC-Our-Impact.html');
    assert.equal(await download.failure(),null);
    await visit('marketplace.html');
    assert.equal(await page.locator('.market-shop-action').getAttribute('href'),'/marketplace-preview/?category=All%20Gear');
    assert.equal(await page.locator('.market-category-card').count(),4);
    await visit('join.html');
    assert.equal(await page.locator('.preview-service a').getAttribute('href'),'contact.html');
    await visit('members.html');
    await page.waitForURL(base+'/member-login/?release='+JSON.parse(fs.readFileSync('docs/member-login/portal-release.json','utf8')).version);
    await page.getByRole('heading',{name:'Member login'}).waitFor();
    assert(await page.getByRole('button',{name:'Sign in'}).isEnabled());
    await page.getByText('Login options & help',{exact:true}).click();
    assert(await page.getByRole('button',{name:'Forgot password?'}).isVisible());
    assert(await page.getByRole('button',{name:'Forgot username?'}).isVisible());
    await visit('admin.html');
    assert.equal(await page.locator('.account-action').getAttribute('href'),'https://bsscvb-maker.github.io/bsscportal/?reauth=1');
    console.log('PASS desktop and mobile navigation; rides toggle; history filter and modal; volunteer handoff; impact download; checkout and account link destinations');

    // Native contact and volunteer forms: browser validation and single fixture
    // POST in a new tab. The only response is provided by route.fulfill.
    for(const name of ['contact','volunteer']){
      await formPage(name);
      const m=mockResponse(name,'<html><body>MOCK ONLY</body></html>',{contentType:'text/html'});
      assert.equal(await page.locator('form').evaluate(f=>f.checkValidity()),false);
      await fill('form [name="name"]',person);
      await fill('form [name="email"]','not-an-email');
      await fill('form [name="phone"]','12');
      if(name==='contact'){
        await select('form [name="topic"]','Website question');
        await fill('form [name="message"]','Fixture only, intercepted by test.');
      }else{
        await select('form [name="interest"]','Anything needed');
        await fill('form [name="notes"]','Fixture only, intercepted by test.');
      }
      assert.equal(await page.locator('form').evaluate(f=>f.checkValidity()),false);
      await fill('form [name="email"]',email);
      assert.equal(await page.locator('form [name="phone"]').evaluate(f=>f.checkValidity()),false);
      await fill('form [name="phone"]',phone);
      assert.equal(await page.locator('form').evaluate(f=>f.checkValidity()),true);
      await button().click();
      const r=await verifyRequest(m,name);
      assert.equal(new URLSearchParams(r.data).get('name'),person);
      assert(await button().isDisabled());
      assert((await page.locator('#nativeStatus').textContent()).includes('Check the club service response'));
      await noDuplicate(m); await clearPopups();
      console.log('PASS '+name+' required fields, email/phone validation and duplicate prevention (synthetic POST only)');
    }

    // Native funding form: both acknowledgments, amount/phone validation,
    // character limits and the existing new-tab submission flow.
    await formPage('request-funding');
    const funding=mockResponse('request-funding','<html><body>MOCK ONLY</body></html>',{contentType:'text/html'});
    for(const [id,value] of Object.entries({first_name:'Preview',last_name:'Test',email_address:email,phone_number:'12',date_request:'2026-12-20',recipient_name:'Fixture Vendor',amount_requested:'100.00',disbursement_date:'2027-06-01',purpose_funds:'Fixture only',beneficiaries:'Fixture only',justification:'Fixture only',submitted_by_name:person,submitted_by_date:'2026-12-20'})) await fill('#'+id,value);
    await check('#signature_ack');
    assert(await button().isDisabled());
    await check('#direct_pay_ack'); assert(await button().isDisabled(),'short phone enabled request');
    await fill('#phone_number',phone);
    await fill('#amount_requested','-1'); assert(await button().isDisabled());
    await fill('#amount_requested','100.00');
    assert.equal(await page.locator('#purpose_funds').getAttribute('maxlength'),'500');
    assert(!(await button().isDisabled()));
    await button().click(); const fr=await verifyRequest(funding,'request-funding');
    const fields=new URLSearchParams(fr.data);
    assert(fields.has('signature_ack')&&fields.has('direct_pay_ack'));
    assert(await button().isDisabled());
    assert((await page.locator('#fund-submit-status').textContent()).includes('Check the club service response'));
    await noDuplicate(funding); await clearPopups();
    console.log('PASS funding required fields, both acknowledgments, amount/phone validation and duplicate prevention (synthetic POST only)');

    // Event support: confirmed rejection, retry, duplicate prevention while
    // waiting, and confirmed success with a synthetic reference.
    await formPage('request-event-support');
    const supportName='request-event-support';
    let support=mockResponse(supportName,{ok:false,message:'Fixture rejection'});
    for(const [name,value] of Object.entries({name:person,email,phone:'12',event:'Fixture event',details:'Fixture location and date',help:'Fixture only'})) await fill('form [name="'+name+'"]',value);
    await select('form [name="texts"]','No');
    await check('form [name="acknowledgment"]');
    assert(await button().isDisabled());
    await fill('form [name="phone"]',phone);
    assert(!(await button().isDisabled()));
    await button().click(); await verifyRequest(support,supportName);
    await eventually(async()=> (await page.locator('#status').textContent()).includes('Fixture rejection'),'missing rejection');
    assert(!(await button().isDisabled()));
    support=mockResponse(supportName,{ok:true,confirmationSent:false,reference:'TEST-ONLY'},{hold:true});
    await button().click(); await verifyRequest(support,supportName);
    assert(await button().isDisabled()); await noDuplicate(support);
    support.release();
    await eventually(async()=> (await page.locator('#status').textContent()).includes('TEST-ONLY'),'missing mock success');
    assert(await button().isDisabled());
    console.log('PASS event support validation, rejection/retry, in-flight duplicate prevention and confirmation (synthetic POSTs only)');

    // Sponsor form: HTML validation, HTTP failure (even if body claims
    // success), retry and confirmation; no invoice or email is generated.
    await formPage('sponsors');
    let sponsor=mockResponse('sponsors',{ok:true},{status:503});
    await fill('#sponsor-fullName',person);
    await fill('#sponsor-email',email);
    await fill('#sponsor-company','Fixture Company');
    await select('#sponsor-level','Silver');
    await fill('#sponsor-amount','-1');
    assert.equal(await page.locator('form').evaluate(f=>f.checkValidity()),false);
    await fill('#sponsor-amount','100');
    await button().click(); await verifyRequest(sponsor,'sponsors');
    await eventually(async()=> !(await button().isDisabled()),'sponsor failure blocked retry');
    assert.equal(await page.locator('#bssc-success').isVisible(),false,'HTTP failure showed success');
    sponsor=mockResponse('sponsors',{ok:true},{hold:true});
    await button().click(); await verifyRequest(sponsor,'sponsors');
    assert(await button().isDisabled()); await noDuplicate(sponsor);
    sponsor.release();
    await page.locator('#bssc-success').waitFor({state:'visible'});
    assert(await button().isDisabled());
    console.log('PASS sponsor validation, HTTP failure, retry, duplicate prevention and confirmation (synthetic POSTs only)');

    // Waiver: isolated clock keeps the test independent of current date and
    // never uses a real date, person, signature, or event registration.
    await page.clock.setFixedTime(fixtureDate);
    await formPage('guest-waiver');
    let waiver=mockResponse('guest-waiver','Mock rejection',{contentType:'text/plain'});
    await fill('#guestFirstName','Preview'); await fill('#guestLastName','Test');
    await fill('form [name="email"]',email); await fill('#phone','12');
    const eventValue=await page.locator('#eventName option[value]:not([value=""])').first().getAttribute('value');
    await select('#eventName',eventValue); await fill('#plannedEventDate','2027-06-01');
    await check('#age18No');
    assert(await page.locator('#guardianSection').isVisible());
    assert.equal(await page.locator('#guardianName').getAttribute('required'),'');
    await fill('#guardianName','Fixture Guardian'); await fill('#guardianPhone','12');
    await fill('form [name="signatureName"]','SYNTHETIC TEST ONLY');
    await page.locator('#waiverBox').evaluate(el => {el.scrollTop=el.scrollHeight;});
    await eventually(async()=> !(await page.locator('#agreeWaiver').isDisabled()),'waiver scroll did not enable agreement');
    await check('#agreeWaiver');
    assert(await button().isDisabled(),'invalid guest/guardian phone enabled waiver');
    await fill('#phone',phone); assert(await button().isDisabled(),'invalid guardian phone enabled waiver');
    await check('#age18Yes');
    assert.equal(await page.locator('#guardianSection').isVisible(),false);
    assert(!(await button().isDisabled()),'adult path did not clear guardian requirement');
    await button().click(); await verifyRequest(waiver,'guest-waiver');
    await eventually(async()=> !(await button().isDisabled()),'waiver rejection blocked retry');
    waiver=mockResponse('guest-waiver','OK synthetic',{contentType:'text/plain',hold:true});
    await check('#age18No'); await fill('#guardianName','Fixture Guardian'); await fill('#guardianPhone',phone);
    assert(!(await button().isDisabled()));
    await button().click(); const wr=await verifyRequest(waiver,'guest-waiver');
    assert(wr.data.includes('Preview Test')&&wr.data.includes('2027-06-01')&&wr.data.includes('isMinor'));
    assert(await button().isDisabled());
    // An input event during a pending request must not re-enable submit.
    await fill('#guardianName','Fixture Guardian');
    assert(await button().isDisabled());
    await noDuplicate(waiver); waiver.release();
    await page.locator('#successMsg').waitFor({state:'visible'});
    assert.equal(await page.locator('form').isVisible(),false);
    console.log('PASS waiver scroll/consent gate, adult/minor branches, phone validation, rejection/retry, in-flight duplicate prevention and confirmation (synthetic POSTs only)');
    assert.deepEqual(unexpected,[],'unexpected non-local request attempts');
    assert.deepEqual(errors,[],'uncaught page script errors');
    console.log('PASS all six standalone form journeys; no external requests sent; no actual records, emails, payments, signatures or login attempts');
  } finally {
    if(mock?.wait) { /* browser close cancels any held synthetic response */ }
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exit(1)});
