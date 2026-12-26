// Staged, dependency-injected binding for the EXISTING Apps Script broker.
// A private server build must bundle this module with bft-results-broker.mjs
// and bft-results-cutover.mjs, and route the two named actions only after
// minutesIdentity_ has validated the portal caller. No new public endpoint.
// The owner must configure a dedicated, read-only service identity and
// independently verify rules, reconciliation, frozen sources and Spark.
import {createBftResultsBroker} from './bft-results-broker.mjs';
import {BFT_RESULT_COLLECTIONS,BFT_2026_ACCEPTANCE_COUNTS} from './bft-results-cutover.mjs';
const ROOT='projects/bssc-members-portal/databases/(default)';
const BOOK='1cFhb2-Um1rBKj81dFeNWLSfKxuNfc768AFLbcjXdudY';
const keys=Object.freeze(Object.fromEntries(Object.entries(BFT_RESULT_COLLECTIONS).map(([view,collection])=>[collection,BFT_2026_ACCEPTANCE_COUNTS[view]+1])));
const require=(ok,message)=>{if(!ok)throw Error(message);};
export function bindBftResultsToAppsScript({properties,drive,fetch,identity}){
  const cfg=key=>properties.getProperty('ONEROAD_BFT_RESULTS_'+key);
  let token=null;
  function auth() {
    if(token)return token;
    const apiKey=cfg('API_KEY'),email=cfg('SERVICE_EMAIL'),password=cfg('SERVICE_PASSWORD'),uid=cfg('SERVICE_UID');
    require(apiKey&&email&&password&&uid,'BFT scoped service not configured.');
    const res=fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{
      method:'post',contentType:'application/json',payload:JSON.stringify({email,password,returnSecureToken:true}),muteHttpExceptions:true,followRedirects:false
    });
    require(res.getResponseCode()===200,'BFT scoped service authentication failed.');
    let body;try{body=JSON.parse(res.getContentText());}catch{throw Error('BFT service authentication failed.');}
    require(body.localId===uid&&body.email===email&&typeof body.idToken==='string'&&body.idToken.length>100,'BFT scoped service identity mismatch.');
    token=body.idToken;return token;
  }
  function config(){
    const mode=cfg('MODE')||'sheets';
    if(mode==='sheets')return {mode};
    if(mode!=='firestore')return {mode:'hold'};
    try {
      const gates=JSON.parse(cfg('VERIFIED_GATES')||'{}');
      return {...gates,mode,sparkConfirmed:properties.getProperty('ONEROAD_PLAN_POLICY')==='spark-only-20261226'&&gates.sparkConfirmed===true};
    }catch{return {mode:'hold'};}
  }
  function access(email){
    const file=drive.getFileById(BOOK),level=String(file.getAccess(email));
    if(file.getOwner()?.getEmail()===email||level==='OWNER')return 'owner';
    if(level==='EDIT')return 'write';
    if(level==='VIEW'||level==='COMMENT')return 'read';
    return 'none';
  }
  function query({collection,limit}){
    require(Object.prototype.hasOwnProperty.call(keys,collection)&&limit===keys[collection],'BFT reference query outside authorized scope.');
    const response=fetch('https://firestore.googleapis.com/v1/'+ROOT+'/documents:runQuery',{
      method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+auth()},muteHttpExceptions:true,followRedirects:false,
      payload:JSON.stringify({structuredQuery:{from:[{collectionId:collection}],orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit}})
    });
    const code=response.getResponseCode();
    if(code===429)throw Error('Firebase free-plan limit reached. Try later; no automatic retry.');
    require(code===200,'BFT provider query failed. No automatic retry.');
    try{return JSON.parse(response.getContentText());}catch{throw Error('Invalid BFT provider response.');}
  }
  return createBftResultsBroker({identity,bookAccess:access,config,query,root:ROOT});
}
