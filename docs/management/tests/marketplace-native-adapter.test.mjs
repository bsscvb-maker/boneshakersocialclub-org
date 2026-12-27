import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeMarketRead,nativeMarketUpdates,nativeMarketAppend,nativeMarketArchiveOrder,parseMarketRange,makeMarketplaceNativeBridge} from '../marketplace-native-adapter.mjs';
const section=(width,key)=>({headers:Array.from({length:width},(_,i)=>'Header '+i),rows:[Array(width).fill('one'),Array(width).fill('two')],keys:[key+'1',key+'2']});
const view={source:'firestore',revision:'verified',reports:{Dashboard:[['native report']]},sections:{orders:section(20,'o'),activity:section(7,'a'),vendorPayments:section(11,'v')}};
test('read primary tabs only and preserve positional rows',()=>{assert.equal(nativeMarketRead(view,"'Orders'!A1:T1000").length,3);assert.deepEqual(nativeMarketRead(view,"'Orders'!B3:B3"),[['two']]);assert.equal(parseMarketRange("'Dashboard'!A1:V22"),null);});
test('group multi-cell order edit by exact document key and revision',()=>{let p=nativeMarketUpdates(view,[{range:"'Orders'!O3",value:true},{range:"'Orders'!Q3",value:'2026-12-26'}]);assert.equal(p.mutations.length,1);assert.equal(p.mutations[0].key,'o2');assert.equal(p.mutations[0].row[14],'true');assert.equal(p.mutations[0].row[16],'2026-12-26');assert.equal(view.sections.orders.rows[1][14],'two');});
test('reject missing rows, activity edits and unverified data',()=>{assert.throws(()=>nativeMarketUpdates(view,[{range:"'Orders'!A9",value:'x'}]),/missing/);assert.throws(()=>nativeMarketUpdates(view,[{range:"'Merchandise Activity'!A2",value:'x'}]),/Unapproved/);assert.throws(()=>nativeMarketRead({...view,source:'sheets'},"'Orders'!A1:T9"),/not verified/);});
test('append builds stable create request and archive never deletes',()=>{const p=nativeMarketAppend(view,'Merchandise Activity',[['time','Received','order','item',1,'actor','']],()=> 'uuid');assert.equal(p.mutations[0].op,'create');assert.equal(p.mutations[0].id,'uuid');assert.equal(p.mutations[0].row[4],'1');assert.deepEqual(nativeMarketArchiveOrder(view,3).mutations,[{kind:'orders',op:'archive',key:'o2'}]);});
function bridgeFixture(mode='firestore'){
 const calls=[],legacy=[],sources=[];let status=mode;
 const bridge=makeMarketplaceNativeBridge({request:async(action,data)=>{calls.push({action,data});if(action.endsWith('Status'))return {source:status,sparkOnly:true};if(action.endsWith('Read'))return view;return {...view,revision:'next',verifiedWrites:data.mutations.length};},readLegacy:async(...args)=>{legacy.push(args);return [['legacy']];},batchLegacy:async(ranges)=>{legacy.push(ranges);return ranges.map(()=>[['derived']]);},writeLegacy:async(...args)=>{legacy.push(args);return 'legacy write';},uuid:()=> 'uuid',source:s=>sources.push(s)});
 return {bridge,calls,legacy,sources,setMode:v=>status=v};
}
test('staged mode uses existing workbook; native mode reads primary and derived data only from provider',async()=>{
 const f=bridgeFixture('sheets');assert.deepEqual(await f.bridge.read("'Orders'!A1:A3"),[['legacy']]);f.setMode('firestore');
 const rows=await f.bridge.batch(["'Orders'!A1:A3","'Dashboard'!A1:A2","'Vendor Payments'!A1:A3","'Pricing & Fees'!A1:A2"]);
 assert.deepEqual(rows[0],[['Header 0'],['one'],['two']]);assert.deepEqual(rows[1],[['native report']]);assert.deepEqual(rows[3],[['derived']]);assert.deepEqual(f.legacy[1],["'Pricing & Fees'!A1:A2"]);
});
test('native writes preserve loaded revision, never call legacy write',async()=>{
 const f=bridgeFixture();await f.bridge.read("'Orders'!A1:T1000");
 await f.bridge.updates([{range:"'Orders'!O3",value:true}]);const last=f.calls.at(-1);
 assert.equal(last.action,'portalMarketplaceNativeMutate');assert.equal(last.data.revision,'verified');assert.equal(last.data.mutations[0].key,'o2');assert.equal(f.legacy.length,0);
});
test('fresh source check blocks stale write when authority changes; rejects mixed native updates',async()=>{
 const f=bridgeFixture('sheets');await f.bridge.read("'Orders'!A1:T1000");f.setMode('firestore');
 await assert.rejects(f.bridge.updates([{range:"'Orders'!O3",value:true}]),/Refresh Marketplace/);
 await f.bridge.read("'Orders'!A1:T1000");await assert.rejects(f.bridge.updates([{range:"'Orders'!O3",value:true},{range:"'Pricing & Fees'!C2",value:3}]),/Mixed primary/);
});
test('archive and stock-return activity use one native batch',async()=>{
 const f=bridgeFixture();await f.bridge.read("'Orders'!A1:T1000");await f.bridge.archive(2,[['time','Stock Received','','item',1,'actor','']]);const m=f.calls.at(-1).data.mutations;
 assert.equal(m[0].op,'archive');assert.equal(m[1].kind,'activity');assert.equal(f.legacy.length,0);
});

test('native report missing does not silently fall back and stale archive identity is rejected',async()=>{const f=bridgeFixture();await assert.rejects(f.bridge.read("'Sales History'!A1:F50"),/report incomplete/);assert.throws(()=>nativeMarketArchiveOrder(view,2,'wrong order'),/changed/);});
