// Uses existing Spark gateway functions; not a standalone route.
// Caller must already have passed identity_, current roster, grant and shared-account checks.
function sparkGarageContext_(actor,allowed,currentRosterRows,grantRows,y) {
  if(!actor||!allowed||actor.uid!==allowed.uid||nameKey(allowed.profile.status)!=='active')throw Error('Unavailable');
  const name=p=>[p.firstName,p.lastName].filter(Boolean).join(' ');
  return {
    recallEligible:nameKey(allowed.profile.status)==='active'&&nameKey(allowed.profile.membershipType)!=='prospect'&&actor.shared!==true&&actor.email_verified===true,
    uid:allowed.uid,activeMembers:{[allowed.uid]:name(allowed.profile)},
    ownerIdentity:{email:normalizeEmail(actor.email),shared:actor.shared===true},
    // Only used to decide visibility of opted-in bikes from a previously authorized writer.
    // A stored reference is NOT a token and this callback never authorizes a request.
    resolveOwner:b=>safe_(()=>{
      const ref=b.ownerIdentity;
      if(!ref||!ref.email||!b.owner)return '';
      if(ref.shared===true){
        const binding=sharedBinding_(b.owner);
        if(!binding||binding.enabled!==true||!binding.activatedAt||binding.uid!==b.owner||normalizeEmail(binding.email)!==ref.email)return '';
        const p=sharedProfile_(currentRosterRows,binding,y);
        return name(sharedAccess_({uid:b.owner,email:ref.email,shared:true,binding},p,grantRows).profile);
      }
      const p=resolveRoster(currentRosterRows,ref.email,y);
      const historicalOwner={uid:b.owner,email:ref.email,email_verified:true};
      const grant=rolloverGrant_(grantRows,historicalOwner,p,y);
      // Check roster/grant status only. Caller has separately passed live token verification.
      return name(verifyGrant(historicalOwner,grant,p).profile);
    })||''
  };
}
function sparkGarageEnabled_(){
  const props=PropertiesService.getScriptProperties();
  return props.getProperty('BSSC_GARAGE_ENABLED')==='true'&&!!props.getProperty('BSSC_GARAGE_BOOK');
}
