// Staging-only contract for 2026 BFT fundraiser reference results.
// No network, Sheets writes, financial ledger writes or receipt actions.
// Keep active Sheets routing until owner-verified broker and full acceptance pass.
const definition = {
  Sales: {
    collection: 'bftResultsSalesReference',
    fields: ['saleId','dateTimeEt','activity','item','grossReceived','processingFee','netReceived','status','paymentMethod'],
    header: ['Sale ID','Date / time (ET)','Activity','Item','Gross received','Processing fee','Net received','Status','Payment method']
  },
  Tickets: {
    collection: 'bftResultsTicketsReference',
    fields: ['raffle','ticketNumber','purchaser'],
    header: ['Raffle','Ticket number','Purchaser']
  },
  Payments: {
    collection: 'bftResultsPaymentsReference',
    fields: ['raffle','purchaser','ticketCount','recordedAmount'],
    header: ['Raffle','Purchaser','Ticket count','Recorded amount']
  },
  Adjustments: {
    collection: 'bftResultsAdjustmentsReference',
    fields: ['entryId','activity','description','eventDate','grossReceived','processingFee','payoutCost','status'],
    header: ['Entry ID','Activity','Description','Event date','Gross received','Processing fee','Payout / cost','Status']
  }
};
export const BFT_RESULT_COLLECTIONS = Object.freeze(Object.fromEntries(Object.entries(definition).map(([view, spec]) => [view, spec.collection])));
export const BFT_2026_ACCEPTANCE_COUNTS = Object.freeze({ Sales: 59, Tickets: 245, Payments: 41, Adjustments: 2 });
const views = Object.keys(definition);
const fail = message => { throw new Error(message); };
const plain = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj);
const scalar = v => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
const exactKeys = (obj, keys) => plain(obj) && Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k));
const countOk = n => Number.isSafeInteger(n) && n >= 0 && n <= 999;
const validCounts = result => exactKeys(result,views) && views.every(v => countOk(result[v]));
const expectedHeaders = () => Object.fromEntries(views.map(v => [v,[definition[v].header.slice()]]));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

// records are normalized by a private authenticated broker, never by a public
// database client. Each view must be from its own complete collection query.
// The expected count manifest must come from independent source reconciliation.
export function projectHistoricalBftResults({year, records, expectedCounts, complete}) {
  if (year !== '2026' || complete !== true || !exactKeys(records,views) || !validCounts(expectedCounts))
    fail('Unverified or incomplete BFT historical result source.');
  const rows = expectedHeaders();
  for (const view of views) {
    const list = records[view], spec = definition[view];
    if (!Array.isArray(list) || list.length !== expectedCounts[view]) fail('BFT reference record count mismatch: '+view);
    const ids = new Set(), sourceRows = new Set();
    const ordered = list.map(doc => {
      if (!exactKeys(doc,['id','data']) || typeof doc.id !== 'string' || !doc.id || doc.id.length > 1500 || doc.id.includes('/') || ids.has(doc.id))
        fail('Missing or duplicate BFT reference ID: '+view);
      ids.add(doc.id);
      const data = doc.data, metadata = ['referenceOnly','schemaVersion','sourceRow'];
      if (!exactKeys(data,[...spec.fields,...metadata]) || data.referenceOnly !== true || data.schemaVersion !== 1 ||
          !Number.isSafeInteger(data.sourceRow) || data.sourceRow < 2 || data.sourceRow > 1000 || sourceRows.has(data.sourceRow))
        fail('Invalid BFT reference schema or duplicate source row: '+view);
      sourceRows.add(data.sourceRow);
      const values = spec.fields.map(k => {
        const value = data[k];
        if (value === null) return '';
        if (!scalar(value)) fail('Non-scalar BFT reference value: '+view);
        return value;
      });
      return {sourceRow:data.sourceRow, values};
    }).sort((a,b) => a.sourceRow-b.sourceRow);
    rows[view].push(...ordered.map(r => r.values));
  }
  return {year,referenceOnly:true,counts:{...expectedCounts},views:rows};
}

// Browser adapter receives only projected rows, never private raw documents.
// No silent fallback: an unavailable Firestore source must fail closed.
export function createBftResultsCutoverClient({request}) {
  if (typeof request !== 'function') fail('BFT results broker unavailable.');
  async function load(year) {
    if (year !== '2026' && year !== '2027') fail('Unsupported BFT fundraiser year.');
    const status = await request('portalBftResultsStatus');
    if (!status?.ok || status.read !== true || !['sheets','firestore','hold'].includes(status.source))
      fail('Cannot verify BFT results source authority.');
    if (status.source === 'hold') fail('BFT results temporarily on hold; no spreadsheet fallback.');
    if (status.source === 'sheets') return {source:'sheets'};
    const list = await request('portalBftResultsList',{year});
    if (!list?.ok || list.source !== 'firestore' || list.year !== year || list.referenceOnly !== true ||
        !validCounts(list.counts) || !exactKeys(list.views,views))
      fail('BFT results unavailable; no spreadsheet fallback.');
    const headers = expectedHeaders();
    for (const view of views) {
      const table = list.views[view], width = definition[view].header.length;
      if (!Array.isArray(table) || table.length !== list.counts[view]+1 || !same(table[0],headers[view][0]) ||
          !table.every(r => Array.isArray(r) && r.length === width && r.every(scalar)))
        fail('BFT results table failed verification: '+view);
    }
    // 2027 is a verified empty historical view at this stage. Do not invent data.
    if(year === '2027' && views.some(v => list.counts[v] !== 0)) fail('Unexpected records in the unconfigured 2027 reference view.');
    return {source:'firestore',year,referenceOnly:true,counts:{...list.counts},views:list.views};
  }
  return {load};
}
