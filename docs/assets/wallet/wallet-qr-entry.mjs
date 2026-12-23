import {walletConfig} from './wallet-config.mjs';
const match=/^#t=([A-Za-z0-9_-]{24,128})$/.exec(location.hash);
history.replaceState(null,'',location.pathname);
if(walletConfig.enabled&&match)location.replace('/member-login/#wallet-verify='+match[1]);
else if(walletConfig.enabled)document.getElementById('message').textContent='Invalid club Wallet QR link.';
