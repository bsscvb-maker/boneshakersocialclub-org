import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePrivateGoogleCard,privateBindingProperties,planPrivateGoogleIndex} from './wallet-google-index.mjs';
const config={passTypeIdentifier:'pass.example.fictional',teamIdentifier:'ABCDEFGHIJ'};
const secret=Buffer.alloc(32,5);
const sign=async({pass})=>Buffer.concat([Buffer.from('504b0304','hex'),Buffer.from(JSON.stringify(pass))]);
async function card(n,year='2027',changes={}){
 const binding={uid:'fictional-uid-'+n,rosterEmail:'fictional'+n+'@example.invalid',loginEmail:'fictional'+n+'@example.invalid',firstName:'Fictional',lastName:'Member '+n,memberKey:'fictional_private_member_key_'+n+'_123456789',testAccount:false,...changes};
 const profile={status:'Active',year,firstName:binding.firstName,lastName:binding.lastName};
 const prepared=await preparePrivateGoogleCard({enabled:true,secret,binding,profile,year,config,sign});
 return {prepared,fileId:'fictional_card_file_'+n+'_'+year};
}
const plan=(existing,uploads,extra={})=>planPrivateGoogleIndex({enabled:true,year:'2027',existing,uploads,...extra});
test('batch renewal replaces current metadata without changing stable QR or unrelated properties',async()=>{
 const old=await card(1,'2026'),next=await card(1),newMember=await card(2);
 const existing={...privateBindingProperties(old.prepared,old.fileId),OTHER:'keep'};
 const before={...existing};const result=plan(existing,[next,newMember]);
 assert.deepEqual(existing,before);assert.equal(result.summary.members,2);assert.equal(result.summary.changedProperties,3);assert.equal(result.privateDelta.OTHER,undefined);
 const updated={...existing,...result.privateDelta};
 assert.deepEqual(plan(updated,[next,newMember]).privateDelta,{});
});
test('batch plan fails closed on enabled release, duplicate and stale records, email collision, file collision or budget overflow',async()=>{
 const a=await card(1),b=await card(2),stale=await card(1,'2026');
 assert.throws(()=>planPrivateGoogleIndex({year:'2027',existing:{},uploads:[a]}),/disabled/);
 assert.throws(()=>plan({WALLET_RELEASE_APPROVED:'YES'},[a]),/Disable issuance/);
 assert.throws(()=>plan({},[a,a]),/Duplicate member/);
 assert.throws(()=>plan({},[stale]),/stale/);
 assert.throws(()=>plan({},[a,{...b,fileId:a.fileId}]),/Duplicate private card file/);
 const collision=await card(2,'2027',{loginEmail:a.prepared.binding.loginEmail});
 assert.throws(()=>plan({},[a,collision]),/Duplicate identity email/);
 assert.throws(()=>plan({},[a],{maxBytes:100}),/storage safety limit/);
});
test('existing QR consistency and officer privilege or identity change require manual review',async()=>{
 const a=await card(1),existing=privateBindingProperties(a.prepared,a.fileId);
 const member=Object.keys(existing).find(k=>k.startsWith('WALLET_MEMBER_')),qr=Object.keys(existing).find(k=>k.startsWith('WALLET_QR_'));
 const corrupt={...existing,[qr]:'wrong'};assert.throws(()=>plan(corrupt,[a]),/inconsistent/);
 assert.throws(()=>plan({...existing,['WALLET_QR_'+'a'.repeat(64)]:'other'},[a]),/Orphan QR/);
 const elevated=await card(1,'2027',{walletScanner:true});assert.throws(()=>plan(existing,[elevated]),/privilege change/);
 const renamed=await card(1,'2027',{firstName:'Renamed'});assert.throws(()=>plan(existing,[renamed]),/Identity/);
 const revoked={...existing,[member]:JSON.stringify({...JSON.parse(existing[member]),revoked:true})};assert.throws(()=>plan(revoked,[a]),/Identity/);
});
