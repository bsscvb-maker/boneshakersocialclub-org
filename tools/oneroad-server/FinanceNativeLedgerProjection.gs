/** Staged, pure read adapter for the native transaction ledger.
 * Private broker supplies trusted import manifest, exact private balance contracts,
 * provider document fields/revisions, and verified existing balance calculators.
 * Never reads a spreadsheet or provider; never publishes private anchors.
 */
function orFinanceProjectionAssert_(ok,message){if(!ok)throw new Error(message);}
function orFinanceProjectionSame_(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);}
function orFinanceProjectionCells_(cells,verifiedWidth=17){
  orFinanceProjectionAssert_([17,19].includes(verifiedWidth)&&Array.isArray(cells)&&cells.length<=verifiedWidth&&cells.every(x=>x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x)),'Invalid stored Finance cells');
  return Array.from({length:17},(_,i)=>cells[i]??'');
}
function orFinanceProjectLedger_(context, documents, calculators){
  const fail=orFinanceProjectionAssert_;
  const preview=context?.previewAuthorized===true&&context.nativeAuthority===false&&context.source==='firebase-preview';
  fail(context&&context.authorized===true&&(preview||context.nativeAuthority===true&&context.source==='firebase')&&context.sheet==='Transactions-2026','Unverified Finance read authority');
  fail(orFinancePlanRevision_(context.ledgerRevision)&&typeof context.dataPrefix==='string'&&/^projects\/[^/]+\/databases\/\(default\)\/documents\/financeTransactions\/$/.test(context.dataPrefix),'Invalid Finance revision or provider scope');
  fail(typeof context.workbookId==='string'&&context.workbookId.length>0&&Array.isArray(context.headers)&&context.headers.length===17&&context.headers.every(h=>typeof h==='string')&&context.headers[0].trim().toLowerCase()==='date'&&context.headers[9].trim().toLowerCase()==='amount'&&context.headers[12].trim().toLowerCase()==='type','Invalid trusted Finance header');
  fail(Number.isSafeInteger(context.nextRow)&&context.nextRow>=2&&context.nextRow<=10001&&Number.isSafeInteger(context.importEndRow)&&context.importEndRow>=1&&context.importEndRow<context.nextRow,'Invalid Finance row sequence');
  fail(Array.isArray(context.importManifest)&&Array.isArray(documents)&&documents.length<=10000,'Verified import manifest required');
  // 2026 was verified against columns A:S. R/S are unnamed helper-formula cells,
  // not editable transaction fields. An explicit private source-parity receipt is
  // required for wider imports; retain their exact immutable cells separately.
  const importWidth=context.importHelperColumnsVerified===true&&context.importWidth===19?19:17;
  const manifest=new Map(), manifestRows=new Set(), seen=new Set(), seenRows=new Set(), rows=[context.headers.slice()], records=[];
  const validId=id=>typeof id==='string'&&id.startsWith(context.dataPrefix)&&/^[^/]+$/.test(id.slice(context.dataPrefix.length));
  for(const m of context.importManifest){
    fail(m&&validId(m.document)&&Number.isSafeInteger(m.row)&&m.row>=2&&m.row<=context.importEndRow&&!manifest.has(m.document)&&!manifestRows.has(m.row),'Invalid import manifest');
    manifest.set(m.document,m.row);manifestRows.add(m.row);
  }
  for(let r=2;r<context.nextRow;r++)rows.push(Array(17).fill(''));
  for(const d of documents){
    fail(d&&validId(d.document)&&!seen.has(d.document)&&orFinancePlanRevision_(d.updateTime)&&d.fields&&typeof d.fields==='object','Invalid or duplicate Finance document');
    seen.add(d.document);const f=d.fields, imported=manifest.has(d.document);
    let ordinal, original, effective, originalHelperCells=[], archived=false, modified=false;
    if(imported){
      ordinal=manifest.get(d.document);
      fail(f.sourceWorkbookId===context.workbookId&&f.sourceSheet===context.sheet&&f.sourceRow===ordinal&&Array.isArray(f.sourceHeaders)&&f.sourceHeaders.length>=17&&f.sourceHeaders.length<=importWidth&&orFinanceProjectionSame_(f.sourceHeaders.slice(0,17),context.headers)&&f.sourceHeaders.slice(17).every(x=>x===''||x===null)&&f.nativeFinanceOrigin===undefined,'Unexpected imported Finance source anchor');
      original=orFinanceProjectionCells_(f.sourceCells,importWidth);
      originalHelperCells=f.sourceCells.slice(17);
    }else{
      fail(f.nativeFinanceOrigin==='firebase'&&f.nativeFinanceSheet===context.sheet&&f.sourceWorkbookId===undefined&&f.sourceSheet===undefined&&f.sourceRow===undefined&&f.sourceCells===undefined&&f.sourceHeaders===undefined&&/^native-[A-Za-z0-9_-]{16,80}-\d+$/.test(d.document.slice(context.dataPrefix.length)),'Unexpected native Finance document');
      ordinal=f.nativeFinanceOrdinal;
      fail(Number.isSafeInteger(ordinal)&&ordinal>context.importEndRow,'Native transaction overlaps imported ledger');
      fail(Array.isArray(f.nativeFinanceOriginalCells)&&f.nativeFinanceOriginalCells.length===17,'Missing original native transaction');
      original=orFinancePlanCells_(f.nativeFinanceOriginalCells,true);
    }
    fail(Number.isSafeInteger(ordinal)&&ordinal>=2&&ordinal<context.nextRow&&!seenRows.has(ordinal),'Duplicate or invalid ledger row');seenRows.add(ordinal);
    const overlay=['nativeFinanceCells','nativeFinanceArchived','nativeFinanceOrdinal','nativeFinanceLastOperation'].some(k=>f[k]!==undefined);
    if(overlay){
      fail(f.nativeFinanceOrdinal===ordinal&&typeof f.nativeFinanceArchived==='boolean'&&typeof f.nativeFinanceLastOperation==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(f.nativeFinanceLastOperation),'Incomplete or invalid Finance overlay');
      effective=orFinancePlanCells_(f.nativeFinanceCells,false);archived=f.nativeFinanceArchived;modified=true;
      // Running-balance inputs must never be accepted from mutation overlays.
      fail(effective[10]===original[10]&&effective[11]===original[11],'Finance overlay altered calculated balance');
    }else{
      fail(imported,'Native transaction requires overlay');effective=original.slice();
    }
    rows[ordinal-1]=archived?Array(17).fill(''):effective.slice();
    records.push({document:d.document,updateTime:d.updateTime,sourceRow:ordinal,sourceSheet:context.sheet,sourceCells:effective.slice(),originalHelperCells,archived,modified});
  }
  for(const id of manifest.keys())fail(seen.has(id),'Missing imported Finance row');
  for(let row=context.importEndRow+1;row<context.nextRow;row++)fail(seenRows.has(row),'Missing native Finance row; do not reuse sequence');
  const modern=context.modernContract, legacy=context.legacyContract, targets=context.legacyBalanceRows;
  fail(modern&&Number.isSafeInteger(modern.firstReconciledRow)&&modern.firstReconciledRow>=2&&modern.firstReconciledRow<=context.nextRow&&legacy&&Array.isArray(targets)&&calculators&&typeof calculators.modern==='function'&&typeof calculators.legacy==='function'&&typeof calculators.formatCents==='function','Verified balance contracts and calculators required');
  const expectedModern=new Set(),expectedLegacy=new Set();
  // The verified 2026 ledger contains legacy formula shapes interleaved with
  // modern formulas after the reconciliation anchor. Each row has one model,
  // selected by the private formula manifest, never merely by its row number.
  for(const i of targets){fail(Number.isSafeInteger(i)&&i>=2&&i<context.nextRow&&!expectedLegacy.has(i),'Invalid legacy balance coverage');expectedLegacy.add(i);}
  for(let i=modern.firstReconciledRow;i<context.nextRow;i++)if(!expectedLegacy.has(i))expectedModern.add(i);
  for(const r of records)if(r.modified)fail(expectedModern.has(r.sourceRow)||expectedLegacy.has(r.sourceRow),'Edited row lacks a verified balance contract');
  const apply=(result,expected)=>{
    fail(Array.isArray(result)&&result.length===expected.size,'Incomplete running-balance projection');
    const verified=new Set();
    for(const value of result){
      fail(value&&expected.has(value.row)&&!verified.has(value.row),'Unexpected projected balance row');
      verified.add(value.row);
      for(const [col,cents] of [[10,value.clearedCents],[11,value.projectedCents]]){
        fail(cents===null||Number.isSafeInteger(cents),'Invalid projected cents');
        const cell=cents===null?'':calculators.formatCents(cents);
        fail(typeof cell==='string'||typeof cell==='number'&&Number.isFinite(cell),'Invalid balance display value');
        rows[value.row-1][col]=cell;
      }
    }
  };
  const copy=()=>rows.map(row=>row.slice());
  // Both calculators consume the same unmodified source snapshot.
  const historical=calculators.legacy(copy(),legacy), anchored=calculators.modern(copy(),modern);
  apply(historical,expectedLegacy);apply(anchored,expectedModern);
  return {schema:1,source:preview?'firebase-preview':'firebase',sheet:context.sheet,ledgerRevision:preview?null:context.ledgerRevision,nextRow:context.nextRow,rows,records:records.sort((a,b)=>a.sourceRow-b.sourceRow)};
}
