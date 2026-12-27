import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../docs/management/portal-navigation.js',import.meta.url),'utf8');
const gate=source.slice(source.indexOf('  const portalDataFetch = window.fetch;'),source.indexOf('  function allowed(user, key)'));
assert.ok(gate.startsWith('  const portalDataFetch')&&gate.includes('const scopedRequest'));
// Use the actual production action registry and forwarding fence in the isolated fixture.
const registries=source.split('\n').filter(line=>/^\s*const finance(?:TransactionRpcActions|AggregateActions|ControlActions|LegacyWriterActions)=/.test(line));
assert.equal(registries.length,4);
const fence=source.slice(source.indexOf('function financeLegacyWriteFetch('),source.indexOf('  const portalDataFetch = window.fetch;'));
assert.ok(fence.startsWith('function financeLegacyWriteFetch('));
const endpoint='https://example.test/verified-broker';
function run(permission){
 const calls=[];
 const sessionUser={isAdmin:false,permissions:permission,email:'test@example.test'};
 const context={URL,endpoint,sessionUser,isLimited:u=>Object.keys(u.permissions).length>0,window:{fetch:async(input,options)=>{calls.push([input,options]);return 'forwarded';}},
 document:{querySelector:()=>null},location:{href:'https://example.test/management/'},presidentEmail:'president@example.test',
 moduleLoadingKey:'membership',tabKey:()=> 'membership/other',activeTab:()=>null,
 membershipPermission:sheet=>'membership/'+sheet,
 canUse:(u,key,section,write)=>{const module=u.permissions[key],level=u.permissions[section];return write?module==='write'&&level==='write':['read','write'].includes(module)&&['read','write'].includes(level);}};
 vm.runInNewContext(registries.join('\n')+'\n'+fence+'\n'+gate,context);
 return {calls,request:(action,sheet,url=endpoint)=>context.window.fetch(url,{method:'POST',body:JSON.stringify({action,sheet})})};
}
test('authorized read-only Membership archive status and read are not blocked as writes',async()=>{
 const h=run({'membership':'read','membership/2024':'read'});
 assert.equal(await h.request('portalMembershipNativeStatus','2024'),'forwarded');
 assert.equal(await h.request('portalMembershipNativeRead','2024'),'forwarded');
 assert.equal(h.calls.length,2);
});
test('read-only Membership cannot mutate or read another section',async()=>{
 const h=run({'membership':'read','membership/2024':'read'});
 await assert.rejects(h.request('portalMembershipNativeMutate','2024'),/restricted/);
 await assert.rejects(h.request('portalMembershipNativeRead','2027'),/restricted/);
 await assert.rejects(h.request('portalMembershipNativeRead',''),/restricted/);
 assert.equal(h.calls.length,0);
});
test('native Membership action remains scoped to verified broker and exact writable section',async()=>{
 const h=run({'membership':'write','membership/2027':'write','membership/2024':'read'});
 assert.equal(await h.request('portalMembershipNativeMutate','2027'),'forwarded');
 await assert.rejects(h.request('portalMembershipNativeMutate','2024'),/restricted/);
 await assert.rejects(h.request('portalMembershipNativeRead','2027','https://example.test/elsewhere'),/read only/);
 assert.equal(h.calls.length,1);
});
