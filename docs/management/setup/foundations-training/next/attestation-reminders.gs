function attestationReminderEmail_(name, test, trainingDate, trackingToken) {
 const day=trainingDate instanceof Date?localDay(trainingDate):String(trainingDate||'').trim();
 const dayMs=/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day+'T00:00:00Z'):NaN;
 const todayMs=Date.parse(localDay(Date.now())+'T00:00:00Z');
 const days=(todayMs-dayMs)/86400000;
 const validDate=Number.isFinite(days)&&days>=0&&new Date(dayMs).toISOString().slice(0,10)===day;
 const classDate=validDate?new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(new Date(dayMs)):'';
 const attendance=validDate?'You attended BSSC Foundations training in person on '+classDate+'.':'Your in-person BSSC Foundations training is on record.';
 const subject=(test?'[TEST] ':'')+'Confirm your BSSC Foundations training';
 const base='https://script.google.com/macros/s/AKfycbz5mh45avqAvKNf7b-0OFvU46_MllMjwXyfGOJwtW0qUwpAA5rQZyKAImq5NAGDSniu/exec';
 const url=test?base:base+'?attestation='+encodeURIComponent(trackingToken);
 const message='Click below to confirm your attendance so we can close out your training record.';
 const testNote=test?'President-only preview. This button uses a sample link.':'';
 const html='<div style="background:#edf0f4;padding:24px 12px;font-family:Arial,sans-serif;color:#252a33"><table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;margin:auto;background:#fff"><tr><td bgcolor="#17191d" style="background:#17191d;border-bottom:4px solid #b72c3d;padding:19px 12px 17px;color:#fff"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed"><tr><td width="28%" align="center" valign="middle" style="padding:0 4px"><img src="https://boneshakerssocialclub.org/management/assets/boneshakers-est-2005-transparent.png" width="100" alt="BoneShakers Social Club original logo, established 2005" style="display:block;width:100%;max-width:100px;height:auto;border:0;border-radius:3px"></td><td width="44%" align="center" valign="middle" style="padding:0 3px;text-align:center"><div style="margin:0;color:#fff;font-family:Arial,sans-serif;font-size:35px;font-size:clamp(19px,5.6vw,35px);line-height:1.12;font-weight:bold">BoneShakers</div><div style="margin:5px 0 0;color:#fff;font-family:Arial,sans-serif;font-size:33px;font-size:clamp(19px,5.4vw,33px);line-height:1.12;font-weight:bold">Social Club</div></td><td width="28%" align="center" valign="middle" style="padding:0 4px"><img src="https://boneshakerssocialclub.org/management/assets/bikes-for-tykes-email.png" width="151" alt="Bikes for Tykes" style="display:block;width:100%;max-width:151px;height:auto;border:0"></td></tr><tr><td colspan="3" align="center" style="padding:14px 0 0;text-align:center"><h1 style="margin:0;color:#ff7a85;font-family:Arial,sans-serif;font-size:20px;line-height:1.2;font-weight:bold;letter-spacing:.2px">Foundations Training</h1></td></tr></table></td></tr><tr><td style="padding:28px;line-height:1.65">'+(test?'<p style="color:#a72c3a;font-weight:bold">'+testNote+'</p>':'')+'<p>Hi '+esc(name)+',</p><p>'+attendance+'</p><p>'+message+'</p><p><a href="'+esc(url)+'" style="display:block;background:#ad2838;color:#fff;padding:14px;text-align:center;text-decoration:none;border-radius:8px;font-weight:bold">Confirm my attendance</a></p><p>Thanks,<br>President Todd</p></td></tr><tr><td style="background:#17191d;color:#fff;padding:20px"><strong>STRONGER TOGETHER</strong><br>BoneShakers Social Club</td></tr></table></div>';
 return {subject,html,text:[testNote,'Hi '+name+',',attendance,message,'Confirm my attendance: '+url,'Thanks,\nPresident Todd'].filter(Boolean).join('\n\n')};
}

function sendAttestationReminders_(book,input) {
 const president='president@boneshakerssocialclub.com';
 const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
 if(!new RegExp('^'+uuid+'$','i').test(input.requestId||''))throw Error('Invalid reminder request.');
 const test=input.test===true;
 const ids=test?['test']:Array.isArray(input.ids)?[...new Set(input.ids)]:[];
 const validId=new RegExp('^ATT-'+uuid+'$','i');
 if(!ids.length||ids.length>100||(!test&&ids.some(id=>!validId.test(id))))throw Error('Select pending attestations to remind.');
 const enrollments=test?[]:lmsTable_(book,'LMS Enrollments').rows.slice(1);
 const attendance=test?[]:lmsTable_(book,'LMS Attendance').rows.slice(1);
 const completions=test?[]:lmsTable_(book,'LMS Completions').rows.slice(1);
 const roster=test?[]:memberRoster_();
 const ledger=memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true).rows;
 const recipients=new Set();
 const names={sent:[],skipped:[],needsReview:[]};
 for(const id of ids){
  const key='attestation-reminder:'+input.requestId+':'+id;
  const existing=ledger.find(row=>row[0]===key);
  const record=attendance.find(row=>row[0]===id);
  const name=test?'Todd':String(existing?.[3]||record?.[2]||'').trim()||'Unknown member ('+id+')';
  if(existing){
   names[existing[9]==='Sent'?'sent':'needsReview'].push(name);
   if(existing[4])recipients.add(existing[4]);
   continue;
  }
  const enrollment=record&&enrollments.find(row=>row[0]===record[1]);
  const email=test?president:String(record?.[3]||'').trim().toLowerCase();
  const members=roster.filter(member=>member.email===email);
  const member=members[0];
  if(!test&&(!record||record[9]!=='Attestation pending'||!record[10]||record[11]||record[8]!==LMS_VERSION||!enrollment||enrollment[5]!==LMS_VERSION||enrollment[6]!=='Official'||String(enrollment[17]).toLowerCase()==='true'||enrollment[12]||completions.some(row=>row[1]===enrollment[0]&&row[8]==='Verified')||String(enrollment[3]).trim().toLowerCase()!==email||enrollment[2]!==record[2]||members.length!==1||member.conflict||memberTrainingExempt_(member)||!['active','prospect','pending'].includes(member.status.toLowerCase())||member.name.trim().toLowerCase()!==record[2].trim().toLowerCase()||recipients.has(email))){names.skipped.push(name);continue;}
  if(MailApp.getRemainingDailyQuota()<(test?1:2)){names.needsReview.push(name);continue;}
  const entry=memberOutbox_({key,enrollmentId:enrollment?.[0],memberKey:enrollment?.[1],name,email,kind:test?'Attestation reminder test':'Attestation reminder'});
  if(!entry){names.needsReview.push(name);continue;}
  recipients.add(email);
  try{
   const trackingToken=test?'':createAttestationTracking_(book,key);
   const message=attestationReminderEmail_(test?name:name.split(/\s+/)[0],test,test?'2026-11-21':record[4],trackingToken);
   MailApp.sendEmail({to:email,subject:message.subject,body:message.text,htmlBody:message.html,name:'BSSC Training',replyTo:president,...(test?{}:{cc:president})});
   memberOutboxFinish_(entry,'Sent');
   names.sent.push(name);
  }catch(error){
   memberOutboxFinish_(entry,'Needs review','SEND_OUTCOME_REQUIRES_REVIEW');
   names.needsReview.push(name);
  }
 }
 const result={ok:true,sent:names.sent.length,skipped:names.skipped.length,needsReview:names.needsReview.length};
 if(!test)result.confirmation=sendAttestationBatchConfirmation_(input.requestId,names,president,ledger);
 return result;
}

function sendAttestationBatchConfirmation_(requestId,names,president,ledger){
 const key='attestation-reminder-summary:'+requestId;
 const previous=ledger.find(row=>row[0]===key);
 if(previous)return previous[9];
 const entry=memberOutbox_({key,name:'BSSC President',email:president,kind:'Attestation reminder summary'});
 if(!entry)return 'Needs review';
 const time=Utilities.formatDate(new Date(),'America/New_York','MMM d, yyyy, h:mm a')+' Eastern';
 const section=(label,members)=>[label+': '+members.length,...members.map(name=>'• '+name)].join('\n');
 const body=['The BSSC Foundations attestation reminder batch finished on '+time+'.',section('Sent',names.sent),section('Skipped',names.skipped),section('Needs review',names.needsReview),'See Membership → Training → History for individual delivery records.'].join('\n\n');
 try{
  MailApp.sendEmail({to:president,subject:'BSSC Training | Attestation reminder batch complete',body,name:'BSSC Training'});
  memberOutboxFinish_(entry,'Sent');
  return 'Sent';
 }catch(error){
  memberOutboxFinish_(entry,'Needs review','SEND_OUTCOME_REQUIRES_REVIEW');
  return 'Needs review';
 }
}

function sendPresidentAttestationReminderTest(){
 if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can run this test.');
 const lock=LockService.getScriptLock();
 lock.waitLock(10000);
 try{
  const result=sendAttestationReminders_(null,{test:true,requestId:Utilities.getUuid()});
  if(result.sent!==1)throw Error('Test delivery could not be confirmed. Check the training outbox.');
  console.log('Sent the BSSC Training attestation reminder test to the club president.');
 }finally{lock.releaseLock();}
}

const ATTESTATION_ACTIVITY_TAB='LMS Attestation Activity';
const ATTESTATION_ACTIVITY_HEADERS=['Event Key','First Link Open At','Token Hash'];

function attestationTrackingHash_(token){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,token).map(byte=>(byte&255).toString(16).padStart(2,'0')).join('');
}

function createAttestationTracking_(book,key){
 const sheet=book.getSheetByName(ATTESTATION_ACTIVITY_TAB)||book.insertSheet(ATTESTATION_ACTIVITY_TAB);
 if(!sheet.getLastRow())sheet.appendRow(ATTESTATION_ACTIVITY_HEADERS);
 const headers=sheet.getRange(1,1,1,ATTESTATION_ACTIVITY_HEADERS.length).getValues()[0];
 if(headers.join('|')!==ATTESTATION_ACTIVITY_HEADERS.join('|'))throw Error('Attestation activity headings need review.');
 const token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
 sheet.appendRow([key,'',attestationTrackingHash_(token)]);
 return token;
}

function recordAttestationLinkOpen_(token){
 if(!/^[a-f0-9]{64}$/i.test(token||''))return;
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(2000))return;
 try{
  const sheet=SpreadsheetApp.openById(LMS_BOOK).getSheetByName(ATTESTATION_ACTIVITY_TAB);
  if(!sheet||sheet.getLastRow()<2)return;
  const match=sheet.getRange(2,3,sheet.getLastRow()-1,1).createTextFinder(attestationTrackingHash_(token)).matchEntireCell(true).findNext();
  if(!match)return;
  const cell=sheet.getRange(match.getRow(),2);
  if(!cell.getValue())cell.setValue(new Date().toISOString());
 }finally{lock.releaseLock();}
}

function progressReminderStep_(enrollment){
 const state=enrollment[14]?JSON.parse(enrollment[14]):null;
 const sections=state?.sections;
 if(!Array.isArray(sections)||sections.length!==7||state.completion)return null;
 if(!enrollment[10]&&!sections.some(section=>Number(section.watched)>0||section.passed))return null;
 const next=sections.findIndex(section=>!section.passed);
 if(next<0)return null;
 const section=sections[next];
 return {number:next+1,action:section.rewatchRequired?'Rewatch the video':section.watchComplete?'Take the quiz':'Watch the video'};
}

function progressReminderTiming_(row,overrides,now=new Date()){
 const day=localDay(now);
 const asDay=value=>{
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value))){
   const parsed=new Date(value+'T00:00:00Z');
   return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value?value:'';
  }
  return value&&Number.isFinite(new Date(value).getTime())?localDay(value):'';
 };
 const deadline=asDay(overrides[row?.[0]])||asDay(row?.[8]);
 const daysLeft=deadline?Math.round((Date.parse(deadline+'T00:00:00Z')-Date.parse(day+'T00:00:00Z'))/86400000):null;
 const last=row?.[11]?new Date(row[11]).getTime():NaN;
 const inactive=Number.isFinite(last)&&last<=now.getTime()?Math.floor((now.getTime()-last)/86400000):null;
 return {
  inactive,daysLeft,
  deadlineLabel:deadline?new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(deadline+'T00:00:00Z')):''
 };
}

function progressReminderEmail_(name,step,timing,test,personalized){
 const url='https://boneshakerssocialclub.org/management/training/';
 const first=name.trim().split(/\s+/)[0];
 const inactivity=timing.inactive===null?'':timing.inactive===0?' Your last activity was within the past day.':' It’s been '+timing.inactive+' '+(timing.inactive===1?'day':'days')+' since your last activity.';
 const message='You’re on Section '+step.number+' of BSSC Foundations Training.'+inactivity+' You can pick up right where you left off.';
 let deadline='',countdown='';
 if(timing.daysLeft!==null){
  if(timing.daysLeft<0)deadline='Your training was due '+timing.deadlineLabel+'. Please complete it as soon as you can.';
  else{
   deadline='Please complete your training by '+timing.deadlineLabel+'.';
   countdown=timing.daysLeft===0?'It’s due today.':'You have '+timing.daysLeft+' '+(timing.daysLeft===1?'day':'days')+' left.';
  }
 }
 const help='If you have trouble signing in or get stuck on a section, reply and we’ll help you get back on track.';
 const note=test?(personalized?'President-only preview for '+name+'. No member received this email.':'President-only preview using sample progress.'):'';
 const details=[deadline,countdown,help].filter(Boolean).join(' ');
 const body=[note,'Hi '+first+',',message,details,'Resume my training: '+url,'Thanks,\nPresident Todd'].filter(Boolean).join('\n\n');
 const html='<div style="background:#eef0f2;padding:20px;font:16px Arial,sans-serif;color:#252a33"><div style="max-width:560px;margin:auto;background:#fff"><div style="background:#17191d;color:#fff;padding:20px;border-bottom:4px solid #b72c3d"><strong>BoneShakers Social Club</strong><br>Foundations Training</div><div style="padding:22px">'+(note?'<p>'+esc(note)+'</p>':'')+'<p>Hi '+esc(first)+',</p><p>'+esc(message)+'</p><p>'+(deadline?'<strong>'+esc(deadline)+'</strong> ':'')+esc([countdown,help].filter(Boolean).join(' '))+'</p><p><a style="display:block;text-align:center;background:#ad2838;color:#fff;padding:12px;border-radius:6px;text-decoration:none;font-weight:bold" href="'+url+'">Resume my training</a></p><p>Thanks,<br>President Todd</p></div></div></div>';
 return {subject:(test?'[TEST] ':'')+'Pick up where you left off in Foundations Training',body,html};
}

function sendProgressReminders_(book,input){
 const president='president@boneshakerssocialclub.com';
 const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
 if(!new RegExp('^'+uuid+'$','i').test(input.requestId||''))throw Error('Invalid reminder request.');
 const test=input.test===true;
 const ids=test?['test']:Array.isArray(input.ids)?[...new Set(input.ids)]:[];
 const validId=new RegExp('^LMS-'+uuid+'$','i');
 if(!ids.length||ids.length>100||(!test&&ids.some(id=>!validId.test(id))))throw Error('Select up to 100 members with training in progress.');
 const setting=lmsTable_(book,'LMS Settings').rows.find(row=>row[0]==='Progress reminder deadline overrides');
 const overrides=setting?.[1]?JSON.parse(setting[1]):{};
 const explicitPreview=test&&validId.test(input.previewId||'')?input.previewId:'';
 const overrideIds=test?Object.keys(overrides).filter(id=>validId.test(id)):[];
 const previewId=explicitPreview||(overrideIds.length===1?overrideIds[0]:'');
 const enrollments=!test||previewId?lmsTable_(book,'LMS Enrollments').rows.slice(1):[];
 const preview=previewId?enrollments.find(row=>row[0]===previewId&&row[5]===LMS_VERSION&&row[6]==='Official'&&String(row[17]).toLowerCase()!=='true'&&!row[12]):null;
 if(explicitPreview&&!preview)throw Error('That progress record is unavailable. Refresh Training and try again.');
 const completions=new Set(test?[]:lmsTable_(book,'LMS Completions').rows.slice(1).filter(row=>row[8]==='Verified').map(row=>row[1]));
 const attendance=new Set(test?[]:lmsTable_(book,'LMS Attendance').rows.slice(1).filter(row=>row[8]===LMS_VERSION&&row[9]!=='Cancelled').map(row=>row[1]));
 const roster=test?[]:memberRoster_();
 const ledger=memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true).rows;
 const usedEmails=new Set();
 const result={ok:true,sent:0,skipped:0,needsReview:0};
 for(const id of ids){
  const key='progress-reminder:'+input.requestId+':'+id;
  const prior=ledger.find(row=>row[0]===key);
  if(prior){result[prior[9]==='Sent'?'sent':'needsReview']++;if(prior[4])usedEmails.add(prior[4]);continue;}
  const row=test?preview:enrollments.find(record=>record[0]===id);
  const email=test?president:String(row?.[3]||'').trim().toLowerCase();
  const name=String(row?.[2]||(test?'Todd':'')).trim();
  const members=roster.filter(member=>member.email===email);
  const member=members[0];
  if(!test&&(!row||!email||!name||row[5]!==LMS_VERSION||row[6]!=='Official'||String(row[17]).toLowerCase()==='true'||row[12]||attendance.has(id)||completions.has(id)||usedEmails.has(email)||members.length!==1||member.conflict||memberTrainingExempt_(member)||!['active','prospect','pending'].includes(member.status.toLowerCase())||member.name.trim().toLowerCase()!==name.toLowerCase())){result.skipped++;continue;}
  let step;
  try{step=test&&!row?{number:3,action:'Watch the video'}:progressReminderStep_(row);}catch(error){result.needsReview++;continue;}
  if(!step){result.skipped++;continue;}
  if(MailApp.getRemainingDailyQuota()<(test?1:2)){result.needsReview++;continue;}
  const entry=memberOutbox_({key,enrollmentId:test?'':row?.[0],memberKey:test?'':row?.[1],name,email,kind:test?'Progress reminder test':'Progress reminder'});
  if(!entry){result.needsReview++;continue;}
  usedEmails.add(email);
  try{
   const timing=row?progressReminderTiming_(row,overrides):{inactive:9,daysLeft:null,deadlineLabel:''};
   const message=progressReminderEmail_(name,step,timing,test,Boolean(preview));
   MailApp.sendEmail({to:email,subject:message.subject,body:message.body,htmlBody:message.html,name:'BSSC Training',replyTo:president,...(test?{}:{cc:president})});
   memberOutboxFinish_(entry,'Sent');
   result.sent++;
  }catch(error){
   memberOutboxFinish_(entry,'Needs review','SEND_OUTCOME_REQUIRES_REVIEW');
   result.needsReview++;
  }
 }
 return result;
}