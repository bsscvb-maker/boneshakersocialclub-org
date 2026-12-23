// Private journal. No credentials, messages, form values, VINs, photos or financial values are logged.
const AUDIT_PAGES_ = {'dashboard':'Dashboard','profile':'My Profile','card':'Membership Card','attendance':'Attendance','recognition':'Recognition','dues':'Dues & Payments','donations':'Donation History','merchandise':'Merchandise','training':'Foundations Training','garage':'My Garage','calendar':'Club Calendar','directory':'Member Directory','club-garage':'Club Garage','leadership':'Leadership','impact':'Community Impact','voting':'Elections & Voting','documents':'Documents','standards':'Standards','forms':'Forms','contact':'Contact Leadership','settings':'Account Settings','admin':'Administration'};
function auditEnabled_(){const p=PropertiesService.getScriptProperties();return p.getProperty('BSSC_AUDIT_ENABLED')==='true'&&!!p.getProperty('BSSC_AUDIT_BOOK')&&!!p.getProperty('BSSC_AUDIT_OWNER_UID');}
function auditOwner_(actor,allowed){const p=PropertiesService.getScriptProperties();return !!actor&&!!allowed&&actor.uid===allowed.uid&&actor.shared!==true&&allowed.role==='admin'&&nameKey(allowed.profile.status)==='active'&&actor.uid===p.getProperty('BSSC_AUDIT_OWNER_UID')&&normalizeEmail(actor.email)===p.getProperty('BSSC_AUDIT_OWNER_EMAIL');}
function auditRecord_(actor,allowed,kind,area,action,once,meta){if(!auditEnabled_()||!actor?.uid||!allowed?.profile||actor.uid!==allowed.uid)return;try{
 const day=Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd');const key='audit:'+actor.uid+':'+once;
 const cache=CacheService.getScriptCache();if(once&&cache.get(key))return;
 const name=[allowed.profile.firstName,allowed.profile.lastName].filter(Boolean).join(' ').slice(0,140);
 const row=[new Date().toISOString(),day,actor.uid,name,kind,area,meta?'@diag1:'+JSON.stringify({action,...meta}):action];
 Sheets.Spreadsheets.Values.append({values:[row]},PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_BOOK'),'Activity!A:G',{valueInputOption:'RAW',insertDataOption:'INSERT_ROWS'});
 if(once)cache.put(key,'1',once==='session'?900:60);
 }catch(_){console.warn('Activity journal write unavailable');}}
const AUDIT_OPERATIONS_={
 session:['Activity','Member Portal','Authorized session'],garageMine:['Activity','My Garage','Loaded personal garage'],garageClub:['Activity','Club Garage','Loaded club garage'],garagePhoto:['Activity','My Garage','Loaded motorcycle photo'],garageSave:['Transaction','My Garage','Saved motorcycle'],garageDelete:['Transaction','My Garage','Removed motorcycle'],garageDecode:['Transaction','My Garage','Completed VIN lookup'],garageCatalog:['Transaction','My Garage','Searched makes and models'],
 profileRequest:['Transaction','My Profile','Submitted profile change request'],reviewProfileRequest:['Security','Administration','Reviewed profile change request'],adminCreateCommunicationDraft:['Security','Administration','Created communication draft'],adminPublishCommunicationDraft:['Security','Administration','Published communication'],openMessage:['Transaction','Communications','Opened message'],acknowledgeMessage:['Transaction','Communications','Acknowledged message'],sendMemberRelay:['Transaction','Member Directory','Sent member relay'],relayPreferences:['Transaction','Account Settings','Updated relay preference'],
 memberDirectory:['Activity','Member Directory','Loaded directory'],memberRelayDirectory:['Activity','Member Directory','Loaded relay directory'],memberBylaws:['Activity','Standards','Loaded bylaws'],electionInfo:['Activity','Elections & Voting','Loaded election information'],patchDiagram:['Activity','Documents','Loaded patch diagram'],communityImpact:['Activity','Community Impact','Loaded impact report'],duesHistory:['Activity','Dues & Payments','Loaded dues history'],financialHistory:['Activity','Donation History','Loaded financial history'],adminAccounts:['Security','Administration','Loaded account administration'],adminAnalytics:['Security','Administration','Loaded analytics'],adminDirectory:['Security','Administration','Loaded admin directory'],adminProfileRequests:['Security','Administration','Loaded profile requests'],adminCommunicationDrafts:['Security','Administration','Loaded communication drafts'],adminMessageEngagement:['Security','Administration','Loaded message engagement'],adminMessageList:['Security','Administration','Loaded message list'],auditReport:['Security','Administration','Accessed activity journal'],auditEvent:['Activity','Member Portal','Browser activity event']
};
const AUDIT_FIELDS_={firstName:'First name',lastName:'Last name',email:'Email address',dateOfBirth:'Date of birth',phone:'Phone number',address:'Street address',city:'City',state:'State',zip:'ZIP code',roadName:'Road name',year:'Year',make:'Make',model:'Model',code:'Model code / trim',style:'Motorcycle type',engine:'Engine',cylinders:'Cylinders',color:'Color',nickname:'Nickname',mileage:'Mileage',mods:'Modifications / notes',primary:'Primary motorcycle',shared:'Club visibility',photo:'Photo'};
const AUDIT_ERRORS_={GARAGE_VALIDATION:'Motorcycle details or photo did not pass validation. Check the required fields and image format.',GARAGE_ACCESS:'The requested garage record is not available to this member.',GARAGE_STORAGE_READ:'The garage storage could not be read. Retry after refreshing.',GARAGE_WRITE_UNCONFIRMED:'Storage did not confirm the exact motorcycle record and photo. Refresh My Garage before retrying.',GARAGE_BUSY:'The garage was busy. Try again shortly.',VIN_INVALID:'The VIN did not pass format validation.',VIN_LOOKUP_FAILED:'The VIN lookup did not return verified motorcycle information or the external service was unavailable.',PHOTO_PREPARATION:'The signed-in browser could not prepare the selected photo. Try a readable JPEG, PNG or WebP under 15 MB.',PHOTO_DISPLAY:'The signed-in browser could not display the saved photo. Retry the photo load.',ACCESS_DENIED:'The authenticated account was denied access to the restricted journal.',REQUEST_FAILED:'The verified gateway operation did not complete. The underlying error was not safe to expose.'};
function auditTrace_(started){return {id:Utilities.getUuid(),started:Number(started)||Date.now(),stage:'Verified gateway',steps:['Identity and membership verified'],fields:[]};}
function auditMetadata_(req,status,code){
 const t=req._diag||auditTrace_(),stages=['Verified gateway','Garage validation','Garage storage read','Garage storage write','Garage read-back verification','VIN lookup','Garage photo read','Browser preparation','Browser display','Browser report'];
 const steps=['Identity and membership verified','Motorcycle details validated','Photo payload validated','Existing photo retained','Storage write attempted','Storage read-back matched','Storage read-back did not match','Storage write retried','Photo read completed','VIN lookup completed','Browser reported failure','Browser reported event'];
 return {id:t.id,status,code:Object.prototype.hasOwnProperty.call(AUDIT_ERRORS_,code)?code:'',stage:stages.includes(t.stage)?t.stage:'Verified gateway',steps:(t.steps||[]).filter(s=>steps.includes(s)).slice(0,12),fields:(t.fields||[]).filter(k=>Object.prototype.hasOwnProperty.call(AUDIT_FIELDS_,k)).map(k=>AUDIT_FIELDS_[k]).slice(0,24),photo:['Added','Replaced','Removed','Retained','None'].includes(t.photo)?t.photo:'',recordId:typeof t.recordId==='string'&&/^[a-f0-9-]{36}$/i.test(t.recordId)?t.recordId:'',durationMs:Math.max(0,Math.min(600000,Date.now()-t.started)),verified:t.verified===true,source:t.source==='browser'?'Signed-in browser':'Verified portal gateway'};
}
function auditSuccess_(req,actor,allowed,result){if(!auditEnabled_()||!result?.ok)return result;
 const op=req.operation, entry=AUDIT_OPERATIONS_[op];if(!entry||op==='auditReport'||op==='auditEvent')return result;
 if(op==='relayPreferences'&&typeof req.allow!=='boolean')return result;
 let [kind,area,action]=entry;let status='Completed';const t=req._diag||(req._diag=auditTrace_());
 if(op==='garageSave'){const g=req.garage||{};action=g.id?'Updated motorcycle':'Added motorcycle';if(typeof g.photo==='string')action=g.photo?'Uploaded motorcycle photo':'Removed motorcycle photo';}
 if(op==='profileRequest'){t.fields=Object.keys(result.data?.changes||{});action='Submitted profile change request';status='Requested / pending';}
 if(op==='reviewProfileRequest'){action=req.decision==='approve'?'Approved profile change request (source update pending)':'Rejected profile change request';status=req.decision==='approve'?'Requested / pending':'Denied / rejected';}
 auditRecord_(actor,allowed,kind,area,action,null,auditMetadata_(req,status,''));
 if(op==='garageSave'&&result.data&&t.verified===true)result.data.persistenceVerified=true;
 return result;
}
function auditReply_(req,actor,allowed,result){return output_(auditSuccess_(req,actor,allowed,result));}
function auditEvent_(req,actor,allowed){if(!auditEnabled_())throw Error('Unavailable');const event=req.audit;
 if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).some(k=>!['event','page'].includes(k)))throw Error('Invalid event');
 if(['photoPreparationFailed','photoDisplayFailed'].includes(event.event)&&['garage','club-garage'].includes(event.page)){const t=auditTrace_();t.stage=event.event==='photoPreparationFailed'?'Browser preparation':'Browser display';t.steps=['Browser reported failure'];t.source='browser';const code=event.event==='photoPreparationFailed'?'PHOTO_PREPARATION':'PHOTO_DISPLAY';auditRecord_(actor,allowed,'Transaction',AUDIT_PAGES_[event.page],event.event==='photoPreparationFailed'?'Photo preparation failed':'Photo display failed',null,auditMetadata_({_diag:t},'Unsuccessful',code));return {recorded:true};}
 if(event.event==='page'&&Object.prototype.hasOwnProperty.call(AUDIT_PAGES_,event.page)){auditRecord_(actor,allowed,'Activity',AUDIT_PAGES_[event.page],'Opened section','page:'+event.page);return {recorded:true};}
 if(event.event==='passwordResetRequested'&&event.page==='settings'){auditRecord_(actor,allowed,'Security','Account Settings','Requested password reset (browser reported)','passwordResetRequested');return {recorded:true};}
 if(event.event==='motorcycleDetails'&&event.page==='club-garage'){auditRecord_(actor,allowed,'Activity','Club Garage','Viewed motorcycle details','motorcycleDetails');return {recorded:true};}
 throw Error('Invalid event');}
function auditReport_(actor,allowed,roster){if(!auditEnabled_()||!auditOwner_(actor,allowed))throw Error('Unavailable');
 const id=PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_BOOK');
 const rows=Sheets.Spreadsheets.Values.get(id,'Activity!A2:G',{valueRenderOption:'UNFORMATTED_VALUE'}).values||[];
 const cutoff=Utilities.formatDate(new Date(Date.now()-89*86400000),'America/New_York','yyyy-MM-dd'),today=Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd');
 const recent=rows.filter(r=>r.length===7&&r[1]>=cutoff&&r[1]<=today),limit=12000;
 const events=recent.slice(-limit).reverse().map(r=>{const base={at:r[0],day:r[1],member:r[3],kind:r[4],area:r[5],action:r[6]};if(typeof r[6]==='string'&&r[6].startsWith('@diag1:'))try{const meta=JSON.parse(r[6].slice(7));const {action,...diagnostic}=meta;return {...base,action,diagnostic:{...diagnostic,explanation:AUDIT_ERRORS_[diagnostic.code]||''}};}catch(_){}return base;});
 const h=roster[0]||[], indexes=['Status','First Name','Last Name'].map(n=>h.indexOf(n));if(indexes.includes(-1))throw Error('Roster unavailable');
 const names=roster.slice(1).filter(r=>nameKey(r[indexes[0]])==='active').map(r=>[r[indexes[1]],r[indexes[2]]].filter(Boolean).join(' ')).filter(Boolean);
 return {events,today,cutoff,roster:[...new Set(names)].sort(),truncated:recent.length>limit,started:PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_STARTED')||null};
}
function auditDenied_(req,actor,allowed,err){if(!auditEnabled_()||!actor?.uid||allowed?.uid!==actor.uid||!req)return null;
 const op=req.operation,entry=AUDIT_OPERATIONS_[op];if(!entry)return null;
 if(op==='auditReport'&&auditOwner_(actor,allowed))return null;
 const t=req._diag||(req._diag=auditTrace_());let code=op==='auditReport'?'ACCESS_DENIED':t.code||'REQUEST_FAILED';
 if(op==='garageDecode'&&code==='REQUEST_FAILED')code='VIN_LOOKUP_FAILED';
 const status=code==='ACCESS_DENIED'||code==='GARAGE_ACCESS'?'Denied / rejected':'Unsuccessful';
 const action=op==='auditReport'?'Denied activity journal access':op==='garageDecode'?'VIN lookup unsuccessful':op==='garageSave'?'Motorcycle save unsuccessful':entry[2]+' unsuccessful';
 const meta=auditMetadata_(req,status,code);auditRecord_(actor,allowed,entry[0],entry[1],action,null,meta);
 return op==='garageSave'?{reference:meta.id,code:meta.code,message:AUDIT_ERRORS_[meta.code]||AUDIT_ERRORS_.REQUEST_FAILED}:null;
}
function auditStorageSetup_(email,first,last){const p=PropertiesService.getScriptProperties();if(p.getProperty('BSSC_AUDIT_BOOK'))throw Error('Already configured');
 const cfg=config_(),grants=grantReport(readRows_(cfg.GRANT_SHEET_ID,"'Pilot Grants'!A:E",500),{uid:''}),m=grants.filter(g=>g.email===normalizeEmail(email)&&g.role==='admin'&&g.enabled&&g.pilot);
 if(m.length!==1)throw Error('Exact active administrator grant required');
 const y=officialYear(),profile=resolveRoster(readRows_(cfg.ROSTER_ID,"'"+y+"'!"+(y==='2027'?'A:AM':'A:AK'),1000),email,y);
 if(nameKey(profile.firstName)!==nameKey(first)||nameKey(profile.lastName)!==nameKey(last)||nameKey(profile.status)!=='active')throw Error('Owner identity mismatch');
 p.setProperty('BSSC_AUDIT_ENABLED','false');
 const b=Sheets.Spreadsheets.create({properties:{title:'BSSC Private Member Activity Journal'},sheets:[{properties:{title:'Activity',gridProperties:{rowCount:1000,columnCount:7,frozenRowCount:1}}}]});
 Sheets.Spreadsheets.Values.update({values:[['UTC','Eastern day','Verified UID','Member','Category','Area','Action']]},b.spreadsheetId,'Activity!A1:G1',{valueInputOption:'RAW'});
 p.setProperties({BSSC_AUDIT_BOOK:b.spreadsheetId,BSSC_AUDIT_OWNER_UID:m[0].uid,BSSC_AUDIT_OWNER_EMAIL:m[0].email});
 console.log('Private journal created, collection OFF. Review owner-only sharing: '+b.spreadsheetUrl);
}
function auditEnableAfterReview(){const p=PropertiesService.getScriptProperties();if(!p.getProperty('BSSC_AUDIT_BOOK')||!p.getProperty('BSSC_AUDIT_OWNER_UID'))throw Error('Setup required');if(!p.getProperty('BSSC_AUDIT_STARTED'))p.setProperty('BSSC_AUDIT_STARTED',new Date().toISOString());p.setProperty('BSSC_AUDIT_ENABLED','true');}
