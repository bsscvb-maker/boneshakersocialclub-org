const LMS_SCHEMA={
  "LMS Enrollments": [
    "Enrollment ID",
    "Member Key",
    "Full Name",
    "Email",
    "Membership Status",
    "Course Version",
    "Record Type",
    "Assigned At",
    "Due At",
    "Assigned By",
    "First Started At",
    "Last Active At",
    "Completed At",
    "Google Subject",
    "State JSON",
    "Updated At",
    "Notes",
    "Archived",
    "Revision"
  ],
  "LMS Progress": [
    "Enrollment ID",
    "Section",
    "Section Title",
    "Watched Seconds",
    "Video Seconds",
    "Video Complete",
    "Quiz Passed",
    "Best Score",
    "Last Score",
    "Attempts",
    "Rewatch Required",
    "Started At",
    "Passed At",
    "Last Active At",
    "Course Version",
    "Last Position"
  ],
  "LMS Attempts": [
    "Attempt ID",
    "Enrollment ID",
    "Section",
    "Attempt Number",
    "Score",
    "Question Count",
    "Percent",
    "Passed",
    "Submitted At",
    "Answers JSON",
    "Questions JSON",
    "Course Version",
    "State After JSON",
    "Request ID",
    "Rewatch Required"
  ],
  "LMS Completions": [
    "Certificate ID",
    "Enrollment ID",
    "Full Name",
    "Completed At",
    "Attestation",
    "Course Version",
    "Scores JSON",
    "Record Type",
    "Verification Status",
    "Issued At"
  ],
  "LMS Settings": [
    "Setting",
    "Value",
    "Updated At",
    "Updated By"
  ],
  "LMS Attendance": [
    "Attendance ID",
    "Enrollment ID",
    "Full Name",
    "Email",
    "Training Date",
    "Instructor",
    "Recorded By",
    "Recorded At",
    "Course Version",
    "Status",
    "Invited At",
    "Attested At",
    "Certificate ID",
    "Attestation",
    "Account UID",
    "Error Code",
    "Notes"
  ]
}
;
const LMS_COURSE=[{"id": 1, "title": "Our roots and purpose", "duration": 560.0}, {"id": 2, "title": "Colors, conduct and reputation", "duration": 439.48}, {"id": 3, "title": "Board and leadership", "duration": 620.0}, {"id": 4, "title": "Shared standards and reporting", "duration": 688.68}, {"id": 5, "title": "Membership and participation", "duration": 210.38}, {"id": 6, "title": "Rides and event responsibilities", "duration": 410.32}, {"id": 7, "title": "Fundraising and club resources", "duration": 615.0}];
const LMS_BANK=[
  [
    {
      "q": "Where and when did BoneShakers Social Club begin?",
      "options": [
        "At the original BoneShakers Saloon in 2005",
        "At Elevation 27 in 2025",
        "As a chapter of another club in 2010"
      ],
      "answer": 0,
      "explanation": "BoneShakers began in 2005 at the original BoneShakers Saloon. That history connects the club to its founders and its continuing purpose."
    },
    {
      "q": "What does a complete Bikes for Tykes set include?",
      "options": [
        "A bicycle and a club shirt",
        "A bicycle, a helmet and a lock",
        "A helmet and a gift card"
      ],
      "answer": 1,
      "explanation": "Each Bikes for Tykes set includes a bicycle, helmet, and lock so the child receives the full intended package."
    },
    {
      "q": "What must happen before someone commits club funds?",
      "options": [
        "A member announces the expense in GroupMe",
        "Someone checks the bank balance alone",
        "The Treasurer provides the financial information and the proper approval is obtained"
      ],
      "answer": 2,
      "explanation": "A bank balance can include restricted or committed money. The Treasurer checks the financial position, and the appropriate approval must come before anyone promises club funds."
    },
    {
      "q": "Who was the founding President, and what inspired Big Lick?",
      "options": [
        "Big John Wilkerson; a tattoo he already had",
        "Godfather Gordon; an event poster",
        "A local business owner; a motorcycle brand"
      ],
      "answer": 0,
      "explanation": "Big John Wilkerson was the founding President. His existing tattoo, connected with Roanoke’s Big Lick history, inspired the original club artwork."
    },
    {
      "q": "How can a member who does not ride a motorcycle contribute?",
      "options": [
        "Only by paying dues",
        "Through friendships, volunteering and community service",
        "Only by buying a motorcycle"
      ],
      "answer": 1,
      "explanation": "Riders and nonriders both belong. Friendship, dependable volunteering, and community service are meaningful contributions."
    }
  ],
  [
    {
      "q": "What should you do before adding or moving a club-related patch?",
      "options": [
        "Ask any friend to approve it",
        "Add it if you bought it yourself",
        "Ask club leadership about approval and placement"
      ],
      "answer": 2,
      "explanation": "Club-related patches carry specific permissions and placement rules. Leadership should confirm approval before you add or move one."
    },
    {
      "q": "Another organization asks you to promise that BSSC will cohost an event. What is the right response?",
      "options": [
        "Refer the request to leadership before making any commitment",
        "Agree if enough friends want to attend",
        "Post the event as official and ask for approval later"
      ],
      "answer": 0,
      "explanation": "An individual member cannot promise official BSSC participation. Refer the proposal to leadership before making a commitment."
    },
    {
      "q": "Someone asks for private fundraising arrangements and club business contacts. What should you do?",
      "options": [
        "Share screenshots to explain the arrangement",
        "Celebrate the success and refer private business questions to the President",
        "Give them every contact because it is for charity"
      ],
      "answer": 1,
      "explanation": "You can celebrate the fundraiser and thank supporters while referring private arrangements and business contacts to the President."
    },
    {
      "q": "Who owns club-issued membership patches?",
      "options": [
        "The person who wears the vest",
        "The sponsor who presents them",
        "BSSC; they must be returned when the governing documents require it"
      ],
      "answer": 2,
      "explanation": "BSSC owns its issued membership patches. The governing documents determine when those patches must be returned and any approved exceptions."
    },
    {
      "q": "How should you introduce the organization?",
      "options": [
        "BoneShakers Social Club",
        "BoneShakers Motorcycle Club",
        "An unofficial chapter of another club"
      ],
      "answer": 0,
      "explanation": "Use the full name BoneShakers Social Club. Members cannot independently rename the organization or present it as an MC, RC, or another club’s chapter."
    }
  ],
  [
    {
      "q": "How are directors and core officers selected?",
      "options": [
        "The President appoints everyone without an election",
        "Eligible members elect directors, and the directors choose core officers through the officer-election process",
        "The longest-serving member automatically takes each role"
      ],
      "answer": 1,
      "explanation": "Eligible members elect directors for the open seats. Those directors then select core officers through the officer-election process."
    },
    {
      "q": "Which pairing correctly describes the Secretary and Treasurer?",
      "options": [
        "Secretary: ride routes; Treasurer: conduct decisions alone",
        "Secretary: social invitations; Treasurer: event artwork",
        "Secretary: minutes and records; Treasurer: club funds and financial information"
      ],
      "answer": 2,
      "explanation": "The Secretary maintains minutes and official records. The Treasurer maintains financial records, reports, and information about available funds."
    },
    {
      "q": "A routine concern remains unresolved. What should happen next?",
      "options": [
        "Use the established review process so the Board can consider facts and an appropriate outcome",
        "Turn it into a public argument",
        "Assume that an individual member can issue a final Board decision"
      ],
      "answer": 0,
      "explanation": "Unresolved routine concerns should go through the established review process with facts and the outcome requested. A public argument does not produce a valid Board decision."
    },
    {
      "q": "Why does BSSC use staggered two-year director terms?",
      "options": [
        "To eliminate future elections",
        "To retain experience and continuity while welcoming new directors",
        "To give some directors extra votes"
      ],
      "answer": 1,
      "explanation": "Staggered terms preserve experience and unfinished work while allowing new directors to join. They do not change each director’s one Board vote."
    },
    {
      "q": "What is the appropriate role of the Sergeant-at-Arms in conduct matters?",
      "options": [
        "Ignore safety issues until the next election",
        "Make every disciplinary decision without review",
        "Help maintain order and safety while formal discipline follows the club's review process"
      ],
      "answer": 2,
      "explanation": "The Sergeant at Arms helps restore order and address immediate safety issues. Formal discipline still follows the club’s review process."
    }
  ],
  [
    {
      "q": "Someone says that an interaction is unwanted and asks you to stop. What should you do?",
      "options": [
        "Stop immediately and respect the boundary",
        "Continue if you meant it as a joke",
        "Wait until someone else agrees with the complaint"
      ],
      "answer": 0,
      "explanation": "Respect a personal boundary the first time it is expressed. Good intentions, jokes, and alcohol do not excuse unwanted behavior."
    },
    {
      "q": "How should you report a concern when the President is involved or has a conflict?",
      "options": [
        "Post the allegation to the public immediately",
        "Drop the concern because leadership is involved",
        "Use the Vice President, Board or an unconflicted director through the proper process"
      ],
      "answer": 2,
      "explanation": "A complaint involving the President goes to the Vice President for the Board’s attention. Use an unconflicted director if the Vice President is also involved."
    },
    {
      "q": "What is the appropriate way to handle screenshots or evidence related to a club concern?",
      "options": [
        "Share it widely to gather opinions",
        "Preserve it privately and use appropriate good-faith reporting channels",
        "Delete it before the concern can be reviewed"
      ],
      "answer": 1,
      "explanation": "Preserve relevant evidence privately and share it through appropriate good-faith reporting channels. Confidentiality does not require hiding misconduct or preventing reports to authorities."
    },
    {
      "q": "How should you participate in a club meeting?",
      "options": [
        "Follow the chair's process, wait your turn and stay on the topic",
        "Interrupt whenever you disagree",
        "Hold side conversations while someone else is speaking"
      ],
      "answer": 0,
      "explanation": "Follow the chair’s process, wait your turn, and keep discussion focused. Side conversations and interruptions prevent others from following the meeting."
    },
    {
      "q": "You can no longer fulfill an event commitment. What should you do?",
      "options": [
        "Assume someone else will notice",
        "Tell the organizer promptly so coverage can be arranged",
        "Wait until after the event to explain"
      ],
      "answer": 1,
      "explanation": "Tell the organizer promptly when your availability changes so coverage and a clear handoff can be arranged."
    }
  ],
  [
    {
      "q": "What should a prospect's sponsor help with?",
      "options": [
        "Guaranteeing a Board position",
        "Bypassing the Foundations class",
        "Introductions, expectations and meaningful participation"
      ],
      "answer": 2,
      "explanation": "Sponsors help prospects meet people, understand expectations, and participate. They cannot guarantee office or bypass admission requirements."
    },
    {
      "q": "Which description of member communication and access is correct?",
      "options": [
        "Prospects use the approved GroupMe access; full-member Facebook and private website access follow the club's approval process",
        "Creating any website account automatically grants all private access",
        "Every prospect receives Board-level access"
      ],
      "answer": 0,
      "explanation": "Prospect GroupMe access and full-member Facebook and website access follow different approval rules. Creating a website account does not automatically grant private access."
    },
    {
      "q": "What should you do about a missing attendance record or a participation hardship?",
      "options": [
        "Wait until the end of the year",
        "Raise record issues promptly and discuss hardship circumstances with the President early",
        "Change your membership status on your own"
      ],
      "answer": 1,
      "explanation": "Report missing attendance promptly while the details can be checked. Raise participation hardships early with the President so the proper review can occur."
    },
    {
      "q": "When must a prospect complete BSSC Foundations training?",
      "options": [
        "Only after serving on the Board",
        "It is optional for prospects",
        "Before patching in as a full member"
      ],
      "answer": 2,
      "explanation": "Every prospect must complete BSSC Foundations before patching in as a full member. The training establishes shared expectations at the start of membership."
    },
    {
      "q": "What is part of taking responsibility for your membership?",
      "options": [
        "Keeping contact information, renewals and dues current as applicable",
        "Assuming someone else will update your information",
        "Ignoring requirements after receiving your cut"
      ],
      "answer": 0,
      "explanation": "Membership responsibilities continue after patching in. Keep contact details, required renewals, acknowledgments, and dues current unless an approved exemption applies."
    }
  ],
  [
    {
      "q": "How do the Road Captain and Tail Gunner support a group ride?",
      "options": [
        "The Road Captain plans and briefs the ride; the Tail Gunner takes the rear position and helps communicate problems",
        "They replace each rider's responsibility for safe riding",
        "The Tail Gunner chooses a new route without telling the group"
      ],
      "answer": 0,
      "explanation": "The Road Captain plans and briefs the ride. The Tail Gunner works from the rear to communicate problems. Each rider remains responsible for safe and lawful riding."
    },
    {
      "q": "A rider becomes separated, or someone is too impaired to ride. What is the safe response?",
      "options": [
        "Race to catch up, or let the person decide to ride anyway",
        "Use the agreed regrouping plan; arrange safe transport and involve appropriate leadership for an impaired person",
        "Ignore both situations so the group stays on schedule"
      ],
      "answer": 1,
      "explanation": "Use the agreed regrouping plan instead of racing to catch up. An impaired person needs safe transportation, with the appropriate leadership involved."
    },
    {
      "q": "You need to leave an assigned volunteer station. What should you do?",
      "options": [
        "Leave the money and supplies for whoever arrives next",
        "Ask a guest to watch the station without telling anyone",
        "Tell the coordinator, arrange relief and make a clear handoff"
      ],
      "answer": 2,
      "explanation": "Notify the coordinator, arrange relief, and hand over money, keys, supplies, and unfinished work clearly before leaving a station."
    },
    {
      "q": "What belongs in a pre-ride briefing?",
      "options": [
        "The route, signals, stops, regrouping plan and how to leave safely",
        "Only the final destination",
        "Only the names of people who have ridden before"
      ],
      "answer": 0,
      "explanation": "A briefing should cover the route, signals, stops, regrouping plan, and how to leave safely. Familiarity with the destination does not replace listening to the briefing."
    },
    {
      "q": "When should you report for an event assignment?",
      "options": [
        "Whenever the public event starts",
        "At the assigned time, checking in with the coordinator",
        "Only after someone calls to ask where you are"
      ],
      "answer": 1,
      "explanation": "Report at your assigned time and check in with the coordinator. Volunteer reporting and setup times can differ from the public event start."
    }
  ],
  [
    {
      "q": "What should an event or fundraising proposal include?",
      "options": [
        "Only a catchy event name",
        "The purpose, beneficiary, timing, location, costs and people doing the work, submitted through the President for review",
        "A public announcement before any review"
      ],
      "answer": 1,
      "explanation": "A useful proposal identifies the purpose, beneficiary, timing, location, costs, and people doing the work. Submit it through the President before public commitments are made."
    },
    {
      "q": "An event is approved. What else must happen before distributing a club-branded flyer or shirt?",
      "options": [
        "Nothing; every design is automatically approved",
        "The person paying for it can choose any design",
        "The final design and intended use must receive the required approval"
      ],
      "answer": 2,
      "explanation": "Event approval does not automatically approve every flyer, shirt, or other branded item. The final design and intended use need the required approval."
    },
    {
      "q": "How should a request for financial assistance be handled?",
      "options": [
        "Keep circumstances private, bring it through the approved process, and let the Treasurer and Board review resources and approval",
        "Promise the money first and check funds later",
        "Share the person's circumstances with everyone"
      ],
      "answer": 0,
      "explanation": "Protect the person’s privacy and use the approved request process. The Treasurer checks resources and restrictions, and the Board reviews the request before assistance is promised."
    },
    {
      "q": "Who should handle official sponsorship commitments and media questions?",
      "options": [
        "Any member who happens to be present",
        "The President or the person with the appropriate official authority",
        "Only the person who first heard the request"
      ],
      "answer": 1,
      "explanation": "Official commitments and media responses belong with the President or another person with the appropriate authority. A friendly conversation does not authorize a member to speak for the club."
    },
    {
      "q": "What should you do if borrowed club equipment is damaged or incomplete?",
      "options": [
        "Return it without mentioning the problem",
        "Keep it until somebody asks",
        "Report the problem promptly and coordinate its return or repair"
      ],
      "answer": 2,
      "explanation": "Report damage or missing pieces promptly and coordinate return or repair. Another volunteer should not have to discover the problem at the next event."
    }
  ]
];
const LMS_HTML="<!doctype html><html lang=\"en\"><head><script>window.BSSC_LMS_OFFICIAL=true;</script><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"referrer\" content=\"same-origin\"><title>BSSC Foundations Training \u2014 Prospect Test Drive</title><link rel=\"icon\" href=\"https://boneshakerssocialclub.org/management/bssc-favicon.png\">  <script type=\"module\" crossorigin src=\"https://boneshakerssocialclub.org/management/training/assets/index-DcJOXbJy.js?v=unified-20261225\"></script>\n  <link rel=\"stylesheet\" crossorigin href=\"https://boneshakerssocialclub.org/management/training/assets/index-CTZHUv7W.css\">\n</head><body><div id=\"root\"></div></body></html>\n\n";
class TrainingError extends Error {
  constructor(message, status=400) { super(message); this.status=status; }
}
function initialState() {
  return { version:1, sections:Array.from({length:7},()=>({watched:0,position:0,watchComplete:false,passed:false,attempts:0,bestScore:0,lastScore:null,session:null,lastTickAt:null})),completion:null };
}
function unlocked(state,index) {
  return Number.isInteger(index)&&index>=0&&index<7&&state.sections.slice(0,index).every(s=>s.passed);
}
function startWatch(state,index,now,session) {
  if(!unlocked(state,index)) throw new TrainingError('Complete the previous section first.',403);
  const s=state.sections[index]; s.session=session;s.lastTickAt=now;
  s.position=Math.min(s.position,s.watched);return state;
}
function recordWatch(state,index,input,now,duration) {
  if(!unlocked(state,index))throw new TrainingError('This section is still locked.',403);
  const s=state.sections[index];
  if(!s.session||input.session!==s.session)throw new TrainingError('Playback moved to another session. Press Play to reconnect.',409);
  if(!Number.isFinite(input.position)||input.position<0||input.position>duration+2)throw new TrainingError('Invalid playback position.');
  const elapsed=Math.max(0,Math.min((now-s.lastTickAt)/1000,12));
  if(elapsed<1.2&&!input.ended)throw new TrainingError('Playback is saving. Please wait a moment.',429);
  const position=Math.min(duration,input.position);
  if(position>s.watched+elapsed+1.5)throw new TrainingError('Finish watching the lesson before moving ahead.',409);
  if(input.playing===true&&input.visible===true)s.watched=Math.max(s.watched,Math.min(position,s.watched+elapsed));
  s.position=Math.min(position,s.watched);s.lastTickAt=now;
  if(input.ended===true&&input.visible===true&&s.watched>=duration-1&&position>=duration-1)s.watchComplete=true;
  return state;
}
function gradeQuiz(state,index,answers,bank) {
  if(!unlocked(state,index)||!state.sections[index].watchComplete)throw new TrainingError('Watch the complete lesson before taking its quiz.',403);
  if(state.sections[index].passed)throw new TrainingError('This section has already been passed.',409);
  if(!Array.isArray(answers)||answers.length!==5||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=bank[index][i].options.length))throw new TrainingError('Answer all five questions.');
  const s=state.sections[index],score=answers.reduce((sum,a,i)=>sum+Number(a===bank[index][i].answer),0);
  s.attempts++;s.lastScore=score;s.bestScore=Math.max(s.bestScore,score);
  if(score>=4)s.passed=true;
  else if(!s.passed){s.watched=0;s.position=0;s.watchComplete=false;s.session=null;s.lastTickAt=null;}
  return {state,score,passed:score>=4,rewatchRequired:score<4&&!s.passed};
}
function attest(state,name,accepted,now,id) {
  if(!state.sections.every(s=>s.passed))throw new TrainingError('Pass all seven section quizzes before completing the attestation.',403);
  if(accepted!==true||typeof name!=='string'||name.trim().length<2||name.trim().length>120)throw new TrainingError('Enter your full name and confirm the attestation.');
  if(!state.completion)state.completion={id,name:name.trim(),at:new Date(now).toISOString(),attestationVersion:'bssc-foundations-v1',scores:state.sections.map(s=>s.lastScore)};
  return state;
}
function publicState(state) {
  return {version:state.version,sections:state.sections.map(({session,lastTickAt,...s})=>s),completion:state.completion};
}

/** BSSC LMS: invited Firebase learners; separate Workspace administrator identity. */
const LMS_BOOK='1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM';
const LMS_DOMAIN='boneshakerssocialclub.com';
const LMS_OWNER='bsscvb@boneshakerssocialclub.com';
const LMS_VERSION='bssc-foundations-2026-11-v1';
const LMS_ATTESTATION='I confirm I completed all seven lessons, earned at least 80% on each quiz, and understand my responsibility to follow BSSC standards and ask leadership when I need clarification.';
function lmsIdentity_(){const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();if(!email||!email.endsWith('@'+LMS_DOMAIN))throw new TrainingError('Sign in with your BSSC Google Workspace account to open your training record.',401);return email;}
function lmsTable_(book,name){const sheet=book.getSheetByName(name);if(!sheet)throw new TrainingError('The training record store needs setup.',503);const width=LMS_SCHEMA[name].length,rows=sheet.getRange(1,1,Math.max(1,sheet.getLastRow()),width).getValues();if(LMS_SCHEMA[name].some((h,i)=>rows[0][i]!==h))throw new TrainingError('The training record headings need review.',503);return {sheet,rows,width};}
function lmsUser_(book,email){const table=lmsTable_(book,'LMS Enrollments'),found=[];table.rows.slice(1).forEach((row,i)=>{if(String(row[3]).trim().toLowerCase()===email&&row[17]!==true&&String(row[17]).toLowerCase()!=='true')found.push({row,index:i+1})});if(found.length!==1)throw new TrainingError(found.length?'More than one active enrollment needs review. Contact the President.':'This Google account is not enrolled in BSSC Foundations. Choose the BSSC account assigned to your training, or contact the President for an enrollment.',403);const user=found[0];if(user.row[5]!==LMS_VERSION)throw new TrainingError('Your assigned course version is not available in this player. Contact the President.',409);return {...user,table};}
function lmsCell_(value){return {userEnteredValue:typeof value==='boolean'?{boolValue:value}:typeof value==='number'?{numberValue:value}:{stringValue:String(value??'')}}}
function lmsUpdate_(sheetId,row,values){return {updateCells:{range:{sheetId,startRowIndex:row,endRowIndex:row+1,startColumnIndex:0,endColumnIndex:values.length},rows:[{values:values.map(lmsCell_)}],fields:'userEnteredValue'}}}
function lmsAppend_(sheetId,values){return {appendCells:{sheetId,rows:[{values:values.map(lmsCell_)}],fields:'userEnteredValue'}}}
function lmsSave_(book,user,state,index,now,attempt,completion,attendanceUpdate){
 const at=new Date(now).toISOString(),row=user.row.slice();row[10]=row[10]||state.startedAt||'';row[11]=at;row[12]=state.completion?.at||'';row[14]=JSON.stringify(state);row[15]=at;row[18]=Number(row[18]||0)+1;
 const requests=[lmsUpdate_(user.table.sheet.getSheetId(),user.index,row)];if(attendanceUpdate)requests.push(attendanceUpdate);
 if(Number.isInteger(index)&&index>=0&&index<7){const table=lmsTable_(book,'LMS Progress'),matches=[];table.rows.slice(1).forEach((r,i)=>{if(r[0]===row[0]&&Number(r[1])===index+1)matches.push(i+1)});if(matches.length>1)throw new TrainingError('Duplicate section progress needs review.',409);const s=state.sections[index],values=[row[0],index+1,LMS_COURSE[index].title,s.watched,LMS_COURSE[index].duration,s.watchComplete,s.passed,s.attempts?s.bestScore:'',s.lastScore??'',s.attempts,Boolean(s.attempts&&!s.passed&&!s.watchComplete),s.startedAt||'',s.passedAt||'',at,LMS_VERSION,s.position];requests.push(matches.length?lmsUpdate_(table.sheet.getSheetId(),matches[0],values):lmsAppend_(table.sheet.getSheetId(),values));}
 if(attempt){const table=lmsTable_(book,'LMS Attempts');requests.push(lmsAppend_(table.sheet.getSheetId(),attempt));}
 if(completion){const table=lmsTable_(book,'LMS Completions');requests.push(lmsAppend_(table.sheet.getSheetId(),completion));}
 try{Sheets.Spreadsheets.batchUpdate({requests},LMS_BOOK)}catch(error){throw new TrainingError('Your latest progress could not be saved. No partial record was committed. Please try again.',503);}
}
function lmsRequest(input){return lmsHandle_(input,null);}
function lmsHandle_(input,verifiedIdentity){
 let lock,email='';
 try{if(!input||typeof input!=='object'||Array.isArray(input)||JSON.stringify(input).length>8000)throw new TrainingError('Invalid training request.');email=verifiedIdentity?verifiedIdentity.email:lmsIdentity_();lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw new TrainingError('Training records are busy. Please try again.',503);const book=SpreadsheetApp.openById(LMS_BOOK),user=lmsUser_(book,email),state=user.row[14]?JSON.parse(user.row[14]):initialState(),now=Date.now(),at=new Date(now).toISOString(),index=Number(input.section)-1;
 if(verifiedIdentity&&user.row[0]!==verifiedIdentity.enrollmentId)throw new TrainingError('The account and enrollment do not match.',403);
 const attendance=lmsAttendance_(book,user);
 if(attendance&&!['load','attest'].includes(input.action))throw new TrainingError('Your in-person training is recorded. Complete your personal attestation.',403);
 if(input.action==='load')return {training:inPersonPublic_(attendance),user:{email,name:user.row[2]},progress:lmsCertificateState_(state,book),recordType:user.row[6]};
 if(input.action==='getQuiz'){if(!unlocked(state,index)||!state.sections[index].watchComplete)throw new TrainingError('Watch the complete lesson to unlock this quiz.',403);return {questions:LMS_BANK[index].map(q=>({q:q.q,options:q.options}))};}
 let extra={},attempt=null,completion=null,attendanceUpdate=null;
 if(input.action==='start'){extra.session=Utilities.getUuid();startWatch(state,index,now,extra.session);state.startedAt=state.startedAt||at;state.sections[index].startedAt=state.sections[index].startedAt||at;}
 else if(input.action==='tick')recordWatch(state,index,input,now,LMS_COURSE[index]?.duration||0);
 else if(input.action==='quiz'){
  if(typeof input.requestId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.requestId))throw new TrainingError('The quiz submission needs a request reference.');
  if(state.lastQuiz?.requestId===input.requestId)return {...state.lastQuiz.result,progress:publicState(state)};
  const graded=gradeQuiz(state,index,input.answers,LMS_BANK),s=state.sections[index];if(graded.passed)s.passedAt=s.passedAt||at;
  const feedback=LMS_BANK[index].map((q,i)=>({question:q.q,chosen:q.options[input.answers[i]],correct:q.options[q.answer],isCorrect:input.answers[i]===q.answer,explanation:q.explanation}));s.lastFeedback=feedback;
  extra={score:graded.score,passed:graded.passed,rewatchRequired:graded.rewatchRequired,feedback};state.lastQuiz={requestId:input.requestId,result:extra};
  attempt=[Utilities.getUuid(),user.row[0],index+1,s.attempts,graded.score,5,graded.score*20,graded.passed,at,JSON.stringify(input.answers),JSON.stringify(LMS_BANK[index]),LMS_VERSION,JSON.stringify(state),input.requestId,graded.rewatchRequired];
 }else if(input.action==='attest'){
  if(String(input.name||'').trim().toLowerCase()!==String(user.row[2]).trim().toLowerCase())throw new TrainingError('Enter your enrolled full name: '+user.row[2]);
  if(attendance){const signed=inPersonSign_(user,state,attendance,input,now);completion=signed.completion;attendanceUpdate=signed.update;}else{
  const wasComplete=Boolean(state.completion);attest(state,String(user.row[2]),input.accepted,now,'BSSC-'+Utilities.getUuid().toUpperCase());state.completion.recordType=user.row[6];state.completion.courseVersion=LMS_VERSION;state.completion.verified=user.row[6]==='Official';
  if(!wasComplete)completion=[state.completion.id,user.row[0],state.completion.name,state.completion.at,LMS_ATTESTATION,LMS_VERSION,JSON.stringify(state.completion.scores),user.row[6],user.row[6]==='Official'?'Verified':'Practice',at];}
 }else throw new TrainingError('Unknown training action.');
 if(completion)state.completion.president=lmsPresident_(book);
 lmsSave_(book,user,state,index,now,attempt,completion,attendanceUpdate);return {...extra,progress:lmsCertificateState_(state,book)};
 }catch(error){return {error:error instanceof TrainingError?error.message:'The training service is temporarily unavailable. Please try again.',status:error.status||500,...(email?{signedInEmail:email}:{})}}
 finally{if(lock)lock.releaseLock();}
}
/** Run this once in the editor as the club administrator to authorize the record connection. */
function authorizeLmsService(){if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can authorize this setup.');const response=Sheets.Spreadsheets.get(LMS_BOOK,{fields:'spreadsheetId'});if(response.spreadsheetId!==LMS_BOOK)throw Error('The membership workbook connection could not be verified.');console.log('LMS record connection authorized. No learners, grades, or certificates were changed.');}
function doGet(e){let html=LMS_HTML;const params=e?.parameter||{},context={};if(/^[a-f0-9]{64}$/i.test(params.welcome||''))context.welcome=params.welcome;if(/^[a-zA-Z0-9_-]{20,1024}$/.test(params.reset||''))context.reset=params.reset;if(Object.keys(context).length)html=html.replace('<meta name="referrer" content="same-origin">','').replace('<head>','<head><meta name="referrer" content="no-referrer"><script>window.BSSC_LMS_LINK_CONTEXT='+JSON.stringify(context)+';</script>');const enabled=PropertiesService.getScriptProperties().getProperty('LMS_MEMBER_AUTH_ENABLED')==='true';if(enabled){const c=memberConfig_();html=html.replace('<head>','<head><script>window.BSSC_LMS_AUTH_CONFIG='+JSON.stringify({enabled:true,apiKey:c.apiKey})+';</script>');}else lmsIdentity_();return HtmlService.createHtmlOutput(html).addMetaTag('viewport','width=device-width, initial-scale=1').setTitle('BSSC Foundations Training').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}


function lmsPresident_(book){
 try{const year=Utilities.formatDate(new Date(),'America/New_York','yyyy'),sheet=book.getSheetByName(year);if(!sheet)return null;
 const rows=sheet.getDataRange().getValues(),heads=rows[0],col=h=>heads.indexOf(h);if(['Status','First Name','Last Name','Director Position'].some(h=>col(h)<0))return null;
 const matches=rows.slice(1).filter(r=>String(r[col('Status')]).trim().toLowerCase()==='active'&&String(r[col('Director Position')]).trim().toLowerCase()==='president');if(matches.length!==1)return null;
 const row=matches[0],name=(String(row[col('First Name')]||'').trim()+' '+String(row[col('Last Name')]||'').trim()).trim();if(!name)return null;
 return {name,title:'President',club:'BoneShakers Social Club',rosterYear:year,verifiedAt:new Date().toISOString()};
 }catch(error){return null;}
}
function lmsCertificateState_(state,book){const result=publicState(state);if(result.completion&&!result.completion.president)result.completion={...result.completion,president:lmsPresident_(book)};return result;}

const MEMBER_PASSWORD_RULE='At least 10 characters, including an uppercase letter, a lowercase letter, a number, and a special symbol.';
function memberValidatePassword_(password){if(typeof password!=='string'||password.length<10||password.length>128||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||!/[^A-Za-z0-9\s]/.test(password))throw new TrainingError(MEMBER_PASSWORD_RULE+' Maximum 128 characters.');}
/* Managed email/password gateway. Disabled until owner configures LMS_MEMBER_AUTH_ENABLED. */
function memberConfig_(){const p=PropertiesService.getScriptProperties(),apiKey=p.getProperty('LMS_FIREBASE_API_KEY'),projectId=p.getProperty('LMS_FIREBASE_PROJECT');if(p.getProperty('LMS_MEMBER_AUTH_ENABLED')!=='true'||!apiKey||!projectId)throw new TrainingError('Member email login is not active yet.',503);return {p,apiKey,projectId};}
function memberFetch_(path,payload,admin){const c=memberConfig_(),url='https://identitytoolkit.googleapis.com/v1/'+(admin?'projects/'+encodeURIComponent(c.projectId)+'/':'')+path+(admin?'':'?key='+encodeURIComponent(c.apiKey)),options={method:'post',contentType:'application/json',payload:JSON.stringify(payload),muteHttpExceptions:true};if(admin)options.headers={Authorization:'Bearer '+ScriptApp.getOAuthToken(),'X-Goog-User-Project':c.projectId};const response=UrlFetchApp.fetch(url,options),status=response.getResponseCode();let data;try{data=JSON.parse(response.getContentText())}catch(e){throw new TrainingError('The account service could not be reached.',503)}if(status<200||status>=300){const error=new TrainingError('The account service could not complete this request. Check your sign-in or contact the President.',status===400||status===401?401:503);error.providerStatus=status;error.providerConsumer=String(data.error?.details?.find(d=>d.metadata?.consumer)?.metadata?.consumer||'').replace(/[^a-zA-Z0-9_/-]/g,'').slice(0,80);error.providerCode=String(data.error?.message||data.error?.status||'REQUEST_FAILED').split(':')[0].replace(/[^A-Z_]/g,'').slice(0,80);throw error;}return data;}
function memberDigest_(value){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,'0')).join('');}
function memberError_(error){return {error:error instanceof TrainingError?error.message:'The account service is temporarily unavailable. Please try again.',status:error.status||500};}
function memberIdentity_(input,allowTemporary){if(!input||typeof input.idToken!=='string'||input.idToken.length<100||input.idToken.length>6000)throw new TrainingError('Sign in with your training email and password.',401);const c=memberConfig_(),response=memberFetch_('accounts:lookup',{idToken:input.idToken},false);if(response.users?.length!==1)throw new TrainingError('Sign in again to continue.',401);const u=response.users[0],raw=c.p.getProperty('LMS_MEMBER_'+u.localId);if(!raw||u.disabled)throw new TrainingError('This account is not enrolled in Foundations. Contact the President.',403);const account=JSON.parse(raw),email=String(u.email||'').trim().toLowerCase();if(account.email!==email||account.archived||!account.enrollmentId)throw new TrainingError('Your account enrollment needs review. Contact the President.',403);if(account.minimumAuthTime){let claims;try{claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(input.idToken.split('.')[1])).getDataAsString());}catch(error){throw new TrainingError('Sign in again after changing your password.',401);}if(Number(claims.auth_time||0)<account.minimumAuthTime)throw new TrainingError('Sign in again with your new password.',401);}
if(account.mustSetupPassword){if(!allowTemporary)throw new TrainingError('Use the setup email to choose your own password before opening training.',428);}
else if(account.mustChangePassword){const wasReset=Number(u.passwordUpdatedAt)>Number(account.initialPasswordUpdatedAt);if(wasReset){let claims;try{claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(input.idToken.split('.')[1])).getDataAsString());}catch(error){throw new TrainingError('Sign in again with the password you chose.',401);}if(Number(claims.auth_time||0)<Math.floor(Number(u.passwordUpdatedAt)/1000))throw new TrainingError('Sign in again with the password you chose.',401);account.mustChangePassword=false;account.passwordChangedAt=new Date(Number(u.passwordUpdatedAt)).toISOString();delete account.initialDigest;delete account.salt;delete account.initialPasswordUpdatedAt;c.p.setProperty('LMS_MEMBER_'+u.localId,JSON.stringify(account));}else{if(Date.now()>Date.parse(account.temporaryExpiresAt))throw new TrainingError('Your temporary password has expired. Use Set up / reset password to choose your own password.',401);if(!allowTemporary)throw new TrainingError('Change your temporary password before opening your training.',428);}}
return {email,uid:u.localId,enrollmentId:account.enrollmentId,account};}
function memberSession(input){try{const identity=memberIdentity_(input,true),book=SpreadsheetApp.openById(LMS_BOOK),user=lmsUser_(book,identity.email);if(user.row[0]!==identity.enrollmentId)throw new TrainingError('The account and enrollment do not match. Contact the President.',403);if(!identity.account.firstLoginAt){identity.account.firstLoginAt=new Date().toISOString();memberConfig_().p.setProperty('LMS_MEMBER_'+identity.uid,JSON.stringify(identity.account));}if(typeof memberSaveAccount_==='function')memberSaveAccount_(identity.account,user.row[2]);return {email:identity.email,name:user.row[2],requiresPasswordChange:Boolean(identity.account.mustChangePassword),requiresPasswordSetup:Boolean(identity.account.mustSetupPassword)};}catch(error){return memberError_(error)}}
function memberLmsRequest(input){try{const identity=memberIdentity_(input,false);return lmsHandle_(input,identity);}catch(error){return memberError_(error)}}
function memberChangePassword(input){let lock;try{const identity=memberIdentity_(input,true),password=input.newPassword;memberValidatePassword_(password);const account=identity.account;if(account.mustSetupPassword)throw new TrainingError('Use the secure setup link sent to your email.',428);if(account.initialDigest&&memberDigest_(account.salt+password)===account.initialDigest)throw new TrainingError('Choose a password different from your temporary password.');lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw new TrainingError('Your account is busy. Please try again.',503);const response=memberFetch_('accounts:update',{idToken:input.idToken,password,returnSecureToken:true},false);account.mustChangePassword=false;account.passwordChangedAt=new Date().toISOString();delete account.initialDigest;delete account.salt;delete account.initialPasswordUpdatedAt;memberConfig_().p.setProperty('LMS_MEMBER_'+identity.uid,JSON.stringify(account));if(typeof memberSaveAccount_==='function')memberSaveAccount_(account,account.name);return {email:identity.email,idToken:response.idToken,refreshToken:response.refreshToken,expiresIn:response.expiresIn};}catch(error){return memberError_(error)}finally{if(lock)lock.releaseLock()}}
// Owner-only provisioner; callers cannot bind themselves to another enrollment.
function memberProvision_(enrollmentId){if(lmsIdentity_()!==LMS_OWNER)throw new TrainingError('Only the BSSC account owner can provision training accounts.',403);const c=memberConfig_(),book=SpreadsheetApp.openById(LMS_BOOK),table=lmsTable_(book,'LMS Enrollments'),matches=table.rows.slice(1).filter(r=>r[0]===enrollmentId);if(matches.length!==1||matches[0][17]===true)throw new TrainingError('Select one active enrollment.');const row=matches[0],email=String(row[3]||'').trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email))throw new TrainingError('The enrollment needs a deliverable email.');const emailKey='LMS_MEMBER_EMAIL_'+memberDigest_(email),existing=c.p.getProperty(emailKey);if(existing)throw new TrainingError('This email already has a managed account. Review it instead of creating another.');const created=memberFetch_('accounts',{email,displayName:String(row[2])},true);if(!created.localId)throw new TrainingError('The account was not created.',503);const now=Date.now(),account={email,name:String(row[2]),enrollmentId,uid:created.localId,mustSetupPassword:true,mustChangePassword:false,createdAt:new Date(now).toISOString(),initialPasswordUpdatedAt:Number(created.passwordUpdatedAt||now)};c.p.setProperty('LMS_MEMBER_'+created.localId,JSON.stringify(account));c.p.setProperty(emailKey,created.localId);const welcomeUrl=memberWelcome_(account);return {account,welcomeUrl,name:row[2]};}
function configureManagedAccounts(){if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can configure managed accounts.');const p=PropertiesService.getScriptProperties();p.setProperties({LMS_FIREBASE_PROJECT:'bssc-foundations-training',LMS_FIREBASE_API_KEY:'AIzaSyB4KpAvJFa8SIXg08ecRPMP0JF-DEIZX8g',LMS_MEMBER_AUTH_ENABLED:'true'});try{memberFetch_('accounts:lookup',{localId:['__BSSC_AUTH_PROBE__']},true);const quota=MailApp.getRemainingDailyQuota();if(typeof memberTable_==='function'){memberTable_('LMS Accounts',MEMBER_ACCOUNT_HEADERS,true);memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true);}console.log('Managed account access authorized. Mail capacity: '+quota+'. No learner accounts or emails were created. Roster automation remains paused.');}catch(error){p.setProperty('LMS_MEMBER_AUTH_ENABLED','false');console.log('Account configuration detail: '+String(error.message).slice(0,400));console.log('Account authorization status: '+(error.providerStatus||error.status||'unavailable')+' '+(error.providerCode||'')+' '+(error.providerConsumer||''));throw Error('Managed account authorization could not be verified. No learner accounts or messages were created.');}}
function sendOwnerManagedLoginTest(){if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner may send this test.');const p=PropertiesService.getScriptProperties();if(p.getProperty('LMS_OWNER_LOGIN_TEST'))throw Error('The owner welcome test was already reserved or sent. Review its delivery before retrying.');p.setProperty('LMS_OWNER_LOGIN_TEST','Reserved');try{const provisioned=memberProvision_('LMS-PRACTICE-TODD-20261120'),email=trainingEmail({kind:'invitation',name:provisioned.name,email:LMS_OWNER,dueDay:dueDay(Date.now()),welcomeUrl:provisioned.welcomeUrl}),banner='<p style="padding:14px;background:#fff0cd;font:14px Arial">BSSC LMS PRACTICE TEST — This invitation is for Todd’s existing Practice record. It is not an official membership deadline.</p>';MailApp.sendEmail({to:LMS_OWNER,subject:'[BSSC LMS TEST] '+email.subject,body:'PRACTICE TEST — no official membership deadline.\n\n'+email.text,htmlBody:email.html.replace('<body ', '<body ').replace('<div style="display:none;',banner+'<div style="display:none;'),name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});p.setProperty('LMS_OWNER_LOGIN_TEST','Sent '+new Date().toISOString());console.log('One Practice welcome test sent to the BSSC service owner. No other invitations or reminders were sent.');}catch(error){p.setProperty('LMS_OWNER_LOGIN_TEST','Needs review');throw Error('The welcome test needs delivery review before another attempt. No passwords have been logged.');}}

// Pure enrollment/reminder rules. No scheduler, mail transport, or account provisioning is enabled here.
const MILESTONES=Object.freeze([45,30,15,10,5,3,2,1]);
const TIME_ZONE='America/New_York';
const COURSE_VERSION='bssc-foundations-2026-11-v1';
const DAY=86400000;
function localDay(value){const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error('A valid date is required.');return new Intl.DateTimeFormat('en-CA',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);}
function dayNumber(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Expected an ISO calendar date.');const n=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value)throw Error('Invalid calendar date.');return n/DAY;}
function dueDay(invitedAt){return new Date((dayNumber(localDay(invitedAt))+60)*DAY).toISOString().slice(0,10);}
function daysRemaining(enrollment,now){return dayNumber(enrollment.dueDay)-dayNumber(localDay(now));}
function verifiedComplete(enrollment){return enrollment.recordType==='Official'&&enrollment.courseVersion===COURSE_VERSION&&enrollment.sections?.length===7&&enrollment.sections.every((s,i)=>s.section===i+1&&s.passed===true&&Number(s.bestScore)>=4&&Number(s.bestScore)<=5)&&enrollment.completion?.verified===true&&enrollment.completion.courseVersion===COURSE_VERSION&&enrollment.completion.enrollmentId===enrollment.id;}
function patchDecision(enrollment){return verifiedComplete(enrollment)?{eligible:true,reason:'Foundations completed and attested.'}:{eligible:false,reason:'Complete all seven Foundations sections at 80% or higher and submit the final attestation before patch-in.'};}
function nextReminder(enrollment,now,ledger=[]){
 if(enrollment.recordType!=='Official'||enrollment.archived||['inactive','withdrawn','removed','deceased','non-renewal'].includes(String(enrollment.rosterStatus||'').toLowerCase())||enrollment.deliveryStatus!=='Sent'||!enrollment.invitedAt||verifiedComplete(enrollment))return null;
 const remaining=daysRemaining(enrollment,now);if(remaining<1||remaining>45)return null;
 // One current countdown, even after a missed job. Never dump old reminders into an inbox.
 const threshold=[...MILESTONES].reverse().find(n=>remaining<=n);if(!threshold)return null;
 const key=`${enrollment.id}:${enrollment.courseVersion}:${enrollment.dueDay}:remaining-${threshold}`;
 if(ledger.some(x=>x.key===key&&['Queued','Sending','Sent','Unknown'].includes(x.status)))return null;
 return {key,enrollmentId:enrollment.id,to:enrollment.email,kind:'reminder',milestone:threshold,daysRemaining:remaining,dueDay:enrollment.dueDay};
}
function rosterCandidates(members,baselineKeys,enrollments){
 if(!Array.isArray(baselineKeys))throw Error('Capture a roster baseline before turning on enrollment.');
 const seen=new Set([...baselineKeys,...enrollments.map(x=>x.memberKey)]),emails=new Map();
 for(const m of members){const e=String(m.email||'').trim().toLowerCase();emails.set(e,(emails.get(e)||0)+1);}
 const invite=[],review=[];
 for(const member of members){if(!member.memberKey||seen.has(member.memberKey))continue;seen.add(member.memberKey);
  const email=String(member.email||'').trim().toLowerCase();
  if(!member.name?.trim()||!/^\S+@\S+\.\S+$/.test(email)||emails.get(email)!==1){review.push({memberKey:member.memberKey,reason:'Check the name and a unique deliverable email before creating a login.'});continue;}
  invite.push({...member,email,recordType:'Official',courseVersion:COURSE_VERSION});
 }
 return {invite,review};
}
function countdownState(enrollment,now){const passed=enrollment.sections?.filter(s=>s.passed).length||0;return {daysRemaining:daysRemaining(enrollment,now),passed,percent:Math.round(passed/7*100),remainingWork:passed===7?'Submit your final completion attestation.':`Complete ${7-passed} remaining section${passed===6?'':'s'} and the final attestation.`};}

const LOGO='https://boneshakerssocialclub.org/management/bssc-favicon.png';
const HOME='https://boneshakerssocialclub.org/management/training/';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function formatDue(day){return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'}).format(new Date(day+'T12:00:00Z'));}
function trainingEmail({kind='reminder',name,email,dueDay,daysRemaining=45,passed=0,welcomeUrl,loginUrl=HOME}){
 if(!/^https:\/\/(bsscvb-maker\.github\.io|[a-z0-9-]+\.web\.app|[a-z0-9-]+\.firebaseapp\.com)\//.test(loginUrl))throw Error('Use the approved BSSC training login address.');
 if(!Number.isInteger(passed)||passed<0||passed>7)throw Error('Invalid section progress.');
 if(kind==='invitation'&&(!welcomeUrl||!/^https:\/\/script\.google\.com\/a\/macros\/boneshakerssocialclub\.com\/s\/[a-zA-Z0-9_-]+\/exec\?welcome=[a-f0-9]{64}$/i.test(welcomeUrl)))throw Error('A managed account must provide a seven-day welcome link.');
 if(kind!=='invitation'&&(!Number.isInteger(daysRemaining)||daysRemaining<1||daysRemaining>45))throw Error('Invalid countdown.');
 const welcome=kind==='invitation',days=welcome?60:daysRemaining,date=formatDue(dueDay),percent=Math.round(passed/7*100),urgent=days<=5;
 const subject=welcome?'Welcome to BSSC Foundations — your 60-day training starts now':`BSSC Foundations: ${days} day${days===1?'':'s'} remaining`;
 const heading=welcome?'Your foundation starts here.':days===1?'One day left. Finish strong.':urgent?'You’re close to the deadline.':'Keep your Foundations moving.';
 const account=welcome?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;border:1px solid #dfe2e8;border-radius:10px;margin:22px 0"><tr><td style="padding:20px"><p style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#656c77">YOUR TRAINING LOGIN</p><p style="margin:8px 0;font-size:14px">Username<br><strong>${esc(email)}</strong></p><p style="margin:12px 0 0;font-size:13px;color:#626a75;line-height:1.6">Use your seven-day welcome link to request a fresh secure password email when you are ready. Choose your own password, then sign in with your email. If the welcome expires, use Set up / reset password from training home.</p></td></tr></table>`:`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="font-size:14px;font-weight:bold;color:#343b45">${passed} of 7 sections passed</td><td align="right" style="font-size:14px;color:#6b727e">${percent}% complete</td></tr><tr><td colspan="2" style="padding-top:10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e7e9ee;border-radius:5px"><tr><td width="${Math.max(1,percent)}%" height="8" style="background:#b52c3c;border-radius:5px"></td><td></td></tr></table></td></tr></table><p style="font-size:14px;color:#626a75;line-height:1.7">${passed===7?'Your section quizzes are passed. Submit the final attestation to complete your training.':'Pick up where you left off—your progress is saved.'}</p>`;
 const body=welcome?'Your BSSC Foundations training account is ready. You have 60 days to complete all seven sections, pass each five-question quiz with at least 80%, and submit the final attestation.':`You have <strong>${days} day${days===1?'':'s'} remaining</strong> to complete BSSC Foundations. Your deadline is <strong>${esc(date)}</strong>.`;
 const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>${esc(subject)}</title></head><body style="margin:0;background:#edf0f4;font-family:Arial,Helvetica,sans-serif;color:#252a33"><div style="display:none;max-height:0;overflow:hidden">${esc(welcome?'Your account, deadline, and next step.':`${days} day${days===1?'':'s'} remaining. Complete Foundations before patch-in.`)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:26px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:white;border-radius:14px;overflow:hidden"><tr><td style="background:#17191d;padding:27px 28px;border-bottom:4px solid #b72c3d"><img src="${LOGO}" alt="BoneShakers Social Club" width="68" height="68" style="display:block;margin:0 0 14px"><p style="margin:0;color:white;font-size:20px;font-weight:bold">BoneShakers Social Club</p><p style="margin:5px 0 0;color:#c3c8d1;font-size:13px">We ride together. We serve together. We stand together.</p></td></tr><tr><td style="padding:30px 28px 28px"><p style="color:#a72c3a;font-size:11px;letter-spacing:2px;font-weight:bold;margin:0 0 14px">BSSC FOUNDATIONS TRAINING</p><table role="presentation" cellpadding="0" cellspacing="0" style="background:${urgent?'#a92738':'#f6f1e5'};border-radius:10px;margin:0 0 24px"><tr><td style="padding:15px 23px;color:${urgent?'#ffffff':'#68532a'}"><strong style="font-size:38px;line-height:1">${days}</strong><span style="font-size:12px;font-weight:bold;letter-spacing:1px"> ${days===1?'DAY':'DAYS'} REMAINING</span></td></tr></table><h1 style="font-size:27px;line-height:1.2;letter-spacing:-.5px;margin:0 0 20px">${esc(heading)}</h1><p style="font-size:16px;line-height:1.7;margin:0 0 14px">Hi ${esc(name)},</p><p style="font-size:15px;line-height:1.75;margin:0 0 18px">${body}</p>${account}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#ad2838;border-radius:9px"><a href="${esc(welcome?welcomeUrl:loginUrl)}" style="display:block;padding:17px 14px;color:white;text-decoration:none;font-size:15px;font-weight:bold">${welcome?'Set Up My Training Account':'Continue my training'}</a></td></tr></table><p style="font-size:13px;color:#626a75;line-height:1.7;margin:18px 0 0"><strong>Complete by ${esc(date)} at 11:59 p.m. Eastern.</strong><br>Training includes about 59 minutes of video, plus quizzes. You can complete it over several visits.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3e5eb;margin-top:24px"><tr><td style="padding-top:20px"><p style="margin:0;font-size:14px;line-height:1.7"><strong>Foundations must be completed before you can be fully patched in.</strong></p><p style="margin:12px 0 0;font-size:13px;line-height:1.7;color:#626a75">Questions or trouble signing in? Contact <a href="mailto:president@boneshakerssocialclub.com" style="color:#9b2938">the President</a> so we can help you keep moving.</p></td></tr></table></td></tr><tr><td style="padding:21px 28px;background:#17191d;color:#c1c6d0;font-size:11px;line-height:1.8"><strong style="color:white;letter-spacing:1px">STRONGER TOGETHER</strong><br>BoneShakers Social Club · Foundations Training<br>${welcome?'Your countdown begins with this invitation.':'Reminders stop when your verified training completion is recorded.'}</td></tr></table></td></tr></table></body></html>`;
 const text=`${subject}\n\nHi ${name},\n\n${welcome?'Your BSSC Foundations account is ready. You have 60 days to complete the course.':`You have ${days} day${days===1?'':'s'} remaining. ${passed} of 7 sections passed.`}\nComplete by ${date} at 11:59 p.m. Eastern.\n${welcome?`\nUsername: ${email}\nSeven-day setup welcome: ${welcomeUrl}\nRequest a fresh secure password email, choose your own password, then sign in. You can request setup/reset emails from training home anytime.\n`:''}\nTraining: ${loginUrl}\n\nComplete all seven lessons, pass each quiz with at least 80%, and submit the final attestation. Foundations must be completed before full patch-in.\n\nQuestions: president@boneshakerssocialclub.com\nBoneShakers Social Club — Stronger Together`;
 return {subject,html,text};
}

/* Native roster workflow; activation captures existing members and never backfills them. */
const MEMBER_OUTBOX_HEADERS=['Event Key','Enrollment ID','Member Key','Full Name','Email','Kind','Milestone','Days Remaining','Due At','Status','Reserved At','Sent At','Message ID','Error Code'];
const MEMBER_ACCOUNT_HEADERS=['Account UID','Enrollment ID','Email','Full Name','Created At','First Login At','Password Changed At','Temporary Expires At','Status'];
function memberTable_(name,headers,create){const book=SpreadsheetApp.openById(LMS_BOOK);let sheet=book.getSheetByName(name);if(!sheet&&create)sheet=book.insertSheet(name);if(sheet&&create&&sheet.getLastRow()===0){sheet.getRange(1,1,1,headers.length).setValues([headers]);sheet.setFrozenRows(1);sheet.getRange(1,1,1,headers.length).setFontWeight('bold').setBackground('#202329').setFontColor('#ffffff');sheet.setColumnWidths(1,headers.length,170);SpreadsheetApp.flush();}if(!sheet)return null;const rows=sheet.getRange(1,1,Math.max(1,sheet.getLastRow()),headers.length).getValues();if(headers.some((h,i)=>rows[0][i]!==h))throw Error(name+' headings need review.');return {sheet,rows};}
function memberSaveAccount_(account,name){const table=memberTable_('LMS Accounts',MEMBER_ACCOUNT_HEADERS,false);if(!table)return;const row=table.rows.findIndex((r,i)=>i>0&&r[0]===account.uid),values=[account.uid,account.enrollmentId,account.email,name||account.name||'',account.createdAt||'',account.firstLoginAt||'',account.passwordChangedAt||'',account.temporaryExpiresAt||'',account.archived?'Archived':account.mustSetupPassword?'Setup required':account.mustChangePassword?'Password change required':'Active'];if(row>0)table.sheet.getRange(row+1,1,1,values.length).setValues([values]);else table.sheet.appendRow(values);}
function memberRoster_(){const book=SpreadsheetApp.openById(LMS_BOOK),year=Number(Utilities.formatDate(new Date(),TIME_ZONE,'yyyy')),members=[];for(const title of [String(year),String(year+1)]){const sheet=book.getSheetByName(title);if(!sheet)continue;const values=sheet.getDataRange().getValues(),heads=values[0],index=label=>heads.indexOf(label);for(const field of ['Status','Last Name','First Name','Email','Start Date'])if(index(field)<0)throw Error('Roster '+title+' needs '+field+'.');for(const row of values.slice(1)){const first=String(row[index('First Name')]||'').trim(),last=String(row[index('Last Name')]||'').trim();if(!first&&!last)continue;const name=(first+' '+last).trim(),email=String(row[index('Email')]||'').trim().toLowerCase(),status=String(row[index('Status')]||'').trim();const nameKey=memberDigest_(name.toLowerCase().replace(/\s+/g,' ')),emailKey=memberDigest_(email);members.push({name,email,status,startDate:row[index('Start Date')],nameKey,emailKey,sourceYear:title});}}
 const setting=lmsTable_(book,'LMS Settings').rows.find(row=>row[0]==='Training exemptions');
 const exemptNames=new Set(setting&&setting[1]?JSON.parse(setting[1]).map(name=>name.trim().toLowerCase()):[]);
 const unique=new Map();for(const member of members){member.trainingExempt=exemptNames.has(member.name.toLowerCase());const old=unique.get(member.nameKey);if(old&&old.email!==member.email){old.conflict=true;continue}if(!old||member.sourceYear===String(year))unique.set(member.nameKey,member);}return [...unique.values()];}
function memberTrainingExempt_(member, now=Date.now()){
 if(member?.trainingExempt)return true;
 if(!member||member.conflict||!(member.startDate instanceof Date)||isNaN(member.startDate.getTime()))return false;
 const today=localDay(now);
 const cutoff=String(Number(today.slice(0,4))-5).padStart(4,'0')+today.slice(4);
 return localDay(member.startDate)<cutoff;
}
function memberDueTimestamp_(day){const offset=Utilities.formatDate(new Date(day+'T23:59:59Z'),TIME_ZONE,'Z');return new Date(day+'T23:59:59'+offset.slice(0,3)+':'+offset.slice(3)).toISOString();}
function memberOutbox_(event){const table=memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true),row=table.rows.findIndex((r,i)=>i>0&&r[0]===event.key);if(row>0)return null;const values=[event.key,event.enrollmentId||'',event.memberKey||'',event.name||'',event.email||'',event.kind||'',event.milestone||'',event.daysRemaining||'',event.dueAt||'','Reserved',new Date().toISOString(),'','',''];table.sheet.appendRow(values);return {sheet:table.sheet,row:table.sheet.getLastRow(),values};}
function memberOutboxFinish_(entry,status,errorCode){if(!entry)return;entry.values[9]=status;if(status==='Sent')entry.values[11]=new Date().toISOString();entry.values[13]=errorCode||'';entry.sheet.getRange(entry.row,1,1,entry.values.length).setValues([entry.values]);}
function activateRosterTraining(){if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can activate roster enrollment.');memberConfig_();const p=PropertiesService.getScriptProperties();if(p.getProperty('LMS_ROSTER_ACTIVATED_AT'))throw Error('Roster activation already has a baseline. Do not reset existing due dates.');const members=memberRoster_(),now=new Date().toISOString();memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true);memberTable_('LMS Accounts',MEMBER_ACCOUNT_HEADERS,true);p.setProperties({LMS_ROSTER_BASELINE:JSON.stringify({names:members.map(m=>m.nameKey),emails:members.map(m=>m.emailKey)}),LMS_ROSTER_ACTIVATED_AT:now,LMS_ROSTER_AUTOMATIONS_ENABLED:'true'});console.log('Roster automation baseline captured for '+members.length+' existing people. No historical invitations or reminders sent. Install the hourly lmsRosterClock trigger to start monitoring.');}
function pauseRosterTraining(){if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can pause this workflow.');PropertiesService.getScriptProperties().setProperty('LMS_ROSTER_AUTOMATIONS_ENABLED','false');console.log('New invitations and countdown messages are paused.');}
function lmsRosterClock(){if(lmsIdentity_()!==LMS_OWNER)throw Error('The roster clock requires the authorized club administrator.');return lmsRosterClock_();}
function lmsRosterClock_(){const p=PropertiesService.getScriptProperties();if(p.getProperty('LMS_ROSTER_AUTOMATIONS_ENABLED')!=='true')return;memberConfig_();let lock=LockService.getScriptLock();if(!lock.tryLock(20000))return;let sent=0,reviewed=0;try{const activated=p.getProperty('LMS_ROSTER_ACTIVATED_AT'),baseline=JSON.parse(p.getProperty('LMS_ROSTER_BASELINE')||'null');if(!activated||!baseline)throw Error('A verified roster baseline is required.');const members=memberRoster_(),book=SpreadsheetApp.openById(LMS_BOOK),table=lmsTable_(book,'LMS Enrollments'),emails=new Map();const inPerson=inPersonInvitations_(book);sent+=inPerson.sent;reviewed+=inPerson.reviewed;table.rows=lmsTable_(book,'LMS Enrollments').rows;for(const m of members)emails.set(m.email,(emails.get(m.email)||0)+1);
 for(const m of members){if(memberTrainingExempt_(m))continue;if(baseline.names.includes(m.nameKey)||baseline.emails.includes(m.emailKey))continue;if(!['active','prospect','pending'].includes(m.status.toLowerCase()))continue;const key='roster:'+m.nameKey;if(table.rows.slice(1).some(r=>String(r[3]).toLowerCase()===m.email))continue;const started=m.startDate instanceof Date?localDay(m.startDate):'';const invalid=m.conflict||!m.name||!/^\S+@\S+\.\S+$/.test(m.email)||emails.get(m.email)!==1||!started||started<localDay(activated);if(invalid){const entry=memberOutbox_({key,name:m.name,email:m.email,kind:'Roster review'});memberOutboxFinish_(entry,'Needs review','IDENTITY_OR_START_DATE');if(entry)reviewed++;continue;}if(MailApp.getRemainingDailyQuota()<1)break;const enrollmentId='LMS-'+Utilities.getUuid(),memberKey='MEMBER-'+Utilities.getUuid(),due=dueDay(Date.now()),dueAt=memberDueTimestamp_(due),entry=memberOutbox_({key,enrollmentId,memberKey,name:m.name,email:m.email,kind:'Invitation',daysRemaining:60,dueAt});if(!entry)continue;
  const row=[enrollmentId,memberKey,m.name,m.email,m.status,LMS_VERSION,'Official','','',LMS_OWNER,'','','','','','',`Automatic roster enrollment (${m.sourceYear})`,false,0];table.sheet.appendRow(row);
  try{const provisioned=memberProvision_(enrollmentId),mail=trainingEmail({kind:'invitation',name:m.name,email:m.email,dueDay:due,welcomeUrl:provisioned.welcomeUrl});MailApp.sendEmail({to:m.email,subject:mail.subject,body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});const at=new Date().toISOString(),enrollmentRow=table.sheet.getLastRow();table.sheet.getRange(enrollmentRow,8,1,2).setValues([[at,dueAt]]);memberSaveAccount_({...provisioned.account,name:m.name},m.name);memberOutboxFinish_(entry,'Sent');sent++;baseline.names.push(m.nameKey);baseline.emails.push(m.emailKey);p.setProperty('LMS_ROSTER_BASELINE',JSON.stringify(baseline));}catch(error){memberOutboxFinish_(entry,'Needs review','INVITATION_OUTCOME_REQUIRES_REVIEW');}
 }
 if(Number(Utilities.formatDate(new Date(),TIME_ZONE,'H'))>=9){const enrollments=lmsTable_(book,'LMS Enrollments'),outbox=memberTable_('LMS Outbox',MEMBER_OUTBOX_HEADERS,true),ledger=outbox.rows.slice(1).map(r=>({key:r[0],status:r[9]==='Reserved'?'Sending':r[9]==='Needs review'?'Unknown':r[9]}));for(const row of enrollments.rows.slice(1)){if(!outbox.rows.some(r=>r[1]===row[0]&&r[5]==='Invitation'&&r[9]==='Sent'))continue;if(row[6]!=='Official'||row[17]===true||!row[7]||!row[8])continue;if(lmsAttendance_(book,{row}))continue;const roster=members.find(m=>m.email===String(row[3]).toLowerCase());if(!roster||memberTrainingExempt_(roster)||!['active','prospect','pending'].includes(roster.status.toLowerCase()))continue;const state=row[14]?JSON.parse(row[14]):initialState(),sections=state.sections.map((s,i)=>({section:i+1,passed:s.passed,bestScore:s.bestScore})),completion=state.completion?{...state.completion,enrollmentId:row[0],courseVersion:state.completion.courseVersion}:null,e={id:row[0],email:row[3],name:row[2],recordType:row[6],courseVersion:row[5],archived:row[17],deliveryStatus:'Sent',invitedAt:row[7],dueDay:localDay(row[8]),sections,completion};const event=nextReminder(e,Date.now(),ledger);if(!event||MailApp.getRemainingDailyQuota()<1)continue;const entry=memberOutbox_({...event,email:e.email,name:e.name,memberKey:row[1],dueAt:row[8]});if(!entry)continue;try{const mail=trainingEmail({kind:'reminder',name:e.name,email:e.email,dueDay:e.dueDay,daysRemaining:event.daysRemaining,passed:sections.filter(s=>s.passed).length});MailApp.sendEmail({to:e.email,subject:mail.subject,body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});memberOutboxFinish_(entry,'Sent');sent++;}catch(error){memberOutboxFinish_(entry,'Needs review','SEND_OUTCOME_REQUIRES_REVIEW');}}}
 p.setProperty('LMS_ROSTER_LAST_CHECK',new Date().toISOString());console.log('Roster check completed. Messages sent: '+sent+'. Identities needing review: '+reviewed+'.');
 }finally{lock.releaseLock();}}

/* In-person credit is administrator-recorded; only the authenticated learner can attest. */
const INPERSON_HEADERS=['Attendance ID','Enrollment ID','Full Name','Email','Training Date','Instructor','Recorded By','Recorded At','Course Version','Status','Invited At','Attested At','Certificate ID','Attestation','Account UID','Error Code','Notes'];
const INPERSON_ATTESTATION='I confirm that I attended BSSC Foundations training in person, understand the expectations covered, and know to contact club leadership if I need clarification. I acknowledge my responsibility to follow the club’s standards.';
function enableInPersonAttestations(){
 if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can enable in-person attestations.');
 memberConfig_();memberTable_('LMS Attendance',INPERSON_HEADERS,true);
 const book=SpreadsheetApp.openById(LMS_BOOK),settings=lmsTable_(book,'LMS Settings'),at=new Date().toISOString(),row=settings.rows.findIndex(r=>r[0]==='In-person attestation');
 const values=['In-person attestation','Enabled',at,LMS_OWNER];
 Sheets.Spreadsheets.batchUpdate({requests:[row>0?lmsUpdate_(settings.sheet.getSheetId(),row,values):lmsAppend_(settings.sheet.getSheetId(),values)]},LMS_BOOK);
 PropertiesService.getScriptProperties().setProperty('LMS_INPERSON_ENABLED','true');
 console.log('In-person attendance store enabled. No invitations, signatures or completions created.');
}
function lmsAttendance_(book,user){
 const table=book.getSheetByName('LMS Attendance')?lmsTable_(book,'LMS Attendance'):null;if(!table)return null;
 const matches=table.rows.map((row,index)=>({row,index,table})).filter(x=>x.index>0&&x.row[1]===user.row[0]&&['Attestation pending','Signed'].includes(x.row[9]));
 if(matches.length>1)throw new TrainingError('Duplicate in-person attendance records need administrator review.',409);
 if(!matches.length)return null;const a=matches[0],r=a.row;
 if(r[8]!==LMS_VERSION||String(r[3]).toLowerCase()!==String(user.row[3]).toLowerCase()||String(r[2]).trim()!==String(user.row[2]).trim()||!r[0]||!r[6]||!r[7]||!r[10]||user.row[6]!=='Official')throw new TrainingError('Your recorded attendance needs administrator review.',409);
 return a;
}
function inPersonPublic_(a){if(!a)return null;const r=a.row;return {method:'In person',attendanceId:r[0],trainingDate:r[4]||null,instructor:r[5]||null,recordedAt:r[7],invitedAt:r[10],status:r[9],attestation:INPERSON_ATTESTATION};}
function inPersonSign_(user,state,attendance,input,now){
 const r=attendance.row.slice();
 if(input.accepted!==true||String(input.name||'').trim().toLowerCase()!==String(user.row[2]).trim().toLowerCase())throw new TrainingError('Enter your enrolled full name and confirm the attestation.');
 if(state.completion){if(state.completion.method!=='In person'||state.completion.attendanceId!==r[0]||state.completion.id!==r[12]||state.completion.at!==r[11]||r[9]!=='Signed')throw new TrainingError('Your completion record needs administrator review.',409);return {completion:null,update:null};}
 if(r[9]!=='Attestation pending')throw new TrainingError('Your attestation is not pending.',409);
 const at=new Date(now).toISOString(),id='BSSC-'+Utilities.getUuid().toUpperCase();
 state.completion={id,name:user.row[2],at,attestationVersion:'bssc-inperson-v1',attestation:INPERSON_ATTESTATION,scores:[],method:'In person',attendanceId:r[0],trainingDate:r[4]||null,instructor:r[5]||null,enrollmentId:user.row[0],courseVersion:LMS_VERSION,recordType:'Official',verified:true};
 r[9]='Signed';r[11]=at;r[12]=id;r[13]=INPERSON_ATTESTATION;
 return {completion:[id,user.row[0],user.row[2],at,INPERSON_ATTESTATION,LMS_VERSION,'[]','Official','Verified',at],update:lmsUpdate_(attendance.table.sheet.getSheetId(),attendance.index,r)};
}
function inPersonEmail_({name,email,welcomeUrl,trainingDate,instructor}){
 const subject=name+', complete your BSSC Foundations attestation',url='https://boneshakerssocialclub.org/management/training/';
 const detail=trainingDate?'Training date: '+formatDue(trainingDate):'Training date: not recorded';
 const credentials=welcomeUrl?'<p>Your seven-day welcome link lets you request a fresh secure password email when you are ready. Choose your own password, then sign in with your roster email. No temporary password is needed.</p><p>If this welcome link expires, use Set up / reset password on the training sign-in page at any time.</p>':'<p>Use your existing BSSC training password. If you have forgotten it, choose Set up / reset password on the sign-in page.</p>';
 const actionUrl=welcomeUrl||url,actionLabel=welcomeUrl?'Set Up My Training Account':'Complete My Attestation';
 const html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"></head><body style="margin:0;background:#edf0f4;font-family:Arial,Helvetica,sans-serif;color:#252a33"><table role="presentation" width="100%"><tr><td align="center" style="padding:28px 12px"><table role="presentation" style="width:100%;max-width:600px;background:#fff;border-radius:14px;overflow:hidden" cellpadding="0" cellspacing="0"><tr><td style="padding:28px;background:#17191d;border-bottom:4px solid #b72c3d"><img src="'+LOGO+'" width="76" height="76" alt="BoneShakers Social Club"><h2 style="color:white;margin-bottom:6px">BoneShakers Social Club</h2><p style="color:#c3c8d1;margin-top:0">We ride together. We serve together. We stand together.</p></td></tr><tr><td style="padding:30px 28px"><p style="font-size:12px;color:#a72c3a;letter-spacing:2px;font-weight:bold">IN-PERSON FOUNDATIONS TRAINING</p><h1 style="font-size:28px">One final acknowledgment.</h1><p>Hi '+esc(name)+',</p><p style="line-height:1.8">Your attendance at BSSC Foundations training in person has been recorded. Please sign your personal attestation to finalize your training record and unlock your printable certificate.</p><p style="padding:16px;background:#f6f1e5;line-height:1.7"><strong>You do not need to repeat the seven videos or online quizzes.</strong><br>'+esc(detail)+'<br>Instructor: '+esc(instructor||'not recorded')+'</p><div style="padding:18px;background:#f4f5f7;border:1px solid #dfe2e8;border-radius:10px;margin:22px 0"><p><strong>Your training username</strong><br>'+esc(email)+'</p>'+credentials+'</div><a href="'+esc(actionUrl)+'" style="display:block;text-align:center;background:#ad2838;color:white;text-decoration:none;padding:18px;border-radius:9px;font-weight:bold">'+actionLabel+'</a><p style="font-size:13px;line-height:1.7;color:#626a75">Sign in, review the acknowledgment and type your full name. Only your own submission signs the attestation. Questions? Reply to the President.</p></td></tr><tr><td style="padding:22px 28px;background:#17191d;color:#c3c8d1;font-size:12px"><strong style="color:white">STRONGER TOGETHER</strong><br>BoneShakers Social Club · Foundations Training</td></tr></table></td></tr></table></body></html>';
 const text=subject+'\n\nHi '+name+',\n\nYour in-person attendance has been recorded. Complete your personal attestation to finalize your record and unlock your printable certificate. You do not need to repeat the seven videos or online quizzes.\n'+detail+'\nInstructor: '+(instructor||'not recorded')+'\n\nUsername: '+email+'\n'+(welcomeUrl?'Seven-day account setup: '+welcomeUrl+'\nRequest a fresh secure password email, choose your own password, then sign in. If the welcome expires, use Set up / reset password from training home.':'Use your existing training password, or Set up / reset password.')+'\n\nComplete My Attestation: '+url+'\n\nQuestions: president@boneshakerssocialclub.com\nBoneShakers Social Club — Stronger Together';
 return {subject,html,text};
}
function inPersonInvitations_(book){
 if(PropertiesService.getScriptProperties().getProperty('LMS_INPERSON_ENABLED')!=='true')return {sent:0,reviewed:0};
 const attendance=lmsTable_(book,'LMS Attendance'),roster=memberRoster_();let sent=0,reviewed=0;
 for(let i=1;i<attendance.rows.length;i++){
  const row=attendance.rows[i].slice();if(row[9]!=='Requested')continue;
  let entry=null;
  try{
   if(MailApp.getRemainingDailyQuota()<1)break;
   const email=String(row[3]||'').trim().toLowerCase(),members=roster.filter(m=>m.email===email),match=members[0];
   if(!row[0]||!row[6]||!row[7]||row[8]!==LMS_VERSION||members.length!==1||match.conflict||!['active','prospect','pending'].includes(match.status.toLowerCase())||match.name.toLowerCase()!==String(row[2]).trim().toLowerCase())throw Error('ATTENDANCE_IDENTITY_REVIEW');
   if(memberTrainingExempt_(match)){attendance.sheet.getRange(i+1,10).setValue('Cancelled');continue;}
   if(row[4]&&(!/^\d{4}-\d{2}-\d{2}$/.test(row[4])||localDay(row[4]+'T12:00:00Z')!==row[4]||row[4]>localDay(Date.now())))throw Error('ATTENDANCE_DATE_REVIEW');
   if(attendance.rows.some((r,j)=>j!==i&&j>0&&String(r[3]).toLowerCase()===email&&r[8]===LMS_VERSION&&r[9]!=='Cancelled'))throw Error('DUPLICATE_ATTENDANCE_REVIEW');
   const enrollments=lmsTable_(book,'LMS Enrollments'),active=enrollments.rows.slice(1).filter(r=>String(r[3]).toLowerCase()===email&&r[17]!==true&&String(r[17]).toLowerCase()!=='true');
   if(active.length>1||active.some(r=>r[6]!=='Official'||r[5]!==LMS_VERSION||r[12]||r[14]&&JSON.parse(r[14]).completion))throw Error('EXISTING_ENROLLMENT_REVIEW');
   entry=memberOutbox_({key:'inperson:'+row[0],name:match.name,email,kind:'In-person attestation'});if(!entry)throw Error('INVITATION_ALREADY_RESERVED');
   row[9]='Inviting';attendance.sheet.getRange(i+1,1,1,row.length).setValues([row]);
   const at=new Date().toISOString();let enrollment=active[0];
   if(!enrollment){enrollment=['LMS-'+Utilities.getUuid(),'MEMBER-'+match.nameKey,match.name,email,match.status,LMS_VERSION,'Official',at,'',row[6],'','','','','',at,'In-person training; personal attestation required.',false,0];enrollments.sheet.appendRow(enrollment);}
   row[1]=enrollment[0];entry.values[1]=enrollment[0];entry.values[2]=enrollment[1];
   const c=memberConfig_(),uid=c.p.getProperty('LMS_MEMBER_EMAIL_'+memberDigest_(email));let account,welcomeUrl;
   if(uid){const raw=c.p.getProperty('LMS_MEMBER_'+uid);if(!raw)throw Error('ACCOUNT_REVIEW');account=JSON.parse(raw);if(account.archived||account.email!==email||account.enrollmentId!==enrollment[0])throw Error('ACCOUNT_REVIEW');if(account.mustChangePassword||account.mustSetupPassword)welcomeUrl=memberWelcome_(account);}
   else {const created=memberProvision_(enrollment[0]);account=created.account;welcomeUrl=created.welcomeUrl;}
   row[14]=account.uid;memberSaveAccount_(account,match.name);
   const mail=inPersonEmail_({name:match.name,email,welcomeUrl,trainingDate:row[4],instructor:row[5]});
   MailApp.sendEmail({to:email,subject:mail.subject,body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});
   row[9]='Attestation pending';row[10]=new Date().toISOString();row[15]='';attendance.sheet.getRange(i+1,1,1,row.length).setValues([row]);memberOutboxFinish_(entry,'Sent');sent++;
  }catch(error){row[9]='Needs review';row[15]=entry?'INVITATION_OUTCOME_REQUIRES_REVIEW':'ATTENDANCE_REQUIRES_REVIEW';attendance.sheet.getRange(i+1,1,1,row.length).setValues([row]);if(entry)memberOutboxFinish_(entry,'Needs review',row[15]);reviewed++;}
 }
 return {sent,reviewed};
}
function processInPersonInvitations(){
 if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can process invitations.');
 const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw Error('Training records are busy.');
 try{const result=inPersonInvitations_(SpreadsheetApp.openById(LMS_BOOK));console.log('In-person invitations processed. Sent: '+result.sent+'. Needs review: '+result.reviewed+'. No attestations signed.');}finally{lock.releaseLock();}
}

/* Seven-day welcome entry; password-setting codes remain short-lived and single-use. */
const MEMBER_LOGIN_URL='https://script.google.com/a/macros/boneshakerssocialclub.com/s/AKfycbz5mh45avqAvKNf7b-0OFvU46_MllMjwXyfGOJwtW0qUwpAA5rQZyKAImq5NAGDSniu/exec';
const MEMBER_LINK_MESSAGE='If an invited training account matches, a fresh password link has been emailed. Check your inbox and spam folder. Wait at least a minute before requesting another link.';
function memberWelcome_(account){
 const p=memberConfig_().p,token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''),digest=memberDigest_(token),expiresAt=new Date(Date.now()+7*86400000).toISOString();
 if(account.welcomeDigest)p.deleteProperty('LMS_WELCOME_'+account.welcomeDigest);
 p.setProperty('LMS_WELCOME_'+digest,JSON.stringify({uid:account.uid,expiresAt}));account.welcomeDigest=digest;account.welcomeExpiresAt=expiresAt;p.setProperty('LMS_MEMBER_'+account.uid,JSON.stringify(account));
 return MEMBER_LOGIN_URL+'?welcome='+encodeURIComponent(token);
}
function memberWelcomeAccount_(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/i.test(token))throw new TrainingError('This welcome link has expired or is unavailable. Request a fresh setup email below.',410);
 const p=memberConfig_().p,digest=memberDigest_(token),raw=p.getProperty('LMS_WELCOME_'+digest);if(!raw)throw new TrainingError('This welcome link has expired or was already completed. Use sign in or request a fresh password email.',410);
 const invite=JSON.parse(raw),accountRaw=p.getProperty('LMS_MEMBER_'+invite.uid);if(!accountRaw||Date.now()>Date.parse(invite.expiresAt))throw new TrainingError('This seven-day welcome link has expired. Request a fresh password email below.',410);
 const account=JSON.parse(accountRaw);if(account.archived||account.welcomeDigest!==digest)throw new TrainingError('This welcome link is unavailable. Request a fresh password email below.',410);
 memberLinkEnrollment_(account);return {account,expiresAt:invite.expiresAt};
}
function memberLinkEnrollment_(account){const book=SpreadsheetApp.openById(LMS_BOOK),user=lmsUser_(book,account.email);if(user.row[0]!==account.enrollmentId)throw new TrainingError('This account needs administrator review.',403);return user;}
function memberWelcomeInfo(input){try{const {account,expiresAt}=memberWelcomeAccount_(input?.welcome);const parts=account.email.split('@');return {expiresAt,emailHint:parts[0].slice(0,2)+'…@'+parts[1]};}catch(error){return memberError_(error);}}
function memberPasswordEmail_(account,link){
 const setup=Boolean(account.mustSetupPassword||account.mustChangePassword),subject=setup?'Create your BSSC training password':'Reset your BSSC training password',label=setup?'Create My Password':'Reset My Password';
 const html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"></head><body style="margin:0;background:#edf0f4;font-family:Arial,Helvetica,sans-serif;color:#252a33"><table role="presentation" width="100%"><tr><td align="center" style="padding:28px 12px"><table role="presentation" style="width:100%;max-width:600px;background:white;border-radius:14px;overflow:hidden" cellpadding="0" cellspacing="0"><tr><td style="background:#17191d;padding:28px;border-bottom:4px solid #b72c3d"><img src="'+LOGO+'" alt="BoneShakers Social Club" width="76" height="76"><h2 style="color:white">BoneShakers Social Club</h2></td></tr><tr><td style="padding:30px 28px"><p style="color:#a72c3a;letter-spacing:2px;font-size:12px;font-weight:bold">YOUR TRAINING ACCOUNT</p><h1 style="font-size:28px">'+esc(subject)+'</h1><p>Hi '+esc(account.name||'member')+',</p><p style="line-height:1.8">Use the secure button below to choose and confirm your own password. Then sign in with <strong>'+esc(account.email)+'</strong> and your new password.</p><a href="'+esc(link)+'" style="display:block;padding:18px;text-align:center;background:#ad2838;color:white;font-weight:bold;text-decoration:none;border-radius:9px">'+label+'</a><p style="padding:16px;background:#f6f1e5;line-height:1.7">This password link can be used once and is valid for up to <strong>60 minutes</strong>. If it expires, request another link from the training sign-in page.</p><p style="line-height:1.8">Your training progress, grades and attestation stay saved. If you did not request this email, you can ignore it; your password has not changed.</p><p style="font-size:13px;line-height:1.7;color:#626a75">Please do not forward this email. Questions? Reply to the President.</p></td></tr><tr><td style="padding:22px 28px;background:#17191d;color:white">STRONGER TOGETHER<br><small>We ride together. We serve together. We stand together.</small></td></tr></table></td></tr></table></body></html>';
 return {subject,html,text:subject+'\n\nHi '+(account.name||'member')+',\n\nChoose your own password: '+link+'\n\nThis single-use link is valid for up to 60 minutes. After saving your password, sign in with '+account.email+' and your new password.\n\nExpired? Request another link from '+HOME+'\nYour training progress, grades and attestation remain saved. If you did not request this, ignore this email; your password has not changed.\n\nBoneShakers Social Club — Stronger Together'};
}
function memberSendPasswordLink_(account){
 const c=memberConfig_(),p=c.p,now=Date.now(),key='LMS_LINK_RATE_'+memberDigest_(account.email),day=new Date(now).toISOString().slice(0,10),old=JSON.parse(p.getProperty(key)||'{}'),global=JSON.parse(p.getProperty('LMS_LINK_RATE_TOTAL')||'{}');
 if(now-Number(old.last||0)<60000||old.day===day&&old.count>=5||global.day===day&&global.count>=60||MailApp.getRemainingDailyQuota()<11)return;
 p.setProperty(key,JSON.stringify({day,last:now,count:old.day===day?Number(old.count||0)+1:1}));p.setProperty('LMS_LINK_RATE_TOTAL',JSON.stringify({day,count:global.day===day?Number(global.count||0)+1:1}));
 const entry=memberOutbox_({key:'password-link:'+Utilities.getUuid(),enrollmentId:account.enrollmentId,name:account.name,email:account.email,kind:account.mustSetupPassword||account.mustChangePassword?'Password setup link':'Password reset link'});
 try{
  const generated=memberFetch_('accounts:sendOobCode',{requestType:'PASSWORD_RESET',email:account.email,returnOobLink:true},true);let code=generated.oobCode;
  if(!code&&typeof generated.oobLink==='string'){const match=generated.oobLink.match(/[?&]oobCode=([^&#]+)/);if(match)code=decodeURIComponent(match[1]);}
  if(typeof code!=='string'||!/^[a-zA-Z0-9_-]{20,1024}$/.test(code))throw Error('RESET_CODE_UNAVAILABLE');
  const digest=memberDigest_(code);if(account.resetDigest)p.deleteProperty('LMS_RESET_'+account.resetDigest);
  p.setProperty('LMS_RESET_'+digest,JSON.stringify({uid:account.uid,expiresAt:now+3600000}));account.resetDigest=digest;p.setProperty('LMS_MEMBER_'+account.uid,JSON.stringify(account));
  const mail=memberPasswordEmail_(account,MEMBER_LOGIN_URL+'?reset='+encodeURIComponent(code));
  MailApp.sendEmail({to:account.email,subject:mail.subject,body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});memberOutboxFinish_(entry,'Sent');
 }catch(error){memberOutboxFinish_(entry,'Needs review','PASSWORD_LINK_DELIVERY_REQUIRES_REVIEW');}
}
function requestMemberPasswordLink(input){
 let lock;try{
  if(!input||typeof input!=='object'||JSON.stringify(input).length>1500)return {message:MEMBER_LINK_MESSAGE};
  lock=LockService.getScriptLock();if(!lock.tryLock(10000))return {message:MEMBER_LINK_MESSAGE};let account;
  if(input.welcome){try{account=memberWelcomeAccount_(input.welcome).account;}catch(error){return {message:MEMBER_LINK_MESSAGE};}}
  else {const email=String(input.email||'').trim().toLowerCase();if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return {message:MEMBER_LINK_MESSAGE};const p=memberConfig_().p,uid=p.getProperty('LMS_MEMBER_EMAIL_'+memberDigest_(email)),raw=uid&&p.getProperty('LMS_MEMBER_'+uid);if(!raw)return {message:MEMBER_LINK_MESSAGE};account=JSON.parse(raw);if(account.archived||account.email!==email)return {message:MEMBER_LINK_MESSAGE};memberLinkEnrollment_(account);}
  memberSendPasswordLink_(account);
 }catch(error){/* Uniform response; never disclose whether an address is enrolled. */}finally{if(lock)lock.releaseLock();}
 return {message:MEMBER_LINK_MESSAGE};
}
function memberResetAccount_(code){
 if(typeof code!=='string'||!/^[a-zA-Z0-9_-]{20,1024}$/.test(code))throw new TrainingError('This password link is invalid, expired or already used. Sign in or request a fresh link.',410);
 const p=memberConfig_().p,digest=memberDigest_(code),raw=p.getProperty('LMS_RESET_'+digest);if(!raw)throw new TrainingError('This password link is invalid, expired or already used. Sign in or request a fresh link.',410);
 const issued=JSON.parse(raw),saved=p.getProperty('LMS_MEMBER_'+issued.uid);if(!saved||Date.now()>Number(issued.expiresAt))throw new TrainingError('This password link has expired. Request a fresh link.',410);
 const account=JSON.parse(saved);if(account.archived||account.resetDigest!==digest)throw new TrainingError('This password link is unavailable. Request a fresh link.',410);memberLinkEnrollment_(account);
 const verified=memberFetch_('accounts:resetPassword',{oobCode:code},false);if(String(verified.email||'').toLowerCase()!==account.email)throw new TrainingError('This password link does not match the invited account.',403);
 return {account,digest};
}
function memberResetInfo(input){try{const {account}=memberResetAccount_(input?.code);return {email:account.email,setup:Boolean(account.mustSetupPassword||account.mustChangePassword)};}catch(error){return memberError_(error);}}
function memberConfirmPasswordReset(input){
 let lock;try{memberValidatePassword_(input?.newPassword);lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw new TrainingError('Your account is busy. Try again.',503);
  const {account,digest}=memberResetAccount_(input.code);memberFetch_('accounts:resetPassword',{oobCode:input.code,newPassword:input.newPassword},false);
  const at=new Date().toISOString(),p=memberConfig_().p;if(account.mustSetupPassword||account.mustChangePassword)account.passwordSetupAt=at;account.mustSetupPassword=false;account.mustChangePassword=false;account.passwordChangedAt=at;account.passwordResetAt=at;account.minimumAuthTime=Math.floor(Date.now()/1000);
  delete account.initialDigest;delete account.salt;delete account.initialPasswordUpdatedAt;delete account.resetDigest;
  p.deleteProperty('LMS_RESET_'+digest);if(account.welcomeDigest)p.deleteProperty('LMS_WELCOME_'+account.welcomeDigest);delete account.welcomeDigest;
  p.setProperty('LMS_MEMBER_'+account.uid,JSON.stringify(account));memberSaveAccount_(account,account.name);
  const event=memberOutbox_({key:'password-changed:'+Utilities.getUuid(),enrollmentId:account.enrollmentId,name:account.name,email:account.email,kind:'Password updated'});memberOutboxFinish_(event,'Completed');
  return {passwordSaved:true,email:account.email,message:'Your password is saved. Sign in with your email and new password.'};
 }catch(error){return memberError_(error);}finally{if(lock)lock.releaseLock();}
}
/* One authorized replacement of the owner's pending in-person welcome. Does not reset a chosen password. */
function sendOwnerRosterWelcomeUpdate(){return memberSendOwnerWelcome_('setup-welcome-update:',false);}
function sendOwnerRosterWelcomeRoutingCorrection(){return memberSendOwnerWelcome_('setup-route-correction-v1:',true);}
function sendOwnerFirstVisitWelcome(){return memberSendOwnerWelcome_('first-visit-welcome-20261122:',false,'Welcome to BSSC Foundations — set up your account');}
function memberSendOwnerWelcome_(eventPrefix,corrected,subjectOverride){
 if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the BSSC service owner can send this update.');const lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw Error('Training records are busy.');
 try{const book=SpreadsheetApp.openById(LMS_BOOK),rows=lmsTable_(book,'LMS Attendance').rows.slice(1).filter(r=>r[2]==='Todd Humphrey'&&r[6]===LMS_OWNER&&r[9]==='Attestation pending');if(rows.length!==1)throw Error('Select one pending owner attendance record before sending.');const r=rows[0],p=memberConfig_().p,raw=p.getProperty('LMS_MEMBER_'+r[14]);if(!raw)throw Error('The owner account needs review.');const account=JSON.parse(raw);if(account.email!==r[3]||account.enrollmentId!==r[1])throw Error('The owner account binding needs review.');if(!account.mustChangePassword&&!account.mustSetupPassword)throw Error('A password is already chosen. Use the ordinary self-service reset if needed.');
  const entry=memberOutbox_({key:eventPrefix+r[1],enrollmentId:r[1],name:r[2],email:r[3],kind:corrected?'Corrected setup welcome':'Seven-day account setup welcome'});if(!entry)throw Error('The updated welcome was already reserved or sent. Do not resend blindly.');
  try{account.mustSetupPassword=true;account.mustChangePassword=false;p.setProperty('LMS_MEMBER_'+account.uid,JSON.stringify(account));const welcomeUrl=memberWelcome_(account),mail=inPersonEmail_({name:r[2],email:r[3],welcomeUrl,trainingDate:r[4],instructor:r[5]});memberSaveAccount_(account,account.name);MailApp.sendEmail({to:account.email,subject:subjectOverride||(corrected?'Corrected BSSC setup link — choose your password':'Your updated BSSC account setup — choose your own password'),body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});memberOutboxFinish_(entry,'Sent');console.log(corrected?'One corrected setup welcome sent using the club-specific address. No password or attestation changed.':'One updated seven-day setup welcome sent to the owner roster account. No password or attestation was changed.');}catch(error){memberOutboxFinish_(entry,'Needs review','SETUP_WELCOME_REQUIRES_REVIEW');throw Error('The updated welcome needs delivery review; do not repeat the send.');}
 }finally{lock.releaseLock();}
}

/* Todd-authorized fresh onboarding test. Preserve the earlier signed certificate in History. */
function restartOwnerOnboarding20261122(){
 if(lmsIdentity_()!==LMS_OWNER)throw Error('Only the club administrator can restart this owner test.');
 const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw Error('Training records are busy.');
 try{const p=memberConfig_().p,book=SpreadsheetApp.openById(LMS_BOOK),enrollments=lmsTable_(book,'LMS Enrollments'),old=enrollments.rows.map((row,index)=>({row,index})).filter(x=>x.index>0&&String(x.row[3]).toLowerCase()==='ramhdcui@gmail.com'&&x.row[17]!==true);if(old.length!==1)throw Error('Review the owner enrollment before restarting.');const original=old[0],attendance=lmsTable_(book,'LMS Attendance'),prior=attendance.rows.find(r=>r[1]===original.row[0]&&r[9]==='Signed');if(!prior||prior[2]!=='Todd Humphrey')throw Error('The earlier signed owner record could not be verified.');const uid=p.getProperty('LMS_MEMBER_EMAIL_'+memberDigest_('ramhdcui@gmail.com')),raw=uid&&p.getProperty('LMS_MEMBER_'+uid);if(!raw)throw Error('Owner account needs review.');const account=JSON.parse(raw);if(account.enrollmentId!==original.row[0]||account.email!=='ramhdcui@gmail.com')throw Error('Account binding needs review.');
 const at=new Date().toISOString(),enrollmentId='LMS-'+Utilities.getUuid(),attendanceId='ATT-'+Utilities.getUuid(),entry=memberOutbox_({key:'owner-onboarding-restart-20261122',enrollmentId,name:prior[2],email:account.email,kind:'Account onboarding restarted'});if(!entry)throw Error('This restart was already reserved or completed; review History.');
 try{const archived=original.row.slice();archived[17]=true;archived[15]=at;archived[16]=String(archived[16]||'')+' | Owner-requested onboarding restart; signed certificate retained.';const next=[enrollmentId,original.row[1],prior[2],account.email,original.row[4],LMS_VERSION,'Official',at,'',LMS_OWNER,'','','','','',at,'Owner-requested onboarding retest. Earlier enrollment '+original.row[0]+' remains archived with its signed certificate.',false,0],nextAttendance=[attendanceId,enrollmentId,prior[2],account.email,prior[4]||'',prior[5]||'',LMS_OWNER,at,LMS_VERSION,'Inviting','','','','',uid,'','Owner requested a fresh setup and unsigned attestation; original attendance '+prior[0]+' retained.'];
 Sheets.Spreadsheets.batchUpdate({requests:[lmsUpdate_(enrollments.sheet.getSheetId(),original.index,archived),lmsAppend_(enrollments.sheet.getSheetId(),next),lmsAppend_(attendance.sheet.getSheetId(),nextAttendance)]},LMS_BOOK);
 if(account.resetDigest)p.deleteProperty('LMS_RESET_'+account.resetDigest);delete account.resetDigest;account.enrollmentId=enrollmentId;account.mustSetupPassword=true;account.mustChangePassword=false;account.minimumAuthTime=Math.floor(Date.now()/1000)+1;account.onboardingRestartedAt=at;const welcomeUrl=memberWelcome_(account);memberSaveAccount_(account,prior[2]);const mail=inPersonEmail_({name:prior[2],email:account.email,welcomeUrl,trainingDate:prior[4],instructor:prior[5]});MailApp.sendEmail({to:account.email,subject:'Welcome to BSSC Foundations — start your account setup',body:mail.text,htmlBody:mail.html,name:'BoneShakers Social Club',replyTo:'president@boneshakerssocialclub.com'});
 const refreshed=lmsTable_(book,'LMS Attendance'),index=refreshed.rows.findIndex(r=>r[0]===attendanceId);if(index<1)throw Error('Restart attendance needs review.');nextAttendance[9]='Attestation pending';nextAttendance[10]=new Date().toISOString();refreshed.sheet.getRange(index+1,1,1,nextAttendance.length).setValues([nextAttendance]);memberOutboxFinish_(entry,'Sent');console.log('Owner account setup restarted and one welcome sent to ramhdcui@gmail.com. Earlier signed attestation and certificate preserved in History. New attestation is unsigned.');
 }catch(error){memberOutboxFinish_(entry,'Needs review','OWNER_RESTART_REQUIRES_REVIEW');throw Error('The restart needs administrator review. Do not repeat it.');}
 }finally{lock.releaseLock();}
}
// Manual delivery trigger: processInPersonInvitations, Head, every five minutes; configured in the Apps Script Triggers UI.
