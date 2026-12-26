const views=Object.freeze({'Sponsor Contributions':18,'Sponsors - Current':26,'Sponsors - Prospective':26,Requests:15,'Sponsorships New Reviewed':17});
export async function readSponsorWorkbook({request,session}){
 if(typeof request!=='function'||typeof session!=='function')throw Error('Invalid sponsorship connection');
 const token=session();if(!token)throw Error('Sign in to view sponsorship records');
 const result=await request({action:'portalSponsorReadAll',token});
 if(session()!==token)throw Error('Portal session changed');
 if(!result||result.ok!==true||result.source!=='firestore'||!result.views||Object.keys(result.views).sort().join('|')!==Object.keys(views).sort().join('|'))throw Error('Incomplete Firebase sponsorship workbook');
 for(const [tab,width] of Object.entries(views)){const rows=result.views[tab];if(!Array.isArray(rows)||!rows.length||rows.length>2000||!rows.every(r=>Array.isArray(r)&&r.length<=width)||rows[0].length!==width)throw Error('Invalid sponsorship view: '+tab);}
 return result.views;
}
