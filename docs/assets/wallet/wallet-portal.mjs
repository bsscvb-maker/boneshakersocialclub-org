import {walletConfig} from './wallet-config.mjs';
export function captureWalletQR(location,history){
 const match=/^#wallet-verify=([A-Za-z0-9_-]{24,128})$/.exec(location.hash);
 if(!match)return '';
 history.replaceState(null,'',location.pathname+location.search+'#dashboard');
 return walletConfig.enabled?'https://boneshakerssocialclub.org/verify-member/#t='+match[1]:'';
}
export async function bindPortalWallet({container,getSession,getUser,initialQR='',load=()=>import('./wallet-ui.mjs'),config=walletConfig}){
 if(!config.enabled||!container||!container.isConnected)return false;
 const uid=getUser()?.uid;
 if(!uid||getSession()?.authorizedUid!==uid)return false;
 const ui=await load();
 if(!container.isConnected||getUser()?.uid!==uid||getSession()?.authorizedUid!==uid)return false;
 const download=ui.mountWalletDownload({container,config,getSession,getUser});
 const canScan=()=>getSession()?.role==='admin'&&getSession()?.testAccount!==true&&ui.walletUIAllowed({config,session:getSession(),user:getUser()});
 const scanner=ui.mountWalletVerifier({container,config,getUser,canScan,initialQR});
 return Boolean(download||scanner);
}
