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
 ("binding","bft-results-apps-script-binding.mjs",["cutover","broker"])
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
 src=src.replace("Object.hasOwn(obj,k)","Object.prototype.hasOwnProperty.call(obj,k)")
 out.append(f"const {name}=(()=>{{\n"+"\n".join(imported)+"\n"+src+"\nreturn {"+",".join(exports)+"};\n})();\n")
 exported[name]=exports
out.append("""return binding;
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
""")
(base/"BftResultsBroker.gs").write_text("".join(out))
