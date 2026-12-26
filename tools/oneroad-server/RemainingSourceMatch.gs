// Private source-side evidence for future target identity reconciliation.
// No target ID derivation, provider access, credentials, or production writes.
function orMatchAssert_(ok){if(!ok)throw Error('Source matching evidence changed; keep target on hold');}
function orMatchTyped_(v){
 if(v instanceof Date){orMatchAssert_(Number.isFinite(v.getTime()));return ['date',v.toISOString()];}
 orMatchAssert_(typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v));
 return [typeof v,v];
}
function orMatchRow_(grid,row,hash){
 orMatchAssert_(Number.isSafeInteger(row)&&row>=2&&row<=grid.values.length&&row<=grid.formulas.length);
 const v=grid.values[row-1],f=grid.formulas[row-1];
 orMatchAssert_(v.length===grid.width&&f.length===grid.width&&f.every(x=>typeof x==='string')&&v.some((x,i)=>x!==''||f[i]!==''));
 const digest=hash(JSON.stringify(v.map((x,i)=>[orMatchTyped_(x),f[i]])));
 orMatchAssert_(/^[a-f0-9]{64}$/.test(digest));
 return digest;
}
function orMatchGroup_(target,source,backup,proof,hash){
 orMatchAssert_(target&&proof&&target.module===proof.module&&target.tab===proof.tab&&target.sourceDigest===proof.sourceDigest&&typeof hash==='function');
 const fresh=orPrivateSourceDiff_(source,backup,hash);
 for(const k of ['sourceRows','backupRows','sourceDigest','backupDigest','added','removed','entered','effective'])orMatchAssert_(JSON.stringify(fresh[k])===JSON.stringify(proof[k]));
 orMatchAssert_(fresh.removed.length===0&&fresh.entered.length===0);
 const anchors=[];let kind;
 if(target.module==='sponsors'){
  orMatchAssert_(typeof target.collection==='string'&&Number.isSafeInteger(target.copied)&&target.copied>0&&fresh.added.length===0&&fresh.effective.length===0&&target.copied+1<=fresh.sourceRows);
  kind='historical-source-row';
  // Historical audit established each contiguous source-row interval. The
  // row anchor identifies a source location, NOT a Firestore document ID.
  for(let row=2;row<=target.copied+1;row++)anchors.push([row,orMatchRow_(source,row,hash)]);
 }else if(target.module==='tracker'&&target.tab==='BSSC Task Intake'){
  orMatchAssert_(fresh.added.length===3&&fresh.effective.length===0);
  kind='pending-intake';
  for(const [i,row] of fresh.added.entries()){
   orMatchAssert_(row===fresh.backupRows+i+1);
   anchors.push([row,orMatchRow_(source,row,hash)]);
  }
 }else if(target.module==='membership'&&target.tab==='2026'){
  orMatchAssert_(fresh.added.length===0&&fresh.effective.length===44);
  kind='pending-waiver';
  const seen=new Set();
  for(const [row,col] of fresh.effective){
   orMatchAssert_(row>=2&&col===16&&!seen.has(row)&&source.formulas[row-1][col-1]!==''&&source.formulas[row-1][col-1]===backup.formulas[row-1][col-1]);
   seen.add(row);
   const before=orMatchRow_(backup,row,hash),after=orMatchRow_(source,row,hash);
   orMatchAssert_(before!==after);anchors.push([row,after,before]);
  }
 }else throw Error('No supported source-match group');
 return {module:target.module,tab:target.tab,kind,collection:target.collection??null,sourceDigest:fresh.sourceDigest,backupDigest:fresh.backupDigest,anchors,documentIdsVerified:false,productionAuthorized:false};
}
