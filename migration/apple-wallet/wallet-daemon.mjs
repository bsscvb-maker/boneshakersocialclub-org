// Production service entrypoint. It cannot start without two independent release gates.
import {isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readPrivateWalletConfig,createWalletHostConnections,prepareConfiguredWalletRuntime} from './wallet-host.mjs';
export function validateHostRelease({env=process.env,config}={}){
 if(env.BSSC_WALLET_RELEASE_APPROVED!=='YES')throw Error('Wallet release disabled');
 const p=config?.production;
 if(p?.enabled!==true)throw Error('Private production release disabled');
 const paths=[p.storePath,p.credentials?.certificate,p.credentials?.privateKey,p.credentials?.wwdrCertificate,...Object.values(p.images??{})];
 if(paths.some(path=>typeof path!=='string'||!isAbsolute(path)))throw Error('Absolute private paths required');
 const url=new URL(p.passConfig?.webServiceURL);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port)throw Error('Approved HTTPS URL required');
 const port=Number(env.BSSC_WALLET_PORT??'8080');
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');
 return {host:'127.0.0.1',port};
}
export async function startWalletDaemon({env=process.env,readConfig=readPrivateWalletConfig,connect=createWalletHostConnections,prepare=prepareConfiguredWalletRuntime}={}){
 if(env.BSSC_WALLET_RELEASE_APPROVED!=='YES')throw Error('Wallet release disabled');
 const config=await readConfig(env.BSSC_WALLET_PRIVATE_CONFIG);
 const options=validateHostRelease({env,config});
 const connections=await connect({config});
 let runtime;
 try{
  runtime=await prepare({config,connections,approval:true});
  await new Promise((resolve,reject)=>{
   runtime.server.once('error',reject);
   runtime.server.listen(options,()=>{runtime.server.off('error',reject);resolve();});
  });
  runtime.worker.start();
  let closing;
  return {async close(){return closing??=(async()=>{try{await runtime.close();}finally{await connections.close();}})();}};
 }catch(e){try{await runtime?.close();}finally{await connections.close();}throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
 const daemon=await startWalletDaemon();
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{daemon.close().catch(()=>{process.exitCode=1;});});
 }catch{console.error('Wallet startup refused or failed; inspect private configuration locally.');process.exitCode=1;}
}
