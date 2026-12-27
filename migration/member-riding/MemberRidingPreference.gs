// Member-owned riding preferences. Uses the existing verified member session and private service properties.
// No notifications, public projection, roster changes, or new access grants.
const MEMBER_RIDING_ROLES_=['rider','passenger','both','not-riding'];
function memberRidingChoice_(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['action','role','ownsMotorcycle','expectedUpdated'].includes(k))||input.action!=='ridingSave'||!MEMBER_RIDING_ROLES_.includes(input.role)||typeof input.expectedUpdated!=='string'||input.expectedUpdated.length>50)throw Error('Invalid riding preference');
 const operator=input.role==='rider'||input.role==='both';
 if(operator?typeof input.ownsMotorcycle!=='boolean':input.ownsMotorcycle!==null)throw Error('Invalid motorcycle ownership preference');
 return {role:input.role,ownsMotorcycle:input.ownsMotorcycle,expectedUpdated:input.expectedUpdated};
}
function memberRidingKey_(actor,allowed,rows){
 if(!actor||!allowed||typeof actor.uid!=='string'||!actor.uid||actor.uid!==allowed.uid||nameKey(allowed.profile?.status)!=='active'||isProspectProfile_(allowed.profile))throw Error('Unavailable');
 return memberBioKey_(rows,allowed.profile.firstName,allowed.profile.lastName).replace(/^MEMBER_BIO_V1_/,'MEMBER_RIDING_V1_');
}
function memberRidingRecord_(props,key,uid){
 const raw=props.getProperty(key);if(!raw)return null;
 const record=JSON.parse(raw);
 if(record.uid!==uid||typeof record.updated!=='string')throw Error('Riding preference unavailable');
 const validated=memberRidingChoice_({action:'ridingSave',role:record.role,ownsMotorcycle:record.ownsMotorcycle,expectedUpdated:''});
 return {role:validated.role,ownsMotorcycle:validated.ownsMotorcycle,updated:record.updated};
}
function memberRidingSession_(actor,allowed,rows){
 const key=memberRidingKey_(actor,allowed,rows);
 return memberRidingRecord_(PropertiesService.getScriptProperties(),key,actor.uid);
}
function memberRidingPreference_(input,actor,allowed,rows){
 const key=memberRidingKey_(actor,allowed,rows),props=PropertiesService.getScriptProperties();
 if(input.action==='ridingMine'){
  if(Object.keys(input).some(k=>k!=='action'))throw Error('Invalid riding preference request');
  return {ridingPreference:memberRidingRecord_(props,key,actor.uid)};
 }
 const validated=memberRidingChoice_(input),lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const old=memberRidingRecord_(props,key,actor.uid);
  if((old?.updated||'')!==validated.expectedUpdated)throw Error('Riding preference changed; reload before editing.');
  if(old&&old.role===validated.role&&old.ownsMotorcycle===validated.ownsMotorcycle)return {ridingPreference:old};
  const record={uid:actor.uid,role:validated.role,ownsMotorcycle:validated.ownsMotorcycle,updated:new Date().toISOString()};
  const raw=JSON.stringify(record);props.setProperty(key,raw);
  if(props.getProperty(key)!==raw)throw Error('Save verification failed');
  return {ridingPreference:memberRidingRecord_(props,key,actor.uid)};
 }finally{lock.releaseLock();}
}
function memberRidingPreferenceSelfTest(){
 const reject=f=>{let denied=false;try{f();}catch(_){denied=true;}if(!denied)throw Error('Expected denial');};
 const v=(role,ownsMotorcycle)=>memberRidingChoice_({action:'ridingSave',role,ownsMotorcycle,expectedUpdated:''});
 for(const role of ['rider','both']){v(role,true);v(role,false);reject(()=>v(role,null));}
 for(const role of ['passenger','not-riding']){v(role,null);reject(()=>v(role,true));reject(()=>v(role,false));}
 reject(()=>v('admin',true));reject(()=>memberRidingChoice_({action:'ridingSave',role:'rider',ownsMotorcycle:true,expectedUpdated:'',uid:'other'}));
 const prefs={getProperty:()=>JSON.stringify({uid:'owner',role:'passenger',ownsMotorcycle:null,updated:'now'})};
 if(memberRidingRecord_(prefs,'test','owner').role!=='passenger')throw Error('Owner projection');
 reject(()=>memberRidingRecord_(prefs,'test','other'));
 console.log('PASS: riding role and ownership validation, no injected owner field, and private owner-only read.');
}
