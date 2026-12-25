import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walletEligible} from '../../docs/member-login/wallet.mjs';
const member={sparkReadOnly:true,testAccount:false,profile:{status:'Active',membershipType:'General'}};
test('active roster member gets the staged preview',()=>assert.equal(walletEligible(member),true));
test('test, prospect, incomplete and inactive accounts are denied',()=>{
 for(const value of [{...member,testAccount:true},{...member,testAccount:undefined},{...member,prospectAccess:true},{...member,activationRequired:true},{...member,profile:{status:'Inactive',membershipType:'General'}},{...member,profile:{status:'Active',membershipType:'Prospect'}},null])assert.equal(walletEligible(value),false);
});
