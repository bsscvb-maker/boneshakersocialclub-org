import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindBftResultsToAppsScript} from '../bft-results-apps-script-binding.mjs';
const email='synthetic@example.invalid',uid='synthetic-bft-reader';
const gates={rulesReadOnly:true,roleParity:true,sourceReconciled:true,legacyFrozen:true,empty2027Verified:true,sparkConfirmed:true};
function harness(opts={}){
 let calls=[],lookups=0;const config={MODE:'firestore',VERIFIED_GATES:JSON.stringify(gates),API_KEY:'example',SERVICE_EMAIL:email,SERVICE_PASSWORD:'synthetic-password',SERVICE_UID:uid,...opts.config};
 const identity=()=>({email,isAdmin:true,permissions:{}});
 const authResponse={email,localId:uid,idToken:'x'.repeat(120),...opts.auth};
 const binding=bindBftResultsToAppsScript({identity,properties:{getProperty:k=>k==='ONEROAD_PLAN_POLICY'?opts.policy??'spark-only-20261226':config[k.replace('ONEROAD_BFT_RESULTS_','')]},drive:{getFileById:()=>{lookups++;return {getAccess:()=>opts.direct??'VIEW',getOwner:()=>({getEmail:()=> 'owner@example.invalid'})};}},fetch:(url,config)=>{calls.push({url,config});const isAuth=url.includes('identitytoolkit');return {getResponseCode:()=>isAuth?opts.authCode??200:opts.queryCode??429,getContentText:()=>JSON.stringify(isAuth?authResponse:[])};}});
 return {binding,calls,lookups:()=>lookups};
}
test('unauthenticated credentials not used for status, sheets mode, or denied users',()=>{for(const options of [{config:{MODE:'sheets'}},{direct:'NONE'},{policy:'unverified'}]){const h=harness(options);try{h.binding({action:'portalBftResultsStatus'},email);h.binding({action:'portalBftResultsList',year:'2026'},email);}catch{}assert.equal(h.calls.length,0);}});
test('one sign-in then bounded allowlisted query using pinned Firebase ID token',()=>{const h=harness();assert.throws(()=>h.binding({action:'portalBftResultsList',year:'2026',collection:'financeTransactions'},email),/free-plan limit/);assert.equal(h.calls.length,2);assert.equal(h.calls[1].config.headers.Authorization,'Bearer '+'x'.repeat(120));assert.deepEqual(JSON.parse(h.calls[1].config.payload).structuredQuery.from,[{collectionId:'bftResultsSalesReference'}]);assert.equal(JSON.parse(h.calls[1].config.payload).structuredQuery.limit,60);assert.equal(h.calls[1].config.followRedirects,false);});
test('wrong pinned identity or failed auth never sends Firestore query',()=>{for(const options of [{auth:{localId:'wrong'}},{authCode:403},{config:{SERVICE_PASSWORD:''}}]){const h=harness(options);assert.throws(()=>h.binding({action:'portalBftResultsList',year:'2026'},email));assert.ok(h.calls.length<=1);}});
test('provider denial never retries, exposes provider payload or falls back',()=>{const h=harness({queryCode:403});assert.throws(()=>h.binding({action:'portalBftResultsList',year:'2026'},email),/provider query failed/);assert.equal(h.calls.length,2);});
test('role is rechecked every time without a provider request for status',()=>{const h=harness();h.binding({action:'portalBftResultsStatus'},email);h.binding({action:'portalBftResultsStatus'},email);assert.equal(h.lookups(),2);assert.equal(h.calls.length,0);});
