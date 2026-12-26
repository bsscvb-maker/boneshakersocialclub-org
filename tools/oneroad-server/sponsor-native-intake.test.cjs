const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const ctx=vm.createContext({Utilities:{newBlob:s=>({getBytes:()=>Buffer.from(s)}),parseDate:s=>s},orQuickFields_:x=>x,OR_QUICK_PREFIX_:'root/',OR_SPON_BOOK_:'book',orPrivateSourceHash_:s=>crypto.createHash('sha256').update(s).digest('hex')});
for(const name of ['SponsorRequestBridge.gs','SponsorNativeIntake.gs'])vm.runInContext(fs.readFileSync(__dirname+'/'+name,'utf8'),ctx);
const h=vm.runInContext('OR_SR_HEADERS_.slice()',ctx),old=[46000,'Prior','old@example.invalid','','','Tier','20','Invoice','','BSSC-0001','Pending',46000,46030,'',false],fresh=[46001,'New','new@example.invalid','','','Tier','20','Invoice','=SUM(1,2)','BSSC-0002','Pending',46001,46031,'',false],doc={name:'root/sponsorRequests/requests-r000002',data:{sourceRow:2,sourceWorkbookId:'book',sourceSheet:'Requests',sourceHeaders:h,sourceCells:old},updateTime:'2026-12-26T12:00:00Z'};
const invoke=(fn,...args)=>{ctx.args=args;return vm.runInContext(fn+'(...args)',ctx)};
test('Native intake creates next document with nonexistence precondition and original schema',()=>{const p=invoke('orSpNativePlan_',[h,old],[h,old],[doc],fresh,'book','UTC');assert.equal(p.r,3);assert.equal(p.plan.writes.length,1);assert.equal(p.create.currentDocument.exists,false);assert.equal(p.create.update.fields.sourceCells[8],'=SUM(1,2)');assert.equal(invoke('orSpNativeProjectionRow_',fresh,'UTC')[8],"'=SUM(1,2)")});
test('Reject invalid input, pre-paid state and inconsistent invoice before provider write',()=>{for(const [i,v] of [[2,'bad'],[10,'Paid'],[14,true],[11,'']]){const b=fresh.slice();b[i]=v;assert.throws(()=>invoke('orSpNativeInput_',b,'UTC'))}});
test('Existing payment changed is reconciled atomically with new sponsor request and updateTime',()=>{const paid=old.slice();paid[10]='Paid';paid[13]=46002;paid[14]=true;const p=invoke('orSpNativePlan_',[h,paid],[h,paid],[doc],fresh,'book','UTC');assert.equal(p.plan.writes.length,2);assert.equal(p.plan.writes[0].currentDocument.updateTime,doc.updateTime);assert.equal(p.create.currentDocument.exists,false)});
test('Readback rejects changed data, wrong row or source identity',()=>{assert.doesNotThrow(()=>invoke('orSpNativeAssertDoc_',doc,2,old));assert.throws(()=>invoke('orSpNativeAssertDoc_',doc,3,old));const b=old.slice();b[8]='changed';assert.throws(()=>invoke('orSpNativeAssertDoc_',doc,2,b))});

test('Apps Script form serializes date objects at the caller boundary before passing the library',()=>{
 const dateParts='2026-12-26-18-51-00-123'.split('-').map(Number);
 const serial=Date.UTC(dateParts[0],dateParts[1]-1,dateParts[2],dateParts[3],dateParts[4],dateParts[5],dateParts[6])/86400000+25569;
 const row=fresh.slice();row[0]=serial;row[11]=serial;row[12]=serial+30;
 const out=invoke('orSpNativeInput_',row,'America/New_York');
 assert.equal(out[0],serial);assert.equal(out[11],serial);assert.equal(out[12],serial+30);
});
