import assert from 'node:assert/strict';
import {collect} from './firestore-usage.mjs';
const now=Date.parse('2027-01-01T02:51:00Z'),sheet='sample-only-0000000000000',token='fixture';
const header=['schema','project','quota_day','reads','through_utc','observed_utc'];
let writes=0;
async function run(mode){
  return collect({now,sheet,token,request:async(url,opts)=>{
    const u=new URL(url);
    assert.equal(opts.redirect,'error');
    if(u.hostname==='monitoring.googleapis.com'){
      assert.equal(u.searchParams.get('interval.startTime'),'2026-12-31T08:00:00.000Z');
      assert.match(u.searchParams.get('filter'),/document\/read_ops_count/);
      if(mode==='blocked')return {ok:false,status:403,json:async()=>({})};
      const second=u.searchParams.has('pageToken');
      const item={metric:{type:'firestore.googleapis.com/document/read_ops_count',labels:{type:second?'QUERY':'LOOKUP'}},resource:{type:'firestore.googleapis.com/Database',labels:{database_id:'(default)',location:'us-east4'}},points:[{interval:{startTime:'2027-01-01T02:40:00Z',endTime:'2027-01-01T02:41:00Z'},value:{int64Value:second?'20':'13'}}]};
      return {ok:true,json:async()=>({timeSeries:mode==='empty'?[]:[item],nextPageToken:second?'':'next'})};
    }
    assert.equal(u.hostname,'sheets.googleapis.com');
    if(opts.method==='GET')return {ok:true,json:async()=>({values:mode==='wrong'?[[]]:[header]})};
    const {values}=JSON.parse(opts.body);
    assert.deepEqual(values[1].slice(0,4),['bssc-reads-v1','bssc-members-portal','2026-12-31',33]);
    writes++;
    return {ok:true,json:async()=>({updatedData:{values}})};
  }});
}
for(const mode of ['blocked','empty','wrong'])await assert.rejects(run(mode));
assert.equal(writes,0);
await run('ok');
assert.equal(writes,1);
console.log('Fixture test passed. No live data accessed.');
