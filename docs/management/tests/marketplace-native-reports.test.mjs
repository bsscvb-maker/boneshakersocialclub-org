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
