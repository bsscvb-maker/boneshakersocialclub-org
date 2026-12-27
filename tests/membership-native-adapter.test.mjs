import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMembershipNativeRange,verifyMembershipNativeView,membershipNativeRead,membershipNativeUpdates,membershipNativeRosterEdits,membershipManualOverride,createMembershipNativeBridge} from '../docs/management/membership-native-adapter.mjs';
const fixture=()=>({source:'firestore',sheet:'2027',revision:'view-r1',header:['Name','Tenure','Status'],lastRow:5,records:[{key:'test-a',row:2,revision:'a',cells:['SYNTHETIC',2,'Active'],formulas:['','=YEAR(NOW())','']},{key:'test-b',row:4,revision:'b',cells:['SYNTHETIC 2',5,'Active'],formulas:['','','']}],writableColumns:[2]});
test('preserves source row gaps and formatted values',()=>assert.deepEqual(membershipNativeRead(fixture(),"'2027'!A1:C5"),[['Name','Tenure','Status'],['SYNTHETIC','2','Active'],[],['SYNTHETIC 2','5','Active']]));
test('formula and raw render options are preserved',()=>{assert.deepEqual(membershipNativeRead(fixture(),"'2027'!B2:B2",'FORMULA'),[['=YEAR(NOW())']]);assert.deepEqual(membershipNativeRead(fixture(),"'2027'!B2:B2",'UNFORMATTED_VALUE'),[[2]]);});
test('stable identity and original revision required for update',()=>assert.deepEqual(membershipNativeUpdates(fixture(),[{range:"'2027'!C4",value:'Inactive'}]),{sheet:'2027',expectedRevision:'view-r1',mutations:[{key:'test-b',row:4,expectedRevision:'b',cells:['SYNTHETIC 2',5,'Inactive']}]}));
test('reject protected formulas, missing rows, mixed scope, out-of-bounds ranges',()=>{for(const u of [{range:"'2027'!B2",value:2},{range:"'2027'!C3",value:'X'},{range:"'2026'!C2",value:'X'}])assert.throws(()=>membershipNativeUpdates(fixture(),[u]));assert.throws(()=>parseMembershipNativeRange("'2027'!A1:C3000"));});
test('duplicate provider rows are rejected',()=>{const v=fixture();v.records[1].row=2;assert.throws(()=>verifyMembershipNativeView(v,'2027'));});
test('native source error never falls back to Google Sheets',async()=>{let legacy=0;const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};throw Error('provider unavailable');},legacyRead:()=>{legacy++;return[];},legacyWrite:()=>{legacy++;}});await assert.rejects(b.read("'2027'!A1:C5"));assert.equal(legacy,0);});
test('explicit staged Sheets mode retains existing workflow',async()=>{let legacy=0;const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async()=>({sparkOnly:true,source:'sheets'}),legacyRead:()=>{legacy++;return[['legacy']];},legacyWrite:()=>{legacy++;}});assert.deepEqual(await b.read("'2027'!A1:C5"),[['legacy']]);await b.update([{range:"'2027'!C2",value:'Updated'}]);assert.equal(legacy,2);});
test('session changes during provider response fail closed',async()=>{let owner='old';const b=createMembershipNativeBridge({getSession:()=>owner,request:async()=>{owner='new';return{sparkOnly:true,source:'firestore'};},legacyRead:()=>{throw Error('must not fall back');},legacyWrite:()=>{throw Error('must not fall back');}});await assert.rejects(b.read("'2027'!A1:C5"),/sign-in changed/);});

test('current roster row-only ranges retain the 39 columns and gaps',()=>{
 const v=fixture();assert.deepEqual(membershipNativeRead(v,"'2027'!1:856"),membershipNativeRead(v,"'2027'!A1:C856"));assert.throws(()=>parseMembershipNativeRange("'2027'!1:2501"));
});
const currentFixture=()=>({source:'firestore',sheet:'2027',revision:'current-1',header:Array.from({length:39},(_,i)=>'H'+i),lastRow:856,records:[{key:'test-roster',row:4,revision:'row-1',cells:Array.from({length:39},(_,i)=>i===1?'example':i===38?'1':''),formulas:Array.from({length:39},(_,i)=>i===1?membershipManualOverride('example'):i===2?'=YEAR(NOW())':'')}],writableColumns:[1,38],overrideColumns:[1,38]});
test('direct native roster save preserves row identity and supports column 39',()=>{
 const v=currentFixture(),original=membershipNativeRead(v,"'2027'!1:856",'FORMULA');
 const plan=membershipNativeRosterEdits(v,[{row:4,column:1,value:'a"b'},{row:4,column:38,value:'2'}],original);
 assert.equal(plan.mutations.length,1);assert.equal(plan.mutations[0].expectedRevision,'row-1');assert.deepEqual(plan.mutations[0].manualOverrides,[1,38]);assert.equal(plan.mutations[0].cells[38],'2');assert.equal(membershipManualOverride('a"b'),'=IF(TRUE,"a""b","BSSC roster manual override")');
});
test('native roster rejects stale, duplicate, missing and protected edits',()=>{
 const v=currentFixture(),original=membershipNativeRead(v,"'2027'!1:856",'FORMULA');
 const u={row:4,column:1,value:'new'};
 for(const edits of [[{...u,row:3}],[{...u,column:2}],[u,u]])assert.throws(()=>membershipNativeRosterEdits(v,edits,original));
 original[3][1]='stale';assert.throws(()=>membershipNativeRosterEdits(v,[u],original),/changed/);
});
test('concurrent formatted and formula reads share one Firestore read',async()=>{
 let statuses=0,reads=0;
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{if(action.endsWith('Status')){statuses++;return{sparkOnly:true,source:'firestore'};}reads++;return currentFixture();},legacyRead:()=>{throw Error('Unexpected Sheets read');},legacyWrite:()=>{throw Error('Unexpected Sheets write');}});
 const [display,formula]=await Promise.all([b.read("'2027'!1:856"),b.read("'2027'!1:856",'FORMULA')]);
 assert.equal(display[3][1],'example');assert.equal(formula[3][1],membershipManualOverride('example'));assert.equal(statuses,1);assert.equal(reads,1);
});
test('native roster saves use verified mutation responses, never legacy writes',async()=>{
 let legacy=0,mutations=0;const v=currentFixture();
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action,plan)=>{if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};if(action.endsWith('Read'))return v;mutations++;assert.equal(plan.mutations[0].cells[38],'2');const saved=structuredClone(v);saved.records[0].cells[38]='2';saved.records[0].revision='row-2';return {...saved,revision:'current-2',verifiedWrites:1};},legacyRead:()=>{legacy++;},legacyWrite:()=>{legacy++;}});
 const original=await b.read("'2027'!1:856",'FORMULA');
 assert.deepEqual(await b.saveRoster([{row:4,column:38,value:'2'}],original,()=>{legacy++;}),{source:'firestore',verifiedWrites:1});assert.equal(mutations,1);assert.equal(legacy,0);
});
test('unverified roster write remains failed closed',async()=>{
 const v=currentFixture();let legacy=0;const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>action.endsWith('Status')?{sparkOnly:true,source:'firestore'}:action.endsWith('Read')?v:{verifiedWrites:0},legacyRead:()=>{legacy++;},legacyWrite:()=>{legacy++;}});
 const original=await b.read("'2027'!1:856",'FORMULA');await assert.rejects(b.saveRoster([{row:4,column:38,value:'2'}],original,()=>{legacy++;}));assert.equal(legacy,0);
});

test('only exact blank gray marker is editable outside override columns',()=>{
 const v=currentFixture();v.writableColumns.push(5,6);v.records[0].formulas[5]='=IF(TRUE,"","BSSC roster gray")';v.records[0].formulas[6]='=IF(TRUE,"","other")';
 const original=membershipNativeRead(v,"'2027'!1:856",'FORMULA');
 const change=membershipNativeRosterEdits(v,[{row:4,column:5,value:'verified'}],original).mutations[0];
 assert.equal(change.cells[5],'verified');assert.deepEqual(change.manualOverrides,[]);
 assert.throws(()=>membershipNativeRosterEdits(v,[{row:4,column:6,value:'x'}],original),/protected/);
 assert.throws(()=>membershipNativeRosterEdits(v,[{row:4,column:5,value:'=NOW()'}],original),/literal/);
});

test('once native authority is observed, unexpected Sheets status cannot silently downgrade reads or writes',async()=>{
 let source='firestore',legacy=0;
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>action.endsWith('Status')?{sparkOnly:true,source}:fixture(),legacyRead:()=>{legacy++;},legacyWrite:()=>{legacy++;}});
 await b.read("'2027'!A1:C5");source='sheets';
 await assert.rejects(b.read("'2027'!A1:C5"),/authority changed/);
 await assert.rejects(b.update([{range:"'2027'!C2",value:'Updated'}]),/authority changed/);
 assert.equal(legacy,0);
});
test('ambiguous native save invalidates the view and duplicate retry needs a verified refresh',async()=>{
 let writes=0,reads=0;
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};if(action.endsWith('Read')){reads++;return fixture();}writes++;throw Error('network failed');},legacyRead:()=>assert.fail('No Sheets'),legacyWrite:()=>assert.fail('No Sheets')});
 await b.read("'2027'!A1:C5");const update=[{range:"'2027'!C2",value:'Updated'}];
 await assert.rejects(b.update(update),/network failed/);await assert.rejects(b.update(update),/Refresh Membership/);
 assert.equal(writes,1);assert.equal(reads,1);
 await b.read("'2027'!A1:C5");assert.equal(reads,2);
});
test('explicit cache clear invalidates a pending request even if session token is unchanged',async()=>{
 let finish,started;
 const began=new Promise(r=>started=r),pending=new Promise(r=>finish=r);
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};started();return pending;},legacyRead:()=>assert.fail('No Sheets'),legacyWrite:()=>assert.fail('No Sheets')});
 const read=b.read("'2027'!A1:C5");await began;b.clear();finish(fixture());
 await assert.rejects(read,/sign-in changed/);
});
test('inflight stale read cannot overwrite a verified native save and concurrent save is refused',async()=>{
 let resolveRead,beginRead,resolveWrite,beginWrite,reads=0,writes=0;
 const reading=new Promise(r=>beginRead=r),readingResult=new Promise(r=>resolveRead=r),writing=new Promise(r=>beginWrite=r),writingResult=new Promise(r=>resolveWrite=r);
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};if(action.endsWith('Read')){if(++reads===1)return fixture();beginRead();return readingResult;}writes++;beginWrite();return writingResult;},legacyRead:()=>assert.fail('No Sheets'),legacyWrite:()=>assert.fail('No Sheets')});
 await b.read("'2027'!A1:C5");
 const stale=b.read("'2027'!A1:C5");await reading;
 const update=[{range:"'2027'!C2",value:'Updated'}],save=b.update(update);await writing;
 await assert.rejects(b.update(update),/Refresh Membership|save in progress/);await assert.rejects(b.read("'2027'!A1:C5"),/save in progress/);
 const latest=fixture();latest.revision='view-r2';latest.records[0].cells[2]='Updated';latest.records[0].revision='a2';resolveWrite({...latest,verifiedWrites:1});
 assert.deepEqual(await save,{source:'firestore',verifiedWrites:1});
 resolveRead(fixture());await assert.rejects(stale,/changed during read/);assert.equal(writes,1);
});


test('duplicate generic updates are refused before provider save',()=>{
 const u={range:"'2027'!C4",value:'Inactive'};
 assert.throws(()=>membershipNativeUpdates(fixture(),[u,{...u,range:"'2027'!C4:C4"}]),/Duplicate Membership update/);
});
test('incorrect native save readback fails closed on wrong value, key or row',async()=>{
 for(const kind of ['value','key','row']){
  const v=currentFixture();let writes=0,legacy=0;
  const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>{
   if(action.endsWith('Status'))return{sparkOnly:true,source:'firestore'};
   if(action.endsWith('Read'))return v;
   writes++;const result=structuredClone(v);result.revision='current-2';result.records[0].revision='row-2';
   if(kind!=='value')result.records[0].cells[38]='2';
   if(kind==='key')result.records[0].key='wrong';
   if(kind==='row')result.records[0].row=5;
   return {...result,verifiedWrites:1};
  },legacyRead:()=>{legacy++;},legacyWrite:()=>{legacy++;}});
  const original=await b.read("'2027'!1:856",'FORMULA'),edits=[{row:4,column:38,value:'2'}];
  await assert.rejects(b.saveRoster(edits,original,()=>{legacy++;}),/readback mismatch/);
  await assert.rejects(b.saveRoster(edits,original,()=>{legacy++;}),/Refresh Membership/);
  assert.equal(writes,1);assert.equal(legacy,0);
 }
});
test('in-flight Sheets read cannot publish stale data after native authority is observed',async()=>{
 let source='sheets',begin,finish;
 const started=new Promise(r=>begin=r),pending=new Promise(r=>finish=r);
 const b=createMembershipNativeBridge({getSession:()=> 'owner',request:async(action)=>action.endsWith('Status')?{sparkOnly:true,source}:fixture(),legacyRead:()=>{begin();return pending;},legacyWrite:()=>assert.fail('No write')});
 const old=b.read("'2027'!A1:C5");await started;
 source='firestore';assert.deepEqual(await b.read("'2027'!A1:C5"),membershipNativeRead(fixture(),"'2027'!A1:C5"));
 finish([['stale']]);await assert.rejects(old,/authority changed during read/);
});
test('legacy read result cannot cross a sign-out boundary',async()=>{
 let user='old',begin,finish;
 const started=new Promise(r=>begin=r),pending=new Promise(r=>finish=r);
 const b=createMembershipNativeBridge({getSession:()=>user,request:async()=>({sparkOnly:true,source:'sheets'}),legacyRead:()=>{begin();return pending;},legacyWrite:()=>assert.fail('No write')});
 const old=b.read("'2027'!A1:C5");await started;user='new';finish([['stale']]);await assert.rejects(old,/sign-in changed/);
});

test('portal current roster wiring follows broker authority, blocks direct writes after native cutover',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const nav=readFileSync(new URL('../docs/management/portal-navigation.js',import.meta.url),'utf8');
 const page=readFileSync(new URL('../docs/management/index.html',import.meta.url),'utf8');
 const script=nav.slice(nav.indexOf('/* OneRoad Membership: archive tabs'),nav.indexOf('/* Renewal decisions have a separate staged')).replace(/import\('\.\/membership-native-adapter\.mjs\?v=[^']+'\)/,'Promise.resolve({createMembershipNativeBridge})');
 assert.ok(script.startsWith('/* OneRoad Membership: archive tabs'));assert.ok(!script.includes("import('./membership-native-adapter"));
 assert.ok(page.includes("sheetName === '2027' && window.bsscMembershipSource?.('2027') !== 'firestore'"));
 assert.ok(page.includes('portal-navigation.js?v=20261227-membership-renewal-staged-v14'));
 let source='sheets',legacyReads=0,legacySaves=0,legacyWrites=0,nativeWrites=0;
 const v=currentFixture(),c={accessToken:'owner',MEMBERSHIP_SPREADSHEET_ID:'mock',currentMembershipSheet:'2027',
  createMembershipNativeBridge,window:{bsscNativeMembershipRequest:async(action,plan)=>{
   if(action.endsWith('Status'))return{sparkOnly:true,source};
   if(action.endsWith('Read'))return v;
   nativeWrites++;const saved=structuredClone(v);saved.records[0].cells[38]=plan.mutations[0].cells[38];saved.records[0].revision='row-2';return {...saved,revision:'current-2',verifiedWrites:1};
  }},
  getSheetValues:async()=>{legacyReads++;return [['legacy']];},getSheetRanges:async()=>[[]],
  loadMembershipSheetSource:async()=>{},updateSheetRanges:async()=>{legacyWrites++;},save2027RosterEdits:async()=>{legacySaves++;}};
 runInNewContext(script,c);
 const range="'2027'!1:856",edits=[{row:4,column:38,value:'2'}];
 await c.getSheetValues(range,'mock');await c.save2027RosterEdits(edits,[]);assert.equal(legacyReads,1);assert.equal(legacySaves,1);
 await c.updateSheetRanges('mock',[{range:"'2027'!AM4",value:'2'}]);assert.equal(legacyWrites,1);
 source='firestore';const original=await c.getSheetValues(range,'mock','FORMULA');
 assert.equal(c.window.bsscMembershipSource('2027'),'firestore');
 await c.save2027RosterEdits(edits,original);assert.equal(nativeWrites,1);assert.equal(legacySaves,1);
 await assert.rejects(c.updateSheetRanges('mock',[{range:"'2027'!AM4",value:'2'}]),/direct workbook writes/);
 source='sheets';await assert.rejects(c.updateSheetRanges('mock',[{range:"'2027'!AM4",value:'2'}]),/direct workbook writes/);assert.equal(legacyWrites,1);
});
