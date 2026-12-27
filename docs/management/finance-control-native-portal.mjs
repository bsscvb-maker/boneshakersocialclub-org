const assert=(x,msg)=>{if(!x)throw Error(msg);};
const validRevision=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const controlRevision=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scalar=x=>x==null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x);
const grid=(x,w,n)=>Array.isArray(x)&&x.length>0&&x.length<=n&&x.every(r=>Array.isArray(r)&&r.length===w&&r.every(scalar));
function envelope(x){assert(x?.schema===1&&x.scope==='control'&&x.sparkOnly===true&&['firebase','sheets','hold'].includes(x.source),'Finance Control source unavailable');return x;}
function snapshot(x){
 envelope(x);assert(x.source==='firebase'&&validRevision(x.ledgerRevision)&&controlRevision(x.controlRevision)&&x.write===false&&grid(x.rows,8,40)&&x.rows.length===40&&grid(x.transactions,17,10000)&&grid(x.priorYear,16,10000),'Unverified Finance Control snapshot');
 return {source:'firebase',write:false,ledgerRevision:x.ledgerRevision,controlRevision:x.controlRevision,rows:x.rows,transactions:x.transactions,priorYear:x.priorYear};
}
export function createFinanceControlReader({getSession,request}){
 assert(typeof getSession==='function'&&typeof request==='function','Finance Control bridge unavailable');
 let cached=null,sessionCache=null;
 return {
  async read(legacyRead,{refresh=false}={}){
   const session=getSession();assert(session,'Sign in to Finance Control');
   if(session!==sessionCache){cached=null;sessionCache=session;}
   const same=()=>assert(getSession()===session,'Finance session changed; reload');
   try{
    const status=envelope(await request('portalFinanceControlStatus'));same();
    if(status.source==='sheets'){
     cached=null;assert(typeof legacyRead==='function','Legacy Finance Control unavailable');
     const result=await legacyRead();same();return {...result,source:'sheets',write:true};
    }
    assert(status.source==='firebase'&&status.write===false,'Finance Control temporarily unavailable during cutover');
    if(refresh&&cached){
     const rev=envelope(await request('portalFinanceControlRevision'));same();
     assert(rev.source==='firebase'&&validRevision(rev.ledgerRevision)&&controlRevision(rev.controlRevision),'Finance Control revision unavailable');
     // A timer checks only the scoped ledger and five Control documents. Never re-read all 930+
     // ledger rows from Firestore repeatedly unless a revision actually changed.
     if(rev.ledgerRevision===cached.ledgerRevision&&rev.controlRevision===cached.controlRevision)return {...cached,unchanged:true};
    }
    const result=snapshot(await request('portalFinanceControlRead'));same();cached=result;return result;
   }catch(error){cached=null;throw error;}
  },
  reset(){cached=null;sessionCache=null;}
 };
}
