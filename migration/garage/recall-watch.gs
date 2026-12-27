// BSSC Ride Recall Watch: private, bounded model-level NHTSA checks.
// No web routes, VINs, member identifiers, email addresses or private notes go to NHTSA.
function garageRecallCampaigns_(result){
  if(!result||!Number.isInteger(result.Count)||result.Count<0||result.Count>500||!Array.isArray(result.results)||result.results.length!==result.Count)throw Error('Invalid NHTSA response');
  return [...new Set(result.results.map(r=>{
    const id=String(r&&r.NHTSACampaignNumber||'').trim().toUpperCase();
    if(!/^[A-Z0-9]{5,24}$/.test(id))throw Error('Invalid campaign number');
    return id;
  }))].sort();
}
function garageRecallLookup_(q){
  const get=model=>UrlFetchApp.fetch('https://api.nhtsa.gov/recalls/recallsByVehicle?make='+encodeURIComponent(q.make)+'&model='+encodeURIComponent(model)+'&modelYear='+encodeURIComponent(q.year),{muteHttpExceptions:true,followRedirects:false});
  let res=get(q.model);
  // Only use an alternate model code if the official NHTSA catalog confirms
  // an exact match for this make/year. A failed response is never "no recalls."
  if(res.getResponseCode()===400&&q.code){
    const catalog=UrlFetchApp.fetch('https://api.nhtsa.gov/products/vehicle/models?modelYear='+encodeURIComponent(q.year)+'&make='+encodeURIComponent(q.make)+'&issueType=r',{muteHttpExceptions:true,followRedirects:false});
    if(catalog.getResponseCode()===200){
      const data=JSON.parse(catalog.getContentText()),rows=data.results;
      if(Array.isArray(rows)&&rows.length<=1000){
        const exact=rows.filter(r=>String(r.modelYear)===String(q.year)&&String(r.make).toLowerCase()===q.make.toLowerCase()&&String(r.model).toLowerCase()===q.code.toLowerCase());
        if(exact.length===1)res=get(exact[0].model);
      }
    }
  }
  if(res.getResponseCode()!==200)throw Error('NHTSA unavailable (HTTP '+res.getResponseCode()+')');
  return garageRecallCampaigns_(JSON.parse(res.getContentText()));
}
function garageRecallRecipient_(b,roster,grants,y){
  try{
    const ref=b.ownerIdentity;if(!b.owner||!ref||ref.shared===true||!ref.email)return '';
    const email=normalizeEmail(ref.email);
    if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email))return '';
    const profile=resolveRoster(roster,email,y);
    if(nameKey(profile.status)!=='active'||nameKey(profile.membershipType)==='prospect')return '';
    const actor={uid:b.owner,email,email_verified:true};
    const authorized=verifyGrant(actor,rolloverGrant_(grants,actor,profile,y),profile);
    return authorized.uid===b.owner&&nameKey(authorized.profile.status)==='active'&&normalizeEmail(authorized.profile.email)===email?email:'';
  }catch(_){return '';}
}
function garageRecallRows_(id){
  const values=Sheets.Spreadsheets.Values.get(id,'Garage!A2:B1001').values||[];
  return values.flatMap((v,i)=>{if(!v.length)return [];if(v.length!==2||!v[0]||!v[1])throw Error('Garage storage unavailable');const b=JSON.parse(v[1]);if(b.id!==v[0])throw Error('Garage record mismatch');return [{row:i+2,bike:b}];});
}
function garageRecallUpdate_(id,item,w){
  const b={...item.bike,recallWatch:w},range='Garage!B'+item.row,raw=JSON.stringify(b);
  if(raw.length>45000)throw Error('Recall record too large');
  Sheets.Spreadsheets.Values.update({values:[[raw]]},id,range,{valueInputOption:'RAW'});
  if((Sheets.Spreadsheets.Values.get(id,range,{valueRenderOption:'UNFORMATTED_VALUE'}).values||[[]])[0][0]!==raw)throw Error('Recall status write unverified');
  item.bike=b;
}
function garageRecallRoster_(cfg){
  const y=portalAccessYear_(),ranges={'2026':'A:AK','2027':'A:AM'};
  if(!ranges[y])throw Error('Roster year unavailable');
  return {y,roster:readRows_(cfg.ROSTER_ID,"'"+y+"'!"+ranges[y],1000),grants:readRows_(cfg.GRANT_SHEET_ID,"'Pilot Grants'!A:E",500)};
}
function garageRecallGroups_(rows,eligible){
  const groups=new Map();
  for(const row of rows){
    const b=row.bike,w=b.recallWatch,q=garageRecallQuery_(b);
    if(!w||w.enabled!==true||!q||w.key!==q.key||!eligible(b))continue;
    if(!groups.has(q.key))groups.set(q.key,{q,oldest:Infinity});
    const g=groups.get(q.key),stamp=Date.parse(w.lastAttempt||'');
    g.oldest=Math.min(g.oldest,Number.isFinite(stamp)?stamp:0);
  }
  return [...groups.values()].sort((a,b)=>a.oldest-b.oldest||a.q.key.localeCompare(b.q.key));
}
// A short lock covers the current roster, watch-state read-back and one mail attempt.
// A persisted attempted marker precedes the send: no blind retry after an ambiguous error.
function garageRecallApply_(items,campaigns,now,services){
  const byRecipient=new Map();let checked=0,emails=0,failed=0;
  for(const item of items){
    const b=item.bike,w=b.recallWatch,recipient=services.recipient(b);
    if(!recipient||!w||w.enabled!==true)continue;
    if(campaigns===null){services.update(item,{...w,lastAttempt:now,state:'unavailable'});failed++;continue;}
    const next={...w,lastAttempt:now,lastChecked:now,state:'checked',campaigns};
    services.update(item,next);checked++;
    const key=recipient+'\n'+w.key;
    if(!byRecipient.has(key))byRecipient.set(key,{recipient,items:[]});
    byRecipient.get(key).items.push(item);
  }
  for(const group of byRecipient.values()){
    const attempted=new Set(group.items.flatMap(i=>i.bike.recallWatch.attempted||[]));
    const priorSent=new Set(group.items.flatMap(i=>i.bike.recallWatch.sent||[]));
    const fresh=campaigns.filter(id=>!attempted.has(id));
    if(!fresh.length){
      for(const item of group.items){const w=item.bike.recallWatch;const known=[...attempted].sort(),sent=[...priorSent].sort();if(JSON.stringify(w.attempted||[])!==JSON.stringify(known)||JSON.stringify(w.sent||[])!==JSON.stringify(sent))services.update(item,{...w,attempted:known,sent});}
      continue;
    }
    if(services.quota()<1)continue; // Portal status remains available; retry the email next run.
    const allAttempted=[...new Set([...attempted,...fresh])].sort();
    if(allAttempted.length>1000)throw Error('Recall history requires review');
    // Reserve on EVERY matching enrolled bike before sending; if any write fails, do not send.
    for(const item of group.items){const w=item.bike.recallWatch;services.update(item,{...w,attempted:allAttempted,emailState:'attempted'});}
    try{
      services.send(group.recipient,garageRecallQuery_(group.items[0].bike),fresh);
      emails++;
      const sent=[...new Set([...priorSent,...fresh])].sort();
      for(const item of group.items){const w=item.bike.recallWatch;services.update(item,{...w,sent,emailState:'sent'});}
    }catch(_){failed++;} // An ambiguous send is not retried; private portal still reports campaigns.
  }
  return {checked,emails,failed};
}
function garageRecallWithLock_(fn){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{return fn();}finally{lock.releaseLock();}
}
function garageRecallWeekly(){
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('BSSC_RECALL_WATCH_ENABLED')!=='true')return;
  const cfg=config_(),id=garageStorageId_(cfg,'member'),started=Date.now(),now=new Date(started).toISOString();
  const initial=garageRecallRoster_(cfg);
  const groups=garageRecallWithLock_(()=>garageRecallGroups_(garageRecallRows_(id),b=>garageRecallRecipient_(b,initial.roster,initial.grants,initial.y)));
  let models=0,checked=0,emails=0,failed=0;
  for(const g of groups){
    if(models>=100||Date.now()-started>220000)break;
    let campaigns=null;try{campaigns=garageRecallLookup_(g.q);}catch(_){}
    models++;
    try{
      const result=garageRecallWithLock_(()=>{
        if(props.getProperty('BSSC_RECALL_WATCH_ENABLED')!=='true')return {checked:0,emails:0,failed:0};
        const current=garageRecallRoster_(cfg);
        const items=garageRecallRows_(id).filter(x=>x.bike.recallWatch?.enabled===true&&x.bike.recallWatch.key===g.q.key&&garageRecallQuery_(x.bike)?.key===g.q.key);
        return garageRecallApply_(items,campaigns,now,{
          recipient:b=>garageRecallRecipient_(b,current.roster,current.grants,current.y),
          update:(item,w)=>garageRecallUpdate_(id,item,w),
          quota:()=>MailApp.getRemainingDailyQuota(),
          send:(email,q,ids)=>MailApp.sendEmail({to:email,subject:'BSSC Ride Recall Watch: NHTSA campaign notice',
            body:'BSSC Ride Recall Watch — Members Only safety benefit\n\nNHTSA lists '+ids.length+' campaign(s) for '+q.year+' '+q.make+' '+q.model+':\n'+ids.join('\n')+'\n\nThese are model-level campaigns, NOT confirmation that your particular motorcycle is affected or unrepaired. Check your VIN directly at https://www.nhtsa.gov/recalls or with your manufacturer/dealer and follow their guidance.\n\nManage or opt out in My Garage: https://boneshakerssocialclub.org/member-login/#garage\nYour full VIN is not retained by BSSC.',name:'BSSC Ride Recall Watch'})
        });
      });
      checked+=result.checked;emails+=result.emails;failed+=result.failed;
    }catch(_){failed++;}
  }
  console.log('RECALL_WATCH models='+models+' checked='+checked+' emails='+emails+' failed='+failed+' deferred='+Math.max(0,groups.length-models));
  if(failed||groups.length>models)throw Error('Recall Watch incomplete; review execution summary');
}
// Editor-only, no actual member data or email delivery. Existing permission scopes only.
function garageRecallCloudSelfTest(){
  const q=garageRecallQuery_({year:2022,make:'HARLEY-DAVIDSON',model:'FLTRK'});
  const campaigns=garageRecallLookup_(q);
  if(!Array.isArray(campaigns)||campaigns.length<1)throw Error('Known motorcycle recall lookup failed');
  const alias=garageRecallQuery_({year:2022,make:'HARLEY-DAVIDSON',model:'Road Glide Limited',code:'FLTRK'});
  if(garageRecallLookup_(alias).join(',')!==campaigns.join(','))throw Error('Model-code lookup mismatch');
  const items=[{bike:{year:q.year,make:q.make,model:q.model,recallWatch:{enabled:true,key:q.key,attempted:[],sent:[]}}}];
  let sent=0;const mock={recipient:()=> 'fixture@example.invalid',update:(item,w)=>{item.bike.recallWatch=w;},quota:()=>1,send:()=>{sent++;}};
  garageRecallApply_(items,['23V123000'],new Date().toISOString(),mock);
  garageRecallApply_(items,['23V123000'],new Date().toISOString(),mock);
  if(sent!==1||items[0].bike.recallWatch.sent.length!==1)throw Error('Dedup failed');
  garageRecallApply_(items,null,new Date().toISOString(),mock);
  if(items[0].bike.recallWatch.state!=='unavailable')throw Error('Failure state failed');
  console.log('RECALL_WATCH_CLOUD_PASS publicModelLookup=true canonicalCodeFallback=true syntheticDedup=true failureState=true mailQuota='+Math.max(0,MailApp.getRemainingDailyQuota()));
}
// Run manually after the weekly time-driven trigger is configured and cloud self-test passes.
function garageRecallEnable(){
  const cfg=config_();garageStorageId_(cfg,'member');garageRecallRoster_(cfg);
  PropertiesService.getScriptProperties().setProperty('BSSC_RECALL_WATCH_ENABLED','true');
  console.log('RECALL_WATCH_ENABLED');
}
