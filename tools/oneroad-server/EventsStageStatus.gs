/**
 * Production-safe first stage: verified identity and source status only.
 * Install in the EXISTING BSSC Portal Access and Audit broker after its
 * current minutesIdentity_ verification. Does not use Firestore, billing,
 * quota journal, credentials, or change workbook permissions. Source is
 * always SHEETS until a separately reviewed operational release.
 */
const OR_EVT_STAGE_SOURCE_BOOK='1G1GhywDG-FYEo00fY_FeWheScve333LIdBqZpqLbZZM';
const OR_EVT_STAGE_SCOPES=Object.freeze({
  events:'volunteers/events',
  assignments:'volunteers/volunteer-assignments',
  checklist:'volunteers/event-checklist'
});
function orEvtStageRights_(identity,direct,secretary) {
  const rights={};
  const has=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
  const read=v=>v==='read'||v==='write';
  const directRead=['read','write','owner'].includes(direct),directWrite=['write','owner'].includes(direct);
  for (const [kind,scope] of Object.entries(OR_EVT_STAGE_SCOPES)) {
    let allowed={read:false,write:false};
    if (identity&&typeof identity.email==='string'&&identity.email&&typeof identity.isAdmin==='boolean'&&identity.permissions&&typeof identity.permissions==='object'&&!Array.isArray(identity.permissions)){
      const p=identity.permissions,parent=has(p,'volunteers')?p.volunteers:undefined,child=has(p,scope)?p[scope]:undefined;
      if(identity.email===secretary) allowed={read:read(parent)&&read(child),write:false};
      else if(identity.isAdmin||Object.keys(p).length===0)allowed={read:directRead,write:directWrite};
      else {
        const level=has(p,scope)?child:parent;
        allowed={read:directRead&&read(parent)&&read(level),write:directWrite&&parent==='write'&&level==='write'};
      }
    }
    rights[kind]=allowed;
  }
  return rights;
}
function orEvtStageFileAccess_(file,email) {
  const level=String(file.getAccess(email));
  if(file.getOwner()?.getEmail()===email||level==='OWNER')return 'owner';
  if(level==='EDIT')return 'write';
  if(level==='VIEW'||level==='COMMENT')return 'read';
  return 'none';
}
function orEvtStageStatus_(verifiedEmail) {
  if(typeof verifiedEmail!=='string'||!verifiedEmail)throw Error('Verified broker identity required.');
  // Existing broker role lookup, from server-verified identity only.
  const identity=portalControlRequest_({action:'portalAccess'},verifiedEmail);
  if(identity?.email!==verifiedEmail)throw Error('Verified identity mismatch.');
  // Existing secretary scope is independent of direct workbook sharing.
  const direct=verifiedEmail===PORTAL_SECRETARY_EMAIL?'none':
    orEvtStageFileAccess_(DriveApp.getFileById(OR_EVT_STAGE_SOURCE_BOOK),verifiedEmail);
  const rights=orEvtStageRights_(identity,direct,PORTAL_SECRETARY_EMAIL);
  if(!Object.values(rights).some(r=>r.read))throw Error('Events access denied.');
  return {source:'sheets',rights};
}
// Private editor self-test, not a routed web-app action. It checks configured
// role metadata only and performs no workbook write. No additional Session
// identity scope is needed; live web callers still require minutesIdentity_.
function oneRoadEventsStageSelfTest() {
  const admin=orEvtStageStatus_(PORTAL_WEB_ADMIN);
  if(admin.source!=='sheets'||!Object.values(admin.rights).every(r=>r.read&&r.write))throw Error('Existing administrator workbook access did not verify.');
  const secretary=portalControlRequest_({action:'portalAccess'},PORTAL_SECRETARY_EMAIL);
  const scoped=orEvtStageRights_(secretary,'none',PORTAL_SECRETARY_EMAIL);
  if(Object.values(scoped).some(r=>r.write))throw Error('Secretary route must stay read-only.');
  console.log('ONEROAD_EVENTS_STAGE_PASS source=sheets adminReadWrite=3 secretaryWrite=0 noFirestore=true');
}
