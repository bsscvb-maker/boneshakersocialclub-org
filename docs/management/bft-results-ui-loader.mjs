// Authenticated historical-results routing for the existing management portal.
// The broker alone selects authority; errors never switch sources implicitly.
import {createBftResultsCutoverClient} from './bft-results-cutover.mjs';
const ACTIONS=new Set(['portalBftResultsStatus','portalBftResultsList']);
export function makeBftPortalRequest({endpoint,sessionToken,fetcher=globalThis.fetch}){
  if(typeof endpoint!=='string'||!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint))throw Error('Invalid portal broker endpoint.');
  if(typeof sessionToken!=='function'||typeof fetcher!=='function')throw Error('Portal session unavailable.');
  return async (action,data={})=>{
    if(!ACTIONS.has(action))throw Error('Unsupported BFT results action.');
    const token=sessionToken();
    if(!token)throw Error('Sign in through the management portal.');
    const body={action,token};
    if(action==='portalBftResultsList'){
      if(!['2026','2027'].includes(data.year))throw Error('Unsupported BFT results year.');
      body.year=data.year;
    }
    const response=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
    if(token!==sessionToken())throw Error('Portal session changed.');
    if(!response.ok)throw Error('Fundraiser results broker unavailable.');
    const result=await response.json();
    if(token!==sessionToken()||!result?.ok)throw Error('Fundraiser results authorization failed.');
    return result;
  };
}
export function createBftResultsUiLoader({request,sheetRead,emptyYearData,sessionToken}){
  if(typeof sheetRead!=='function'||typeof emptyYearData!=='function'||typeof sessionToken!=='function')throw Error('BFT loader dependencies unavailable.');
  const client=createBftResultsCutoverClient({request});
  const specs=[['Sales','BFT Results Sales','A1:I1000'],['Tickets','BFT Results Tickets','A1:C1000'],['Payments','BFT Results Payments','A1:D1000'],['Adjustments','BFT Results Adjustments','A1:H1000']];
  return async year=>{
    const token=sessionToken();
    if(!token)throw Error('Sign in through the management portal.');
    const result=await client.load(year);
    if(token!==sessionToken())throw Error('Portal session changed.');
    if(result.source==='firestore')return {source:'firestore',data:result.views};
    // Only the explicit authenticated Sheets status authorizes legacy reads.
    if(result.source!=='sheets')throw Error('BFT source temporarily unavailable.');
    if(year==='2027')return {source:'sheets',data:emptyYearData()};
    const rows=await Promise.all(specs.map(([_,name,range])=>sheetRead("'"+name+"'!"+range)));
    if(token!==sessionToken())throw Error('Portal session changed.');
    const data={};
    rows.forEach((table,i)=>{if(!Array.isArray(table)||!table.length)throw Error('A results source is empty.');data[specs[i][0]]=table;});
    return {source:'sheets',data};
  };
}
