const fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async browser=>{
 const html=fs.readFileSync('docs/management/index.html','utf8');
 const one=prefix=>html.split('\n').find(s=>s.trim().startsWith(prefix));
 const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 assert(!html.includes('const storageSeed='));
 const source=[one('const storageDashboardSections='),one('let storageSections='),one('let storageRows='),one('const storageState='),one('function storageCategoryNames('),part('function storageCanonicalCategory','function storageRowsEqual'),part('function renderStorage(){','async function deleteStorage')].join('\n');
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.route('**/*',r=>r.abort());
 await page.setContent('<style>*{box-sizing:border-box}'+one('.storage-categories {')+one('.storage-art {')+one('.storage-category {')+'</style><section id="storageWorkspace"></section>');
 await page.addScriptTag({content:'var accessToken="fixture",storageDemandToken=null,storageBrowseAll=false,esc=String,downloadStorageCatalog=()=>{},addStorageSection=()=>{},reads=[],loadStorage=()=>reads.push(storageState.category);\n'+source+'\nrenderStorage();'});
 assert.deepEqual(errors,[]);
 for(let i=0;i<2;i++){
 assert.equal(await page.locator('.storage-art').count(),11);
 assert(await page.locator('.storage-art use').evaluateAll(els=>els.every(e=>e.getBBox().width>0)));
 assert.equal(await page.innerText('#storageResults'),'');
 assert.deepEqual(await page.evaluate(()=>reads),[]);assert.deepEqual(requests,[]);
 await page.click('#storageRefresh',{timeout:3000});
 }
 await page.click('[data-storage-section="Awards & Keepsakes"]',{timeout:3000});
 assert.deepEqual(await page.evaluate(()=>reads),['Awards & Keepsakes']);
 assert.deepEqual(errors,[]);console.log('Storage pictures and no entry requests PASS',width);await page.close();
 }
};