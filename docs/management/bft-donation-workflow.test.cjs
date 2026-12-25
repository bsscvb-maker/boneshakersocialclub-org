'use strict';
// Execute the actual portal workflow handlers against an in-memory synthetic sheet.
// No production credentials, browser session, network access, email or receipt output.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const source=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
function section(start,end){const a=source.indexOf('    function '+start+'('),b=source.indexOf('    function '+end+'(',a+1);assert(a>=0&&b>a);return source.slice(a,b)}
const code=[section('columnNumberToLetters','renderSponsorTable'),section('money','summarizeBftInKind'),section('transactionDateForInput','editRosterMember'),section('openBftDonationEditForm','openNewTransactionForm')].join('\n');
const helpers=String.raw`
const BFT_SPREADSHEET_ID='synthetic-only',accessToken='NO_REAL_TOKEN',tableEditModes={};
const headers=['Donation ID','Donor Name','Donor Contact Info','Email','Donation Item / Description','Amount ($)','Estimated Value ($)','Donation Category','Date Received','Notes','Coordinators Name','Receipt Requested (Yes/No)','Send Receipt (YES)','Receipt Status','Receipt Number','Receipt Sent Date & Time','Gross Amount','Fee','Net Amount','Donation Type','Message','Quantity'];
const rows=[[],[],headers],alerts=[],requests=[];
let panel=null,receiptHTML='',confirmSend=false,appendMode='normal',idReadFails=false;
function decode(s){return s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')}
class Control{
 constructor(tag,attrs,body=''){
  this.tag=tag;this.attrs=attrs;this.dataset={};this.value=attrs.value||'';this.textContent=body;this.style={};this.listeners={};this.disabled=false;
  for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;
  if(tag==='select'){const opts=[...body.matchAll(/<option value="([^"]*)"([^>]*)>/g)];this.value=decode((opts.find(o=>/selected/.test(o[2]))||opts[0]||['',''])[1])}
 }
 addEventListener(name,handler){this.listeners[name]=handler}
 async fire(name){if(this.listeners[name])await this.listeners[name]({preventDefault(){}})}
 focus(){} closest(){return {style:{}}}
 matches(selector){
  if(selector.startsWith('.'))return (this.attrs.class||'').split(' ').includes(selector.slice(1));
  if(selector.startsWith('#'))return this.attrs.id===selector.slice(1);
  const m=selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
  if(m)return Object.hasOwn(this.attrs,m[1])&&(m[2]===undefined||this.attrs[m[1]]===m[2]);
  return this.tag===selector;
 }
}
class Panel{
 constructor(){this.controls=[]}
 set innerHTML(html){
  this.controls=[];this.html=html;
  for(const m of html.matchAll(/<(input|select|button|form)\b([^>]*?)>(?:(?=)|)/g)){
   const tag=m[1],attrs={};for(const a of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=decode(a[2]||'');
   let body='';if(tag==='select'||tag==='button')body=html.slice(m.index+m[0].length,html.indexOf('</'+tag+'>',m.index));
   this.controls.push(new Control(tag,attrs,body));
  }
 }
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 querySelectorAll(s){const selectors=s.split(',');return this.controls.filter(c=>selectors.some(x=>c.matches(x)))}
 remove(){if(panel===this)panel=null}
 scrollIntoView(){}
}
const checkbox={checked:true},selected={classList:{add(){},remove(){}},querySelector(){return checkbox}},status={textContent:''};
const target={querySelector(s){if(s==='.table-tools')return {insertAdjacentElement(_pos,p){panel=p}};return s.startsWith('.transaction-entry')?panel:null},querySelectorAll(){return []}};
const document={getElementById(id){return id==='target'?target:status},createElement(){return new Panel()}};
const window={confirm(){return confirmSend},open(){return {document:{write(html){receiptHTML=html},close(){}},close(){}}}};
function alert(message){alerts.push(String(message))}
function cols(c){return [...c].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1}
async function getSheetValues(range,id){if(id!==BFT_SPREADSHEET_ID)throw Error('Production blocked');if(range==="'Tracking Tab'!A4:A"){if(idReadFails)throw Error('Synthetic read failure');return rows.slice(3).map(row=>[row[0]])}const m=range.match(/^'Tracking Tab'!([A-Z]+)([0-9]+):([A-Z]+)([0-9]+)$/);if(!m||m[2]!==m[4])throw Error('Unexpected range');return [rows[Number(m[2])-1]?.slice(cols(m[1]),cols(m[3])+1)||[]]}
async function updateSheetRanges(id,updates){if(id!==BFT_SPREADSHEET_ID)throw Error('Production blocked');requests.push({type:'update',updates:structuredClone(updates)});for(const u of updates){const m=u.range.match(/^'Tracking Tab'!([A-Z]+)([0-9]+)$/);if(!m)throw Error('Unexpected update');rows[Number(m[2])-1][cols(m[1])]=u.value}}
async function writePortalSheetRequest(url,options){if(!url.includes('synthetic-only'))throw Error('Production blocked');const value=JSON.parse(options.body).values[0];requests.push({type:'append',value:structuredClone(value)});if(appendMode==='failBefore')throw Error('Synthetic uncertain append');rows.push(value);if(appendMode==='failAfter')throw Error('Synthetic response lost')}
async function loadBftData(){panel=null}
function openNew(snapshot=rows){openNewBftDonationForm('target',headers,snapshot)}
function openEdit(index){openBftDonationEditForm('target',headers,structuredClone(rows[index]),index+1,selected)}
async function fillNew(name,submit=true){const control=label=>panel.querySelectorAll('[data-bft-field]').find(c=>c.dataset.bftField===label);control('Donor Name').value=name;const d=panel.querySelector('[data-bft-description]');d.value='Gift card';await d.fire('change');control('Estimated Value ($)').value='25';control('Receipt Requested (Yes/No)').value='Yes';if(submit)await panel.querySelector('form').fire('submit')}
`;
const tests=String.raw`(async()=>{
 openNew();await panel.querySelector('.transaction-cancel').fire('click');assert.equal(requests.length,0);
 // Earlier sequential IDs remain valid and unchanged.
 const legacy=Array(22).fill('');legacy[0]='BFTM-0001';legacy[1]='Synthetic legacy donor';rows.push(legacy);
 openNew();await fillNew('Synthetic donor one');assert.equal(rows.length,5);const first=4;assert.match(rows[first][0],/^BFTM-[0-9A-F]{32}$/);assert.equal(rows[first][5],'');assert.equal(rows[first][6],'25');assert.equal(rows[first][13],'Pending');assert.equal(rows[first][14],rows[first][0]);
 openEdit(first);assert.equal(panel.querySelector('[name="column13"]').attrs.readonly,'');assert.equal(panel.querySelector('[name="column14"]').attrs.readonly,'');assert.equal(panel.querySelector('[name="column15"]').attrs.readonly,'');
 await panel.querySelector('[data-mark-bft-receipt-sent]').fire('click');assert.match(alerts.at(-1),/Prepare the receipt/);assert.equal(rows[first][13],'Pending');
 await panel.querySelector('[data-prepare-bft-receipt]').fire('click');assert.match(alerts.at(-1),/Choose whether/);
 panel.querySelector('#bftGoodsProvided').value='yes';panel.querySelector('#bftGoodsDescription').value='fake';panel.querySelector('#bftGoodsValue').value='-1';await panel.querySelector('[data-prepare-bft-receipt]').fire('click');assert.match(alerts.at(-1),/estimated value/);assert.equal(rows[first][13],'Pending');
 panel.querySelector('#bftGoodsProvided').value='no';await panel.querySelector('[data-prepare-bft-receipt]').fire('click');assert.equal(rows[first][13],'Prepared');assert.match(receiptHTML,/Noncash contribution/);assert.match(receiptHTML,/No value is assigned/);
 const preparedWrites=requests.length;await panel.querySelector('[data-prepare-bft-receipt]').fire('click');assert.equal(requests.length,preparedWrites,'Prepared reprint does not rewrite state');
 await panel.querySelector('[data-mark-bft-receipt-sent]').fire('click');assert.equal(rows[first][13],'Prepared');
 confirmSend=true;await panel.querySelector('[data-mark-bft-receipt-sent]').fire('click');assert.equal(rows[first][13],'Sent');assert(rows[first][15]);const sentTime=rows[first][15];
 openEdit(first);const sentWrites=requests.length;panel.querySelector('#bftGoodsProvided').value='no';await panel.querySelector('[data-prepare-bft-receipt]').fire('click');assert.equal(requests.length,sentWrites);assert.equal(rows[first][13],'Sent');assert.equal(rows[first][15],sentTime);panel.remove();
 // A forged display state cannot mark a still-pending record sent.
 openNew();await fillNew('Synthetic donor two');const second=rows.length-1;openEdit(second);panel.querySelector('[name="column13"]').value='Prepared';await panel.querySelector('[data-mark-bft-receipt-sent]').fire('click');assert.equal(rows[second][13],'Pending');assert.match(alerts.at(-1),/not prepared/);
 // Managed fields are never written by generic edits, even if altered in DOM.
 const beforeManaged=requests.length;panel.querySelector('[name="column13"]').value='Sent';await panel.querySelector('form').fire('submit');assert.equal(requests.length,beforeManaged);assert.equal(rows[second][13],'Pending');assert.equal(panel,null);
 // Two operators starting from the same stale snapshot generate different IDs.
 const stale=structuredClone(rows);openNew(stale);await fillNew('Synthetic donor three');const third=rows.length-1;openNew(stale);await fillNew('Synthetic donor four');const fourth=rows.length-1;assert.notEqual(rows[third][0],rows[fourth][0]);
 // Double click submits only once.
 openNew();await fillNew('Synthetic double click',false);const form=panel.querySelector('form'),beforeDouble=requests.length;await Promise.all([form.fire('submit'),form.fire('submit')]);assert.equal(requests.length,beforeDouble+1);assert.equal(panel,null);
 // A lost append response is reconciled by its original ID, not replayed.
 appendMode='failAfter';openNew();const beforeLost=requests.length;await fillNew('Synthetic lost response');assert.equal(requests.length,beforeLost+1);assert.equal(panel,null);
 // An uncertain append not observed in Sheets blocks all resubmits.
 appendMode='failBefore';openNew();const beforeUnconfirmed=requests.length;await fillNew('Synthetic uncertain response');assert.match(alerts.at(-1),/could not be uniquely confirmed/);assert.equal(requests.length,beforeUnconfirmed+1);await panel.querySelector('form').fire('submit');assert.equal(requests.length,beforeUnconfirmed+1);assert(panel.querySelector('.transaction-save').disabled);panel.remove();appendMode='normal';
 // Check stale-row conflict and preserve legacy ID.
 const before=requests.length;openEdit(fourth);rows[fourth][0]='SYNTHETIC-ROW-MOVED';panel.querySelector('[name="column9"]').value='changed synthetic note';await panel.querySelector('form').fire('submit');assert.match(alerts.at(-1),/row moved or changed/);assert.equal(requests.length,before);assert.equal(rows[3][0],'BFTM-0001');
 console.log('PASS: original live handler code, 12 scenarios: cancel, legacy ID retained, unique ID, read-only receipt fields, pending rejection, declaration validation, prepare/reprint, sent confirmation and no regression, forged status rejection, stale simultaneous forms, double submission, lost-response reconciliation, uncertain retry hold, stale-row protection. No real donations or network.');
})()`;
const context=vm.createContext({console,assert,structuredClone,encodeURIComponent,Date,crypto});
vm.runInContext(helpers+'\n'+code+'\n'+tests,context).catch(e=>{console.error(e);process.exitCode=1});
