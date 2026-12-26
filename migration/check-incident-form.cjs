const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const component=fs.readFileSync(path.join(__dirname,'../docs/member-login/incident-form.mjs'),'utf8');
const preview=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Incident Report — simulated validation only</title><div id="host"></div><script type="module">
import {mountIncidentReport} from '/incident-form.mjs';
window.calls=[];window.failNext=false;window.active=true;
const denied=new URL(location.href).searchParams.has('denied');
window.ready=mountIncidentReport(document.getElementById('host'),{stillOpen:()=>window.active,call:async(action,fields)=>{window.calls.push({action,fields});if(action==='identity')return denied?{ok:false}:{ok:true,actorName:'Verified Test Officer'};if(window.failNext){window.failNext=false;throw Error('Simulated no receipt');}return {ok:true,reportId:'TEST-RECEIPT-ONLY'};}}).then(()=>true,()=>false);
</script>`;
(async()=>{const server=http.createServer((req,res)=>{if(req.url==='/incident-form.mjs'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(component);}else if(req.url==='/'||req.url==='/?denied'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(preview);}else res.writeHead(404).end();});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;const engine=process.env.INCIDENT_ENGINE==='webkit'?webkit:chromium;let browser;
try {browser=await engine.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:740}]){
 const page=await browser.newPage({viewport});await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await page.goto(origin);assert.equal(await page.evaluate(()=>window.ready),true);
 assert.equal(await page.locator('#completedBy').inputValue(),'Verified Test Officer');assert.equal(await page.locator('input[type=password]').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('#rideNameSelect option').count(),55);
 await page.locator('#rideNameSelect').selectOption('__other__');await page.locator('#otherRideName').fill('Test event');await page.locator('#rideDatePicker').fill('2026-12-26');await page.locator('#incidentDatePicker').fill('2026-12-26');
 for(const [id,value] of [['th','1'],['tm','30'],['tap','PM'],['weather','Unknown'],['roadConditions','Unknown'],['ems','Unknown'],['law','Unknown'],['transport','No'],['completedRole','President']])await page.locator('#'+id).selectOption(value);
 for(const [id,value] of [['location','Test location'],['riderName','Test rider'],['vehicle','Test vehicle'],['description','Synthetic test only'],['responseNotes','Test only']])await page.locator('#'+id).fill(value);
 await page.locator('#submitButton').click();assert.equal(await page.locator('#incidentTypeError').isVisible(),true);assert.equal(await page.evaluate(()=>calls.length),1);
 await page.locator('input[name=incidentType][value=Other]').check();await page.evaluate(()=>window.failNext=true);await page.locator('#submitButton').click();await page.locator('#retry').waitFor({state:'visible'});await page.locator('#retry').click();await page.getByText('Incident Report received. Confirmation: TEST-RECEIPT-ONLY').waitFor();
 const calls=await page.evaluate(()=>window.calls);assert.equal(calls.length,3);assert.deepEqual(calls[1].fields,calls[2].fields);assert.equal(calls[1].fields.entry.rideName,'Test event');assert.equal(calls[1].fields.entry.incidentTime,'1:30 PM');assert.equal(calls[1].fields.entry.completedBy,undefined);assert.deepEqual(calls[1].fields.entry.incidentType,['Other']);
 console.log('PASS '+viewport.width+'×'+viewport.height+' isolated SSO, original 53 ride choices, no overflow, field validation, stable retry and receipt');await page.close();
 }
 const denied=await browser.newPage();await denied.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());await denied.goto(origin+'/?denied');assert.equal(await denied.evaluate(()=>window.ready),false);assert.equal(await denied.locator('#incidentReportForm').count(),0);assert.equal(await denied.evaluate(()=>calls.length),1);console.log('PASS authorization denied; form not rendered, no submissions');await denied.close();
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
