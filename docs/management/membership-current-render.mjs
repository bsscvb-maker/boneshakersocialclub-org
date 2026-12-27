// Staged native Membership render contract; reuses existing roster derivation unchanged.
// No provider calls, writes, or activation. The provider must supply authorized records.
import {membershipRenewalProjectionRows} from './membership-renewal-projection.mjs';
const roster2027SheetColumns = 37;
const roster2027RenewalHeaders = ['Renewed On', 'Renewal #'];
const roster2027Range = "'2027'!1:856";
const roster2027ManualFormula = /^=IF\(TRUE,[\s\S]*,"BSSC roster manual override"\)$/i;

const roster2027HistoricalFields = ['Road Name','Sex','Sponsor','Start Year','Start Date','Lifer Clock Start Year','Sister Patch','Membership Type','Address','City','State','Zip','Phone','Email','Date of Birth','Member Classification'];
const roster2027SubmissionFields = {'Road Name':'roadName','Sex':'sex','Address':'address','City':'city','State':'state','Zip':'zip','Phone':'phone','Email':'email','Military Service':'militaryService','Military Branch':'militaryBranch','Years Served':'militaryYears'};
const roster2027EnrichedFields = new Set([...roster2027HistoricalFields, ...Object.keys(roster2027SubmissionFields), 'Year Count', 'Tenure']);
const roster2027HeaderKey = value => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const roster2027EnrichedKeys = new Set([...roster2027EnrichedFields].map(roster2027HeaderKey));

function buildCurrentRenewalRoster(rows, previousRows, renewalRows, today = new Date(), formulaRows = []) {
  if (!rows.length) return rows;
  const norm = roster2027HeaderKey;
  const headers = Array.from({length:roster2027SheetColumns}, (_, i) => rows[0][i] ?? ''), oldHeaders = previousRows[0] || [], rawHeaders = renewalRows[0] || [];
  const col = label => headers.findIndex(h => norm(h) === norm(label));
  const key = (row, hs) => ['Last Name','First Name'].map(label => norm(row[hs.findIndex(h => norm(h) === norm(label))])).join('|');
  const old = new Map();
  previousRows.slice(1).forEach(row => { const k=key(row,oldHeaders); if(k!=='|' && !old.has(k)) old.set(k,row); else if(old.has(k)) old.set(k,null); });
  const applications = new Set();
  const typeIndex = rawHeaders.findIndex(h=>norm(h)==='recordtype');
  const emailIndex = rawHeaders.findIndex(h=>norm(h)==='email');
  const emailKey = value => String(value || '').toLowerCase().trim();
  const firstRenewals = new Map();
  const latest = new Map(), jsonCol = rawHeaders.findIndex(h=>norm(h)==='rawjson');
  renewalRows.slice(1).forEach((row,index) => {
    if (norm(row[typeIndex]) === 'membershipapplication') {
      const email = emailKey(row[emailIndex]);
      if (email) applications.add(email);
      return;
    }
    try {
      const p=JSON.parse(row[jsonCol] || '{}'), k=norm(p.lastName)+'|'+norm(p.firstName);
      const submittedTime=Date.parse(p.submittedAt || '');
      const time=Number.isFinite(submittedTime) ? submittedTime : index;
      if(k!=='|' && Number.isFinite(submittedTime) && (!firstRenewals.has(k) || submittedTime<firstRenewals.get(k).time)) firstRenewals.set(k,{time:submittedTime,index});
      if(k!=='|' && (!latest.has(k) || time>=latest.get(k).time)) latest.set(k,{p,time});
    } catch(error) { /* Leave the live roster intact for malformed payloads. */ }
  });
  const renewalOrder=new Map([...firstRenewals.entries()].sort((a,b)=>a[1].time-b[1].time || a[1].index-b[1].index).map(([k,v],i)=>[k,{...v,number:i+1}]));
  const renewalDateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  return rows.map((original,index) => {
    if(!index) return [...headers,...roster2027RenewalHeaders];
    const row = original.slice(0, roster2027SheetColumns);
    const k=key(row,headers), prior=old.get(k), submission=latest.get(k)?.p;
    const isManual = i => roster2027ManualFormula.test(String(formulaRows[index]?.[i] ?? ''));
    const canFill = i => i >= 0 && !isManual(i);
    const blank = value => String(value ?? '').trim()==='' || /^#(NUM!|VALUE!|N\/A|REF!|ERROR!)/.test(String(value));
    if(prior) roster2027HistoricalFields.forEach(label => {
      const i=col(label), j=oldHeaders.findIndex(h=>norm(h)===norm(label));
      if(canFill(i) && j>=0 && blank(row[i]) && !blank(prior[j])) row[i]=prior[j];
    });
    if(submission) {
      Object.entries(roster2027SubmissionFields).forEach(([label,field]) => { const i=col(label); if(canFill(i) && !blank(submission[field])) row[i]=submission[field]; });
      const i=col('Date of Birth'), match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(submission.dob || '');
      if(canFill(i) && match) row[i]=Number(match[2])+'/'+Number(match[3])+'/'+match[1];
    }
    const start=col('Start Date'), year=col('Start Year'), clock=col('Lifer Clock Start Year'), count=col('Year Count'), tenure=col('Tenure');
    const dateText=String(row[start] || '').trim(), match=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateText);
    const date=match ? new Date(Number(match[3]),Number(match[1])-1,Number(match[2])) : null;
    const validDate=date && date.getFullYear()>=1900 && date<=today && date.getMonth()===Number(match[1])-1 && date.getDate()===Number(match[2]);
    if(canFill(year) && blank(row[year]) && validDate) row[year]=String(date.getFullYear());
    const startYear=Number(row[year]), validYear=Number.isInteger(startYear) && startYear>=1900 && startYear<=today.getFullYear();
    if(canFill(clock) && blank(row[clock]) && validYear) row[clock]=String(startYear);
    const clockYear=Number(row[clock]);
    if(canFill(count) && blank(row[count]) && clockYear>=1900 && clockYear<=today.getFullYear()) row[count]=String(today.getFullYear()-clockYear);
    if(canFill(tenure) && (blank(row[tenure]) || /^12[0-9] years/.test(String(row[tenure])))) {
      if(validDate) {
        let years=today.getFullYear()-date.getFullYear(), months=today.getMonth()-date.getMonth(), days=today.getDate()-date.getDate();
        if(days<0) { months--; days+=new Date(today.getFullYear(),today.getMonth(),0).getDate(); }
        if(months<0) { years--; months+=12; }
        row[tenure]=years+' years, '+months+' months, '+days+' days';
      } else if(validYear) row[tenure]='Approximately '+(today.getFullYear()-startYear)+' years (start year only)';
    }
    if(canFill(start) && blank(row[start]) && validYear) row[start]=String(startYear)+' (exact date not recorded)';
    while(row.length<headers.length) row.push('');
    const first=renewalOrder.get(k);
    row.renewalSubmittedAt = first ? first.time : null;
    const initialEnrollment = !first && applications.has(emailKey(row[col('Email')]));
    const automatic = first ? [renewalDateFormat.format(new Date(first.time)), first.number]
      : initialEnrollment ? ['New Member', 'N/A'] : ['', ''];
    row.push(...automatic.map((value, i) => {
      const column = roster2027SheetColumns + i;
      return isManual(column) ? original[column] ?? '' : value;
    }));
    return row;
  });
}


export function renderNativeCurrentMembership({rows,previousRows,projectedIntake,formulaRows,today=new Date()}){
 if(!Array.isArray(rows)||!Array.isArray(previousRows)||!Array.isArray(formulaRows)||!Array.isArray(rows[0])||rows[0].length!==39||!Array.isArray(previousRows[0])||rows.length>2500||previousRows.length>2500||formulaRows.length>2500) throw Error('Current roster layout not verified');
 if(rows.some(row=>!Array.isArray(row)||row.length>39)||formulaRows.some(row=>!Array.isArray(row)||row.length>39))throw Error('Invalid current roster row');
 const headers=rows[0].map(roster2027HeaderKey);
 if(!['lastname','firstname','email','startdate','renewedon','renewal'].every(k=>headers.includes(k))||headers[37]!=='renewedon'||headers[38]!=='renewal')throw Error('Current roster schema changed');
 if(!(today instanceof Date)||!Number.isFinite(today.getTime()))throw Error('Invalid display date');
 const projectedRows=membershipRenewalProjectionRows(projectedIntake);
 const rendered=buildCurrentRenewalRoster(rows,previousRows,projectedRows,today,formulaRows);
 if(rendered.length!==rows.length||rendered.some(row=>row.length!==39))throw Error('Rendered roster layout mismatch');
 return rendered;
}
// Compare derived values and original row position without returning personal data.
export function verifyCurrentMembershipRender(expected,actual){
 const mismatches=[];
 if(!Array.isArray(expected)||!Array.isArray(actual)||expected.length!==actual.length)return {verified:false,rows:0,mismatches:[{kind:'row-count'}]};
 for(let r=0;r<expected.length;r++){
  if(!Array.isArray(expected[r])||!Array.isArray(actual[r])||expected[r].length!==actual[r].length){mismatches.push({row:r+1,kind:'width'});continue;}
  for(let c=0;c<expected[r].length;c++)if(String(expected[r][c]??'')!==String(actual[r][c]??''))mismatches.push({row:r+1,column:c+1});
  if((expected[r].renewalSubmittedAt??null)!==(actual[r].renewalSubmittedAt??null))mismatches.push({row:r+1,kind:'renewal-order'});
 }
 return {verified:mismatches.length===0,rows:expected.length,mismatches};
}
