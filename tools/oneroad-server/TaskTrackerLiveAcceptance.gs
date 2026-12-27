/** Owner-only post-cutover acceptance of the exact production dispatch functions.
 * Does not simulate or bypass Google OAuth; verifies the authenticated admin's existing role
 * and native data paths, preserves all business values and performs no deletes. */
function oneRoadTaskLiveDispatchAcceptance(){
 orQuickOwner_();const email=String(Session.getEffectiveUser().getEmail()).toLowerCase();
 orSrAssert_(email==='bsscvb@boneshakerssocialclub.com','Expected existing owner account');
 const who=portalControlRequest_({action:'portalAccess'},email);
 orSrAssert_(who&&who.email===email&&who.isAdmin===true,'Owner permission not verified');
 const a=portalControlRequest_({action:'portalTaskNativeRead'},email);
 orSrAssert_(a?.source==='firestore'&&Array.isArray(a.tasks)&&a.tasks.length>=121&&typeof a.revision==='string','Saved task production read failed');
 const same=portalControlRequest_({action:'portalTaskNativeSave',tasks:a.tasks,revision:a.revision},email);
 orSrAssert_(same?.source==='firestore'&&same.verifiedWrites===0&&orTaskOpCanon_(same.tasks)===orTaskOpCanon_(a.tasks),'Saved task no-op write or readback failed');
 const b=portalControlRequest_({action:'portalTaskIntakeNativeRead'},email);
 orSrAssert_(b?.source==='firestore'&&Array.isArray(b.rows)&&b.rows.length>=157&&typeof b.revision==='string','Intake production read failed');
 const counts=new Map();for(const row of b.rows){if(row[0])counts.set(row[0],(counts.get(row[0])||0)+1);}
 const row=b.rows.find(r=>r[0]&&counts.get(r[0])===1&&['Needs review','Open','Done','Dismissed'].includes(r[6]));
 orSrAssert_(row,'No unambiguous intake status available for non-mutating verification');
 const update=portalControlRequest_({action:'portalTaskIntakeNativeUpdate',id:row[0],patch:{status:row[6]},revision:b.revision},email);
 orSrAssert_(update?.source==='firestore'&&update.verifiedWrites===1&&orTaskOpCanon_(update.rows)===orTaskOpCanon_(b.rows),'Intake dispatch update changed values');
 const p=PropertiesService.getScriptProperties(),proof={checkedAt:new Date().toISOString(),tasks:a.tasks.length,intakeRows:b.rows.filter(r=>r.length>0).length,role:'existing-admin',savedNoOp:true,intakeNoOp:true,source:'firestore',deletes:0,oauthBrowserVerified:false};
 p.setProperty('ONEROAD_TASK_LIVE_DISPATCH_PROOF',JSON.stringify(proof));console.log('TASK_LIVE_DISPATCH_PASS '+JSON.stringify(proof));
}
