// No service account keys, Firestore client, public artifacts or usage logs.
import {quotaDayBounds,monitorUrl,summarizeMonitorSeries,MONITOR_PROJECT} from '../docs/management/oneroad.mjs';
import {pathToFileURL} from 'node:url';

const dayOf=ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
export async function collect({token,sheet,now=Date.now(),request=fetch}) {
  if (!token || !/^[a-zA-Z0-9_-]{20,100}$/.test(sheet||'')) throw Error('Missing collector configuration');
  const day=dayOf(now),{start}=quotaDayBounds(day),cutoff=Math.floor(now/60000)*60000-300000;
  if (cutoff<=start) throw Error('Waiting for first reporting interval');
  const send=async (url,method='GET',body)=>{
    const r=await request(url,{method,signal:AbortSignal.timeout(20000),redirect:'error',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
    if(!r.ok){
      const details=await r.json().catch(()=>({}));
      const msg=String(details.error?.message||'');
      const reason=details.error?.details?.find(d=>['BILLING_DISABLED','BILLING_NOT_ENABLED','SERVICE_DISABLED','IAM_PERMISSION_DENIED','ACCESS_TOKEN_SCOPE_INSUFFICIENT'].includes(d.reason))?.reason||(/billing/i.test(msg)?'BILLING_REQUIRED':/insufficient.*scope/i.test(msg)?'SCOPE_MISSING':/disabled|has not been used/i.test(msg)?'API_DISABLED':/serviceusage.services.use/i.test(msg)?'SERVICE_USAGE_DENIED':/timeSeries.list/i.test(msg)?'METRIC_PERMISSION_DENIED':'UNCLASSIFIED');
      throw Error((url.startsWith('https://monitoring.')?'Monitoring':'Sheets')+' HTTP '+r.status+' '+(reason||''));
    }
    return r.json();
  };
  let page='',series=[];
  for(let i=0;i<10;i++){
    const data=await send(monitorUrl('reads',start,cutoff,page));
    if(data.executionErrors?.length||data.unreachable?.length||!Array.isArray(data.timeSeries))throw Error('Missing or incomplete Google data');
    series.push(...data.timeSeries);
    page=data.nextPageToken;
    if(!page)break;
    if(typeof page!=='string'||i===9)throw Error('Incomplete pagination');
  }
  const {value,observedAt}=summarizeMonitorSeries('reads',series,start,cutoff);
  if(value===null||!Number.isSafeInteger(value)||value<0||!observedAt)throw Error('No verified observations');
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+sheet+'/values/'+encodeURIComponent("'Usage'!A1:F2");
  const header=['schema','project','quota_day','reads','through_utc','observed_utc'];
  const old=(await send(base+'?valueRenderOption=UNFORMATTED_VALUE')).values;
  if(!Array.isArray(old)||JSON.stringify(old[0])!==JSON.stringify(header))throw Error('Wrong private output schema');
  if(old[1]&&!(Date.parse(old[1][4])<cutoff))throw Error('Snapshot newer or invalid');
  const row=['bssc-reads-v1',MONITOR_PROJECT,day,value,new Date(cutoff).toISOString(),new Date(observedAt).toISOString()];
  const result=await send(base+'?valueInputOption=RAW&includeValuesInResponse=true&responseValueRenderOption=UNFORMATTED_VALUE','PUT',{values:[header,row]});
  if(JSON.stringify(result.updatedData?.values?.[1])!==JSON.stringify(row))throw Error('Private readback failed');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    await collect({token:process.env.MONITOR_TOKEN,sheet:process.env.OUTPUT_SHEET});
    console.log('Confirmed private usage update.');
  }catch(e){
    const blocked=/^Monitoring HTTP 403 BILLING_(REQUIRED|DISABLED|NOT_ENABLED)$/.test(e.message);
    if(blocked){
      try{
        const report=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+process.env.OUTPUT_SHEET+'/values/Usage!A4:B4?valueInputOption=RAW&includeValuesInResponse=true',{method:'PUT',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+process.env.MONITOR_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({values:[['BILLING_REQUIRED',new Date().toISOString()]]})});
        if(report.ok&&(await report.json()).updatedData?.values?.[0]?.[0]==='BILLING_REQUIRED'){
          console.log('::warning::Monitoring requires billing. No reading collected. Status sent to Administration.');
          if(process.env.GITHUB_STEP_SUMMARY) (await import('node:fs')).appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### No usage collected\nGoogle requires billing. Only the blocked status was delivered. Previous reading unchanged.\n');
          if(process.env.GITHUB_EVENT_NAME==='schedule')process.exit(0);
        }else console.error('Private status delivery not confirmed.');
      }catch{console.error('Private status delivery not confirmed.')}
    }
    console.error(/^((Monitoring|Sheets) HTTP \d{3} [A-Z_]*|Missing or incomplete Google data|No verified observations|Private readback failed|Wrong private output schema|Snapshot newer or invalid|Incomplete pagination|Missing collector configuration)$/.test(e.message)?e.message:'Collection stopped. Previous reading preserved.');
    process.exitCode=1;
  }
}
