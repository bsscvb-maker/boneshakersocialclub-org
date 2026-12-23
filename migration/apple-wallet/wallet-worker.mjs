// Explicit startup only; scheduling does not deploy or enable issuance.
export function createRenewalWorker(service,{intervalMs=5*60*1000,onResult=()=>{}}={}){
  if(!Number.isFinite(intervalMs)||intervalMs<1000)throw Error('Invalid refresh interval');
  let timer=null,running=null;
  function runOnce(){
    if(running)return running;
    running=(async()=>{const refresh=await service.refresh();const push=await service.drain();const result={refresh,push};onResult(result);return result;})().finally(()=>{running=null;});
    return running;
  }
  function start(){if(timer)return;timer=setInterval(()=>{runOnce().catch(()=>{});},intervalMs);timer.unref?.();runOnce().catch(()=>{});}
  function stop(){if(timer)clearInterval(timer);timer=null;return running??Promise.resolve();}
  return {runOnce,start,stop};
}
