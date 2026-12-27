// Staged Membership renewal intake projection; never copy authentication tokens or raw private payloads.
const norm=value=>String(value??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const payloadFields=Object.freeze(['lastName','firstName','submittedAt','roadName','sex','address','city','state','zip','phone','email','militaryService','militaryBranch','militaryYears','dob']);
const recordTypes=new Set(['renewal','prospectcarryover','administrativerenewal','membershipapplication']);
const scalar=v=>v==null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
export function projectMembershipRenewalIntake(rows){
 if(!Array.isArray(rows)||!Array.isArray(rows[0]))throw Error('Membership intake header missing');
 const heads=rows[0],col=label=>heads.findIndex(h=>norm(h)===label),type=col('recordtype'),email=col('email'),raw=col('rawjson');
 if([type,email,raw].some(i=>i<0))throw Error('Membership intake schema changed');
 const records=[];
 for(let i=1;i<rows.length;i++){
  const row=rows[i];
  if(!Array.isArray(row))throw Error('Invalid Membership intake row');
  if(!row.some(v=>String(v??'').trim()))continue;
  const recordType=String(row[type]??'').trim();
  if(!recordTypes.has(norm(recordType)))throw Error('Unknown Membership intake record type');
  let p={};if(row[raw]){try{p=JSON.parse(row[raw]);}catch{throw Error('Malformed Membership intake record');}}
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid Membership intake payload');
  const data={};
  if(norm(recordType)!=='membershipapplication')for(const field of payloadFields){
   if(Object.hasOwn(p,field)){if(!scalar(p[field]))throw Error('Unexpected Membership intake field type');data[field]=p[field]??'';}
  }
  records.push({sourceRow:i+1,recordType,email:String(row[email]??'').trim(),data});
 }
 return records;
}
export function membershipRenewalProjectionRows(records){
 if(!Array.isArray(records)||records.length>2500)throw Error('Invalid Membership intake projection');
 const ordered=records.slice().sort((a,b)=>a.sourceRow-b.sourceRow),seen=new Set(),rows=[['Record Type','Email','Raw JSON']];
 for(const r of ordered){
  if(!Number.isSafeInteger(r.sourceRow)||r.sourceRow<2||r.sourceRow>2500||seen.has(r.sourceRow)||!recordTypes.has(norm(r.recordType))||typeof r.email!=='string'||!r.data||Array.isArray(r.data)||Object.keys(r.data).some(k=>!payloadFields.includes(k)||!scalar(r.data[k])))throw Error('Unverified Membership intake projection');
  seen.add(r.sourceRow);
  // Retain positional gaps, because the existing first-renewal ordering uses source order.
  while(rows.length<r.sourceRow-1)rows.push([]);
  rows.push([r.recordType,r.email,JSON.stringify(r.data)]);
 }
 return rows;
}
