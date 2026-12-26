/** Guarded integration entry point for the existing verified-token broker.
 * The default remains Sheets. The owner-private script properties, not a
 * browser request, select the source. HOLD denies all new list/save actions.
 * This file is staged until active service authentication, legacy writer
 * protection and operational acceptance pass. */
function orRoadDispatch_(request,verifiedEmail,module){
 if(typeof verifiedEmail!=='string'||!verifiedEmail||!request||typeof request!=='object')throw Error('Verified portal identity required.');
 const events=module==='events',bike=module==='bike';
 if(!events&&!bike)throw Error('Unknown OneRoad module.');
 const accepted=events?['portalEventsStatus','portalEventsList','portalEventsSave']:['portalBikeCutoverStatus','portalBikeCutoverList','portalBikeCutoverSave','portalBikeCutoverCreate'];
 if(!accepted.includes(request.action))throw Error('Unknown OneRoad action.');
 const p=PropertiesService.getScriptProperties();
 const mode=p.getProperty(events?'ONEROAD_EVENTS_MODE':'ONEROAD_BIKE_MODE')||'sheets';
 const status=events?orEvtStageStatus_:orBikeStageStatus_;
 if(mode!=='firestore'){
  if(request.action!==accepted[0])throw Error('HOLD: Firestore route is not active.');
  const r=status(verifiedEmail); // Existing fresh server-side role check.
  return {...r,source:mode==='sheets'?'sheets':'hold'};
 }
 const identity=email=>portalControlRequest_({action:'portalAccess'},email);
 return events?orEvtCoordinator_(orEvtBindings_(identity)).handle(request,verifiedEmail):orBikeCoordinator_(orBikeBindings_(identity)).handle(request,verifiedEmail);
}
// Private editor self-test. It performs only owner/private properties and
// verified existing Drive metadata reads, and no Firestore calls. The
// default and explicit Sheets mode must be preserved before deploying.
function oneRoadOperationalDispatchSelfTest(){
 const p=PropertiesService.getScriptProperties();
 for(const [module,key,action,save] of [['events','ONEROAD_EVENTS_MODE','portalEventsStatus','portalEventsSave'],['bike','ONEROAD_BIKE_MODE','portalBikeCutoverStatus','portalBikeCutoverSave']]){
  if((p.getProperty(key)||'sheets')!=='sheets')throw Error('Self-test requires existing Sheets source.');
  const r=orRoadDispatch_({action},PORTAL_WEB_ADMIN,module);
  if(r.source!=='sheets'||!Object.values(r.rights).some(x=>x.read&&x.write))throw Error('Sheets status or existing owner rights changed.');
  let denied=false;try{orRoadDispatch_({action:save},PORTAL_WEB_ADMIN,module)}catch(e){denied=/HOLD/.test(String(e));}
  if(!denied)throw Error('Inactive Firestore save was not denied.');
 }
 console.log('ONEROAD_DISPATCH_PASS events=sheets bike=sheets inactiveWritesDenied=true noFirestore=true');
}
