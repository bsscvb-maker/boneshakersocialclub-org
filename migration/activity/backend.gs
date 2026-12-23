// Private journal. No credentials, messages, form values, VINs, photos or financial values are logged.
const AUDIT_PAGES_ = {'dashboard':'Dashboard','profile':'My Profile','card':'Membership Card','attendance':'Attendance','recognition':'Recognition','dues':'Dues & Payments','donations':'Donation History','merchandise':'Merchandise','training':'Foundations Training','garage':'My Garage','calendar':'Club Calendar','directory':'Member Directory','club-garage':'Club Garage','leadership':'Leadership','impact':'Community Impact','voting':'Elections & Voting','documents':'Documents','standards':'Standards','forms':'Forms','contact':'Contact Leadership','settings':'Account Settings','admin':'Administration'};
function auditEnabled_(){const p=PropertiesService.getScriptProperties();return p.getProperty('BSSC_AUDIT_ENABLED')==='true'&&!!p.getProperty('BSSC_AUDIT_BOOK')&&!!p.getProperty('BSSC_AUDIT_OWNER_UID');}
function auditOwner_(actor,allowed){const p=PropertiesService.getScriptProperties();return !!actor&&!!allowed&&actor.uid===allowed.uid&&actor.shared!==true&&allowed.role==='admin'&&nameKey(allowed.profile.status)==='active'&&actor.uid===p.getProperty('BSSC_AUDIT_OWNER_UID')&&normalizeEmail(actor.email)===p.getProperty('BSSC_AUDIT_OWNER_EMAIL');}
function auditRecord_(actor,allowed,kind,area,action,once){if(!auditEnabled_()||!actor?.uid||!allowed?.profile||actor.uid!==allowed.uid)return;try{
 const day=Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd');const key='audit:'+actor.uid+':'+once;
 const cache=CacheService.getScriptCache();if(once&&cache.get(key))return;
 const name=[allowed.profile.firstName,allowed.profile.lastName].filter(Boolean).join(' ').slice(0,140);
 const row=[new Date().toISOString(),day,actor.uid,name,kind,area,action];
 Sheets.Spreadsheets.Values.append({values:[row]},PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_BOOK'),'Activity!A:G',{valueInputOption:'RAW',insertDataOption:'INSERT_ROWS'});
 if(once)cache.put(key,'1',once==='session'?900:60);
 }catch(_){console.warn('Activity journal write unavailable');}}
function auditSuccess_(req,actor,allowed,result){if(!auditEnabled_()||!result?.ok)return result;
 const op=req.operation, map={garageDecode:['My Garage','Completed VIN lookup'],garageCatalog:['My Garage','Searched makes and models'],garageDelete:['My Garage','Removed motorcycle'],profileRequest:['My Profile','Submitted profile change request'],reviewProfileRequest:['Administration','Reviewed profile change request'],adminCreateCommunicationDraft:['Administration','Created communication draft'],adminPublishCommunicationDraft:['Administration','Published communication'],openMessage:['Communications','Opened message'],acknowledgeMessage:['Communications','Acknowledged message'],sendMemberRelay:['Member Directory','Sent member relay'],relayPreferences:['Account Settings','Updated relay preference']};
 if(op==='session')auditRecord_(actor,allowed,'Activity','Member Portal','Authorized session','session');
 else if(op==='garageSave'){const g=req.garage||{};auditRecord_(actor,allowed,'Transaction','My Garage',g.id?'Updated motorcycle':'Added motorcycle');if(typeof g.photo==='string')auditRecord_(actor,allowed,'Transaction','My Garage',g.photo?'Uploaded motorcycle photo':'Removed motorcycle photo');}
 else if(op==='profileRequest'){
 const labels={firstName:'First name',lastName:'Last name',email:'Email address',dateOfBirth:'Date of birth',phone:'Phone number',address:'Street address',city:'City',state:'State',zip:'ZIP code',roadName:'Road name'};
 const changed=Object.keys(result.data?.changes||{}).filter(k=>Object.prototype.hasOwnProperty.call(labels,k));
 if(changed.length)for(const k of changed)auditRecord_(actor,allowed,'Transaction','My Profile','Requested change: '+labels[k]);
 else auditRecord_(actor,allowed,'Transaction','My Profile','Submitted profile change request');
 }else if(op==='reviewProfileRequest')auditRecord_(actor,allowed,'Security','Administration',req.decision==='approve'?'Approved profile change request (source update pending)':'Rejected profile change request');
 else if(map[op]&&(op!=='relayPreferences'||typeof req.allow==='boolean'))auditRecord_(actor,allowed,op.startsWith('admin')||op==='reviewProfileRequest'?'Security':'Transaction',...map[op]);
 return result;
}
function auditReply_(req,actor,allowed,result){return output_(auditSuccess_(req,actor,allowed,result));}
function auditEvent_(req,actor,allowed){if(!auditEnabled_())throw Error('Unavailable');const event=req.audit;
 if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).some(k=>!['event','page'].includes(k)))throw Error('Invalid event');
 if(event.event==='page'&&Object.prototype.hasOwnProperty.call(AUDIT_PAGES_,event.page)){auditRecord_(actor,allowed,'Activity',AUDIT_PAGES_[event.page],'Opened section','page:'+event.page);return {recorded:true};}
 if(event.event==='passwordResetRequested'&&event.page==='settings'){auditRecord_(actor,allowed,'Security','Account Settings','Requested password reset (browser reported)','passwordResetRequested');return {recorded:true};}
 if(event.event==='motorcycleDetails'&&event.page==='club-garage'){auditRecord_(actor,allowed,'Activity','Club Garage','Viewed motorcycle details','motorcycleDetails');return {recorded:true};}
 throw Error('Invalid event');}
function auditReport_(actor,allowed,roster){if(!auditEnabled_()||!auditOwner_(actor,allowed))throw Error('Unavailable');
 const id=PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_BOOK');
 const rows=Sheets.Spreadsheets.Values.get(id,'Activity!A2:G',{valueRenderOption:'UNFORMATTED_VALUE'}).values||[];
 const cutoff=Utilities.formatDate(new Date(Date.now()-89*86400000),'America/New_York','yyyy-MM-dd'),today=Utilities.formatDate(new Date(),'America/New_York','yyyy-MM-dd');
 const recent=rows.filter(r=>r.length===7&&r[1]>=cutoff&&r[1]<=today),limit=12000;
 const events=recent.slice(-limit).reverse().map(r=>({at:r[0],day:r[1],member:r[3],kind:r[4],area:r[5],action:r[6]}));
 const h=roster[0]||[], indexes=['Status','First Name','Last Name'].map(n=>h.indexOf(n));if(indexes.includes(-1))throw Error('Roster unavailable');
 const names=roster.slice(1).filter(r=>nameKey(r[indexes[0]])==='active').map(r=>[r[indexes[1]],r[indexes[2]]].filter(Boolean).join(' ')).filter(Boolean);
 return {events,today,cutoff,roster:[...new Set(names)].sort(),truncated:recent.length>limit,started:PropertiesService.getScriptProperties().getProperty('BSSC_AUDIT_STARTED')||null};
}
function auditDenied_(req,actor,allowed){if(!auditEnabled_()||!actor?.uid||allowed?.uid!==actor.uid)return;
 if(req?.operation==='auditReport'&&!auditOwner_(actor,allowed))auditRecord_(actor,allowed,'Security','Administration','Denied activity journal access','denied-audit');
 if(req?.operation==='garageDecode')auditRecord_(actor,allowed,'Transaction','My Garage','VIN lookup unsuccessful','vin-lookup-unsuccessful');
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
