import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../docs/management/index.html',import.meta.url),'utf8');
const nav=readFileSync(new URL('../docs/management/portal-navigation.js',import.meta.url),'utf8');
const segment=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)+start.length));
test('only the explicit 2026 transaction tab loads Firebase projection, not generic sheet reads',()=>{
 const view=segment('    async function loadFinanceTab(','    function setPortalHealth(');
 assert.match(view,/key==='transactions2026'[\s\S]*controller\.load\(\)/);
 assert.match(view,/financeTransactionScreenCapture\.source==='sheets'&&canEdit[\s\S]*legacyWrite[\s\S]*restorePayPalTransferRows/);
 const generic=segment('    async function getSheetValues(','    function verifiedSheetRows(');
 assert.doesNotMatch(generic,/financeTransactionScreen|portalFinanceNative/);
});
test('new transaction has separate native append and legacy formulas branches',()=>{
 const entry=segment('    function openNewTransactionForm(','    function transactionDateForInput');
 assert.match(entry,/capturedFinance\?\.source==='firebase'[\s\S]*submit\(capturedFinance,'append',rowsToAppend\)[\s\S]*else\{[\s\S]*legacyWrite\(capturedFinance\)[\s\S]*appendSheetRows/);
 assert.match(entry,/showPendingFinanceSave\(\)/);
});
test('edit and archive use captured snapshot, atomic mutate, explicit legacy write gate',()=>{
 const archive=segment('    async function deleteFinanceTransaction(','    function openTransactionEditForm(');
 assert.match(archive,/capturedFinance\.snapshot\.rows/);
 assert.match(archive,/submit\(capturedFinance,'archive',numbers\)/);
 assert.match(archive,/legacyWrite\(capturedFinance\)/);
 const edit=segment('    function openTransactionEditForm(','    function recalculateTicketRow(');
 assert.match(edit,/submit\(capturedFinance,'edit',\[\{rowNumber,original:rowValues,changes\}\]\)/);
 assert.match(edit,/legacyWrite\(capturedFinance\)/);
});
test('navigation gates the native transaction RPC by exact role, scope, and write intent',()=>{
 assert.match(nav,/const financeTransactionScope='finance\/transactions2026'/);
 assert.match(nav,/levels\.includes\(p\.finance\)&&levels\.includes\(p\[financeTransactionScope\]\)/);
 assert.match(nav,/data\.sheet!=='Transactions-2026'/);
 assert.match(nav,/financeTransactionRpc&&\(requestData\?\.sheet!=='Transactions-2026'\|\|!canNativeFinanceTransaction/);
});
test('unknown save is visible, retry stays in process, original payload not regenerated',()=>{
 assert.match(html,/Retry Previous Save/);
 assert.match(html,/controller\.retryPending\(\)/);
 assert.match(html,/beforeunload[\s\S]*?hasPending\(\)/);
});
