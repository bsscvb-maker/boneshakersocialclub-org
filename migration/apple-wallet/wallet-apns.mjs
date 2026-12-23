import { connect } from 'node:http2';
// The same Pass Type ID certificate/private key used for signing must be
// supplied from a private host. No live calls are made in development.
export function createAPNsSender({certificate,privateKey,enabled=false,timeoutMs=10000}){
  if(!enabled)return async()=> 'retry';
  if(!certificate||!privateKey)throw Error('APNs credentials required');
  return ({pushToken,passTypeIdentifier})=>new Promise(resolve=>{
    if(!/^[a-fA-F0-9]{32,256}$/.test(pushToken)||!/^pass\.[A-Za-z0-9.-]+$/.test(passTypeIdentifier))return resolve('invalid');
    let client,req,done=false;
    const finish=result=>{if(done)return;done=true;clearTimeout(timer);req?.destroy();client?.destroy();resolve(result);};
    const timer=setTimeout(()=>finish('retry'),timeoutMs);
    try{
      client=connect('https://api.push.apple.com',{cert:certificate,key:privateKey});
      client.on('error',()=>finish('retry'));
      req=client.request({':method':'POST',':path':'/3/device/'+pushToken,'apns-topic':passTypeIdentifier,'apns-push-type':'background','apns-priority':'5','content-type':'application/json'});
      let status,body='';
      req.on('response',h=>{status=h[':status'];});
      req.on('data',b=>{if(body.length<4096)body+=b.toString();});
      req.on('error',()=>finish('retry'));
      req.on('end',()=>{let reason;try{reason=JSON.parse(body).reason;}catch{}finish(status===200?'sent':status===410||reason==='BadDeviceToken'?'invalid':'retry');});
      req.end('{}');
    }catch{finish('retry');}
  });
}
