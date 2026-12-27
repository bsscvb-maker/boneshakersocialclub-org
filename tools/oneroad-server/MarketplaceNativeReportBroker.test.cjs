const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(__dirname+'/MarketplaceNativeReportBroker.gs','utf8');
const ctx={orSrAssert_:(x,m)=>{if(!x)throw Error(m)},OR_QUICK_PREFIX_:'p/',OR_MARKET_NATIVE_SPECS_:{orders:{collection:'marketplaceOrders'}}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const row=['9/8/2026 3:41 PM','ORDER-A','','','Test customer','','','','Shirt x2','12','0','13','Paid — Local Pickup','FALSE','TRUE','FALSE','','','',''];
const docs=[{name:'p/marketplaceOrders/key1',data:{nativeMarketFee:[100,-1,false]}}],view={sections:{orders:{rows:[row],keys:['key1']}}};
const prices=Array.from({length:11},()=>Array(10).fill(''));prices[10][8]='Shirt';prices[10][9]='$2.00';
const dashboard=Array.from({length:22},()=>Array(22).fill(''));
const make=(d=docs,v=view)=>JSON.parse(JSON.stringify(ctx.orMarketNativeReportBundle_(d,v,prices,[],'$400.00',dashboard)));
test('report bundle consistently uses exact native fee evidence and all native records',()=>{
 const b=make();assert.equal(b['Order Financials'][5][7],'$1.00');assert.equal(b['Order Financials'][5][10],'$8.00');
 assert.equal(b['Sales History'][6][3],'2');assert.equal(b['Manufacturer Summary'][5][5],'$4.00');assert.equal(b.Dashboard[6][11],'$8.00');
 assert.equal(b['Fulfillment Tracker'][4][1],'ORDER-A');
});
test('missing native fee and wrong document keys fail closed',()=>{assert.throws(()=>make([{...docs[0],data:{}}]),/fee evidence/);assert.throws(()=>make(docs,{sections:{orders:{rows:[row],keys:['wrong']}}}),/fee evidence/);});
test('native calculation engine matches versioned frontend report implementation',()=>{const source=fs.readFileSync(__dirname+'/../../docs/management/marketplace-native-reports.mjs','utf8').replace(/export function /g,'function ');assert.ok(code.includes(source));});
test('projected mutations preserve untouched source metadata and verified fee evidence',()=>{
 const current=[{name:'doc',updateTime:'v1',data:{sourceRow:2,nativeMarketFee:[100,-1,false],nativeMarketCells:row}}];
 const projected=JSON.parse(JSON.stringify(ctx.orMarketNativeProjectedDocs_(current,[{name:'doc',fields:{nativeMarketCells:row.slice(),nativeMarketArchived:false}}])));
 assert.equal(projected[0].data.sourceRow,2);assert.deepEqual(projected[0].data.nativeMarketFee,[100,-1,false]);assert.equal(projected[0].updateTime,'v1');
});
