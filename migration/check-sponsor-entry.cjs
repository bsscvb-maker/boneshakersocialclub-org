const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async function(b){for(const width of [1440,390]){
const page=await b.newPage({viewport:{width,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',route=>route.abort());
await page.setContent('<button data-module="sponsors">Sponsor</button><section class="detail-shell"><div id="detailTasks"></div></section>');
await page.addScriptTag({content:`var modules={},accessToken='fixture',SPREADSHEET_ID='',BFT_SPREADSHEET_ID='',esc=String,showModule=()=>{},calls=[],getSheetValues=async()=>{calls.push('tracker');return []};window.fetch=async(u,opt)=>{calls.push(JSON.parse(opt.body).action);return {ok:true,json:async()=>({ok:true,summary12:{donors:60,gifts:79,cash:100,noncash:200,at:Date.now()}})}};`});
await page.addScriptTag({content:fs.readFileSync('docs/management/sponsorships-new.js','utf8').replace(/await import\('\.\/sponsor-native-workbook-client[^']+'\)/,"({readSponsorWorkbook:async()=>{calls.push('details');throw Error('Denied')}})")});
if(errors.length)throw Error(errors.join());
await page.click('[data-module="sponsorsnew"]',{timeout:2000});
const read=()=>page.evaluate(()=>calls);
assert.deepEqual(await read(),['portalSponsorSummary12']);assert.match(await page.innerText('[data-totals12]'),/79/);
await page.click('[data-sn-view="donors"]',{timeout:2000});assert.deepEqual((await read()).sort(),['details','portalSponsorSummary12','tracker']);
await page.evaluate(()=>showModule('other'));assert.equal(await page.innerHTML('#sponsorshipsNewWorkspace'),'');assert.deepEqual(errors,[]);console.log(width,'PASS');await page.close()}
};