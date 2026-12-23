// Deployment wiring. No live credentials are included in this repository.
// The preflight is read-only and never starts a listener, creates a pass, or sends APNs.
import {open,readFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createOfficialRosterAdapter} from './wallet-official-roster.mjs';
import {createFirebaseWalletAdapters} from './wallet-auth.mjs';
import {prepareWalletRuntime} from './wallet-runtime.mjs';
const scope='https://www.googleapis.com/auth/spreadsheets.readonly';
const projectId='bssc-members-portal';
function requireConfig(c){
 if(!c||c.firebaseProjectId!==projectId||typeof c.spreadsheetId!=='string'||!Array.isArray(c.bindings)||!c.bindings.length||c.bindings.length>1000)throw Error('Private BSSC configuration required');
 return c;
}
export async function readPrivateWalletConfig(path){
 if(typeof path!=='string'||!path.startsWith('/'))throw Error('Absolute private config path required');
 const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const stat=await file.stat();if(!stat.isFile()||(stat.mode&0o077)!==0||stat.size>1000000)throw Error('Private config requires owner-only permissions');
 return requireConfig(JSON.parse(await file.readFile('utf8')));
 }finally{await file.close();}
}
export async function createWalletHostConnections({config,firebaseAppModule,firebaseAuthModule,googleAuthModule,fetcher=fetch,getYear}){
 const c=requireConfig(config);
 // Never mint custom tokens or export service-account keys. The assigned workload identity
 // needs Firebase Auth read permission and viewer access only to the official workbook.
 const appMod=firebaseAppModule??await import('firebase-admin/app');
 const authMod=firebaseAuthModule??await import('firebase-admin/auth');
 const googleMod=googleAuthModule??await import('google-auth-library');
 const app=appMod.initializeApp({credential:appMod.applicationDefault(),projectId},'bssc-wallet-'+crypto.randomUUID());
 try{
 const firebaseAuth=authMod.getAuth(app);
 const google=new googleMod.GoogleAuth({scopes:[scope]});
 const roster=createOfficialRosterAdapter({spreadsheetId:c.spreadsheetId,sparkSessionURL:c.sparkSessionURL,bindings:c.bindings,quotaProject:projectId,getGoogleAccessToken:async()=>{const client=await google.getClient();const token=await client.getAccessToken();return token.token;},fetcher,getYear});
 const adapters=createFirebaseWalletAdapters({firebaseAuth,roster});
 return {firebaseAuth,roster,adapters,close:()=>appMod.deleteApp(app)};
 }catch(e){await appMod.deleteApp(app);throw e;}
}
export async function checkWalletHost({config,connections,sessionToken}){
 const c=requireConfig(config);
 const result={firebaseVerified:0,rosterActive:0,rosterInactive:0,unavailable:0,sessionVerified:sessionToken?false:null,sessionScanner:null};
 for(const b of c.bindings){
  if(b.revoked===true)continue;
  try{
   const u=await connections.firebaseAuth.getUser(b.uid);
   if(u.uid===b.uid&&u.disabled===false&&u.emailVerified===true&&String(u.email).toLowerCase()===String(b.loginEmail||b.rosterEmail).toLowerCase())result.firebaseVerified++;
  }catch{}
  const row=await connections.roster.lookup(b.memberKey);
  if(row.kind==='active')result.rosterActive++;else if(row.kind==='inactive')result.rosterInactive++;else result.unavailable++;
 }
 if(sessionToken){
  const req=new Request('https://wallet.example.invalid/member/issue',{headers:{Authorization:'Bearer '+sessionToken}});
  result.sessionVerified=Boolean(await connections.adapters.authorizeMember(req));
  if(result.sessionVerified)result.sessionScanner=await connections.adapters.authorizeScanner(req);
 }
 result.expected=c.bindings.filter(b=>b.revoked!==true).length;
 result.ready=result.expected>0&&result.firebaseVerified===result.expected&&result.rosterActive===result.expected&&result.sessionVerified===true;
 return result; // Counts and booleans only, no member information or token.
}
export async function prepareConfiguredWalletRuntime({config,connections,approval=false}){
 if(approval!==true)throw Error('Production issuance disabled');
 const c=requireConfig(config);
 const p=c.production;
 if(!p?.storePath||!p?.credentials||!p?.images||!p?.passConfig)throw Error('Approved Apple signing configuration required');
 const images={};
 for(const [name,path] of Object.entries(p.images))images[name]=await readFile(path);
 return prepareWalletRuntime({enabled:true,pushEnabled:p.pushEnabled===true,config:p.passConfig,storePath:p.storePath,credentials:p.credentials,images,firebaseAuth:connections.firebaseAuth,roster:connections.roster,allowedOrigins:['https://boneshakerssocialclub.org']});
}
