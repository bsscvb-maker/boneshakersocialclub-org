#!/usr/bin/env python3
"""Generate the server-side Apps Script candidate from reviewed ESM modules.
No service credentials, rules, account creation, or mode change are included.
"""
from pathlib import Path
import re
base=Path(__file__).resolve().parent
modules=[
 ("cutover","bft-results-cutover.mjs",[]),
 ("broker","bft-results-broker.mjs",["cutover"]),
 ("binding","bft-results-apps-script-binding.mjs",["cutover","broker"]),
 ("reconcile","bft-results-reconciliation.mjs",["cutover"])
]
out=["// Generated from tested BFT modules. No credentials or public entry point.\nconst OR_BFT_RESULTS_ = (() => {\n"]
exported={}
for name,filename,deps in modules:
 src=(base/filename).read_text()
 exports=re.findall(r"^export (?:function|const) (\w+)",src,re.M)
 imported=[]
 for match in re.finditer(r"^import \{([^}]+)\} from '[^']+';\s*$",src,re.M):
  for symbol in match[1].split(","):
   symbol=symbol.strip()
   matching=[d for d in deps if symbol in exported[d]]
   if len(matching)!=1: raise ValueError("Invalid import: "+symbol)
   imported.append(f"const {symbol}={matching[0]}.{symbol};")
 src=re.sub(r"^import \{[^}]+\} from '[^']+';\s*$","",src,flags=re.M)
 src=re.sub(r"^export (?=function|const)","",src,flags=re.M)
 # Apps Script compatibility without altering the tested algorithm.
 src=src.replace("Object.hasOwn(obj,k)","Object.prototype.hasOwnProperty.call(obj,k)").replace("Object.hasOwn(x,k)","Object.prototype.hasOwnProperty.call(x,k)")
 out.append(f"const {name}=(()=>{{\n"+"\n".join(imported)+"\n"+src+"\nreturn {"+",".join(exports)+"};\n})();\n")
 exported[name]=exports
out.append("""return {...binding,...broker,...reconcile,...cutover};
})();
function orBftResultsDispatch_(request, verifiedEmail) {
  return OR_BFT_RESULTS_.bindBftResultsToAppsScript({
    properties:PropertiesService.getScriptProperties(),
    drive:DriveApp,
    fetch:(url,options)=>UrlFetchApp.fetch(url,options),
    identity:email=>portalControlRequest_({action:'portalAccess'},email)
  })(request,verifiedEmail);
}
// This function does not enable Firestore or modify source data.
function oneRoadBftResultsStatusSelfTest() {
  const status=orBftResultsDispatch_({action:'portalBftResultsStatus'},PORTAL_WEB_ADMIN);
  if(status.source!=='sheets'||status.read!==true)throw Error('BFT source status or owner grant did not verify.');
  let denied=false;
  try {orBftResultsDispatch_({action:'portalBftResultsList',year:'2026'},PORTAL_WEB_ADMIN);}
  catch(e) {denied=/HOLD/.test(String(e));}
  if(!denied)throw Error('Inactive BFT Firestore route was not denied.');
  console.log('BFT_STATUS_PASS source=sheets ownerRead=true inactiveListDenied=true noFirestore=true');
}
// Private editor-only verification. Allows a scoped read in this test's
// isolated dependency injection; NEVER writes configuration or source data.
function oneRoadBftResultsLiveReconciliationSelfTest() {
  if(Session.getActiveUser().getEmail()!==PORTAL_WEB_ADMIN||Session.getEffectiveUser().getEmail()!==PORTAL_WEB_ADMIN)throw Error('Owner-only BFT verification.');
  const properties=PropertiesService.getScriptProperties();
  if((properties.getProperty('ONEROAD_BFT_RESULTS_MODE')||'sheets')!=='sheets')throw Error('Source must stay Sheets during verification.');
  if(properties.getProperty('ONEROAD_PLAN_POLICY')!=='spark-only-20261226')throw Error('Spark policy not verified.');
  const root='projects/bssc-members-portal/databases/(default)';
  const source='1cFhb2-Um1rBKj81dFeNWLSfKxuNfc768AFLbcjXdudY';
  const specs={Sales:'A1:I1000',Tickets:'A1:C1000',Payments:'A1:D1000',Adjustments:'A1:H1000'};
  const records={};
  let scopedToken=null;
  const probeProperties={getProperty:key=>{
    if(key==='ONEROAD_BFT_RESULTS_MODE')return 'firestore';
    if(key==='ONEROAD_BFT_RESULTS_VERIFIED_GATES')return JSON.stringify({rulesReadOnly:true,roleParity:true,sourceReconciled:true,legacyFrozen:true,empty2027Verified:true,sparkConfirmed:true});
    return properties.getProperty(key);
  }};
  const handle=OR_BFT_RESULTS_.bindBftResultsToAppsScript({
    properties:probeProperties,drive:DriveApp,
    identity:email=>portalControlRequest_({action:'portalAccess'},email),
    fetch:(url,options)=>{
      const response=UrlFetchApp.fetch(url,options);
      if(url.startsWith('https://identitytoolkit.googleapis.com/')&&response.getResponseCode()===200)scopedToken=JSON.parse(response.getContentText()).idToken;
      if(url.endsWith('/documents:runQuery')&&response.getResponseCode()===200){
        const collection=JSON.parse(options.payload).structuredQuery.from[0].collectionId;
        const name=Object.keys(OR_BFT_RESULTS_.BFT_RESULT_COLLECTIONS).find(v=>OR_BFT_RESULTS_.BFT_RESULT_COLLECTIONS[v]===collection);
        if(!name)throw Error('Unexpected provider query.');
        records[name]=JSON.parse(response.getContentText()).filter(row=>row.document).map(row=>OR_BFT_RESULTS_.decodeBftReference(row.document,root,collection));
      }
      return response;
    }
  });
  const view=handle({action:'portalBftResultsList',year:'2026'},PORTAL_WEB_ADMIN);
  if(!view.ok||view.source!=='firestore'||!scopedToken)throw Error('Scoped provider read failed.');
  const query=Object.entries(specs).map(([k,r])=>'ranges='+encodeURIComponent("'BFT Results "+k+"'!"+r)).join('&');
  const response=UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/'+source+'/values:batchGet?'+query+'&valueRenderOption=UNFORMATTED_VALUE',{
    headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false
  });
  if(response.getResponseCode()!==200)throw Error('Source Sheets comparison unavailable.');
  const values=JSON.parse(response.getContentText()).valueRanges;
  if(!Array.isArray(values)||values.length!==4)throw Error('Source Sheets response incomplete.');
  const sourceTables=Object.fromEntries(Object.keys(specs).map((name,i)=> {
    if(!String(values[i].range).includes('BFT Results '+name))throw Error('Source range mismatch.');
    return [name,values[i].values];
  }));
  const result=OR_BFT_RESULTS_.reconcileHistoricalBftResults({sourceTables,records,year:'2026',complete:true});
  const rawQuery=(collection,token,limit)=>UrlFetchApp.fetch('https://firestore.googleapis.com/v1/'+root+'/documents:runQuery',{
    method:'post',contentType:'application/json',headers:token?{Authorization:'Bearer '+token}:{},
    payload:JSON.stringify({structuredQuery:{from:[{collectionId:collection}],limit}}),muteHttpExceptions:true,followRedirects:false
  }).getResponseCode();
  if(rawQuery('bikeNights',scopedToken,1)!==403||rawQuery('clubEvents',scopedToken,1)!==403||rawQuery('bftResultsSalesReference',null,1)!==403||rawQuery('bftResultsSalesReference',scopedToken,61)!==403)
    throw Error('Scoped or anonymous denial test failed.');
  console.log('BFT_LIVE_REFERENCE_PASS records='+result.total+' counts='+JSON.stringify(result.counts)+' exactSource=true otherModulesDenied=true anonymousDenied=true oversizedDenied=true sourceStillSheets=true');
}
""")
(base/"BftResultsBroker.gs").write_text("".join(out))
