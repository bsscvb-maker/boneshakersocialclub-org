// Native request view client. Invoke only once the authenticated broker route is deployed.
export async function readSponsorRequests({request,legacy,session}){
 if(typeof request!=='function'||typeof legacy!=='function'||typeof session!=='function')throw Error('Invalid sponsor connection');
 const token=session();if(!token)throw Error('Sign in to view sponsorship requests');
 const result=await request({action:'portalSponsorRequestsRead',token});
 if(session()!==token)throw Error('Portal session changed');
 if(!result||result.ok!==true)throw Error('Unable to verify sponsorship source');
 if(result.source==='sheets'){
   const rows=await legacy();
   if(session()!==token||!Array.isArray(rows)||!rows.every(Array.isArray))throw Error('Invalid legacy sponsorship response');
   return {source:'sheets',rows};
 }
 if(result.source!=='firestore'||!Array.isArray(result.rows)||result.rows.length===0||result.rows.length>1000||!result.rows.every(r=>Array.isArray(r)&&r.length<=15))throw Error('Invalid native sponsorship response');
 const expected=['Timestamp','Name','Email','Company','Phone','Level','Amount','Documentation Needed','Notes','Invoice #','Status','Invoice Date','Due Date','Payment Received Date','Paid'];
 if(JSON.stringify(result.rows[0])!==JSON.stringify(expected))throw Error('Native sponsorship headers changed');
 return {source:'firestore',rows:result.rows};
}
