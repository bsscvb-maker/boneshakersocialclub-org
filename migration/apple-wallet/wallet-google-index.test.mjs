import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePrivateGoogleCard,privateBindingProperties} from './wallet-google-index.mjs';
const binding={uid:'fictional-uid',rosterEmail:'fictional@example.invalid',loginEmail:'fictional@example.invalid',firstName:'Fictional',lastName:'Member',memberKey:'fictional_private_member_key12345',testAccount:false};
const profile={status:'Active',year:'2026',firstName:'Fictional',lastName:'Member',membershipType:'General'};
const config={passTypeIdentifier:'pass.example.fictional',teamIdentifier:'ABCDEFGHIJ'};
let calls=0,passes=[];
const sign=async({pass})=>{calls++;passes.push(pass);return Buffer.concat([Buffer.from('504b0304','hex'),Buffer.from(JSON.stringify(pass))]);};
const args={secret:Buffer.alloc(32,42),binding,profile,year:'2026',config,sign};
test('offline batch disabled by default and rejects test accounts, mismatches, stale roster before signing',async()=>{
 await assert.rejects(preparePrivateGoogleCard(args));
 for(const changes of [{binding:{...binding,testAccount:true}},{binding:{...binding,revoked:true}},{year:'2027'},{profile:{...profile,status:'Inactive'}},{profile:{...profile,firstName:'Different'}}])await assert.rejects(preparePrivateGoogleCard({...args,enabled:true,...changes}));
 assert.equal(calls,0);
});
test('renewal retains serial and QR, changes annual content and digest; properties contain no raw QR or secret',async()=>{
 const a=await preparePrivateGoogleCard({...args,enabled:true});
 const b=await preparePrivateGoogleCard({...args,enabled:true,year:'2027',profile:{...profile,year:'2027'}});
 assert.equal(passes[0].serialNumber,passes[1].serialNumber);
 assert.equal(passes[0].barcodes[0].message,passes[1].barcodes[0].message);
 assert.notEqual(a.card.profileHash,b.card.profileHash);assert.notEqual(a.card.sha256,b.card.sha256);
 const props=privateBindingProperties(b,'fictional_file_id_123456789');
 const keys=Object.keys(props);assert.equal(keys.length,2);assert.match(keys[0],/^WALLET_MEMBER_[a-f0-9]{64}$/);assert.match(keys[1],/^WALLET_QR_[a-f0-9]{64}$/);
 assert.equal(JSON.parse(props[keys[0]]).card.year,'2027');
 assert.ok(!JSON.stringify(props).includes(binding.memberKey));assert.ok(!JSON.stringify(props).includes(passes[0].barcodes[0].message.split('#t=')[1]));
 assert.throws(()=>privateBindingProperties({...b,bytes:Buffer.from('modified')},'fictional_file_id_123456789'));
});
