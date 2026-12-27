// Private Apps Script module. No public doGet/doPost. Call only from the
// existing token-verifying member gateway with server-derived identity/roster.
// Set BSSC_GARAGE_BOOK to a dedicated private spreadsheet after ACL verification.
// Create sheet Garage, header: id, record, photo1, photo2, photo3, photo4.
function garageVerifiedWrite_(expected,write,read,trace){
 for(let attempt=0;attempt<2;attempt++){
  if(trace){trace.stage='Garage storage write';trace.steps.push(attempt?'Storage write retried':'Storage write attempted');}
  try{write();}catch(_){}
  if(trace)trace.stage='Garage read-back verification';
  try{const got=read();if(got[0]===expected[0]&&got[1]===expected[1]&&got.slice(2,6).join('')===expected.slice(2,6).join('')){if(trace){trace.verified=true;trace.steps.push('Storage read-back matched');}return true;}}catch(_){}
  if(trace)trace.steps.push('Storage read-back did not match');
 }
 if(trace)trace.code='GARAGE_WRITE_UNCONFIRMED';throw Error('Garage storage write could not be verified');
}
// Select storage only on the server. The verified test gateway passes the
// explicit test mode; no request field may choose a storage book.
function garageStorageId_(cfg,mode='member'){
  if(!['member','test'].includes(mode))throw Error('Unavailable');
  const test=mode==='test',id=test?cfg.BSSC_GARAGE_TEST_BOOK:cfg.BSSC_GARAGE_BOOK;
  if((test?cfg.BSSC_GARAGE_TEST_ENABLED:cfg.BSSC_GARAGE_ENABLED)!=='true'||!id)throw Error('Unavailable');
  if(id===cfg.ROSTER_ID||id===cfg.GRANT_SHEET_ID||id===cfg.BSSC_AUDIT_BOOK||
     (cfg.BSSC_GARAGE_TEST_BOOK&&cfg.BSSC_GARAGE_TEST_BOOK===cfg.BSSC_GARAGE_BOOK))throw Error('Unavailable');
  return id;
}
function garageTestEnabled_(){try{garageStorageId_(PropertiesService.getScriptProperties().getProperties(),'test');return true;}catch(_){return false;}}
function garageOperation_(operation, data, context, trace, mode='member') {
  if (!context || !context.uid || !context.activeMembers ||
      !Object.prototype.hasOwnProperty.call(context.activeMembers, context.uid)) throw Error('Unavailable');
  const cfg=PropertiesService.getScriptProperties().getProperties();
  const id=garageStorageId_(cfg,mode);
  const lock=LockService.getScriptLock();if(trace){trace.stage='Garage storage read';trace.code='GARAGE_BUSY';}lock.waitLock(10000);if(trace)trace.code='GARAGE_STORAGE_READ';
  try {
    return garageDispatch_(operation,data,context,{trace,privateVinEnabled:mode==='member'?cfg.BSSC_PRIVATE_VIN_ENABLED==='true':cfg.BSSC_PRIVATE_VIN_TEST_ENABLED==='true',watchEnabled:mode==='member'&&cfg.BSSC_RECALL_WATCH_ENABLED==='true',
      rows:()=>{const v=Sheets.Spreadsheets.Values.get(id,'Garage!A2:B1001').values||[];return v.flatMap((r,i)=>{if(!r.length)return [];if(r.length!==2||!r[0]||!r[1])throw Error('Unavailable');const bike=JSON.parse(r[1]);if(bike.id!==r[0])throw Error('Unavailable');return [{row:i+2,id:r[0],bike}];});},
      photo:r=>(Sheets.Spreadsheets.Values.get(id,'Garage!C'+r+':F'+r).values||[[]])[0].join(''),
      write:(row,bike,photo)=>{const chunks=photo.match(/.{1,40000}/g)||[];while(chunks.length<4)chunks.push('');if(!row){const v=Sheets.Spreadsheets.Values.get(id,'Garage!A2:A1001').values||[];let i=v.findIndex(r=>!r.length);if(i<0)i=v.length;row=i+2;}if(row>1001)throw Error('Garage capacity reached');const values=[bike.id,JSON.stringify(bike),...chunks],range='Garage!A'+row+':F'+row;return garageVerifiedWrite_(values,()=>Sheets.Spreadsheets.Values.update({values:[values]},id,range,{valueInputOption:'RAW'}),()=>((Sheets.Spreadsheets.Values.get(id,range,{valueRenderOption:'UNFORMATTED_VALUE'}).values||[[]])[0]),trace);},
      remove:r=>Sheets.Spreadsheets.Values.clear({},id,'Garage!A'+r+':F'+r),uuid:()=>Utilities.getUuid(),
      decode:vin=>{const cache=CacheService.getScriptCache(),key='garage-decode-'+context.uid;if(cache.get(key))throw Error('Wait a few seconds before trying again');cache.put(key,'1',5);
        const response=UrlFetchApp.fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(vin)+'?format=json',{muteHttpExceptions:true});
        if(response.getResponseCode()!==200)throw Error('VIN lookup unavailable');return JSON.parse(response.getContentText()).Results[0];},
      catalog:(year,make)=>{const cache=CacheService.getScriptCache(),key='garage-catalog-'+year+'-'+make.toLowerCase();const hit=cache.get(key);if(hit)return JSON.parse(hit);
        if(make&&year<=1995)return [];
        const url=make?'GetModelsForMakeYear/make/'+encodeURIComponent(make)+'/modelyear/'+year+'/vehicletype/motorcycle':'GetMakesForVehicleType/motorcycle';
        const response=UrlFetchApp.fetch('https://vpic.nhtsa.dot.gov/api/vehicles/'+url+'?format=json',{muteHttpExceptions:true});if(response.getResponseCode()!==200)throw Error('Catalog unavailable');
        const list=[...new Set(JSON.parse(response.getContentText()).Results.map(r=>make?r.Model_Name:r.MakeName).filter(Boolean))].sort();cache.put(key,JSON.stringify(list),21600);return list;}
    });
  } finally {lock.releaseLock();}
}
// Owner-controlled enrollment. Automated recall checks do not use the private VIN.
function garageRecallQuery_(b){
  const year=Number(b&&b.year),make=String(b&&b.make||'').trim(),model=String(b&&b.model||'').trim();
  const safe=v=>v.length>0&&v.length<=120&&/^[A-Za-z0-9][A-Za-z0-9 .&'()+_/-]*$/.test(v)&&!/[A-HJ-NPR-Z0-9]{17}/i.test(v);
  if(!Number.isInteger(year)||year<1885||year>new Date().getFullYear()+2||!safe(make)||!safe(model))return null;
  const trim=String(b&&b.code||'').trim(),code=safe(trim)&&trim.length<=40&&trim.toLowerCase()!==model.toLowerCase()?trim:'';
  return {year,make,model,...(code?{code}:{}),key:JSON.stringify([year,make.toLowerCase(),model.toLowerCase(),code.toLowerCase()])};
}
function garageRecallSave_(record,previous,requested,eligible,available){
  const old=previous&&previous.recallWatch,q=garageRecallQuery_(record);
  if(requested!==undefined&&typeof requested!=='boolean')throw Error('Invalid Recall Watch choice');
  if(requested===false)return;
  if(requested===true&&(!eligible||!available||!q))throw Error('Recall Watch unavailable for this motorcycle');
  if(requested!==true&&old?.enabled!==true)return;
  if(!q)return;
  if(old?.enabled===true&&old.key===q.key){record.recallWatch=old;return;}
  if(!eligible||!available)return;
  record.recallWatch={enabled:true,key:q.key,enrolledAt:new Date().toISOString(),state:'pending',campaigns:[],attempted:[],sent:[]};
}
function garageRecallPrivate_(b){
  const w=b.recallWatch;if(!w||w.enabled!==true)return null;
  return {enabled:true,state:['pending','checked','unavailable'].includes(w.state)?w.state:'pending',lastChecked:w.lastChecked||null,lastAttempt:w.lastAttempt||null,campaigns:Array.isArray(w.campaigns)?w.campaigns.slice(0,500):[],emailState:w.emailState||null};
}

function garageDispatch_(op,data,ctx,store) {
  data=data||{};const trace=store.trace;const stage=(s,c)=>{if(trace){trace.stage=s;trace.code=c;}};
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  if(!ctx||!ctx.uid||!ctx.activeMembers||!own(ctx.activeMembers,ctx.uid))throw Error('Unavailable');
  const s=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
  const year=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1885&&n<=new Date().getFullYear()+2?n:null;};
  const ownerNames=Object.create(null);
  const ownerName=b=>{if(b.owner===ctx.uid)return s(ctx.activeMembers[ctx.uid],100);if(own(ownerNames,b.owner))return ownerNames[b.owner];return ownerNames[b.owner]=s(ctx.resolveOwner?ctx.resolveOwner(b):ctx.activeMembers[b.owner],100);};
  const publicBike=b=>({id:b.id,year:b.year,make:b.make,model:b.model,code:b.code,style:b.style,engine:b.engine,cylinders:b.cylinders,color:b.color,nickname:b.nickname,primary:b.primary,hasPhoto:b.hasPhoto,owner:ownerName(b)});
  const privateVinAvailable=store.privateVinEnabled===true&&ctx.recallEligible===true&&ctx.ownerIdentity?.shared===false;
  const mine=b=>({...publicBike(b),mileage:b.mileage,mods:b.mods,shared:b.shared,recallWatch:garageRecallPrivate_(b),...(privateVinAvailable?{vin:b.vin||''}:{})});
  if(op==='garageDecode') {
    stage('VIN lookup','VIN_INVALID');const vin=s(data.vin,30).toUpperCase();if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))throw Error('Invalid VIN');
    stage('VIN lookup','VIN_LOOKUP_FAILED');const r=store.decode(vin);if(!r||!/^motorcycle$/i.test(r.VehicleType||'')||!r.Make||!r.Model||!year(r.ModelYear)||String(r.ErrorCode||'').split(',').map(x=>x.trim()).some(x=>['1','2','3','4','5','6','7','8','9','10','11','12','13','14'].includes(x)))throw Error('Motorcycle could not be verified; enter details manually.');
    if(trace)trace.steps.push('VIN lookup completed');return {bike:{year:year(r.ModelYear),make:s(r.Make,100),model:s(r.Model,120),code:s(r.Trim,80),style:s(r.BodyClass,100),engine:r.DisplacementCC?Math.round(Number(r.DisplacementCC))+' cc':'',cylinders:s(r.EngineCylinders,12)}};
  }
  if(op==='garageCatalog') {const make=s(data.make,100),y=year(data.year);if(make&&!y)throw Error('Choose a year');return {options:store.catalog(y||0,make)};}
  stage('Garage storage read','GARAGE_STORAGE_READ');const rows=store.rows(),mineRows=rows.filter(x=>x.bike.owner===ctx.uid);
  const visible=x=>x.bike.owner===ctx.uid||(x.bike.shared===true&&!!ownerName(x.bike));
  if(op==='garageMine')return {bikes:mineRows.map(x=>mine(x.bike)),recallWatchAvailable:ctx.recallEligible===true&&store.watchEnabled===true,privateVinAvailable};
  if(op==='garageClub')return {bikes:rows.filter(x=>x.bike.shared===true&&!!ownerName(x.bike)).map(x=>publicBike(x.bike))};
  const existing=rows.find(x=>x.id===data.id);
  if(op==='garagePhoto'){stage('Garage photo read','GARAGE_ACCESS');if(!existing||!visible(existing)||!existing.bike.hasPhoto)throw Error('Unavailable');stage('Garage photo read','GARAGE_STORAGE_READ');const photo=store.photo(existing.row);if(!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))throw Error('Photo unavailable');if(trace)trace.steps.push('Photo read completed');return {photo};}
  if(op==='garageDelete'){stage('Garage validation','GARAGE_ACCESS');if(!existing||existing.bike.owner!==ctx.uid)throw Error('Unavailable');store.remove(existing.row);return {deleted:true};}
  if(op!=='garageSave')throw Error('Unavailable');
  stage('Garage validation','GARAGE_ACCESS');if(data.id&&(!existing||existing.bike.owner!==ctx.uid))throw Error('Unavailable');
  if(!existing&&mineRows.length>=20)throw Error('Garage limit reached');
  if(!existing&&rows.length>=1000)throw Error('Garage capacity reached');
  stage('Garage validation','GARAGE_VALIDATION');const b=data.bike||{};if(b.shared!==true)throw Error('Refresh My Garage: motorcycles saved here appear in Club Garage.');const record={id:existing?existing.id:store.uuid(),owner:ctx.uid,ownerIdentity:ctx.ownerIdentity||null,year:year(b.year),make:s(b.make,100),model:s(b.model,120),code:s(b.code,80),style:s(b.style,100),engine:s(b.engine,80),cylinders:s(b.cylinders,12),color:s(b.color,80),nickname:s(b.nickname,80),mileage:s(b.mileage,20),mods:s(b.mods,600),primary:b.primary===true,shared:true};
  if(!record.year||!record.make||!record.model||record.mileage&&!/^\d{1,8}$/.test(record.mileage))throw Error('Invalid motorcycle details');
  // VIN is written only from an explicit private owner save. Older clients and
  // photo-only saves omit it; preserve the existing VIN without returning it to shared accounts.
  const previousVin=existing?.bike?.vin;
  if(data.privateVin!==undefined){
    if(!privateVinAvailable||typeof data.privateVin!=='string')throw Error('Private VIN storage unavailable');
    const vin=data.privateVin.trim().toUpperCase();
    if(vin&&!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))throw Error('Invalid VIN');
    if(vin)record.vin=vin;
  }else if(typeof previousVin==='string'&&/^[A-HJ-NPR-Z0-9]{17}$/.test(previousVin))record.vin=previousVin;
  garageRecallSave_(record,existing?.bike,data.recallWatchEnabled,ctx.recallEligible===true,store.watchEnabled===true);
  if(trace){trace.steps.push('Motorcycle details validated');trace.recordId=record.id;trace.fields=['year','make','model','code','style','engine','cylinders','color','nickname','mileage','mods','primary','shared'].filter(k=>!existing||existing.bike[k]!==record[k]);}
  let photo='';if(data.photo===undefined&&existing&&existing.bike.hasPhoto){stage('Garage storage read','GARAGE_STORAGE_READ');photo=store.photo(existing.row);if(!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))throw Error('Existing photo unavailable');if(trace){trace.photo='Retained';trace.steps.push('Existing photo retained');}}
  stage('Garage validation','GARAGE_VALIDATION');
  if(data.photo!==undefined) {
    if(typeof data.photo!=='string'||data.photo.length>150000||(data.photo&&!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data.photo)))throw Error('Invalid JPEG');
    photo=data.photo;if(trace){trace.photo=photo?(existing?.bike.hasPhoto?'Replaced':'Added'):'Removed';trace.fields.push('photo');trace.steps.push('Photo payload validated');}
  }
  record.hasPhoto=!!photo;stage('Garage storage write','GARAGE_WRITE_UNCONFIRMED');store.write(existing?.row||null,record,photo);return {bike:mine(record)};
}

// Must be called only after Firebase identity verification by the private gateway.
function austinGarageOperation_(actor,operation,data){
  verifyAustinTest_(actor,operation);
  if(!['garageMine','garageClub','garageSave','garageDelete','garagePhoto','garageDecode','garageCatalog'].includes(operation)||!garageTestEnabled_())throw Error('Unavailable');
  const trace=auditTrace_(),ctx={uid:actor.uid,activeMembers:{[actor.uid]:'Austin Test'},recallEligible:true,ownerIdentity:{shared:false}};
  const result=garageOperation_(operation,data||{},ctx,trace,'test');
  if(operation==='garageSave'&&trace.verified===true)result.persistenceVerified=true;
  return {sparkReadOnly:true,testAccount:true,...result};
}
// Create one permanent, club-owned private book; do not change real storage.
function garageTestStorageSetup(){
  const p=PropertiesService.getScriptProperties();
  if(p.getProperty('BSSC_GARAGE_TEST_BOOK'))throw Error('Test garage already configured');
  const book=Sheets.Spreadsheets.create({properties:{title:'BSSC Austin Test — Isolated Motorcycle Garage'},sheets:[{properties:{title:'Garage',gridProperties:{rowCount:1001,columnCount:6}}}]});
  Sheets.Spreadsheets.Values.update({values:[['id','record','photo1','photo2','photo3','photo4']]},book.spreadsheetId,'Garage!A1:F1',{valueInputOption:'RAW'});
  p.setProperties({BSSC_GARAGE_TEST_BOOK:book.spreadsheetId,BSSC_GARAGE_TEST_ENABLED:'false'});
  console.log('Private test garage created. Review sharing before enabling. URL: '+book.spreadsheetUrl);
}
