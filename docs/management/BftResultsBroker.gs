// Generated from tested BFT modules. No credentials or public entry point.
const OR_BFT_RESULTS_ = (() => {
const cutover=(()=>{

// Staging-only contract for 2026 BFT fundraiser reference results.
// No network, Sheets writes, financial ledger writes or receipt actions.
// Keep active Sheets routing until owner-verified broker and full acceptance pass.
const definition = {
  Sales: {
    collection: 'bftResultsSalesReference',
    fields: ['saleId','dateTimeEt','activity','item','grossReceived','processingFee','netReceived','status','paymentMethod'],
    header: ['Sale ID','Date / time (ET)','Activity','Item','Gross received','Processing fee','Net received','Status','Payment method']
  },
  Tickets: {
    collection: 'bftResultsTicketsReference',
    fields: ['raffle','ticketNumber','purchaser'],
    header: ['Raffle','Ticket number','Purchaser']
  },
  Payments: {
    collection: 'bftResultsPaymentsReference',
    fields: ['raffle','purchaser','ticketCount','recordedAmount'],
    header: ['Raffle','Purchaser','Ticket count','Recorded amount']
  },
  Adjustments: {
    collection: 'bftResultsAdjustmentsReference',
    fields: ['entryId','activity','description','eventDate','grossReceived','processingFee','payoutCost','status'],
    header: ['Entry ID','Activity','Description','Event date','Gross received','Processing fee','Payout / cost','Status']
  }
};
const BFT_RESULT_COLLECTIONS = Object.freeze(Object.fromEntries(Object.entries(definition).map(([view, spec]) => [view, spec.collection])));
const BFT_2026_ACCEPTANCE_COUNTS = Object.freeze({ Sales: 59, Tickets: 245, Payments: 41, Adjustments: 2 });
const views = Object.keys(definition);
const fail = message => { throw new Error(message); };
const plain = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj);
const scalar = v => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
const exactKeys = (obj, keys) => plain(obj) && Object.keys(obj).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(obj,k));
const countOk = n => Number.isSafeInteger(n) && n >= 0 && n <= 999;
const validCounts = result => exactKeys(result,views) && views.every(v => countOk(result[v]));
const expectedHeaders = () => Object.fromEntries(views.map(v => [v,[definition[v].header.slice()]]));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

// records are normalized by a private authenticated broker, never by a public
// database client. Each view must be from its own complete collection query.
// The expected count manifest must come from independent source reconciliation.
function projectHistoricalBftResults({year, records, expectedCounts, complete}) {
  if (year !== '2026' || complete !== true || !exactKeys(records,views) || !validCounts(expectedCounts))
    fail('Unverified or incomplete BFT historical result source.');
  const rows = expectedHeaders();
  for (const view of views) {
    const list = records[view], spec = definition[view];
    if (!Array.isArray(list) || list.length !== expectedCounts[view]) fail('BFT reference record count mismatch: '+view);
    const ids = new Set(), sourceRows = new Set();
    const ordered = list.map(doc => {
      if (!exactKeys(doc,['id','data']) || typeof doc.id !== 'string' || !doc.id || doc.id.length > 1500 || doc.id.includes('/') || ids.has(doc.id))
        fail('Missing or duplicate BFT reference ID: '+view);
      ids.add(doc.id);
      const data = doc.data, metadata = ['referenceOnly','schemaVersion','sourceRow'];
      if (!exactKeys(data,[...spec.fields,...metadata]) || data.referenceOnly !== true || data.schemaVersion !== 1 ||
          !Number.isSafeInteger(data.sourceRow) || data.sourceRow < 2 || data.sourceRow > 1000 || sourceRows.has(data.sourceRow))
        fail('Invalid BFT reference schema or duplicate source row: '+view);
      sourceRows.add(data.sourceRow);
      const values = spec.fields.map(k => {
        const value = data[k];
        if (value === null) return '';
        if (!scalar(value)) fail('Non-scalar BFT reference value: '+view);
        return value;
      });
      return {sourceRow:data.sourceRow, values};
    }).sort((a,b) => a.sourceRow-b.sourceRow);
    rows[view].push(...ordered.map(r => r.values));
  }
  return {year,referenceOnly:true,counts:{...expectedCounts},views:rows};
}

// Browser adapter receives only projected rows, never private raw documents.
// No silent fallback: an unavailable Firestore source must fail closed.
function createBftResultsCutoverClient({request}) {
  if (typeof request !== 'function') fail('BFT results broker unavailable.');
  async function load(year) {
    if (year !== '2026' && year !== '2027') fail('Unsupported BFT fundraiser year.');
    const status = await request('portalBftResultsStatus');
    if (!status?.ok || status.read !== true || !['sheets','firestore','hold'].includes(status.source))
      fail('Cannot verify BFT results source authority.');
    if (status.source === 'hold') fail('BFT results temporarily on hold; no spreadsheet fallback.');
    if (status.source === 'sheets') return {source:'sheets'};
    const list = await request('portalBftResultsList',{year});
    if (!list?.ok || list.source !== 'firestore' || list.year !== year || list.referenceOnly !== true ||
        !validCounts(list.counts) || !exactKeys(list.views,views))
      fail('BFT results unavailable; no spreadsheet fallback.');
    const headers = expectedHeaders();
    for (const view of views) {
      const table = list.views[view], width = definition[view].header.length;
      if (!Array.isArray(table) || table.length !== list.counts[view]+1 || !same(table[0],headers[view][0]) ||
          !table.every(r => Array.isArray(r) && r.length === width && r.every(scalar)))
        fail('BFT results table failed verification: '+view);
    }
    // 2027 is a verified empty historical view at this stage. Do not invent data.
    if(year === '2027' && views.some(v => list.counts[v] !== 0)) fail('Unexpected records in the unconfigured 2027 reference view.');
    return {source:'firestore',year,referenceOnly:true,counts:{...list.counts},views:list.views};
  }
  return {load};
}

return {BFT_RESULT_COLLECTIONS,BFT_2026_ACCEPTANCE_COUNTS,projectHistoricalBftResults,createBftResultsCutoverClient};
})();
const broker=(()=>{
const BFT_RESULT_COLLECTIONS=cutover.BFT_RESULT_COLLECTIONS;
const BFT_2026_ACCEPTANCE_COUNTS=cutover.BFT_2026_ACCEPTANCE_COUNTS;
const projectHistoricalBftResults=cutover.projectHistoricalBftResults;
// Staged broker core. Integrate only behind minutesIdentity_(request.token).
// Never accept caller-supplied identity, counts, paths, credentials, or mode.

const gates = ['rulesReadOnly','roleParity','sourceReconciled','legacyFrozen','empty2027Verified','sparkConfirmed'];
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
const object = obj => obj!==null && typeof obj==='object' && !Array.isArray(obj);
const readable = level => level==='read'||level==='write';
const require = (ok,msg) => {if(!ok) throw Error(msg);};
function bftResultsReadRight(email,identity,direct) {
  if(typeof email!=='string'||!email||!object(identity)||identity.email!==email||
    typeof identity.isAdmin!=='boolean'||!object(identity.permissions)||
    !['owner','write','read'].includes(direct)) return false;
  const p=identity.permissions;
  if(identity.isAdmin||Object.keys(p).length===0) return true;
  return readable(p.bft)&&readable(own(p,'bft/results')?p['bft/results']:p.bft);
}
function bftResultsAuthority(config) {
  if(!object(config)) return 'hold';
  if(config.mode===undefined||config.mode==='sheets') return 'sheets';
  return config.mode==='firestore'&&gates.every(g=>config[g]===true)?'firestore':'hold';
}
// Restricted Firestore scalar decoding. Unknown, nested, nonfinite or
// ambiguous values fail closed rather than silently coercing source values.
function decodeBftReference(raw, root, collection) {
  require(object(raw)&&typeof raw.name==='string'&&object(raw.fields),'Malformed BFT reference document.');
  const prefix=root+'/documents/'+collection+'/';
  require(raw.name.startsWith(prefix),'Unexpected BFT reference path.');
  const id=raw.name.slice(prefix.length);
  require(id.length>0&&!id.includes('/'),'Unexpected BFT reference ID.');
  const entries=Object.entries(raw.fields).map(([key,field])=>{
    require(object(field)&&Object.keys(field).length===1,'Malformed BFT reference field.');
    const [type,value]=Object.entries(field)[0];
    if(type==='nullValue'&&value===null)return [key,null];
    if(type==='stringValue'&&typeof value==='string')return [key,value];
    if(type==='booleanValue'&&typeof value==='boolean')return [key,value];
    if(type==='integerValue'&&typeof value==='string'&&/^-?(0|[1-9][0-9]*)$/.test(value)&&Number.isSafeInteger(Number(value)))return [key,Number(value)];
    if(type==='doubleValue'&&typeof value==='number'&&Number.isFinite(value))return [key,value];
    throw Error('Unsupported BFT reference value.');
  });
  return {id,data:Object.fromEntries(entries)};
}
function createBftResultsBroker({identity,bookAccess,config,query,root}) {
  require([identity,bookAccess,config,query].every(f=>typeof f==='function'),'BFT broker dependencies missing.');
  require(typeof root==='string'&&/^projects\/[a-z][a-z0-9-]+\/databases\/\(default\)$/.test(root),'Unexpected Firebase database root.');
  return function handle(request,verifiedEmail) {
    require(object(request)&&['portalBftResultsStatus','portalBftResultsList'].includes(request.action),'Unknown BFT results action.');
    // A new permission resolution on every request, including list.
    const user=identity(verifiedEmail);
    require(bftResultsReadRight(verifiedEmail,user,bookAccess(verifiedEmail)),'BFT results access denied.');
    const source=bftResultsAuthority(config());
    if(request.action==='portalBftResultsStatus')return {ok:true,read:true,source};
    require(source==='firestore','HOLD: BFT reference route not active.');
    require(['2026','2027'].includes(request.year),'Unsupported BFT fundraiser year.');
    const expectedCounts=request.year==='2026'?BFT_2026_ACCEPTANCE_COUNTS:
      Object.fromEntries(Object.keys(BFT_RESULT_COLLECTIONS).map(k=>[k,0]));
    const records={};
    for(const [view,collection] of Object.entries(BFT_RESULT_COLLECTIONS)) {
      // 2027 is explicitly verified header-only; never query 2026 data for 2027.
      if(request.year==='2027'){records[view]=[];continue;}
      // One bounded query with extra-record detection. No automatic retry.
      const limit=expectedCounts[view]+1;
      const receipt=query({collection,limit});
      require(Array.isArray(receipt)&&receipt.length>0&&receipt.every(x=>object(x)&&!x.error&&!x.skippedResults&&(x.document||typeof x.readTime==='string')),'Incomplete BFT provider query.');
      const docs=receipt.filter(x=>x.document).map(x=>decodeBftReference(x.document,root,collection));
      require(docs.length===expectedCounts[view],'BFT reference count mismatch.');
      records[view]=docs;
    }
    // The projection supports the 2026 schema; header-only is identical but
    // carries the separately verified 2027 label. No duplicate finance writes.
    const result=projectHistoricalBftResults({year:'2026',records,expectedCounts,complete:true});
    return {ok:true,source:'firestore',...result,year:request.year};
  };
}

return {bftResultsReadRight,bftResultsAuthority,decodeBftReference,createBftResultsBroker};
})();
const binding=(()=>{
const createBftResultsBroker=broker.createBftResultsBroker;
const BFT_RESULT_COLLECTIONS=cutover.BFT_RESULT_COLLECTIONS;
const BFT_2026_ACCEPTANCE_COUNTS=cutover.BFT_2026_ACCEPTANCE_COUNTS;
// Staged, dependency-injected binding for the EXISTING Apps Script broker.
// A private server build must bundle this module with bft-results-broker.mjs
// and bft-results-cutover.mjs, and route the two named actions only after
// minutesIdentity_ has validated the portal caller. No new public endpoint.
// The owner must configure a dedicated, read-only service identity and
// independently verify rules, reconciliation, frozen sources and Spark.


const ROOT='projects/bssc-members-portal/databases/(default)';
const BOOK='1cFhb2-Um1rBKj81dFeNWLSfKxuNfc768AFLbcjXdudY';
const keys=Object.freeze(Object.fromEntries(Object.entries(BFT_RESULT_COLLECTIONS).map(([view,collection])=>[collection,BFT_2026_ACCEPTANCE_COUNTS[view]+1])));
const require=(ok,message)=>{if(!ok)throw Error(message);};
function bindBftResultsToAppsScript({properties,drive,fetch,identity}){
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

return {bindBftResultsToAppsScript};
})();
const reconcile=(()=>{
const projectHistoricalBftResults=cutover.projectHistoricalBftResults;
const BFT_RESULT_COLLECTIONS=cutover.BFT_RESULT_COLLECTIONS;
// Staging-only, private comparison contract. No data, network, or write APIs.
// Source tables must be current Sheets UNFORMATTED_VALUE responses. Raw
// Firestore documents must come from the scoped broker, not a client preview.

const views=Object.keys(BFT_RESULT_COLLECTIONS);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exactKeys=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const fail=m=>{throw Error(m)};
const scalar=v=>typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v));
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
function normalize(row,width,view){
 if(!Array.isArray(row)||row.length>width)fail('Unexpected source columns: '+view);
 return Array.from({length:width},(_,i)=>{
  const value=row[i];
  if(value===undefined||value===null)return '';
  if(!scalar(value))fail('Unexpected source cell type: '+view);
  return value;
 });
}
function reconcileHistoricalBftResults({sourceTables,records,year,complete}){
 if(!exactKeys(sourceTables,views)||!exactKeys(records,views))fail('Missing source or target collection.');
 const expectedCounts={};
 const expected={};
 for(const view of views){
  const table=sourceTables[view];
  if(!Array.isArray(table)||!Array.isArray(table[0])||!table[0].length||table.length>1000)fail('Unverified source range: '+view);
  const width=table[0].length;
  const entries=[];
  for(let i=1;i<table.length;i++){
   const row=normalize(table[i],width,view);
   if(row.some(v=>v!==''))entries.push({sourceRow:i+1,row});
  }
  expectedCounts[view]=entries.length;
  expected[view]=entries;
 }
 const projected=projectHistoricalBftResults({year,records,complete,expectedCounts});
 for(const view of views){
  if(!same(sourceTables[view][0],projected.views[view][0]))fail('Source header mismatch: '+view);
  const ordered=[...records[view]].sort((a,b)=>a.data.sourceRow-b.data.sourceRow);
  const rows=expected[view];
  if(!rows.every((r,i)=>r.sourceRow===ordered[i].data.sourceRow&&same(r.row,projected.views[view][i+1])))
    fail('Typed source row mismatch: '+view);
 }
 // Only aggregate receipts may leave the private comparison context.
 return {year,verified:true,referenceOnly:true,counts:{...expectedCounts},total:views.reduce((sum,v)=>sum+expectedCounts[v],0)};
}

return {reconcileHistoricalBftResults};
})();
return {...binding,...broker,...reconcile,...cutover};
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
