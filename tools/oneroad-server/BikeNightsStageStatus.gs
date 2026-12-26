/** Status-only first stage for the existing verified access broker.
 * Does not access Firestore, reserve quota, change permissions, or write Sheets.
 * Existing Bike Nights read/write paths remain unchanged in Sheets mode.
 */
function orBikeStageRights_(identity,direct){
 const tabs=['dashboard','scorecard','raw'];
 const denied=()=>Object.fromEntries(tabs.map(t=>[t,{read:false,write:false}]));
 if(!identity||typeof identity.email!=='string'||!identity.email||typeof identity.isAdmin!=='boolean'||!identity.permissions||typeof identity.permissions!=='object'||Array.isArray(identity.permissions))return denied();
 const p=identity.permissions,read=x=>x==='read'||x==='write',directRead=['read','write','owner'].includes(direct),directWrite=['write','owner'].includes(direct),scoped=Object.hasOwn(p,'bikenights');
 const unrestricted=Object.keys(p).length===0;
 const presidentDirect=identity.email==='president@boneshakerssocialclub.com'&&p.bikenights==='write'&&tabs.every(tab=>(p['bikenights/'+tab]??p.bikenights)==='write');
 return Object.fromEntries(tabs.map(tab=>{
  const level=p['bikenights/'+tab]??p.bikenights;
  const allowedRead=identity.isAdmin||presidentDirect?directRead:scoped?read(p.bikenights)&&read(level):unrestricted&&directRead;
  const allowedWrite=identity.isAdmin||presidentDirect?directWrite:scoped?p.bikenights==='write'&&level==='write':false;
  return [tab,{read:allowedRead,write:tab==='raw'&&allowedRead&&allowedWrite}];
 }));
}
function orBikeStageStatus_(verifiedEmail){
 if(typeof verifiedEmail!=='string'||!verifiedEmail)throw Error('Verified broker identity required.');
 const identity=portalControlRequest_({action:'portalAccess'},verifiedEmail);
 if(identity?.email!==verifiedEmail)throw Error('Verified identity mismatch.');
 const file=DriveApp.getFileById('1rXMHIVq52X3kqj_ICz7g8oZoD_eXR_0qHP7bZ9jhU0k');
 const rights=orBikeStageRights_(identity,orEvtStageFileAccess_(file,verifiedEmail));
 if(!Object.values(rights).some(r=>r.read))throw Error('Bike Nights access denied.');
 return {source:'sheets',rights};
}
function oneRoadBikeStageSelfTest(){
 const a=orBikeStageStatus_(PORTAL_WEB_ADMIN);
 if(a.source!=='sheets'||!a.rights.raw.read||!a.rights.raw.write||!a.rights.dashboard.read||!a.rights.scorecard.read||a.rights.dashboard.write||a.rights.scorecard.write)throw Error('Existing administrator Bike Nights access did not verify.');
 const t=orBikeStageRights_({email:'synthetic@example.invalid',isAdmin:false,permissions:{bikenights:'read','bikenights/raw':'none'}},'none');
 if(!t.dashboard.read||!t.scorecard.read||t.raw.read||Object.values(t).some(r=>r.write))throw Error('Scoped read-only Bike Nights check failed.');
 const d=orBikeStageRights_({email:'synthetic@example.invalid',isAdmin:false,permissions:{}},'none');
 if(Object.values(d).some(r=>r.read||r.write))throw Error('Unscoped no-book-access user was not denied.');
 console.log('ONEROAD_BIKE_STAGE_PASS source=sheets adminRawWrite=true scopedReadOnly=true denied=true noFirestore=true');
}
