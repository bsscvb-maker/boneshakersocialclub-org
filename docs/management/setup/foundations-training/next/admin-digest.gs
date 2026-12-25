function trainingAdminDigestRows_(enrollments,attendance,completions,roster,day){
 const groups={attestation:[],progress:[],assigned:[]};
 const dateLabel=value=>{
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value);
  return value&&Number.isFinite(new Date(value).getTime())?localDay(value):'';
 };
 const candidates=new Map();
 const key=(name,email)=>String(name||'').trim().toLowerCase()+'|'+String(email||'').trim().toLowerCase();
 const eligible=new Set(roster.filter(member=>!member.conflict&&member.email&&['active','prospect','pending'].includes(member.status.toLowerCase())&&!memberTrainingExempt_(member)).map(member=>key(member.name,member.email)));
 const verified=new Set(completions.filter(row=>row[5]===LMS_VERSION&&row[7]==='Official'&&row[8]==='Verified').map(row=>row[1]));
 const attended=new Map(attendance.filter(row=>row[8]===LMS_VERSION&&['Attestation pending','Signed','Leadership verified'].includes(row[9])).map(row=>[row[1],row]));
 for(const row of enrollments){
  const identity=key(row[2],row[3]);
  if(!eligible.has(identity)||row[5]!==LMS_VERSION||row[6]!=='Official'||String(row[17]).toLowerCase()==='true')continue;
  const attendanceRow=attended.get(row[0]);
  const inPerson=attendanceRow&&key(attendanceRow[2],attendanceRow[3])===identity?attendanceRow:null;
  const done=verified.has(row[0])||inPerson?.[9]==='Leadership verified'||Boolean(inPerson?.[9]==='Signed'&&inPerson[11]);
  let state;
  try{state=row[14]?JSON.parse(row[14]):null;}catch(error){state=null;}
  const sections=Array.isArray(state?.sections)?state.sections:[];
  const next=sections.length?sections.findIndex(section=>!section.passed)+1:0;
  const status=done?'done':inPerson||sections.length===7&&next===0?'attestation':row[10]||sections.some(section=>Number(section.watched)>0||section.passed)?'progress':'assigned';
  const priority={done:4,attestation:3,progress:2,assigned:1}[status];
  const updated=Date.parse(row[11]||row[7])||0;
  const prior=candidates.get(identity);
  if(prior&&(prior.priority>priority||prior.priority===priority&&prior.updated>=updated))continue;
  const due=dateLabel(row[8]);
  const parts=[];
  if(dateLabel(inPerson?.[4]))parts.push('Class '+dateLabel(inPerson[4]));
  if(status==='progress'&&next)parts.push('Section '+next+' of 7');
  if(['assigned','progress'].includes(status)&&dateLabel(row[7]))parts.push('Assigned '+dateLabel(row[7]));
  if(status==='progress'&&dateLabel(row[11]))parts.push('Last activity '+dateLabel(row[11]));
  if(due)parts.push((due<day?'Overdue since ':'Due ')+due);
  candidates.set(identity,{name:String(row[2]).trim(),status,priority,updated,detail:parts.join(' · ')});
 }
 for(const entry of candidates.values())if(entry.status!=='done')groups[entry.status].push(entry);
 for(const list of Object.values(groups))list.sort((a,b)=>a.name.localeCompare(b.name));
 return groups;
}

function trainingAdminDailyDigest(){
 const now=new Date();
 const hour=Utilities.formatDate(now,'America/New_York','HH');
 if(hour!=='10')return;
 const day=Utilities.formatDate(now,'America/New_York','yyyy-MM-dd');
 const properties=PropertiesService.getScriptProperties();
 const checked='LMS_ADMIN_DIGEST_LAST_CHECK';
 if(properties.getProperty(checked)===day)return;
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(2000))return;
 try{
  if(properties.getProperty(checked)===day)return;
  const book=SpreadsheetApp.openById(LMS_BOOK);
  const groups=trainingAdminDigestRows_(
   lmsTable_(book,'LMS Enrollments').rows.slice(1),
   lmsTable_(book,'LMS Attendance').rows.slice(1),
   lmsTable_(book,'LMS Completions').rows.slice(1),
   memberRoster_(),
   day
  );
  const total=Object.values(groups).reduce((sum,list)=>sum+list.length,0);
  if(!total){properties.setProperty(checked,day);return;}
  const to='president@boneshakerssocialclub.com',cc=LMS_OWNER;
  if(MailApp.getRemainingDailyQuota()<2)return;
  const entry=memberOutbox_({key:'training-admin-digest:'+day,name:'Training administrators',email:to+', '+cc,kind:'Daily outstanding training summary'});
  if(!entry){properties.setProperty(checked,day);return;}
  const sections=[['Assigned · not started',groups.assigned],['In progress',groups.progress],['Attestation pending',groups.attestation]];
  const intro=total+' '+(total===1?'member still has':'members still have')+' Foundations Training to complete.';
  const portal='https://boneshakerssocialclub.org/management/';
  const body=[intro,...sections.filter(([,list])=>list.length).map(([title,list])=>[title+' ('+list.length+')',...list.map(row=>row.name+(row.detail?' — '+row.detail:''))].join('\n')),'Open Membership → Training: '+portal].join('\n\n');
  try{
   MailApp.sendEmail({to,cc,subject:'BSSC Training | Daily outstanding summary — '+day,body,name:'BSSC Training',replyTo:to});
   memberOutboxFinish_(entry,'Sent');
  }catch(error){
   memberOutboxFinish_(entry,'Needs review','SEND_OUTCOME_REQUIRES_REVIEW');
   throw error;
  }finally{properties.setProperty(checked,day);}
 }finally{lock.releaseLock();}
}
