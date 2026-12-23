import {readFile} from 'node:fs/promises';
import {openWalletStore,createWalletService} from './wallet-service.mjs';
import {createAPNsSender} from './wallet-apns.mjs';
import {signPass} from './wallet-pass.mjs';
import {createRenewalWorker} from './wallet-worker.mjs';
import {createWalletHTTPServer} from './wallet-http.mjs';
import {createFirebaseWalletAdapters} from './wallet-auth.mjs';

// This constructor does not bind a port, start a worker, or send a push.
// All credentials and images are supplied privately by the host.
export async function prepareWalletRuntime({enabled=false,pushEnabled=false,config,storePath,credentials,images,firebaseAuth,roster,allowedOrigins,intervalMs}){
  if(enabled!==true)throw Error('Wallet service is disabled pending explicit approval');
  if(!storePath||storePath===':memory:')throw Error('Private persistent store required');
  if(!config?.passTypeIdentifier||!config?.teamIdentifier||!config?.webServiceURL)throw Error('Apple configuration required');
  if(!credentials?.certificate||!credentials?.privateKey||!credentials?.wwdrCertificate||!images?.['icon.png'])throw Error('Signing assets required');
  const adapters=createFirebaseWalletAdapters({firebaseAuth,roster});
  const [certificate,privateKey]=await Promise.all([readFile(credentials.certificate),readFile(credentials.privateKey),readFile(credentials.wwdrCertificate)]); // fail early on missing intermediate
  const push=createAPNsSender({certificate,privateKey,enabled:pushEnabled===true});
  const store=openWalletStore(storePath);
  try{
    const service=createWalletService({store,config,...adapters,enabled:true,sign:pass=>signPass({pass,images,credentials,enabled:true}),push});
    const server=createWalletHTTPServer({service,serviceURL:config.webServiceURL,allowedOrigins});
    const worker=createRenewalWorker(service,{intervalMs});
    return {server,worker,service,store,async close(){await worker.stop();if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));store.close();}};
  }catch(e){store.close();throw e;}
}
