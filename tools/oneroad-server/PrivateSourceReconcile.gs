// Owner-only, source-only helper. No Firestore, no public dispatch, no source writes.
function orPrivateSourceDiff_(source,backup,hash){
 const width=source.width;
 if(width!==backup.width||!Number.isInteger(width)||width<1)throw Error('Invalid width');
 function rows(s){
  if(!Array.isArray(s.values)||s.values.length!==s.formulas.length)throw Error('Invalid grid');
  return s.values.map((row,i)=>{
   if(row.length!==width||s.formulas[i].length!==width)throw Error('Invalid row');
   return row.map((v,j)=>{
    if(v instanceof Date)v=v.toISOString();
    if(!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))throw Error('Invalid value');
    const f=s.formulas[i][j];if(typeof f!=='string')throw Error('Invalid formula');
    return [f!==''?['formula',f]:['value',v],v];
   });
  });
 }
 const a=rows(source),b=rows(backup),blank=row=>row.every(c=>c[0][0]==='value'&&c[0][1]==='');
 while(a.length&&blank(a[a.length-1]))a.pop();while(b.length&&blank(b[b.length-1]))b.pop();
 const added=[],removed=[],entered=[],effective=[];
 for(let i=0;i<Math.max(a.length,b.length);i++){
  if(i>=b.length){added.push(i+1);continue;}if(i>=a.length){removed.push(i+1);continue;}
  for(let j=0;j<width;j++){
   if(JSON.stringify(a[i][j][0])!==JSON.stringify(b[i][j][0]))entered.push([i+1,j+1]);
   else if(JSON.stringify(a[i][j][1])!==JSON.stringify(b[i][j][1]))effective.push([i+1,j+1]);
  }
 }
 return {sourceRows:a.length,backupRows:b.length,added,removed,entered,effective,sourceDigest:hash(JSON.stringify(a)),backupDigest:hash(JSON.stringify(b))};
}
