import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarketplacePortalRouting} from '../marketplace-native-portal.mjs';
const book='market';
function fixture(getWriteTab){
 let mode='sheets',session='signed-in'; const calls=[];
 const section=(width,rows)=>({headers:Array(width).fill('header'),rows,keys:rows.map((_,i)=>'key'+i)});
 const order=Array(20).fill('');order[1]='ORDER-1';
 const view={source:'firestore',revision:'v1',reports:{Dashboard:[['native report']]},sections:{orders:section(20,[order]),activity:section(7,[]),vendorPayments:section(11,[])}};
 const legacy=Object.fromEntries(['read','batch','updates','cell','appendRow','appendRows','archive'].map(k=>[k,async(...args)=>{calls.push([k,...args]);return k==='batch'?args[0].map(()=>[['legacy']]):'legacy';}]));
 const router=createMarketplacePortalRouting({book,legacy,request:async(action,data)=>{calls.push([action,data]);if(action.endsWith('Status'))return {source:mode,sparkOnly:true};if(action.endsWith('Read'))return view;return {...view,verifiedWrites:data.mutations.length};},getSession:()=>session,uuid:()=> '11111111-1111-4111-8111-111111111111',stockReturns:()=>[['stamp','Stock Received','','item','1','actor','return']],onAudit:(...args)=>calls.push(['audit',...args]),getWriteTab});
 return {router,calls,setMode:v=>mode=v,setSession:v=>session=v};
}
test('legacy inactive and unrelated workbook helpers preserve original arguments',async()=>{
 const {router,calls}=fixture();
 await router.cell(book,'Orders',2,12,false);
 await router.appendRow(book,'Merchandise Activity',['row']);
 await router.updates('unrelated',[{range:"'Orders'!A2",value:'x'}]);
 await router.archive(1,'ORDER-1','reason','actor');
 assert.ok(calls.some(x=>x[0]==='cell'&&x[3]===2&&x[5]===false));
 assert.ok(calls.some(x=>x[0]==='appendRow'));
 assert.ok(calls.some(x=>x[0]==='updates'&&x[1]==='unrelated'));
 assert.ok(calls.some(x=>x[0]==='archive'&&x[2]==='ORDER-1'));
});
test('active existing cell + archive use scoped provider and one atomic stock return',async()=>{
 const {router,calls,setMode}=fixture();setMode('firestore');
 const rows=await router.batch(["'Orders'!A1:T1000","'Dashboard'!A1:A2"],book);
 assert.equal(rows[0][1][1],'ORDER-1');assert.deepEqual(rows[1],[['native report']]);
 await router.cell(book,'Orders',2,12,'Paid');
 await router.archive(1,'ORDER-1','reason','actor');
 const writes=calls.filter(x=>x[0]==='portalMarketplaceNativeMutate').map(x=>x[1]);
 assert.equal(writes[0].mutations[0].key,'key0');assert.equal(writes[0].mutations[0].row[12],'Paid');
 assert.deepEqual(writes[1].mutations.map(x=>x.op),['archive','create']);
 assert.equal(calls.filter(x=>['cell','archive','appendRows'].includes(x[0])).length,0);
});
test('sign-in changes clear loaded revision before mutation',async()=>{
 const {router,setMode,setSession}=fixture();setMode('firestore');await router.read("'Orders'!A1:T1000",book);setSession('another-account');
 await assert.rejects(router.cell(book,'Orders',2,12,'Paid'),/Refresh Marketplace/);
});

test('derived-only writes cannot bypass the active native report restriction',async()=>{
 const {router,calls,setMode}=fixture();setMode('firestore');
 await assert.rejects(router.updates(book,[{range:"'Dashboard'!A1",value:'stale'}]),/read-only/);
 assert.equal(calls.filter(x=>x[0]==='updates'||x[0]==='portalMarketplaceNativeMutate').length,0);
 setMode('sheets');await router.updates(book,[{range:"'Dashboard'!A1",value:'legacy'}]);
 assert.equal(calls.filter(x=>x[0]==='updates').length,1);
});

test('native mutation forwards current portal tab only, for service-side authorization',async()=>{
 let tab='orders';const {router,calls,setMode}=fixture(()=>tab);setMode('firestore');
 await router.read("'Orders'!A1:T1000",book);tab='fulfillment';await router.cell(book,'Orders',2,12,'Paid');
 assert.equal(calls.find(x=>x[0]==='portalMarketplaceNativeMutate')[1].tab,'fulfillment');
 assert(!calls.find(x=>x[0]==='portalMarketplaceNativeRead')[1]);
});
