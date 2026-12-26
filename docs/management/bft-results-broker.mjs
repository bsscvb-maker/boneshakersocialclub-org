// Staged broker core. Integrate only behind minutesIdentity_(request.token).
// Never accept caller-supplied identity, counts, paths, credentials, or mode.
import {BFT_RESULT_COLLECTIONS, BFT_2026_ACCEPTANCE_COUNTS, projectHistoricalBftResults} from './bft-results-cutover.mjs';
const gates = ['rulesReadOnly','roleParity','sourceReconciled','legacyFrozen','empty2027Verified','sparkConfirmed'];
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
const object = obj => obj!==null && typeof obj==='object' && !Array.isArray(obj);
const readable = level => level==='read'||level==='write';
const require = (ok,msg) => {if(!ok) throw Error(msg);};
export function bftResultsReadRight(email,identity,direct) {
  if(typeof email!=='string'||!email||!object(identity)||identity.email!==email||
    typeof identity.isAdmin!=='boolean'||!object(identity.permissions)||
    !['owner','write','read'].includes(direct)) return false;
  const p=identity.permissions;
  if(identity.isAdmin||Object.keys(p).length===0) return true;
  return readable(p.bft)&&readable(own(p,'bft/results')?p['bft/results']:p.bft);
}
export function bftResultsAuthority(config) {
  if(!object(config)) return 'hold';
  if(config.mode===undefined||config.mode==='sheets') return 'sheets';
  return config.mode==='firestore'&&gates.every(g=>config[g]===true)?'firestore':'hold';
}
// Restricted Firestore scalar decoding. Unknown, nested, nonfinite or
// ambiguous values fail closed rather than silently coercing source values.
export function decodeBftReference(raw, root, collection) {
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
export function createBftResultsBroker({identity,bookAccess,config,query,root}) {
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
