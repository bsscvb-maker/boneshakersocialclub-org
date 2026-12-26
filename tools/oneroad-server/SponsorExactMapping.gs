/** Owner-only actual Sponsorships destination mapping. No provider mutation or public dispatch. */
function oneRoadVerifySponsorExactMapping(){
 orQuickOwner_();orPrivateSourceOwner_();const p=PropertiesService.getScriptProperties(),cfg=ONEROAD_READONLY;
 const fail=m=>{throw Error(m)},need=(v,m)=>{if(!v)fail(m)};
 const lock=LockService.getScriptLock();need(lock.tryLock(1000),'Migration lock busy');
 try{
  const index=JSON.parse(p.getProperty('ONEROAD_REMAINING_MATCH_V1_INDEX')||'null');
  need(index&&index.project===cfg.project&&index.cap===.9&&index.productionEnabled===false,'Private source proof unavailable');
  const groups=index.parts.filter(x=>x.module==='sponsors').map(x=>{const raw=p.getProperty(x.key);need(raw&&orPrivateSourceHash_(raw)===x.digest,'Private source hash mismatch');return JSON.parse(raw)});
  need(groups.length===5&&groups.reduce((n,g)=>n+g.anchors.length,0)===129,'Unexpected source mapping scope');
  const expected={sponsorContributions:26,sponsorRegisters:16,sponsorRequests:3,sponsorReviewHistory:84};const migratedWidths={'Sponsor Contributions':18,'Sponsors - Current':26,'Sponsors - Prospective':26,'Requests':15,'Sponsorships New Reviewed':17};
  const wb=SpreadsheetApp.openById(OR_SPON_BOOK_),zone=wb.getSpreadsheetTimeZone(),source={};
  const spec=OR_PRIVATE_SOURCE_V1.find(s=>s[0]==='sponsors');need(spec&&spec[1]===OR_SPON_BOOK_,'Original source workbook mismatch');
  for(const g of groups){const tab=spec[3].find(t=>t[0]===g.tab);need(tab&&expected[g.collection],'Unexpected source group');const grid=orPrivateSourceGrid_(wb,g.tab,tab[1],tab[2]),sh=wb.getSheetByName(g.tab);for(const [row,digest] of g.anchors)need(orMatchRow_(grid,row,orPrivateSourceHash_)===digest,'Source row changed');source[g.tab]={g,grid,display:sh.getRange(1,1,grid.values.length,grid.width).getDisplayValues(),anchors:new Map(g.anchors)};}
  const journal=p.getProperty('ONEROAD_PRIVATE_JOURNAL_ID'),ss=SpreadsheetApp.openById(journal),ledger=ss.getSheetByName('Ledger');need(ss.getName().startsWith('BSSC OneRoad')&&ledger.getLastRow()>=5,'Journal mismatch');
  const now=Date.now(),bound=[145,0,0,0,145*4194304],row=['sponsor-map-'+Utilities.getUuid(),new Date(now).toISOString(),'migration',...bound,'reserved'];
  const relay=oneRoadRead_(ss,'Firebase Usage Relay',2,cfg.relay),manual=oneRoadRead_(ss,'Verified Usage Snapshots',3,cfg.manual),prior=oneRoadRead_(ss,'Ledger',ledger.getLastRow()-4,cfg.ledger,5,2),proof=oneRoadEvaluate_(relay,manual,prior,now,bound,oneRoadReadByteException_(ss));
  need(proof.quotaExecutionReady&&proof.hold.length===0&&proof.missing.every(x=>x==='egress')&&proof.waivedMissing.every(x=>x==='egress'),'Quota gate held: '+JSON.stringify({missing:proof.missing,hold:proof.hold}));
  const target=ledger.getRange(ledger.getLastRow()+1,2,1,row.length);target.setValues([row]);SpreadsheetApp.flush();need(JSON.stringify(target.getValues()[0])===JSON.stringify(row),'Durable reservation mismatch');
  need(oneRoadDay_(Date.now())===proof.quotaDay,'Quota day changed');
  const c=orQuickConfig_('SPONSORSHIPS');need(c.mode==='sheets','Source authority changed');const token=orQuickToken_(c),mapped=[],seen=new Set(),paths=new Set();let cells=0,dates=0,sourceOnlyNonblank=0;
  for(const [collection,count] of Object.entries(expected)){
   const docs=orQuickDocs_(collection,token,count+1);need(docs.length===count,'Target collection count changed: '+collection);
   for(const item of docs){const d=item.data,s=source[d.sourceSheet],row=d.sourceRow,key=d.sourceSheet+'|'+row;
    need(s&&s.g.collection===collection&&d.sourceWorkbookId===OR_SPON_BOOK_&&s.anchors.has(row)&&!seen.has(key)&&!paths.has(item.name),'Source association not unique');
    const width=migratedWidths[d.sourceSheet];need(typeof item.updateTime==='string'&&Number.isFinite(Date.parse(item.updateTime))&&Array.isArray(d.sourceHeaders)&&Array.isArray(d.sourceCells)&&width<=s.grid.width&&d.sourceHeaders.length===width&&d.sourceCells.length<=width,'Target schema or revision mismatch: '+JSON.stringify({collection,headers:d.sourceHeaders?.length,cells:d.sourceCells?.length,expected:width,revisionValid:Number.isFinite(Date.parse(item.updateTime))}));for(let i=width;i<s.grid.width;i++)if(s.grid.values[row-1][i]!==''||s.grid.formulas[row-1][i]!=='')sourceOnlyNonblank++;
    for(let i=0;i<width;i++){const a=s.grid.values[row-1][i],v=d.sourceCells[i],x=String(v??'');if(i>=d.sourceCells.length)need(a===''&&s.display[row-1][i]==='','Missing nonblank target cell');cells++;if(x===String(a??'')||x===s.display[row-1][i]||(a instanceof Date&&x===a.toISOString()))continue;if(a instanceof Date&&typeof v==='number'){const q=Utilities.formatDate(a,zone,'yyyy-MM-dd-HH-mm-ss-SSS').split('-').map(Number),serial=Date.UTC(q[0],q[1]-1,q[2],q[3],q[4],q[5],q[6])/86400000+25569;if(Math.abs(v-serial)<.0000001){dates++;continue;}}fail('Target/source cell mismatch in '+collection+' row '+row+' column '+(i+1));}
    seen.add(key);paths.add(item.name);mapped.push({tab:d.sourceSheet,row,collection,document:item.name,updateTime:item.updateTime,sourceRowDigest:s.anchors.get(row)});
   }
  }
  need(mapped.length===129&&seen.size===129&&paths.size===129,'Incomplete mapping');
  const batch=Utilities.getUuid(),parts=[];for(let i=0;i<mapped.length;i+=15){const key='ONEROAD_SPONSOR_MAP_V1_'+batch+'_'+i,json=JSON.stringify(mapped.slice(i,i+15));need(Utilities.newBlob(json).getBytes().length<=9000,'Mapping chunk too large');p.setProperty(key,json);need(p.getProperty(key)===json,'Private mapping readback failed');parts.push({key,digest:orPrivateSourceHash_(json),count:Math.min(15,mapped.length-i)});}
  const h={schema:1,project:cfg.project,cap:.9,checkedAt:new Date().toISOString(),sourceCheckedAt:index.sourceCheckedAt,reservation:row[0],transferVerified:!proof.missing.includes('egress'),productionEnabled:false,count:mapped.length,parts};const text=JSON.stringify(h);p.setProperty('ONEROAD_SPONSOR_MAP_V1_INDEX',text);need(p.getProperty('ONEROAD_SPONSOR_MAP_V1_INDEX')===text,'Private index readback failed');
  console.log(JSON.stringify({verifiedDocuments:mapped.length,collections:Object.keys(expected).length,sourceCells:cells,normalizedDates:dates,sourceOnlyNonblank,privateMapPersisted:true,reservedReads:bound[0],reservedTransferBytes:bound[4],providerWrites:0,transferVerified:h.transferVerified,cap:.9,productionEnabled:false}));
 }finally{lock.releaseLock();}
}
