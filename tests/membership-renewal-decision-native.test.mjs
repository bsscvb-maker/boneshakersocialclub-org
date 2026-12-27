import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyRenewalDecisionView,renewalDecisionRows,createRenewalDecisionBridge} from '../docs/management/membership-renewal-decision-native.mjs';
const member={first:'Test',last:'Member',road:'Synthetic'},fixture=()=>({source:'firestore',header:['First Name','Last Name','Road Name','Decision','Decision Date','Notes','Recorded At'],revision:'v1',records:[{key:'synthetic',row:3,revision:'r1',cells:['Test','Member','Synthetic','','','','']}]});
test('renewal reads preserve gaps and reject duplicates',()=>{const v=fixture();assert.deepEqual(renewalDecisionRows(v),[v.header,[],v.records[0].cells]);v.records.push({...v.records[0],key:'other',row:4});assert.throws(()=>verifyRenewalDecisionView(v),/Duplicate/);});
test('native decision save validates exact provider readback and blocks legacy writes',async()=>{
 let requests=0,legacy=0,source='firestore';const b=createRenewalDecisionBridge({getSession:()=> 'owner',legacyRead:()=>{legacy++;},legacySave:()=>{legacy++;},request:async(a,data)=>{if(a.endsWith('Status'))return{sparkOnly:true,source};if(a.endsWith('Read'))return fixture();requests++;assert.equal(data.expectedRevision,'v1');assert.deepEqual(data.member,member);const v=fixture();v.records[0].cells[3]='Not Returning';return {...v,revision:'v2',verifiedWrites:1};}});
 await b.read();assert.deepEqual(await b.save(member,'Not Returning'),{source:'firestore',verifiedWrites:1});assert.equal(requests,1);await assert.rejects(b.assertLegacyWrite(),/Direct renewal/);source='sheets';await assert.rejects(b.assertLegacyWrite(),/authority changed/);assert.equal(legacy,0);
});
test('inactive mode continues established Sheets workflow; invalid authority does not fallback',async()=>{
 let reads=0,saves=0,source='sheets';const b=createRenewalDecisionBridge({getSession:()=> 'owner',request:async()=>({sparkOnly:true,source}),legacyRead:()=>{reads++;return [['legacy']];},legacySave:()=>{saves++;}});assert.deepEqual(await b.read(),[['legacy']]);await b.save(member,'Waiting');await b.assertLegacyWrite();source='unknown';await assert.rejects(b.save(member,'Waiting'));assert.equal(reads,1);assert.equal(saves,1);
});
test('uncertain native readback invalidates the save plan',async()=>{
 let writes=0;const b=createRenewalDecisionBridge({getSession:()=> 'owner',legacyRead:()=>assert.fail('legacy'),legacySave:()=>assert.fail('legacy'),request:async(a)=>a.endsWith('Status')?{sparkOnly:true,source:'firestore'}:a.endsWith('Read')?fixture():(writes++,{...fixture(),verifiedWrites:1})});await b.read();await assert.rejects(b.save(member,'Not Returning'),/readback mismatch/);await assert.rejects(b.save(member,'Not Returning'),/Refresh/);assert.equal(writes,1);
});
test('concurrent stale read cannot replace the saved view',async()=>{
 let count=0,begin,finish;const started=new Promise(r=>begin=r),hold=new Promise(r=>finish=r);
 const b=createRenewalDecisionBridge({getSession:()=> 'owner',legacyRead:()=>assert.fail('legacy'),legacySave:()=>assert.fail('legacy'),request:async(a)=>{if(a.endsWith('Status'))return{sparkOnly:true,source:'firestore'};if(a.endsWith('Read')){if(++count===1)return fixture();begin();return hold;}const v=fixture();v.records[0].cells[3]='Not Returning';return{...v,verifiedWrites:1};}});
 await b.read();const stale=b.read();await started;await b.save(member,'Not Returning');finish(fixture());await assert.rejects(stale,/changed during read/);
});
test('management page and scoped request wrapper wire the staged renewal bridge',async()=>{
 const {readFileSync}=await import('node:fs'),nav=readFileSync(new URL('../docs/management/portal-navigation.js',import.meta.url),'utf8'),page=readFileSync(new URL('../docs/management/index.html',import.meta.url),'utf8');assert.match(nav,/membershipPermission\(isDecision\?'2026 - Non Renewal':data.sheet\)/);assert.match(nav,/loadRenewalDecisions=async function\(\)\{return \(await bridge\(\)\)\.read\(\);\}/);assert.match(nav,/membership-renewal-decision-native\.mjs/);assert.match(page,/portal-navigation\.js\?v=20261227-membership-renewal-staged-v14/);
});
