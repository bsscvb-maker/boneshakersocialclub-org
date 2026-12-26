// Private editor-only diagnostic; no writes, no data or identities logged.
function oneRoadBftOperationalAuditSelfTest() {
  if(Session.getActiveUser().getEmail()!==PORTAL_WEB_ADMIN||Session.getEffectiveUser().getEmail()!==PORTAL_WEB_ADMIN)throw Error('Owner-only BFT verification.');
  const bookId='1cFhb2-Um1rBKj81dFeNWLSfKxuNfc768AFLbcjXdudY';
  const file=DriveApp.getFileById(bookId),wb=SpreadsheetApp.openById(bookId);
  const sourceOwner=file.getOwner()?.getEmail();
  if(!sourceOwner)throw Error('Source owner unavailable.');
  const props=PropertiesService.getScriptProperties();
  if((props.getProperty('ONEROAD_BFT_RESULTS_MODE')||'sheets')!=='sheets')throw Error('Run source audit before historical cutover.');
  if(props.getProperty('ONEROAD_PLAN_POLICY')!=='spark-only-20261226')throw Error('Spark-only policy marker missing.');
  const accounts=[PORTAL_WEB_ADMIN,sourceOwner,PORTAL_SECRETARY_EMAIL,'president@boneshakerssocialclub.com','oneroad-nonmember-test@example.invalid',...file.getEditors().map(u=>u.getEmail()),...file.getViewers().map(u=>u.getEmail())];
  let checked=0,read=0,denied=0;
  for(const email of [...new Set(accounts.filter(Boolean))]){
    const actual=String(file.getAccess(email));
    const direct=email===sourceOwner?'owner':actual==='OWNER'?'owner':actual==='EDIT'?'write':['VIEW','COMMENT'].includes(actual)?'read':'none';
    let identity;
    try{identity=portalControlRequest_({action:'portalAccess'},email)}catch(e){
      if(email===PORTAL_WEB_ADMIN)throw Error('Existing owner lookup failed.');
      checked++;denied++;continue;
    }
    const p=identity.permissions||{},level=p['bft/results']??p.bft;
    const portalRead=identity.email===email&&['owner','write','read'].includes(direct)&&(identity.isAdmin||Object.keys(p).length===0||(['read','write'].includes(p.bft)&&['read','write'].includes(level)));
    const candidate=OR_BFT_RESULTS_.bftResultsReadRight(email,identity,direct);
    if(candidate!==portalRead)throw Error('BFT role parity mismatch.');
    if(email===PORTAL_WEB_ADMIN&&!candidate)throw Error('Owner result access missing.');
    if(email==='oneroad-nonmember-test@example.invalid'&&candidate)throw Error('Nonmember unexpectedly authorized.');
    checked++;candidate?read++:denied++;
  }
  console.log('BFT_ROLE_AUDIT '+JSON.stringify({checked,read,denied,sourceOwnedByBroker:sourceOwner===PORTAL_WEB_ADMIN}));
  const specs={'DashBoard':'A1:G40','Ticket Control Ledger':'A1:M100','Tracking Tab':'A1:V1000','Finance Sync':'A1:J250','Purchase Budget':'A1:E46','BFT Results Sales':'A1:I1000','BFT Results Tickets':'A1:C1000','BFT Results Payments':'A1:D1000','BFT Results Adjustments':'A1:H1000'};
  for(const [name,range] of Object.entries(specs)){
    const tab=wb.getSheetByName(name);if(!tab)throw Error('Missing source tab: '+name);
    const r=tab.getRange(range),values=r.getValues(),formulas=r.getFormulas();
    const formulaCells=formulas.flat().filter(Boolean);
    const functions=[...new Set(formulaCells.flatMap(f=>Array.from(f.matchAll(/\b([A-Z][A-Z0-9._]*)\s*\(/g),m=>m[1])))].sort();
    const protections=tab.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    const frozen=protections.some(p=>!p.isWarningOnly()&&!p.canDomainEdit()&&p.getUnprotectedRanges().length===0&&p.getEditors().every(u=>u.getEmail()===sourceOwner));
    console.log('BFT_SOURCE_AUDIT '+JSON.stringify({tab:name,rows:values.filter((row,i)=>row.some(v=>v!==''&&v!==null)||formulas[i].some(Boolean)).length,formulaCells:formulaCells.length,formulaFunctions:functions,strictOwnerOnlyFreeze:frozen,protectionCount:protections.length}));
  }
}
