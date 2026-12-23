// Run on the approved private host only. No server, signing, changes, or notifications.
import {readPrivateWalletConfig,createWalletHostConnections,checkWalletHost} from './wallet-host.mjs';
let connections;
try{
 const config=await readPrivateWalletConfig(process.env.BSSC_WALLET_PRIVATE_CONFIG);
 let sessionToken;
 if(process.argv.includes('--session-stdin')){
  const chunks=[];let length=0;for await(const chunk of process.stdin){length+=chunk.length;if(length>8192)throw Error('Invalid input');chunks.push(chunk);}
  sessionToken=Buffer.concat(chunks).toString().trim();if(!sessionToken)throw Error('Missing session token');
 }
 connections=await createWalletHostConnections({config});
 const result=await checkWalletHost({config,connections,sessionToken});
 console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=2;
}catch{console.error('Private Wallet preflight unavailable; check configuration, permissions and credentials. No changes performed.');process.exitCode=1;}
finally{await connections?.close();}
