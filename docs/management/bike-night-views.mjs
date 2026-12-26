// Offline-derived views for the current Bike Nights workbook contract.
// No Sheets or Firestore transport; live integration stays behind source gate.
// Input must be the verified, stable source order (especially same-date ties).
const DAY=86400000, ORIGIN=25569;
const HEADER=['Club','Date','Time','Month','Day','Location','Visited?','Plan to Attend?'];
const KEYS=['club','dateLocal','dateSerial','timeText','location','visited','planToAttend','schemaVersion'];
const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const fail=m=>{throw Error(m)};
const fromSerial=n=>new Date((n-ORIGIN)*DAY);
const dateFmt=n=>{const d=fromSerial(n);return (d.getUTCMonth()+1)+'/'+d.getUTCDate()+'/'+d.getUTCFullYear()};
const shortFmt=n=>dateFmt(n).split('/').slice(0,2).join('/');
const names=new Intl.Collator('en-US',{sensitivity:'base'});
const monthFmt=new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'});
const dayFmt=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'});
const toSerial=s=>Math.round(Date.parse(s+'T00:00:00Z')/DAY)+ORIGIN;
const sameClub=(a,b)=>names.compare(a,b)===0;
const fixedClub='Boneshakers S.C. Virginia Beach',fixedBeach='Beach Side 81';
const excluded=[fixedClub,fixedBeach,'Beach Side 81 - Ride Night'];
const flag=v=>v===null?'':v?'TRUE':'FALSE';
const own=(o,k)=>Object.hasOwn(o,k);
function validate(r){
 if(!r||Object.keys(r).length!==KEYS.length||KEYS.some(k=>!own(r,k))||r.schemaVersion!==1||!dateOk(r.dateLocal)||!Number.isSafeInteger(r.dateSerial)||fromSerial(r.dateSerial).toISOString().slice(0,10)!==r.dateLocal||typeof r.club!=='string'||!r.club.trim()||typeof r.location!=='string'||!r.location.trim()||typeof r.timeText!=='string'||![true,false,null].includes(r.visited)||![true,false,null].includes(r.planToAttend))fail('Invalid Bike Nights record');
 return r;
}
const trimRow=row=>{while(row.length&&row.at(-1)==='')row.pop();return row;};
function trim(rows){for(let i=0;i<rows.length;i++)trimRow(rows[i]);while(rows.length&&!rows.at(-1).length)rows.pop();return rows;}
export function dateForWorkbook(now,timeZone='America/Los_Angeles'){
 if(!Number.isFinite(now))fail('Invalid clock');
 const p=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>p.find(v=>v.type===k).value).join('-');
}
export function deriveBikeNightViews(records,{today,formatted=false}={}){
 if(!Array.isArray(records)||records.length>219||!dateOk(today))fail('Bike Nights view inputs invalid');
 const rows=records.map(validate),current=toSerial(today),month=today.slice(0,7);
 const inMonth=r=>r.dateLocal.slice(0,7)===month;
 const currentMonth=rows.filter(inMonth),upcoming=currentMonth.filter(r=>r.dateSerial>=current);
 const totals=club=>rows.filter(r=>sameClub(r.club,club)&&r.visited===true).length;
 const visited=currentMonth.filter(r=>r.visited===true).length,planned=currentMonth.filter(r=>r.planToAttend===true).length,needed=Math.max(0,2-visited);
 const earliest=list=>list.reduce((best,r)=>!best||r.dateSerial<best.dateSerial?r:best,null);
 const bssc=earliest(upcoming.filter(r=>sameClub(r.club,fixedClub)));
 const beach=earliest(upcoming.filter(r=>sameClub(r.club,fixedBeach)));
 // Match the literal existing sheet formula even where the club name has
 // variants; a policy/name cleanup is not part of migration.
 const newChoices=upcoming.filter(r=>!excluded.some(c=>sameClub(r.club,c))&&totals(r.club)===0).sort((a,b)=>a.dateSerial-b.dateSerial);
 const choice=n=>newChoices[n]?newChoices[n].club+' — '+shortFmt(newChoices[n].dateSerial):'No additional unvisited club is available this month';
 const num=v=>formatted?String(v):v;
 const d=v=>formatted?dateFmt(v):v;
 const dashboard=Array.from({length:13},()=>[]);
 const put=(r,c,v)=>{while(dashboard.length<r)dashboard.push([]);while(dashboard[r-1].length<c)dashboard[r-1].push('');dashboard[r-1][c-1]=v;};
 put(1,1,'BSSC BIKE NIGHT DASHBOARD');put(1,8,"THIS MONTH'S SUGGESTED PLAN");
 put(2,1,monthFmt.format(fromSerial(current))+' '+today.slice(0,4)+'  •  Club visit goal: 2 visits this month');put(2,8,'BSSC is always on. Beach Side 81 Bike Night is included whenever it is available.');
 put(3,1,'CLUB VISITS COMPLETED');put(3,3,'VISITS STILL NEEDED');put(3,5,'PLANNED THIS MONTH');put(4,8,'ALWAYS ATTEND');
 put(5,1,visited+' / 2');put(5,3,num(needed));put(5,5,num(planned));put(5,8,bssc?'BSSC Bike Night — '+shortFmt(bssc.dateSerial)+' (always attend)':'No remaining BSSC Bike Night this month');
 put(7,1,needed===0?'GOAL MET — YOU HAVE HIT YOUR TWO CLUB VISITS FOR THE MONTH':'START WITH THE GOLD NEVER VISITED ROWS.CHECK PLAN TO ATTEND? ON RAW DATA - BIKE NIGHTS.');put(7,8,beach?'Beach Side 81 Bike Night — '+shortFmt(beach.dateSerial)+' (always a pick)':'No remaining Beach Side 81 Bike Night this month');
 put(9,1,'PRIORITY CLUBS TO VISIT THIS MONTH');put(9,8,'BEST NEW CLUB CHOICE');
 ['DATE','CLUB','TIME','LOCATION','VISITS','PLAN STATUS'].forEach((v,i)=>put(10,i+1,v));put(10,8,choice(0));
 const priority=upcoming.slice().sort((a,b)=>a.dateSerial-b.dateSerial||totals(a.club)-totals(b.club));
 if(!priority.length)put(11,1,'No upcoming bike nights this month');
 else priority.forEach((r,i)=>[d(r.dateSerial),r.club,r.timeText,r.location.replace(/,.*/,''),num(totals(r.club)),r.visited===true?'VISITED':r.planToAttend===true?'PLANNED':'NOT YET'].forEach((v,j)=>put(11+i,j+1,v)));
 put(12,8,'NEXT NEW CLUB CHOICE');put(13,8,choice(1));
 const clubs=[];
 rows.forEach(r=>{if(!clubs.some(c=>sameClub(c,r.club)))clubs.push(r.club);});
 clubs.sort(names.compare);
 const entries=clubs.map(club=>{
  const items=rows.filter(r=>sameClub(r.club,club)),history=items.filter(r=>r.visited===true);
  const last=history.length?Math.max(...history.map(r=>r.dateSerial)):null;
  const next=earliest(items.filter(r=>r.dateSerial>=current));
  return [club,num(history.length),last===null?'':d(last),items.some(r=>inMonth(r)&&r.planToAttend===true)?'PLANNED':'',history.length?'VISITED':'NEVER VISITED',next?d(next.dateSerial):'',next?.timeText??'',next?.location??''];
 });
 const scorecard=[
  ['BSSC CLUB VISIT SCORECARD'],[],['Choose clubs that are new to us or have been visited the least.'],[],
  ['UNIQUE CLUBS','','NEVER VISITED','','TOTAL VISITS','','PLANNED THIS MONTH'],
  [num(clubs.length),'',num(entries.filter(r=>r[4]==='NEVER VISITED').length),'',num(rows.filter(r=>r.visited===true).length),'',num(entries.filter(r=>r[3]==='PLANNED').length)],[],
  ['TIP: This scorecard updates from Raw Data - Bike Nights. Check Plan to Attend? when you choose a night, then check Visited? after you go.'],[],
  ['CLUB','TIMES VISITED','LAST VISIT','THIS MONTH','HISTORY STATUS','NEXT BIKE NIGHT','TIME','LOCATION'],...entries
 ];
 const raw=[HEADER.slice(),...rows.map(r=>[r.club,d(r.dateSerial),r.timeText,monthFmt.format(fromSerial(r.dateSerial)),dayFmt.format(fromSerial(r.dateSerial)),r.location,formatted?flag(r.visited):r.visited??'',formatted?flag(r.planToAttend):r.planToAttend??''])];
 return {dashboard:trim(dashboard),scorecard:trim(scorecard),raw:trim(raw)};
}
