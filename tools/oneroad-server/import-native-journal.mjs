#!/usr/bin/env node
/** Owner-only, explicitly invoked migration utility. Dry-run by default; no browser or background use. */
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {COLLECTION,snapshotPlan,importSnapshot} from './native-journal-snapshot.mjs';
const PROJECT='bssc-members-portal',OWNER='bsscvb@boneshakerssocialclub.com';
const QUOTA_PROJECT='bssc-management-portal';
export const TABLES=Object.freeze({
  tracker:{tab:'Migration Tracker',a1:'A4:G101',width:7,key:'migration-tracker'},
  relay:{tab:'Firebase Usage Relay',a1:'A1:O2',width:15,key:'usage-relay'},
  snapshots:{tab:'Verified Usage Snapshots',a1:'A1:F4',width:6,key:'verified-usage-snapshots'},
  ledger:{tab:'Ledger',a1:'B5:J1004',width:9,key:'allowance-ledger'}
});
const BASE=`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const NAME=`projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/`;
export function firestoreValue(v){
  if(typeof v==='string')return {stringValue:v};
  if(typeof v==='boolean')return {booleanValue:v};
  if(Number.isSafeInteger(v))return {integerValue:String(v)};
  if(typeof v==='number'&&Number.isFinite(v))return {doubleValue:v};
  if(Array.isArray(v))return {arrayValue:{values:v.map(firestoreValue)}};
  throw Error('Unexpected Firestore field type');
}
export function decodeValue(v){
  if(!v||Object.keys(v).length!==1)throw Error('Invalid Firestore value');
  if('stringValue'in v&&typeof v.stringValue==='string')return v.stringValue;
  if('booleanValue'in v&&typeof v.booleanValue==='boolean')return v.booleanValue;
  if('integerValue'in v&&Number.isSafeInteger(Number(v.integerValue)))return Number(v.integerValue);
  if('doubleValue'in v&&typeof v.doubleValue==='number'&&Number.isFinite(v.doubleValue))return v.doubleValue;
  if('arrayValue'in v&&Array.isArray(v.arrayValue.values??[]))return (v.arrayValue.values??[]).map(decodeValue);
  throw Error('Unexpected Firestore response field');
}
const docId=id=>{if(typeof id!=='string'||!/^[a-z][a-z0-9-]{1,120}$/.test(id))throw Error('Invalid document ID');return id;};
export function firestoreStore(request){return {
  get:async id=>{id=docId(id);const d=await request(`${BASE}/${COLLECTION}/${id}`,{allow404:true});if(d===null)return null;if(d.name!==NAME+id||!d.fields)throw Error('Unverified Firestore document identity');const result=Object.fromEntries(Object.entries(d.fields).map(([k,v])=>[k,decodeValue(v)]));return {...result,id};},
  createAtomically:async entries=>{
    if(!Array.isArray(entries)||entries.length<1||entries.length>81||new Set(entries.map(e=>e.id)).size!==entries.length)throw Error('Invalid commit batch');
    const writes=entries.map(({id,...fields})=>({update:{name:NAME+docId(id),fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,firestoreValue(v)]))},currentDocument:{exists:false}}));
    const response=await request(`${BASE}:commit`,{method:'POST',body:{writes}});
    if(!Array.isArray(response.writeResults)||response.writeResults.length!==writes.length)throw Error('Unverified Firestore commit; reconcile before any retry');
  }
};}
function args(argv){let result={apply:false,rulesReviewed:false};for(let i=0;i<argv.length;i++){const a=argv[i];if(a==='--apply')result.apply=true;else if(a==='--private-rules-reviewed')result.rulesReviewed=true;else if(a==='--sheet')result.sheet=argv[++i];else if(a==='--table')result.table=argv[++i];else throw Error('Unexpected argument');}if(!/^[A-Za-z0-9_-]{20,100}$/.test(result.sheet||'')||!Object.hasOwn(TABLES,result.table)||result.apply&&!result.rulesReviewed)throw Error('Usage: --sheet PRIVATE_JOURNAL_ID --table tracker|relay|snapshots|ledger [--apply --private-rules-reviewed]');return result;}
function gcloud(...args){return execFileSync('gcloud',args,{encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:30000}).trim()}
function cloudAccess(){if(gcloud('auth','list','--filter=status:ACTIVE','--format=value(account)')!==OWNER)throw Error('Existing club Web Administrator account required');return gcloud('auth','print-access-token');}
function requireSpark(){const raw=gcloud('billing','projects','describe',PROJECT,'--format=json');const status=JSON.parse(raw);if(status.billingEnabled!==false)throw Error('Spark/no-billing status could not be verified');}
function transport(access){return async (url,{method='GET',body,quota,allow404=false}={})=>{const headers={Authorization:`Bearer ${access}`};if(quota)headers['x-goog-user-project']=QUOTA_PROJECT;if(body!==undefined)headers['Content-Type']='application/json';const r=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000),redirect:'error'});if(allow404&&r.status===404)return null;if(!r.ok)throw Error(`Provider HTTP ${r.status}; no success assumed`);return r.json();}}
export async function readSource(request,sheet,table){const base=`https://sheets.googleapis.com/v4/spreadsheets/${sheet}`;const metadata=await request(`${base}?fields=properties(title),sheets(properties(title,gridProperties) )`.replace(' ',''),{quota:true});if(!metadata.properties?.title?.startsWith('BSSC OneRoad')||!metadata.sheets?.some(s=>s.properties?.title===table.tab))throw Error('Private OneRoad journal identity or tab could not be verified');const range=encodeURIComponent(`'${table.tab}'!${table.a1}`);const modes=await Promise.all(['UNFORMATTED_VALUE','FORMULA'].map(mode=>request(`${base}/values/${range}?valueRenderOption=${mode}&majorDimension=ROWS`,{quota:true})));const values=modes[0].values??[],formulas=modes[1].values??[];if(!Array.isArray(values)||!Array.isArray(formulas)||!values.length&&!formulas.length)throw Error('Source returned no rows; refusing to seed');const count=Math.max(values.length,formulas.length);const pad=rows=>Array.from({length:count},(_,i)=>rows[i]??[]);return snapshotPlan({key:table.key,width:table.width,rows:pad(values),formulaRows:pad(formulas)});}
export async function run(argv){const opts=args(argv);requireSpark();const request=transport(cloudAccess()),table=TABLES[opts.table],store=firestoreStore(request);const plan=await readSource(request,opts.sheet,table);const second=await readSource(request,opts.sheet,table);if(second.manifest.sha256!==plan.manifest.sha256)throw Error('Source changed during initial capture; retry after writer drain');const result=await importSnapshot(store,plan,{apply:opts.apply});if(opts.apply){const latest=await readSource(request,opts.sheet,table);if(latest.manifest.sha256!==plan.manifest.sha256)throw Error('Source changed after seed; archive retained, do not activate');}console.log(JSON.stringify({table:opts.table,...result,sourceDigest:plan.manifest.sha256,authority:'unchanged'}));}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
