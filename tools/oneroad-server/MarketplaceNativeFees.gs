/** Private owner-only migration of actual payment fee evidence from exact
 * Order Financials rows. No source data changes or permission expansion.
 * Requires the existing Marketplace service and a scoped fee-only rule. */
function orMarketFeeCents_(value){
 const s=String(value??'').trim().replace(/[$,]/g,'');
 orSrAssert_( /^\d+(?:\.\d{1,2})?$/.test(s),'Verified Marketplace fee required');
 const n=Math.round(Number(s)*100);
 orSrAssert_(Number.isSafeInteger(n)&&n>=0&&n<=100000000,'Invalid Marketplace fee');return n;
}
function orMarketFeePlan_(docs,financialRows,formulas){
 orSrAssert_(Array.isArray(docs)&&Array.isArray(financialRows)&&Array.isArray(formulas)&&financialRows.length===formulas.length,'Incomplete Marketplace fee source');
 const orders=docs.filter(d=>!d.data.nativeMarketArchived),seen=new Set(),plans=[];
 orSrAssert_(orders.length===financialRows.length,'Marketplace fee record count mismatch');
 for(const d of orders){
  const i=d.data.sourceRow-2,r=financialRows[i],f=formulas[i],cells=d.data.nativeMarketCells;
  orSrAssert_(Number.isSafeInteger(i)&&i>=0&&r&&f&&Array.isArray(cells)&&cells.length===20&&r.length===13&&f.length===13,'Marketplace fee source anchor mismatch');
  orSrAssert_(r[0]===cells[1]&&r[1]===cells[4]&&r[2]===cells[12]&&!seen.has(i),'Marketplace financial row changed');
  seen.add(i);
  const actual=orMarketFeeCents_(r[7]),override=f[6]? -1:orMarketFeeCents_(r[6]),usesCredit=/-\$G\d+/.test(f[8]);
  orSrAssert_(typeof f[8]==='string'&&f[8].startsWith('=')&&(usesCredit||/\$H\d+/.test(f[8])),'Unrecognized Marketplace net fee formula');
  const evidence=[actual,override,usesCredit];
  if(d.data.nativeMarketFee){orSrAssert_(orTaskOpCanon_(d.data.nativeMarketFee)===orTaskOpCanon_(evidence),'Existing Marketplace fee differs from verified source');continue;}
  const fields={nativeMarketFee:evidence};
  plans.push({name:d.name,kind:'orders',fields,write:{update:{name:d.name,fields:orQuickFields_(fields)},updateMask:{fieldPaths:['nativeMarketFee']},currentDocument:{updateTime:d.updateTime}}});
 }
 return plans;
}
function orMarketNativeFeeSeed_(apply){
 orQuickOwner_();const lock=LockService.getScriptLock();orSrAssert_(lock.tryLock(1000),'Broker busy');
 try{
  const p=PropertiesService.getScriptProperties();orSrAssert_(p.getProperty('ONEROAD_MARKET_NATIVE_SEEDED')==='verified-113'&&!p.getProperty(OR_MARKET_NATIVE_MODE_),'Marketplace fee seed requires staged verified data');
  const t=orMarketNativeContext_(p),docs=orMarketNativeQuery_(p,t,'orders',1001,false);
  const source=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='marketplace'),sheet=SpreadsheetApp.openById(source[1]).getSheetByName('Order Financials');
  const scan=sheet.getRange(6,1,Math.min(sheet.getMaxRows()-5,1000),13),display=scan.getDisplayValues();
  let count=0;display.forEach((row,i)=>{if(row.some(v=>String(v).trim()))count=i+1;});
  orSrAssert_(count===36&&sheet.getLastRow()<=1005,'Marketplace financial source count changed');
  const range=sheet.getRange(6,1,count,13),plans=orMarketFeePlan_(docs,range.getDisplayValues(),range.getFormulas());
  if(!apply){console.log('MARKETPLACE_FEE_PREVIEW_PASS exactOrders='+count+' planned='+plans.length+' providerWrites=0');return;}
  const written=orMarketNativeCommit_(p,t,plans);
  orSrAssert_(written.length===plans.length,'Marketplace fee seed count mismatch');
  p.setProperty('ONEROAD_MARKET_NATIVE_FEE_SEEDED','verified-36');console.log('MARKETPLACE_FEE_SEED_PASS exactOrders='+count+' verifiedWrites='+written.length);
 }finally{lock.releaseLock();}
}
function oneRoadPreviewNativeMarketplaceFees(){orMarketNativeFeeSeed_(false);}
function oneRoadSeedNativeMarketplaceFees(){orMarketNativeFeeSeed_(true);}
