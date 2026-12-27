// Scoped renewal decisions bridge. Broker ownership is explicit; never fall back on errors.
const hdr=['First Name','Last Name','Road Name','Decision','Decision Date','Notes','Recorded At'];
const choices=new Set(['Waiting','Not Returning','Not Eligible to Renew']);
const key=(first,last)=>(String(first??'').trim()+'|'+String(last??'').trim()).toLowerCase();
function decision(value){const s=String(value??'').trim().toLowerCase();return s==='not returning'?'Not Returning':['not eligible to renew','not allowed to return'].includes(s)?'Not Eligible to Renew':'Waiting';}
export function verifyRenewalDecisionView(view){
 if(view?.source!=='firestore'||typeof view.revision!=='string'||!view.revision||JSON.stringify(view.header)!==JSON.stringify(hdr)||!Array.isArray(view.records)||view.records.length>499)throw Error('Renewal decision source not verified');
 const keys=new Set(),rows=new Set(),ids=new Set();
 for(const r of view.records){
  if(typeof r?.key!=='string'||!r.key||ids.has(r.key)||typeof r.revision!=='string'||!r.revision||!Number.isSafeInteger(r.row)||r.row<2||r.row>500||rows.has(r.row)||!Array.isArray(r.cells)||r.cells.length!==7||!r.cells.every(v=>typeof v==='string'&&v.length<=10000)||!r.cells[0].trim()||!r.cells[1].trim())throw Error('Invalid renewal decision record');
  const k=key(r.cells[0],r.cells[1]);if(keys.has(k))throw Error('Duplicate renewal decision');
  keys.add(k);rows.add(r.row);ids.add(r.key);
 }
 return view;
}
export function renewalDecisionRows(view){verifyRenewalDecisionView(view);const out=[view.header.slice()];for(const r of view.records.slice().sort((a,b)=>a.row-b.row)){while(out.length<r.row-1)out.push([]);out.push(r.cells.slice());}return out;}
export function createRenewalDecisionBridge({request,getSession,legacyRead,legacySave}){
 let owner=null,generation=0,nativeSeen=false,view=null,saving=false,epoch=0;
 function session(){const current=getSession();if(!current)throw Error('Sign in to Membership');if(owner!==current){owner=current;generation++;nativeSeen=false;view=null;saving=false;epoch++;}return {current,generation};}
 function check(c){if(c.current!==getSession()||c.generation!==generation)throw Error('Membership sign-in changed; reopen');}
 async function rpc(action,data,c){check(c);const r=await request('portalMembershipRenewalDecision'+action,{sheet:'Renewal Decisions',...data});check(c);return r;}
 async function authority(c){const r=await rpc('Status',{},c);if(r?.sparkOnly!==true||!['sheets','firestore'].includes(r.source))throw Error('Renewal authority unavailable');if(r.source==='sheets'&&nativeSeen)throw Error('Renewal authority changed unexpectedly; reopen');if(r.source==='firestore')nativeSeen=true;return r.source;}
 return {
  async read(){const c=session(),start=epoch;if(saving)throw Error('Renewal save in progress');const s=await authority(c);if(start!==epoch||saving)throw Error('Renewal decisions changed during read');if(s==='sheets'){const r=await legacyRead();check(c);if(nativeSeen||start!==epoch||saving)throw Error('Renewal authority changed during read');return r;}const r=verifyRenewalDecisionView(await rpc('Read',{},c));check(c);if(start!==epoch||saving)throw Error('Renewal decisions changed during read');view=r;return renewalDecisionRows(r);},
  async save(member,selected){if(!choices.has(selected)||!member||typeof member.first!=='string'||!member.first.trim()||typeof member.last!=='string'||!member.last.trim()||typeof member.road!=='string')throw Error('Invalid renewal decision');const c=session(),s=await authority(c);
   if(s==='sheets'){check(c);return legacySave(member,selected);}
   if(saving||!view)throw Error('Refresh renewal decisions before saving');
   const before=view;view=null;saving=true;epoch++;
   try{const updated=verifyRenewalDecisionView(await rpc('Save',{expectedRevision:before.revision,member:{first:member.first,last:member.last,road:member.road},decision:selected},c));check(c);
    const r=updated.records.find(r=>key(r.cells[0],r.cells[1])===key(member.first,member.last)),old=before.records.find(r=>key(r.cells[0],r.cells[1])===key(member.first,member.last));
    if(updated.verifiedWrites!==1||!r||decision(r.cells[3])!==selected||r.cells[2].trim().toLowerCase()!==member.road.trim().toLowerCase()||old&&(r.row!==old.row||r.key!==old.key))throw Error('Renewal save readback mismatch; reopen before retry');
    view=updated;return {source:'firestore',verifiedWrites:1};
   }finally{if(c.generation===generation)saving=false;}
  },
  async assertLegacyWrite(){const c=session();if(await authority(c)!=='sheets')throw Error('Direct renewal spreadsheet writes disabled; use the verified renewal editor');check(c);}
 };
}
