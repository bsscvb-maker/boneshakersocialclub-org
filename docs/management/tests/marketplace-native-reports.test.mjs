import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeSalesLines,nativeFulfillmentReport,nativeSalesReport} from '../marketplace-native-reports.mjs';
const make=(id,items,subtotal='12.00',status='')=>['9/8/2026 3:41 PM',id,'','','Customer','','','',items,subtotal,'0',subtotal,'Paid — Local Pickup','TRUE','TRUE','FALSE','9/9/2026','','Note',status];
test('native line report reproduces item splits, dates, count, and quantity',()=>{
 const lines=nativeSalesLines([make('A','Shirt x2 | Pin x1'),make('B','Hat x3')]);
 assert.deepEqual(lines,[['Sep 8, 2026 3:41 PM','A','Shirt','2','Paid — Local Pickup','1'],['Sep 8, 2026 3:41 PM','A','Pin','1','Paid — Local Pickup','2'],['Sep 8, 2026 3:41 PM','B','Hat','3','Paid — Local Pickup','3']]);
});
test('fulfillment report excludes deleted orders; preserves readiness and notes',()=>{
 const rows=nativeFulfillmentReport([make('A','Shirt x2'),make('B','Hat x1','10','Deleted')]);
 assert.equal(rows.length,5);assert.deepEqual(rows[4],['2','A','Customer','Shirt x2','Paid — Local Pickup','Ordered from Manufacturer','READY','','9/9/2026','','Note','Open Order']);
});
test('sales totals use cents, require matching native financial cost records',()=>{
 const order=make('A','Shirt x2','12.34'),f=['A','','','','','','','','','5.12'];
 const r=nativeSalesReport([order],[f]);assert.deepEqual(r[2],['ITEM LINES SOLD','1','TOTAL PIECES','2','TOTAL ITEM SALES','$12.34']);assert.equal(r[3][5],'$5.12');
 assert.throws(()=>nativeSalesReport([order],[]),/required/);assert.throws(()=>nativeSalesReport([order],[['B','','','','','','','','','5.12']]),/mismatch/);
});
test('malformed quantities fail rather than silently drop items',()=>assert.throws(()=>nativeSalesLines([make('A','Shirt xbogus')]),/quantity/));
import {nativeFinancialRows,nativeManufacturerRows,nativeDashboardMetrics} from '../marketplace-native-reports.mjs';
test('financial report requires explicitly verified actual fee, never invents zero',()=>{
 const rows=[make('A','Shirt x2','12')],prices=Array.from({length:11},()=>[]);prices[10]=Array(10).fill('');prices[10][8]='Shirt';prices[10][9]='$2.00';
 assert.throws(()=>nativeFinancialRows(rows,prices,[],new Map()),/Actual payment fee missing/);
 const f=nativeFinancialRows(rows,prices,[],new Map([['A','$1.00']]));
 assert.equal(f[0][10],'$7.00');assert.equal(f[0][12],'OK');
 const d=nativeDashboardMetrics(rows,f,[],400);assert.equal(d.profit,'$7.00');assert.equal(d.pieces,'2');
});
test('manufacturer excludes in-house and already-submitted order lines',()=>{
 const p=Array.from({length:11},()=>[]);p[10]=Array(10).fill('');p[10][8]='Shirt';p[10][9]='$2.00';
 const order=make('A','Shirt x2 | BSSC Lapel Pin (OS) x1');order[13]='FALSE';
 assert.deepEqual(nativeManufacturerRows([order,make('B','Shirt x9')],p,[]),[['Shirt','One Size','','2','$2.00','$4.00']]);
});
test('historical explicit credit fee override and cost distinction survive migration',()=>{
 const order=make('A','Zip-Up Hoodie (XL, Red) x1','20');
 order[11]='24.48';
 const ref=Array.from({length:37},()=>[]);ref[17]=['style','size','$42.75'];
 const f=nativeFinancialRows([order],[],ref,new Map([['A',{actualFee:'$0.00',creditFeeOverride:'$3.25',netUsesCreditFee:true}]]));
 assert.equal(f[0][6],'$3.25');assert.equal(f[0][8],'$21.23');assert.equal(f[0][9],'$0.00');
 order[13]='FALSE';assert.equal(nativeManufacturerRows([order],[],ref)[0][4],'$42.75');
});
